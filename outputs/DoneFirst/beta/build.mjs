// Build the hosted phone beta from only the shared client and rule engine.
// Run in the hosted project with the shared folder populated, or from the source beta folder.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const here=path.dirname(fileURLToPath(import.meta.url));
const base=fs.existsSync(path.join(here,'shared'))?path.join(here,'shared'):path.resolve(here,'..');
const read=p=>fs.readFileSync(path.join(base,p),'utf8').replaceAll('\r','');
let source=read('index.html');
function change(a,b){
 const next=source.replace(a,()=>b);
 if(next===source)throw new Error('Missing beta adapter target '+String(a).slice(0,50));
 source=next;
}
change('</head>',`<link rel="manifest" href="/app.webmanifest"><link rel="apple-touch-icon" href="/icon-180.png"><link rel="icon" href="/icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="DoneFirst">
<style>
html{scroll-padding-top:75px}.auth{padding-block:clamp(12px,4vh,32px)}.authcard>.hero{min-height:122px}
.betaBar{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin:0 0 14px}
.betaTag{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:750;color:#096650;background:#e2f4ec;padding:7px 12px;border-radius:20px}
.betaTag:before{content:'';width:7px;height:7px;background:#088564;border-radius:9px}
.betaIntro{font-size:14px;line-height:1.45;color:#46605b;margin:0}
.betaHelp p{margin:0;font-size:15px;line-height:1.55}.betaHelp h3{font-size:16px}
.betaHelp summary{color:#096650;font-size:15px;cursor:pointer;font-weight:700}.betaHelp img{display:block;margin:8px auto;max-width:100%;height:auto;border-radius:9px}.betaHelp details{padding-top:5px}
@media(max-width:700px){input:not([type=range]),select,textarea{font-size:16px!important}.authcard .pad{padding:20px}.authcard>.hero{min-height:100px}.betaBar{margin-bottom:10px}}
</style></head>`);
change('async function api(route,data={}){',`const betaStorage='donefirst.linked-device.v1';
function betaHelp(){
 sheet('betaHelp','Try it on two phones',\`<div class="gap betaHelp">
 <div class="inset gap"><h3>1. Link the second phone</h3><p>Open this same private link on your other phone with the same ChatGPT account. Choose Child device and enter your test parent login. Choose a child, then tap Link device.</p>
 <details><summary>Show QR code for the other phone</summary><img src="/link.png" width="245" height="245" alt="Scan to open the DoneFirst private beta"><p>Sign in to ChatGPT on both phones using the site owner’s account. The QR code contains only the site address.</p></details></div>
 <div class="inset gap"><h3>2. Assign a task</h3><p>In App Access, choose Puzzle game, then Assign a test or chore now. Tap Assign rule. Open App Access on the child phone and look under Today’s tasks. Use a sample image for photo approval.</p></div>
 <div class="inset gap"><h3>3. Try a time limit</h3><p>For Video player, set Starts to After usage and enter 1 hour. Open its details and add 30 minutes of test usage. Complete the task early or add 30 more minutes to see the block.</p></div>
 <p>Use New apps to simulate an install. In Family Management, choose a child to set practice payouts. In Paid Chores, choose a cutoff for each chore. Remove chore lets you cancel assignments. This web beta syncs while open. It cannot monitor or block other apps, calls or texts.</p><p>Use test details only. Try Chrome on Android. Keep both devices in your control while signed in to ChatGPT.</p>
 <div class="inset gap">\${btn('betaCheck','Check connection','RefreshCw','secondary')}<p role="status" id="betaConnection">Checks private storage with a temporary record. Your family data stays unchanged.</p></div>
 \${btn('close','Got it','Check')}</div>\`);
}
async function betaCheck(){
 const status=$('#betaConnection');
 if(!status)return;
 status.textContent='Checking the private connection…';
 try{
   const r=await fetch('/beta-status',{method:'POST',headers:{'X-DoneFirst-Check':'storage'},signal:AbortSignal.timeout(18000)});
   if(!r.ok||(await r.json()).storage!=='verified')throw Error();
   status.textContent='Connected. DoneFirst saved, read, updated and removed a test record.';
 }catch{status.textContent='Connection check failed. Reopen the private link in your signed-in browser and try again.'}
}
async function api(route,data={}){`);
change("const res=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});",`const deviceKey=localStorage.getItem(betaStorage)||'';
  const res=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-DoneFirst-Device':deviceKey},body:JSON.stringify(data),signal:AbortSignal.timeout(18000)});
  if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Reopen the private beta link to refresh your sign-in.');`);
change('const result=await res.json();',`const result=await res.json();
  if(result.deviceSession){localStorage.setItem(betaStorage,result.deviceSession);delete result.deviceSession}
  if((res.status===401||result.deleted||res.ok&&(route==='logout'||route==='verify'&&data.release))&&localStorage.getItem(betaStorage)===deviceKey)localStorage.removeItem(betaStorage);`);
