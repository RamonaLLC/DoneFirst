'use strict';
// One origin serves the web client, family API, and the mobile control API.
const {createServer}=require('node:http');
const {DatabaseSync}=require('node:sqlite');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {randomBytes,createHash,scrypt,timingSafeEqual}=require('node:crypto');
const {promisify}=require('node:util');
const Core=require('./core');
const questions=require('./questions');
const wake=require('./apns');
const storage=require('./storage');
const derive=promisify(scrypt);
const {clock,roll,scope,need,clean,makeId}=Core;
const rand=()=>randomBytes(32).toString('hex');
const digest=s=>createHash('sha256').update(s).digest('hex');
const day=86400000;
async function passwordHash(password,salt) {
  return derive(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
}
function makeServer({dbFile=process.env.DAYKEY_DB||join(__dirname,'family.sqlite'),origin=process.env.ORIGIN||'',time=Date.now,provider,dataKey=process.env.DONEFIRST_DATA_KEY,hookSecret=process.env.STRIPE_WEBHOOK_SECRET,notify=wake,refreshData=true,usbBeta=false,wifiBeta=false}={}) {
  const stripe=provider||require('./billing')(process.env.STRIPE_TEST_SECRET,origin);
  need(!process.env.STRIPE_TEST_SECRET||stripe.enabled,'Invalid payment setup. Use an HTTPS origin and a sandbox key only.');
  if(origin)need(/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(origin)||/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin),'Use HTTPS or a loopback address.');
  if(process.env.NODE_ENV==='production')need(origin.startsWith('https://')&&dataKey&&process.env.DONEFIRST_INVITE&&dbFile!==':memory:','Set a private database, HTTPS origin, data key and invite before deployment.');
  // Loopback servers share the same browser cookie jar even on different ports.
  const sessionName=wifiBeta?'df_wifi':usbBeta?'df_usb':origin.startsWith('http://127.0.0.1:')&&stripe.enabled?'dk_stripe_test':'dk';
  const webhookConfigured=!!(stripe.enabled&&/^whsec_[A-Za-z0-9_]{12,}$/.test(hookSecret||''));
  if(stripe.enabled&&(origin.startsWith('https://')||process.env.NODE_ENV==='production')){
    need(webhookConfigured,'Configure STRIPE_WEBHOOK_SECRET for this Stripe sandbox before hosting DoneFirst.');
  }
  const {encode,decode,verify}=storage(dataKey);
  const db=new DatabaseSync(dbFile);
  const updates=dbFile===':memory:'||!refreshData?null:require('./refresh').schedule(questions);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS households(id TEXT PRIMARY KEY,email TEXT UNIQUE,salt TEXT,hash BLOB,family TEXT,revision INTEGER);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,fid TEXT REFERENCES households(id),kid TEXT,device TEXT UNIQUE,name TEXT,expires INTEGER,seen INTEGER,agent TEXT UNIQUE,status TEXT);`);
  const query=sql=>db.prepare(sql);
  db.exec('CREATE TABLE IF NOT EXISTS push(device TEXT PRIMARY KEY REFERENCES sessions(device) ON DELETE CASCADE, address TEXT UNIQUE)');
  db.exec('CREATE TABLE IF NOT EXISTS catalogs(device TEXT PRIMARY KEY REFERENCES sessions(device) ON DELETE CASCADE, apps TEXT)');
  db.exec('CREATE TABLE IF NOT EXISTS recovery(fid TEXT PRIMARY KEY REFERENCES households(id) ON DELETE CASCADE, value TEXT NOT NULL)');
  try{verify(db)}catch(err){db.close();clearInterval(updates);throw err;}
  const notifyFamily=(id,kid)=>notify(query('SELECT address FROM push JOIN sessions USING(device) WHERE fid=? AND kid=? AND expires>?').all(id,kid,time()).map(p=>p.address));
  const notifyParents=(id,fam,prev)=>{
    const fresh=fam.alerts?.[0];
    if(fresh&&fresh.id!==prev)notify(query('SELECT address FROM push JOIN sessions USING(device) WHERE fid=? AND kid IS NULL AND expires>?').all(id,time()).map(p=>p.address),fresh.type);
  };
  const frontend=readFileSync(join(__dirname,'index.html'),'utf8').replace('</head>',
    '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><link rel="manifest" href="/app.webmanifest"><link rel="apple-touch-icon" href="/icon-180.png"><link rel="icon" href="/icon-192.png"></head>');
  const save=(id,f)=>query('UPDATE households SET family=?, revision=revision+1 WHERE id=?').run(encode(id,f),id);
  const bump=id=>query('UPDATE households SET revision=revision+1 WHERE id=?').run(id);
  const payments=require('./payments')({db,stripe,time,save,hookSecret,decode});
  let ticks=0;
  const billingTimer=stripe.enabled?setInterval(()=>payments.reconcile(++ticks%30===0).catch(()=>console.warn('Payment check deferred.')),10000):null;
  billingTimer?.unref();
  const attempts=new Map();
  function limit(key,max,window) {
    const now=time();
    let row=attempts.get(key);
    if(!row||row.until<=now) attempts.set(key,row={count:0,until:now+window});
    need(++row.count<=max,'Too many attempts. Please try again later.');
  }
  const maintenance=setInterval(()=>{
    for(const [k,v] of attempts) if(v.until<time()) attempts.delete(k);
    query('DELETE FROM sessions WHERE expires<?').run(time());
    for(const row of query('SELECT id,family FROM households').iterate()){
      const fam=decode(row.id,row.family);
      const prior=fam.alerts?.[0]?.id;
      if(roll(fam,clock(fam.zone,time()))) {save(row.id,fam);notifyParents(row.id,fam,prior);}
    }
  },60000);
  maintenance.unref();
  const server=createServer(async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; manifest-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    function reply(body,status=200){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body));}
    const url=req.url;
    if(url==='/api/stripe/webhook'&&req.method==='POST'){
       try{
         const chunks=[];let size=0;
         for await(const chunk of req){size+=chunk.length;need(size<=1048576);chunks.push(chunk)}
         payments.receive(Buffer.concat(chunks),req.headers['stripe-signature']);
         return reply({received:true});
       }catch{return reply({error:'Invalid test event.'},400)}
    }
    if(origin.startsWith('https:')&&(!wifiBeta||req.socket.encrypted))res.setHeader('Strict-Transport-Security','max-age=31536000');
    if(req.method==='GET'&&url==='/app.webmanifest'){
      res.writeHead(200,{'Content-Type':'application/manifest+json'});
      return res.end(JSON.stringify({name:'DoneFirst',short_name:'DoneFirst',start_url:'/',display:'standalone',
        theme_color:'#007c62',background_color:'#f6f8f8',icons:[192,512].map(size=>({src:'/icon-'+size+'.png',sizes:size+'x'+size,type:'image/png'}))}));
    }
    if(req.method==='GET'&&/^\/icon-(180|192|512)\.png$/.test(url)){
      res.writeHead(200,{'Content-Type':'image/png'});return res.end(readFileSync(join(__dirname,'client',url.slice(1))));
    }
    if(req.method==='GET'&&['/','/index.html','/preview','/delete-account'].includes(url)) {
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
      return res.end(process.env.DONEFIRST_INVITE?frontend.replace('<body>','<body data-invite="required">'):frontend);
    }
    if(req.method!=='POST'||!url.startsWith('/api/')) return reply({error:'Not found.'},404);
    try {
      const expected=wifiBeta?(req.socket.encrypted?origin:'http://127.0.0.1:4325'):usbBeta?(req.socket.encrypted?'https://127.0.0.1:4322':'http://127.0.0.1:4321'):origin||('http://'+req.headers.host);
      if(usbBeta||wifiBeta)need(req.headers.host===new URL(expected).host,'Unexpected host.');
      if(!origin)need(/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host),'Invalid local host.');
      need(!req.headers.origin||req.headers.origin===expected,'Unexpected request origin.');
      need(req.headers['content-type']?.split(';')[0]==='application/json','JSON required.');
      let bytes=0,chunks=[];
      for await(const chunk of req){bytes+=chunk.length; need(bytes<=520000,'Photo is too large.');chunks.push(chunk);}
      const body=JSON.parse(Buffer.concat(chunks).toString());
      const now=time();
      const value=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(sessionName+'='));
      const cookie=value?.slice(sessionName.length+1).match(/^[a-f0-9]{64}$/)?.[0]||'';
      const agent=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
      if(agent) need(['/api/policy','/api/notices'].includes(url),'Device credentials are limited to policy sync.');
      const auth=agent?query('SELECT * FROM sessions WHERE agent=? AND expires>?').get(digest(agent),now):
        query('SELECT * FROM sessions WHERE token=? AND expires>?').get(digest(cookie),now);
      const setCookie=(v,life)=>res.setHeader('Set-Cookie',`${sessionName}=${v}; SameSite=Strict; Path=/; HttpOnly; Max-Age=${life}${expected.startsWith('https:')?'; Secure':''}`);
      if(url==='/api/recover'){
        need(!auth,'Sign out before using a recovery code.');
        const email=String(body.email||'').trim().toLowerCase();
        limit('recovery:'+email,6,600000);
        need(typeof body.password==='string'&&body.password.length>=10&&body.password.length<=160,'Use 10 to 160 characters for the new password.');
        const token=digest(String(body.code||'').trim());
        const target=query('SELECT id FROM households JOIN recovery ON fid=id WHERE email=? AND value=?').get(email,token);
        need(target,'Email or recovery code is invalid.');
        const salt=rand(),hash=await passwordHash(body.password,salt);
        db.exec('BEGIN IMMEDIATE');
        try{
          need(query('DELETE FROM recovery WHERE fid=? AND value=?').run(target.id,token).changes===1,'Code already used.');
          query('UPDATE households SET salt=?, hash=?, revision=revision+1 WHERE id=?').run(salt,hash,target.id);
          query('DELETE FROM sessions WHERE fid=? AND kid IS NULL').run(target.id);
          db.exec('COMMIT');
        }catch(err){db.exec('ROLLBACK');throw err}
        return reply({ok:true});
      }
      if(['/api/signup','/api/login','/api/children','/api/verify'].includes(url)){
        limit(req.socket.remoteAddress,60,600000);
        const email=String(body.email||'').trim().toLowerCase();
        if(url==='/api/signup'&&process.env.DONEFIRST_INVITE)need(process.env.DONEFIRST_INVITE===body.invite,'A valid testing invitation is required.');
        need(/^[^@\s]{1,90}@[^@\s]{1,90}\.[^@\s]{1,25}$/.test(email),'Enter a valid parent email.');
        limit('user'+email,20,600000);
        need(typeof body.password==='string'&&body.password.length>=10&&body.password.length<=160,'Use 10 to 160 characters for the password.');
        let row=query('SELECT id,email,salt,hash FROM households WHERE email=?').get(email);
        if(auth?.kid) need(row?.id===auth.fid&&url==='/api/verify','Use this family’s parent account to manage the device.');
        if(url==='/api/signup'){
          need(!row&&!auth,'Account unavailable. Try signing in.');
          const zone=String(body.zone),salt=rand();
          clock(zone,now);
          const fam={zone,kids:[Core.kid(body.name)]};
          const hash=await passwordHash(body.password,salt);
          row={id:makeId()};
          query('INSERT INTO households VALUES(?,?,?,?,?,1)').run(row.id,email,salt,hash,encode(row.id,fam));
        } else {
          const hash=await passwordHash(body.password,row?.salt||rand());
          need(row&&timingSafeEqual(hash,row.hash),'Check the parent email and password.');
        }
        const current=query('SELECT family,salt FROM households WHERE id=?').get(row.id);
        need(current&&(url==='/api/signup'||row.salt===current.salt),'Please sign in again.');
        const family=decode(row.id,current.family);
        if(url==='/api/verify') {
          need(auth?.fid===row.id&&query('SELECT token FROM sessions WHERE token=? AND expires>?').get(auth.token,time()));
          if(body.manage){
            need(!auth.kid,'Only a parent can manage this account.');
            if(body.manage==='code'){
              const code=randomBytes(20).toString('hex');
              query('INSERT OR REPLACE INTO recovery VALUES(?,?)').run(row.id,digest(code));
              return reply({code});
            }
            need(body.manage==='erase'&&body.confirm==='DELETE','Type DELETE to confirm.');
            need(!payments.busy(row.id)&&!family.paid?.checkout&&!family.paid?.jobs?.length,'Finish pending refunds and stop test billing before deleting the account.');
            const recipients=query('SELECT address FROM push JOIN sessions USING(device) WHERE fid=? AND kid IS NOT NULL').all(row.id).map(r=>r.address);
            db.exec('BEGIN IMMEDIATE');
            try{
              query('DELETE FROM sessions WHERE fid=?').run(row.id);
              query('DELETE FROM households WHERE id=?').run(row.id);
              db.exec('COMMIT');
            }catch(err){db.exec('ROLLBACK');throw err}
            setCookie('',0);notify(recipients);return reply({deleted:true});
          }
          if(body.release&&auth.kid){
            query('DELETE FROM sessions WHERE token=?').run(auth.token);bump(row.id);setCookie('',0);
          }
          return reply({ok:true});
        }
        if(url==='/api/children') return reply({kids:family.kids.map(({id,name})=>({id,name}))});
        const kid=body.kid||null;
        need(!kid||family.kids.some(k=>k.id===kid),'Choose a child.');
        const token=rand(),device=makeId(),name=clean(body.device||'Parent device',42);
        if(auth) query('DELETE FROM sessions WHERE token=?').run(auth.token);
        query('INSERT INTO sessions VALUES(?,?,?,?,?,?,?,?,?)').run(digest(token),row.id,kid,device,name,now+day*180,now,null,'');
        setCookie(token,180*86400);
        bump(row.id);
        return reply({ok:true});
      }
      if(!auth) return reply({error:'Please sign in again.'},401);
      const parent=!auth.kid,role=parent?'parent':'child',fid=auth.fid;
      const row=query('SELECT * FROM households WHERE id=?').get(fid);
      const fam=decode(row.id,row.family);
      const t=clock(fam.zone,now);
      const lastAlert=fam.alerts?.[0]?.id;
      if(roll(fam,t)) { save(fid,fam); row.revision++; notifyParents(fid,fam,lastAlert); }
      const who={role,kid:auth.kid,device:auth.device};
      const prior=fam.alerts?.[0]?.id;
      if(url==='/api/billing'&&parent&&!agent)return reply(await payments.bill(fid,body));
      if(url==='/api/notices'&&agent&&parent){
        const item=fam.alerts?.find(n=>!n.read);
        return reply(item?{id:item.id,type:item.type}:{});
      }
      if(url==='/api/register'&&parent){
        need(typeof body.push==='string'&&/^[0-9a-f]{32,256}$/.test(body.push));
        query('INSERT OR REPLACE INTO push(device,address) VALUES(?,?)').run(auth.device,body.push);
        return reply({});
      }
      if(now-auth.seen>30000) query('UPDATE sessions SET seen=? WHERE token=?').run(now,auth.token);
      if(url==='/api/logout'&&parent) {
        query('DELETE FROM sessions WHERE token=?').run(auth.token);setCookie('',0);bump(fid);return reply({});
      }
      if(url==='/api/revoke'&&parent){
        need(body.device!==auth.device,'Sign out from this device instead.');
        const target=query('SELECT address FROM push JOIN sessions USING(device) WHERE fid=? AND device=?').get(fid,body.device);
        if(target)notify([target.address]);
        query('DELETE FROM sessions WHERE device=? AND fid=?').run(body.device,fid);bump(fid);return reply({});
      }
      if(url==='/api/agent') {
        // A new credential replaces the previous policy reader for this installation.
        const secret=rand();
        query('UPDATE sessions SET agent=? WHERE token=?').run(digest(secret),auth.token);
        return reply({secret,device:auth.device});
      }
      if(url==='/api/policy'&&agent&&!parent){
        const k=fam.kids.find(k=>k.id===auth.kid);
        if(Array.isArray(body.catalog)){
          const apps=JSON.stringify(body.catalog.slice(0,500).filter(a=>typeof a?.pkg==='string'&&/^[a-zA-Z][\w]*(?:\.[\w]+)+$/.test(a.pkg)&&a.pkg.length<=150&&typeof a.name==='string'&&a.name.trim()).map(a=>({pkg:a.pkg,name:a.name.trim().slice(0,36),...(typeof a.category==='string'&&a.category?{category:a.category.slice(0,32)}:{})})));
          const rawCatalog=query('SELECT apps FROM catalogs WHERE device=?').get(auth.device)?.apps;
          const prev=rawCatalog?JSON.stringify(decode(auth.device,rawCatalog)):null;
          if(prev!==apps){
            Core.discover(fam,k,t,JSON.parse(apps),prev?JSON.parse(prev):null);
            query('INSERT OR REPLACE INTO catalogs(device,apps) VALUES(?,?)').run(auth.device,encode(auth.device,JSON.parse(apps)));
            save(fid,fam);notifyParents(fid,fam,prior);
          }
        }
        if(typeof body.push==='string'&&/^[0-9a-f]{32,256}$/.test(body.push)){
          query('INSERT OR REPLACE INTO push(device,address) VALUES(?,?)').run(auth.device,body.push);
        }
        if(body.date===t.date && (body.totals||body.hits||body.warnings)){
          const before=JSON.stringify([k.daily.byDevice,k.daily.hits,k.daily.warnings]);
          Core.apply(fam,who,{op:'usage',kid:k.id,date:t.date,totals:body.totals,hits:body.hits,warnings:body.warnings},t);
          if(before!==JSON.stringify([k.daily.byDevice,k.daily.hits,k.daily.warnings])) {
            save(fid,fam);
            if(body.hits?.length)notifyFamily(fid,k.id);
          }
        }
        if(body.status&&body.status!==auth.status){
          query('UPDATE sessions SET status=? WHERE token=?').run(clean(body.status,150),auth.token);bump(fid);
        }
        const rules=Core.view(k,t).entries.filter(e=>!e.rule.paused).map(e=>{
          const {id,targets,once,days,time,minutes}=e.rule;
          return {id,targets,once,days,time,minutes,done:e.done,locked:e.locked,early:e.early,hit:!!k.daily.hits[id]||e.minutes>=minutes};
        });
        return reply({date:t.date,zone:fam.zone,rules,apps:k.apps,skip:!!k.daily.skip,hold:k.hold!==false,
          numbers:body.calls&&rules.some(Core.comm)?k.numbers||[]:[]});
      }
      if(url==='/api/state'){
        if(body.rev===row.revision&&body.minute===t.date+t.time) return reply({same:true});
        const devices=parent?query('SELECT device,name,kid,seen,status,apps FROM sessions LEFT JOIN catalogs USING(device) WHERE fid=? AND expires>? ORDER BY seen DESC').all(fid,now).map(({apps,...d})=>({...d,catalog:apps?decode(d.device,apps):[]})):[];
        return reply({fundingMode:payments.mode,webhookConfigured:parent&&webhookConfigured,checkoutEnabled:parent&&stripe.enabled,refreshed:questions.asOf,who,rev:row.revision,email:parent?row.email:'',devices,t,family:scope(fam,role,auth.kid)});
      }
      if(url==='/api/act'){
        limit(auth.token,120,60000);
        need(body.op!=='usage','Only a device monitor can report usage.');
        payments.guard(fid,body);
        const result=Core.apply(fam,who,body,t,questions);
        payments.prepare(fam,body.op);
        need(JSON.stringify(fam).length<16000000,'Review existing photo submissions before uploading more.');
        save(fid,fam);
        notifyParents(fid,fam,prior);
        if(['save','remove','toggle','grade','review','addApp','settings','skip','decision'].includes(body.op))notifyFamily(fid,body.kid);
        return reply(result||{});
      }
      return reply({error:'Action unavailable.'},403);
    } catch(e){
      const msg=e.constructor===Error&&!e.code?e.message:'Check your details and try again.';
      reply({error:msg},400);
    }
  });
  server.reconcilePayments=payments.reconcile;
  server.on('close',()=>{clearInterval(billingTimer);clearInterval(updates);clearInterval(maintenance);db.close();});
  return server;
}
if(require.main===module) {
  const port=Number(process.env.PORT||4317);
  makeServer().listen(port,'127.0.0.1',()=>console.log('DoneFirst running at http://127.0.0.1:'+port));
}
module.exports=makeServer;
