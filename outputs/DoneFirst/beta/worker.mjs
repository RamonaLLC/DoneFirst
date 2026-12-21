// Builds with the same Core, Ledger and lesson engine as the Windows server.
// Sites signs in the tester. A separate DoneFirst credential controls device roles.
const utf8=new TextEncoder(),dayMs=86400000;
const hex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',utf8.encode(s)));
async function derive(password,salt){
 const key=await crypto.subtle.importKey('raw',utf8.encode(password),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:utf8.encode(salt),iterations:100000},key,256));
}
function equal(a,b){
 if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;
 let e=0;for(let i=0;i<a.length;i++)e|=a.charCodeAt(i)^b.charCodeAt(i);
 return e===0;
}
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Permissions-Policy':'geolocation=(), microphone=()'};
function json(data,status=200){return Response.json(data,{status,headers})}
const error=(msg,code=400)=>json({error:msg},code);
const expire=()=>error('Please sign in again.',401);
function guard(condition,message){if(!condition)throw new Error(message)}
const tryAgain=()=>error('Changes are still syncing. Check your connection and try again.',503);
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function prune(d,now){d.devices=d.devices.filter(device=>device.expires>now)}
function sampleApps(k){
 k.apps=[['Video player','play'],['Puzzle game','game'],['Web browser','browser']].map(([name,style])=>({id:Core.makeId(),name,style}));
}
async function operate(d,route,data,token,now){
 const save=(out={})=>({save:true,out});
 if(d)prune(d,now);
 const auth=d?.devices.find(s=>equal(token,s.hash));
 const parent=auth&&!auth.kid;
 if(['signup','login','children','verify','recover'].includes(route)){
   const address=String(data.email||'').trim().toLowerCase();
   guard(/^[^@\s]{1,90}@[^@\s]{1,90}\.[^@\s]{1,25}$/.test(address),'Enter a valid test email.');
   guard(typeof data.password==='string'&&data.password.length>=10&&data.password.length<=160,'Use 10 to 160 characters for the password.');
   if(route==='signup'){
     guard(!d,'This private beta already has a family. Sign in with its parent account.');
     const zone=String(data.zone||'UTC');Core.clock(zone,now);
     const k=Core.kid(data.name);sampleApps(k);
     const salt=random();
     d={address,salt,password:await derive(data.password,salt),devices:[],rev:0,family:{zone,kids:[k]}};
     Core.roll(d.family,Core.clock(zone,now));
   }else{
     if(route==='verify'&&!auth)return {response:expire()};
     guard(d,'Create your test family on the first device before signing in.');
     guard(!auth?.kid||route==='verify','Unlink this child device first.');
     const failed=()=>{d.failures=(d.failures||[])+1;if(d.failures>=6){d.until=now+300000;d.failures=0}
       return {save:true,response:error('Check your DoneFirst parent email and password or recovery code.')}};
     guard(!(d.until>now),'Try again in five minutes.');
     if(route==='recover'){
       guard(!auth,'Sign out before using account recovery.');
       if(d.address!==address||!d.recovery||!equal(await digest(String(data.code||'').trim()),d.recovery))return failed();
       d.salt=random();d.password=await derive(data.password,d.salt);
       delete d.recovery;d.failures=0;d.devices=d.devices.filter(s=>s.kid);
       return save({ok:true});
     }
     const attempt=await derive(data.password,d.salt);
     if(d.address!==address||!equal(attempt,d.password))return failed();
     d.failures=0;
     if(route==='children')return {out:{kids:d.family.kids.map(({id,name})=>({id,name}))}};
     if(route==='verify'){
       if(data.manage){
         guard(parent,'Only the parent can manage the family.');
         if(data.manage==='code'){
           const code=random().slice(0,40);d.recovery=await digest(code);return save({code});
         }
         guard(data.manage==='erase'&&data.confirm==='DELETE','Type DELETE to confirm.');
         return {save:true,replacement:null,out:{deleted:true}};
       }
       if(data.release&&auth.kid){d.devices=d.devices.filter(s=>s!==auth);return save({ok:true})}
       return {out:{ok:true}};
     }
   }
   const kid=data.kid||null;
   guard(!kid||d.family.kids.some(k=>k.id===kid),'Choose a child in this family.');
   d.devices=d.devices.filter(s=>s!==auth);
   guard(d.devices.length<32,'Unlink an old device in Family Management first.');
   const secret=random();
   d.devices.push({device:Core.makeId(),name:Core.clean(data.device||'Test phone',42),hash:await digest(secret),kid,expires:now+dayMs*14,seen:now});
   return {save:true,replacement:d,out:{ok:true,deviceSession:secret}};
 }
 if(!auth)return {response:expire()};
 const who={role:parent?'parent':'child',kid:auth.kid,device:auth.device};
 const f=d.family,t=Core.clock(f.zone,now);
 const changed=Core.roll(f,t);
 if(route==='state'){
   if(!changed&&data.rev===d.rev&&data.minute===t.date+t.time)return {out:{same:true}};
   const devices=parent?d.devices.map(({name,kid,device,seen})=>({device,kid,name,seen,catalog:[]})):[];
   return {save:changed,out:{rev:d.rev+Number(changed),who,t,email:parent?d.address:'',devices,family:Core.scope(f,who.role,auth.kid),
      refreshed:questions.asOf,checkoutEnabled:false,fundingMode:'practice'}};
 }
 auth.seen=now;
 if(route==='logout'&&parent){d.devices=d.devices.filter(s=>s!==auth);return save()}
 if(route==='revoke'&&parent){
   guard(data.device!==auth.device,'Sign out on this device instead.');
   d.devices=d.devices.filter(s=>s.device!==data.device);return save();
 }
 if(route==='act'){
   guard(data.op!=='usage','Use the beta time controls.');
   if(data.op==='betaMinutes'||data.op==='betaInstall'){
     const k=f.kids.find(p=>p.id===data.kid);
     guard(k&&(parent||auth.kid===k.id)&&data.date===t.date,'Refresh your test device.');
     if(data.op==='betaInstall'){
       guard(parent,'Only a parent can simulate an installation.');
       const item=samples.find(e=>!k.apps.some(x=>x.pkg===e.pkg));
       guard(item,'All sample apps are installed.');Core.discover(f,k,t,[item],[]);
     }else{
       const app=Core.view(k,t).apps.find(a=>a.id===data.app);
       guard(app&&!app.locked&&k.apps.some(a=>a.id===data.app)&&[1,5,15,30,60,600].includes(data.minutes),'Choose an open app and a test interval.');
       const n=Math.min(1440,(k.daily.byDevice[who.device]?.[app.id]||0)+data.minutes);
       Core.apply(f,{...who,kid:k.id,role:'child'},{op:'usage',kid:k.id,date:t.date,totals:{[app.id]:n}},t);
     }
     return save();
   }
   const out=Core.apply(f,who,data,t,questions)||{};
   if(data.op==='addKid'&&parent)sampleApps(f.kids.find(k=>k.id===out.kid));
   return save(out);
 }
 return {response:error('This feature is unavailable in the phone browser beta.',403)};
}
async function api(request,env,route,identity){
 if(!env.BUCKET)return tryAgain();
 const origin=new URL(request.url).origin;
 if(request.headers.get('origin')!==origin||request.headers.get('content-type')?.split(';')[0]!=='application/json')return error('Use the private DoneFirst site.',403);
 if(Number(request.headers.get('content-length'))>550000)return error('Choose a smaller photo.',413);
 const raw=await request.text();
 if(raw.length>550000)return error('Choose a smaller photo.',413);
 let data;
 try{data=JSON.parse(raw)}catch{return error('Invalid request.')}
 if(!data||Array.isArray(data)||typeof data!=='object')return error('Invalid request.');
 const secret=request.headers.get('X-DoneFirst-Device')||'';
 const token=/^[0-9a-f]{64}$/.test(secret)?await digest(secret):'';
 const key='beta/v1/'+await digest(identity);
 for(let attempt=0;attempt<5;attempt++){
    const record=await env.BUCKET.get(key);
    let d=record?await record.json():null;
    if(route==='state'&&!d)return json({error:'Create your test family.',first:true},401);
    let result;
    try{result=await operate(d,route,data,token,Date.now())}
    catch(e){return error(e.constructor===Error?e.message:'Review your entries and try again.')}
    if(result.save){
      if('replacement' in result)d=result.replacement;
      if(d)d.rev++;
      const body=JSON.stringify(d);
      if(utf8.encode(body).byteLength>8000000)return error('Review pending photos or remove older profile photos before continuing.');
      // Compare the previous object version so concurrent phone updates cannot overwrite each other.
      const onlyIf=record?{etagMatches:record.etag}:new Headers({'If-None-Match':'*'});
      try{
        const saved=await env.BUCKET.put(key,body,{onlyIf,httpMetadata:{contentType:'application/json'}});
        if(!saved){await pause(120+attempt*210);continue}
      }catch(err){
        if(/429|too many requests|rate limit/i.test(err.message||'')){await pause(1120+100*attempt);continue}
        throw err;
      }
    }
    return result.response||json(result.out);
 }
 return tryAgain();
}
// Same-site, owner-private diagnostic. No caller-supplied paths, records or family data.
async function connectionCheck(request,env) {
 if(!env.BUCKET)return tryAgain();
 if(request.headers.get('origin')!==new URL(request.url).origin||
    request.headers.get('X-DoneFirst-Check')!=='storage')return error('Open the private beta to check the connection.',403);
 const key='checks/'+random(),probe=await derive(random(),random());
 const first=await env.BUCKET.put(key,probe,{onlyIf:new Headers({'If-None-Match':'*'})});
 if(!first)return tryAgain();
 try{
   const read=await env.BUCKET.get(key);
   if(!read||await read.text()!==probe)return tryAgain();
   const marker=random();
   for(let i=0;i<3;i++){
     try{
       const updated=await env.BUCKET.put(key,marker,{onlyIf:{etagMatches:read.etag}});
       if(!updated||await (await env.BUCKET.get(key)).text()!==marker)return tryAgain();
       break;
     }catch(e){
       if(i===2||!/429|too many requests|rate limit/i.test(e.message||''))throw e;
       await pause(1150);
     }
   }
 }finally{await env.BUCKET.delete(key)}
 return json({storage:'verified',payments:'practice'});
}
export default {async fetch(request,env){
 try{
   const path=new URL(request.url).pathname,identity=request.headers.get('oai-authenticated-user-id');
   if(path==='/beta-status'&&request.method==='POST')return await connectionCheck(request,env);
   if(path==='/beta-status'&&request.method==='GET'){
     if(!env.BUCKET)return tryAgain();
     await env.BUCKET.head('beta/readiness');
     return json({beta:'connected',payments:'practice',storage:'ready'});
   }
   if(!identity)return error('Open this private beta with the owner’s ChatGPT account.',403);
   if(request.method==='POST'&&/^\/api\/[a-z]+$/.test(path))return await api(request,env,path.slice(5),identity);
   if(request.method!=='GET'&&request.method!=='HEAD')return error('Method unavailable.',405);
   const reply=(body,type,extra={})=>new Response(request.method==='HEAD'?null:body,{headers:{...headers,'Content-Type':type,...extra}});
   if(['/','/index.html','/delete-account'].includes(path))return reply(html,'text/html; charset=utf-8',{'Content-Security-Policy':policy});
   if(path==='/app.webmanifest')return reply(JSON.stringify(manifest),'application/manifest+json');
   if(Object.hasOwn(icons,path))return reply(Uint8Array.from(atob(icons[path]),c=>c.charCodeAt(0)),'image/png');
   return error('Page unavailable.',404);
 }catch{return tryAgain()}
}};