change("if(res.status===401)clearSession();",`if(res.status===401){clearSession();if(result.first)login('signup')}`);
change("if(!$('#login'))login()",`if(!$('#login')){login();notify('Open the private link in your signed-in browser to connect.')}`);
change("switch(op){\n  case 'profile':","switch(op){\n  case 'betaHelp':return betaHelp();\n  case 'betaCheck':return betaCheck();\n  case 'profile':");
change('<h1>${signup?',`<div class="betaBar"><span class="betaTag">Private beta</span>\${link('betaHelp','Testing guide','Info')}</div><h1>\${signup?`);
change('Create one parent account for your family. You can add more children in Family Management.','Use a fictional email, nickname and a new test password. Only one family is needed for both phones.');
change('Use your parent account on every device.','Use the same DoneFirst parent login on both phones. Keep your ChatGPT password separate.');
change("'you@example.com',200","'parent@example.com',200");
change("${!native()?link('preview','Explore the sample family','Eye'):''}",'<p class="betaIntro">Test data only. This browser beta syncs tasks and approvals. Device blocking and payments are simulated.</p>');
change('<section class="hero welcome">','<div class="betaBar"><span class="betaTag">Private beta · ${p?"Parent":"Child"}</span>${link("betaHelp","Testing guide","Info")}</div><section class="hero welcome">');
change("case 'simulate':if(demo){simulateInstall();syncDemo();notify('New app added for review.')}return;","case 'simulate':await act({op:'betaInstall'});return notify('Test app added for review.');");
change('const sample=demo&&examples.some','const sample=examples.some');
change('${demo?`<div class="spread wrapline"><span class="sub">Fictional apps','${isParent()?`<div class="spread wrapline"><span class="sub">Fictional apps');
change('(demo?examples.find',"(a.pkg?.startsWith('demo.')?examples.find");
change("${demo&&!['calls','texts'].includes(id)?","${!['calls','texts'].includes(id)?");
change('Preview usage ·','Simulated usage ·');
change(/case 'use':\{[\s\S]*?const active=v\.apps/,`case 'use':{
    const a=v.apps.find(a=>a.id===id);
    await act({op:'betaMinutes',app:id,minutes:Number(arg)});
    const active=v.apps`);
change('Managed Android devices can filter outgoing calls with permission. Texts and incoming calls are simulated.', 'Calls, texts and app restrictions are simulated in this browser beta.');
change('Android outgoing calls require permission. Texts and incoming calls are simulated.', 'This browser beta does not block phone calls or texts.');
change('Showing rule status. Device blocking is unconfirmed.', 'Browser beta. Rules sync between devices. Other apps stay open.');
change('The service checks public data every 14 days.','The beta uses a saved copy of public data.');
change('App controls not confirmed','Browser beta');
change('Last seen ${new Date(d.seen)','Last activity ${new Date(d.seen)');
change(/\$\{demo\?'':input\('Android package name, if applicable'[\s\S]+?managed Android device\.<\/p>`\}/,'<small>Use a test app name. Your phone’s installed apps stay private.</small>');
const script=source.match(/<script>([\s\S]*?)<\/script>/)[1];
new Function(script);
const hash=createHash('sha256').update(script).digest('base64');
const policy="default-src 'none'; script-src 'sha256-"+hash+"'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const manifest={name:'DoneFirst Private Beta',short_name:'DoneFirst',display:'standalone',scope:'/',start_url:'/',theme_color:'#007c62',background_color:'#f6f8f8',icons:[192,512].map(n=>({src:'/icon-'+n+'.png',sizes:n+'x'+n,type:'image/png'}))};
const icons=Object.fromEntries([180,192,512].map(n=>['/icon-'+n+'.png',fs.readFileSync(path.join(base,'client/icon-'+n+'.png')).toString('base64')]));
icons['/link.png']=fs.readFileSync(path.join(here,'DoneFirst-Beta-QR.png')).toString('base64');
const samples=source.match(/const examples=(\[[\s\S]*?\n\]);/)[1];
const engine=['ledger.js','core.js','lessons.js','questions.js'].map(read).join('\n;\n');
const code='const referenceFacts='+read('quiz-data.json')+';\n'+engine+'\nconst samples='+samples+';\n'+
  Object.entries({html:source,icons,manifest,policy}).map(([k,v])=>'const '+k+'='+JSON.stringify(v)+';').join('\n')+'\n'+fs.readFileSync(path.join(here,'worker.mjs'),'utf8');
const out=path.join(here,'dist');fs.mkdirSync(path.join(out,'server'),{recursive:true});fs.mkdirSync(path.join(out,'.openai'),{recursive:true});
fs.writeFileSync(path.join(out,'server/index.js'),code);
if(fs.existsSync(path.join(here,'.openai/hosting.json')))fs.copyFileSync(path.join(here,'.openai/hosting.json'),path.join(out,'.openai/hosting.json'));
console.log('Built the connected DoneFirst beta.');
