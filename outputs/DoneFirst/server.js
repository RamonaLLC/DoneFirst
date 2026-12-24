'use strict';
// One origin serves the web client, family API, and the mobile control API.
const {createServer}=require('node:http');
const {isIP}=require('node:net');
const {DatabaseSync}=require('node:sqlite');
const {readFileSync}=require('node:fs');
const {join,isAbsolute}=require('node:path');
const {randomBytes,createHash,scrypt,timingSafeEqual}=require('node:crypto');
const {promisify}=require('node:util');
const Core=require('./core');
const questions=require('./questions');
const wake=require('./apns');
const storage=require('./storage');
const consent=require('./consent');
const privacy=require('./privacy');
const {legalPage}=require('./legal-page');
const {cleanJpeg}=require('./image-privacy');
const kidConsent=require('./kid-consent');
const {stateOptions}=require('./launch-market');
const derive=promisify(scrypt);
const {clock,roll,scope,need,clean,makeId}=Core;
const rand=()=>randomBytes(32).toString('hex');
const digest=s=>createHash('sha256').update(s).digest('hex');
const day=86400000;
async function passwordHash(password,salt) {
  return derive(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
}
function makeServer({dbFile=process.env.DAYKEY_DB||join(__dirname,'family.sqlite'),origin=process.env.ORIGIN||'',time=Date.now,dataKey=process.env.DONEFIRST_DATA_KEY,notify=wake,refreshData=true,usbBeta=false,wifiBeta=false,releaseMode=process.env.NODE_ENV==='production',policyNotice,termsNotice,kidProvider}={}) {
  if(origin)need(/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(origin)||/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin),'Use HTTPS or a loopback address.');
  if(process.env.NODE_ENV==='production'){
    releaseMode=true;
    need(!usbBeta&&!wifiBeta&&origin.startsWith('https://')&&!/\.(?:invalid|example|test)$/.test(new URL(origin).hostname)&&dataKey&&isAbsolute(dbFile)&&process.env.DONEFIRST_PRIVACY_APPROVED==='true'&&isAbsolute(process.env.DONEFIRST_PRIVACY_FILE||''),'Set a private persistent database, real HTTPS origin, data key and approved privacy notice before deployment.');
    policyNotice=readFileSync(process.env.DONEFIRST_PRIVACY_FILE,'utf8');
    need(process.env.DONEFIRST_TERMS_APPROVED==='true'&&isAbsolute(process.env.DONEFIRST_TERMS_FILE||''),'Provide the operator-approved terms before release.');
    termsNotice=readFileSync(process.env.DONEFIRST_TERMS_FILE,'utf8');
    need(termsNotice.trim().length>=100&&!/\[CONFIRM|\[REVIEW|\[APPROVED/i.test(termsNotice),'Approve the terms before release.');
    need(process.env.DONEFIRST_KID_HARD_DELETE_ENABLED==='true','Confirm provider hard deletion and approved product configuration before release.');
    kidProvider=kidConsent.makeProvider({apiKey:process.env.DONEFIRST_KID_API_KEY,mode:'live',permission:process.env.DONEFIRST_KID_PERMISSION});
  }
  if(releaseMode) need(typeof policyNotice==='string'&&policyNotice.trim().length>=100&&!/\[CONFIRM|\[REVIEW|\[APPROVED/i.test(policyNotice),'An operator-approved privacy notice is required for release mode.');
  // Loopback servers share the same browser cookie jar even on different ports.
  const sessionName=wifiBeta?'df_wifi':usbBeta?'df_usb':'dk';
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
  consent.init(db);kidConsent.init(db);
  const runProviderDeletions=kidConsent.deletionWorker(db,kidProvider);
  const consentCache=new Map();
  async function currentConsent(fid,childId){
    if(!consent.approved(db,fid,childId))return false;
    if(!kidProvider)return process.env.NODE_ENV!=='production'; // disposable release-mode tests only
    const row=query('SELECT method,receipt FROM child_consents WHERE fid=? AND child_id=?').get(fid,childId);
    if(row?.method!=='verified-service')return false;
    const now=time(),cached=consentCache.get(row.receipt);
    if(cached&&cached.until>now)return cached.ok;
    let ok=false;try{ok=await kidProvider.current(row.receipt)}catch{}
    consentCache.set(row.receipt,{ok,until:now+60000});
    return ok&&!!query('SELECT 1 FROM child_consents WHERE fid=? AND child_id=? AND receipt=? AND version=?').get(fid,childId,row.receipt,consent.NOTICE_VERSION);
  }
  async function verifyEnrollment(row){
    if(kidProvider)need(row.method==='verified-service'&&await kidProvider.current(row.receipt),'Current managed parent consent is required.');
  }
  try{if(releaseMode)consent.checkFamilies(db,decode);verify(db)}catch(err){db.close();clearInterval(updates);throw err;}
  const notifyFamily=(id,kid)=>notify(query('SELECT address FROM push JOIN sessions USING(device) WHERE fid=? AND kid=? AND expires>?').all(id,kid,time()).map(p=>p.address));
  const notifyParents=(id,fam,prev)=>{
    const types=new Set();
    for(const event of fam.alerts||[]){
      if(event.id===prev)break;
      types.add(event.type);
    }
    if(!types.size)return;
    const recipients=query('SELECT address FROM push JOIN sessions USING(device) WHERE fid=? AND kid IS NULL AND expires>?').all(id,time()).map(p=>p.address);
    for(const type of types)notify(recipients,type);
  };
  const frontend=readFileSync(join(__dirname,'index.html'),'utf8').replace('</head>',
    '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><link rel="manifest" href="/app.webmanifest"><link rel="apple-touch-icon" href="/icon-180.png"><link rel="icon" href="/icon-192.png"></head>');
  const save=(id,f)=>query('UPDATE households SET family=?, revision=revision+1 WHERE id=?').run(encode(id,f),id);
  const bump=id=>query('UPDATE households SET revision=revision+1 WHERE id=?').run(id);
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
      const t=clock(fam.zone,time());
      const retained=releaseMode&&privacy.retain(fam,t);
      if(roll(fam,t)||retained) {save(row.id,fam);notifyParents(row.id,fam,prior);}
    }
    if(releaseMode){for(const c of query('SELECT method,receipt FROM parent_consent_codes WHERE expires_at<=?').all(time()))kidConsent.queueErase(db,c,time());query('DELETE FROM parent_consent_codes WHERE expires_at<=?').run(time());query('DELETE FROM provider_consent_flows WHERE expiry<=?').run(time());for(const [id,c] of consentCache)if(c.until<time())consentCache.delete(id);void runProviderDeletions();}
  },60000);
  maintenance.unref();
  const server=createServer(async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; manifest-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    function reply(body,status=200){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body));}
    const url=req.url;
    if(origin.startsWith('https:')&&(!wifiBeta||req.socket.encrypted))res.setHeader('Strict-Transport-Security','max-age=31536000');
    if(req.method==='GET'&&url==='/healthz')return reply({status:'ok',service:'DoneFirst'});
    if(releaseMode&&req.method==='GET'&&url==='/preview')return reply({error:'Sample preview is not available on the production service.'},404);
    if(req.method==='GET'&&url==='/terms'){
      res.writeHead(termsNotice?200:503,{'Content-Type':'text/html; charset=utf-8'});
      return res.end(legalPage('Terms of use',termsNotice||'The production terms have not been approved for this test build.'));
    }
    if(req.method==='GET'&&url==='/privacy'){
      res.writeHead(releaseMode?200:503,{'Content-Type':'text/html; charset=utf-8'});
      return res.end(legalPage('Privacy notice',releaseMode?policyNotice:'DoneFirst is a private test build. The public privacy notice has not been approved for this environment. Do not enter real child data.'));
    }
    if(req.method==='GET'&&url==='/parent-consent'){
      if(releaseMode&&kidProvider){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(readFileSync(join(__dirname,'parent-consent.html'),'utf8').replace('<!--US_STATE_OPTIONS-->',stateOptions));}
      res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});
      return res.end('DoneFirst — parent consent and privacy\n\nRevenant Services Inc · revenantservicesinc@gmail.com\n\nOnly a parent/legal guardian may enroll a child aged 4–17. Before creating a child profile, the operator must provide the direct notice and verify the parent’s consent. Contact the privacy address to request the enrollment process; do not send child photos, passwords, identity documents or private child details by ordinary email. Use the secure process the operator provides.\n\nEach child requires a one-use verified consent code. Parents can review their child’s data, remove a child profile or delete the entire family in settings. Contact the operator to withdraw consent or ask privacy questions.\n\nPrivacy notice: /privacy\nAccount deletion: /delete-account');
    }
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
      return res.end(releaseMode?frontend.replace('<body>','<body data-release="true">'):process.env.DONEFIRST_INVITE?frontend.replace('<body>','<body data-invite="required">'):frontend);
    }
    if(req.method!=='POST'||!url.startsWith('/api/')) return reply({error:'Not found.'},404);
    try {
      const expected=wifiBeta?(req.socket.encrypted?origin:'http://127.0.0.1:4325'):usbBeta?(req.socket.encrypted?'https://127.0.0.1:4322':'http://127.0.0.1:4321'):origin||('http://'+req.headers.host);
      if(usbBeta||wifiBeta)need(req.headers.host===new URL(expected).host,'Unexpected host.');
      if(!origin)need(/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host),'Invalid local host.');
      need(!req.headers.origin||req.headers.origin===expected,'Unexpected request origin.');
      if(releaseMode)need(req.headers.host===new URL(expected).host,'Unexpected release host.');
      need(req.headers['content-type']?.split(';')[0]==='application/json','JSON required.');
      let bytes=0,chunks=[];
      for await(const chunk of req){bytes+=chunk.length; need(bytes<=520000,'Photo is too large.');chunks.push(chunk);}
      const body=JSON.parse(Buffer.concat(chunks).toString());
      const now=time();
      // Production is bound to localhost behind the controlled HTTPS proxy.
      // Use the last sanitized forwarded client IP only from that proxy; never
      // trust arbitrary forwarding headers in direct network connections.
      const remote=req.socket.remoteAddress||'';
      const forwarded=String(req.headers['x-forwarded-for']||'').split(',').at(-1).trim();
      const clientIp=releaseMode&&['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remote)&&isIP(forwarded)?forwarded:remote;
      const value=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(sessionName+'='));
      const cookie=value?.slice(sessionName.length+1).match(/^[a-f0-9]{64}$/)?.[0]||'';
      const agent=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
      if(agent) need(['/api/policy','/api/notices'].includes(url),'Device credentials are limited to policy sync.');
      if(releaseMode&&url==='/api/consent-start'){
        limit('consent:'+clientIp,10,600000);limit('consent-email:'+String(body.email||'').trim().toLowerCase(),3,600000);
        return reply(await kidConsent.begin(db,kidProvider,body,now));
      }
      if(releaseMode&&url==='/api/consent-status'){
        limit('consent-status:'+clientIp,120,600000);
        return reply(await kidConsent.finish(db,kidProvider,body.ticket,now));
      }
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
        limit(clientIp,60,600000);
        const email=String(body.email||'').trim().toLowerCase();
        if(!releaseMode&&url==='/api/signup'&&process.env.DONEFIRST_INVITE)need(process.env.DONEFIRST_INVITE===body.invite,'A valid testing invitation is required.');
        need(/^[^@\s]{1,90}@[^@\s]{1,90}\.[^@\s]{1,25}$/.test(email),'Enter a valid parent email.');
        limit('user'+email,20,600000);
        need(typeof body.password==='string'&&body.password.length>=10&&body.password.length<=160,'Use 10 to 160 characters for the password.');
        let row=query('SELECT id,email,salt,hash FROM households WHERE email=?').get(email);
        if(auth?.kid) need(row?.id===auth.fid&&url==='/api/verify','Use this family’s parent account to manage the device.');
        if(url==='/api/signup'){
          need(!row&&!auth,'Account unavailable. Try signing in.');
          const zone=String(body.zone),salt=rand();
          clock(zone,now);
          if(releaseMode)need(body.guardian==='yes','Confirm you are the verified parent or guardian.');
          const authorization=releaseMode?consent.lookup(db,body.consentCode,email,'signup',now):null;
          if(authorization)await verifyEnrollment(authorization);
          const child=Core.kid(releaseMode?'Child':body.name);
          if(authorization)child.age=authorization.age;
          const fam={zone,kids:[child]};
          const hash=await passwordHash(body.password,salt);
          row={id:makeId()};
          db.exec('BEGIN IMMEDIATE');
          try{
            query('INSERT INTO households VALUES(?,?,?,?,?,1)').run(row.id,email,salt,hash,encode(row.id,fam));
            if(authorization)consent.consume(db,authorization,row.id,child.id,time());
            db.exec('COMMIT');
          }catch(err){db.exec('ROLLBACK');throw err;}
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
            if(body.manage==='eraseChild'){
              need(body.confirm==='DELETE'&&family.kids.some(k=>k.id===body.childId),'Choose a child and type DELETE to confirm.');
              const childId=body.childId;
              const recipients=query('SELECT address FROM push JOIN sessions USING(device) WHERE fid=? AND kid=?').all(row.id,childId).map(r=>r.address);
              db.exec('BEGIN IMMEDIATE');
              try{
                roll(family,clock(family.zone,now));
                privacy.removeChild(family,childId,makeId);
                query('DELETE FROM sessions WHERE fid=? AND kid=?').run(row.id,childId);
                kidConsent.queueErase(db,query('SELECT method,receipt FROM child_consents WHERE fid=? AND child_id=?').get(row.id,childId),now);
                query('DELETE FROM child_consents WHERE fid=? AND child_id=?').run(row.id,childId);
                save(row.id,family);db.exec('COMMIT');
              }catch(err){db.exec('ROLLBACK');throw err;}
              notify(recipients);void runProviderDeletions();return reply({childDeleted:true,providerDeletionQueued:!!kidProvider});
            }
            need(body.manage==='erase'&&body.confirm==='DELETE','Type DELETE to confirm.');
            const recipients=query('SELECT address FROM push JOIN sessions USING(device) WHERE fid=? AND kid IS NOT NULL').all(row.id).map(r=>r.address);
            db.exec('BEGIN IMMEDIATE');
            try{
              query('DELETE FROM sessions WHERE fid=?').run(row.id);
              for(const c of query('SELECT method,receipt FROM child_consents WHERE fid=?').all(row.id))kidConsent.queueErase(db,c,now);
              for(const c of query('SELECT method,receipt FROM parent_consent_codes WHERE email=?').all(email))kidConsent.queueErase(db,c,now);
              query('DELETE FROM provider_consent_flows WHERE email=?').run(email);
              query('DELETE FROM parent_consent_codes WHERE email=?').run(email);
              query('DELETE FROM households WHERE id=?').run(row.id);
              db.exec('COMMIT');
            }catch(err){db.exec('ROLLBACK');throw err}
            setCookie('',0);notify(recipients);void runProviderDeletions();return reply({deleted:true,providerDeletionQueued:!!kidProvider});
          }
          if(body.enableControls&&auth.kid){
            if(releaseMode)need(await currentConsent(row.id,auth.kid),'Current verified parent consent is required.');
            query('INSERT OR REPLACE INTO device_control_consents VALUES(?,?)').run(auth.device,now);
          }
          if(body.release&&auth.kid){
            query('DELETE FROM sessions WHERE token=?').run(auth.token);bump(row.id);setCookie('',0);
          }
          return reply({ok:true});
        }
        if(url==='/api/children'){
          const kids=[];for(const k of family.kids)if(!releaseMode||await currentConsent(row.id,k.id))kids.push({id:k.id,name:k.name});
          return reply({kids});
        }
        const kid=body.kid||null;
        need(!kid||family.kids.some(k=>k.id===kid&&(!releaseMode||k.age<=17))&&(!releaseMode||await currentConsent(row.id,kid)),'Choose a child with current verified parent consent.');
        need(query('SELECT id FROM households WHERE id=?').get(row.id),'Account no longer available.');
        if(kid&&releaseMode)need(consent.approved(db,row.id,kid),'Child consent no longer available.');
        const token=rand(),device=makeId(),name=clean(body.device||'Parent device',42);
        if(auth) query('DELETE FROM sessions WHERE token=?').run(auth.token);
        query('INSERT INTO sessions VALUES(?,?,?,?,?,?,?,?,?)').run(digest(token),row.id,kid,device,name,now+day*180,now,null,'');
        setCookie(token,180*86400);
        bump(row.id);
        return reply({ok:true});
      }
      if(!auth) return reply({error:'Please sign in again.'},401);
      const parent=!auth.kid,role=parent?'parent':'child',fid=auth.fid;
      if(!parent&&releaseMode&&!await currentConsent(fid,auth.kid))return reply({error:'Child profile was removed or consent is no longer current.'},401);
      // Provider checks are asynchronous. Revalidate the session and load the
      // family afterwards so a concurrent unlink/deletion cannot resurrect data.
      if(!query('SELECT token FROM sessions WHERE token=? AND expires>?').get(auth.token,time()))return reply({error:'Please sign in again.'},401);
      const row=query('SELECT * FROM households WHERE id=?').get(fid);
      if(!row)return reply({error:'Please sign in again.'},401);
      const fam=decode(row.id,row.family);
      if(!parent&&releaseMode&&!fam.kids.some(k=>k.id===auth.kid&&k.age<=17))return reply({error:'Child profile is no longer eligible.'},401);
      const t=clock(fam.zone,now);
      const lastAlert=fam.alerts?.[0]?.id;
      const retained=releaseMode&&privacy.retain(fam,t);
      if(roll(fam,t)||retained) { save(fid,fam); row.revision++; notifyParents(fid,fam,lastAlert); }
      const who={role,kid:auth.kid,device:auth.device};
      const prior=fam.alerts?.[0]?.id;
      if(url==='/api/notices'&&agent&&parent){
        const unread=(fam.alerts||[]).filter(n=>!n.read).map(({id,type})=>({id,type}));
        // Only identifiers and kinds leave the parent session. Older clients use the first two fields.
        return reply(unread.length?{...unread[0],items:unread}:{});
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
        if(releaseMode&&(!query('SELECT 1 FROM device_control_consents WHERE device=?').get(auth.device)||body.visible!==true))return reply({error:'Parent-approved, visibly disclosed device controls are required.'},403);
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
          const permitted=releaseMode?new Set(Core.view(k,t).entries.filter(e=>!e.rule.paused&&e.rule.minutes>0).flatMap(e=>e.ids)):null;
          const totals=permitted?Object.fromEntries(Object.entries(body.totals||{}).filter(([id])=>permitted.has(id))):body.totals;
          Core.apply(fam,who,{op:'usage',kid:k.id,date:t.date,totals,hits:body.hits,warnings:body.warnings},t);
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
          const local=e.ids.reduce((sum,app)=>sum+(k.daily.byDevice[who.device]?.[app]||0),0);
          return {id,targets,once,days,time,minutes:e.limit,interval:minutes,round:e.round,slot:e.key,
            otherMinutes:Math.max(0,e.minutes-local),warnAt:e.warnAt,photoHold:e.photoHold,
            requiresPhoto:e.tasks.some(x=>x.photoRequired&&x.state!=='done'),
            done:e.done,locked:e.locked,early:e.early,hit:e.reached};
        });
        return reply({date:t.date,zone:fam.zone,rules,apps:k.apps,skip:!!k.daily.skip,hold:k.hold!==false,
          numbers:body.calls&&rules.some(Core.comm)?k.numbers||[]:[]});
      }
      if(url==='/api/state'){
        if(body.rev===row.revision&&body.minute===t.date+t.time) return reply({same:true});
        const devices=parent?query('SELECT device,name,kid,seen,status,apps FROM sessions LEFT JOIN catalogs USING(device) WHERE fid=? AND expires>? ORDER BY seen DESC').all(fid,now).map(({apps,...d})=>({...d,catalog:apps?decode(d.device,apps):[]})):[];
        return reply({refreshed:questions.asOf,who,rev:row.revision,email:parent?row.email:'',devices,t,family:scope(fam,role,auth.kid)});
      }
      if(url==='/api/act'){
        limit(auth.token,120,60000);
        need(body.op!=='usage','Only a device monitor can report usage.');
        if(releaseMode&&['submit','choreSubmit','portrait'].includes(body.op)&&body.photo!=='')body.photo=cleanJpeg(body.photo,body.op==='portrait'?256:900);
        if(releaseMode&&body.op==='settings'){
          need(parent&&Number.isInteger(body.age)&&body.age>=4&&body.age<=17,'Child profiles support ages 4–17 only. Remove adult profiles.');
          need(body.age===consent.approvedAge(db,fid,body.kid),'Changing the verified child age requires new parental consent. Contact DoneFirst support.');
        }
        if(releaseMode&&parent&&body.op!=='addKid'){
          // With withdrawn consent parents can still view and erase their child's
          // existing data, review submitted work, undo rules and release access.
          // No new assignments, profile data or restrictions for that child.
          const limited=['read','review','choreReview','remove','choreCancel','choreRemovePlan'].includes(body.op)||
            body.op==='portrait'&&body.photo===''||body.op==='skip'&&body.on===true;
          const targets=body.op==='chorePlan'?(Array.isArray(body.plan?.items)?
            [...new Set(body.plan.items.flatMap(i=>Array.isArray(i?.kids)?i.kids:[]))]:[]):[body.kid];
          if(!limited){
            for(const id of targets)need(fam.kids.some(k=>k.id===id)&&await currentConsent(fid,id),'Current verified parent consent is required for every affected child. You can still review or delete existing data.');
            // Re-check after asynchronous provider lookups, preventing stale
            // saves from restoring a concurrently removed sibling/receipt.
            need(query('SELECT token FROM sessions WHERE token=? AND expires>?').get(auth.token,time())&&query('SELECT revision FROM households WHERE id=?').get(fid)?.revision===row.revision,'Family changed. Refresh and try again.');
          }
        }
        const authorization=releaseMode&&body.op==='addKid'?(need(parent&&body.guardian==='yes','Only the verified parent or guardian can enroll a child.'),consent.lookup(db,body.consentCode,row.email,'add-child',now)):null;
        if(authorization){await verifyEnrollment(authorization);need(query('SELECT token FROM sessions WHERE token=? AND expires>?').get(auth.token,time())&&query('SELECT revision FROM households WHERE id=?').get(fid)?.revision===row.revision,'Family changed. Refresh and try again.');body.name='Child';}
        const result=Core.apply(fam,who,body,t,questions);
        if(authorization)fam.kids.find(k=>k.id===result.kid).age=authorization.age;
        need(JSON.stringify(fam).length<16000000,'Review existing photo submissions before uploading more.');
        if(authorization){
          db.exec('BEGIN IMMEDIATE');
          try{consent.consume(db,authorization,fid,result.kid,time());save(fid,fam);db.exec('COMMIT');}
          catch(err){db.exec('ROLLBACK');throw err;}
        }else save(fid,fam);
        notifyParents(fid,fam,prior);
        if(['save','remove','toggle','grade','submit','complete','returnCompletion','review','addApp','settings','skip','decision'].includes(body.op))notifyFamily(fid,body.kid);
        return reply(result||{});
      }
      return reply({error:'Action unavailable.'},403);
    } catch(e){
      const msg=e.constructor===Error&&!e.code?e.message:'Check your details and try again.';
      reply({error:msg},400);
    }
  });
  server.on('close',()=>{clearInterval(updates);clearInterval(maintenance);db.close();});
  return server;
}
if(require.main===module) {
  const port=Number(process.env.PORT||4317);
  makeServer().listen(port,'127.0.0.1',()=>console.log('DoneFirst running at http://127.0.0.1:'+port));
}
module.exports=makeServer;
