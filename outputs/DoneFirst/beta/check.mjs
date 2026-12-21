import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {test} from 'node:test';
const raw=fs.readFileSync(new URL('./dist/server/index.js',import.meta.url),'utf8');
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(raw).toString('base64'));
export function memory(){
 const records=new Map();let id=0;
 return {delete:async k=>records.delete(k),size:()=>records.size,head:async k=>records.get(k)||null,get:async k=>records.get(k)||null,put:async(k,v,{onlyIf})=>{
    if(onlyIf instanceof Headers?records.has(k):records.get(k)?.etag!==onlyIf.etagMatches)return null;
    const next={etag:String(++id),text:async()=>v,json:async()=>JSON.parse(v)};records.set(k,next);return next}};
}
const root='https://private.example.invalid';
function setup(){
 const env={BUCKET:memory()},credentials={email:'phones@example.invalid',password:randomBytes(16).toString('hex')};
 function client(owner='owner'){
   let token='';
   return async(route,data={},status=200,origin=root)=>{
     const res=await worker.fetch(new Request(root+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json','oai-authenticated-user-id':owner,'X-DoneFirst-Device':token,Origin:origin},body:JSON.stringify(data)}),env);
     const result=await res.json();assert.equal(res.status,status,route+' '+(result.error||'status mismatch'));
     if(result.deviceSession)token=result.deviceSession;return result;
   };
 }
 return {env,client,credentials,signup:{...credentials,name:'Sam',device:'Parent iPhone',zone:'America/New_York'}};
}
test('owner identity, browser origin and phone-only profile isolation',async()=>{
 const {client,signup,credentials}=setup(),p=client(),c=client();
 await client('')('signup',signup,403);
 await p('signup',signup,403,'https://wrong.example.invalid');
 assert((await p('state',{},401)).first);
 await p('signup',signup);await client()('signup',signup,400);
 await client('someoneElse')('login',credentials,400);
 const state=await p('state'),kid=state.family.kids[0].id,date=state.t.date;
 const second=await p('act',{date,kid,op:'addKid',name:'Tess'});
 const children=await c('children',credentials);assert.equal(children.kids.length,2);
 await c('login',{...credentials,kid,device:'Child Android'});
 const child=await c('state');assert.equal(child.family.kids.length,1);assert.equal(child.email,'');assert.deepEqual(child.devices,[]);
 assert.equal(child.family.kids[0].apps.length,3);
 await c('act',{date,kid,op:'skip',on:true},400);await c('act',{date,kid:second.kid,op:'notesRead'},400);
 await c('act',{date,kid,op:'betaInstall'},400);await c('billing',{op:'start'},403);
 await c('verify',{...credentials,manage:'code'},400);
 const devices=(await p('state')).devices;assert.equal(devices.length,2);
 assert(!devices.some(s=>s.hash||s.password));await p('revoke',{device:child.who.device});await c('state',{},401);
});
test('two phones share simultaneous notes, installation review, limits, proof and approval',async()=>{
 const {client,signup,credentials}=setup(),p=client(),other=client(),c=client();
 await p('signup',signup);await other('login',credentials);
 const state=await p('state'),k=state.family.kids[0],kid=k.id,date=state.t.date,app=k.apps[0].id;
 await c('login',{...credentials,kid});
 const act=(as,op,body={})=>as('act',{op,date,kid,...body});
 await Promise.all([act(p,'noteAdd',{text:'Note 1'}),act(other,'noteAdd',{text:'Note 2'})]);
 assert.equal((await c('state')).family.kids[0].notes.length,2);
 await act(p,'betaInstall');const pending=(await p('state')).family.kids[0].apps.at(-1);
 assert.equal(pending.review,'pending');await act(p,'decision',{app:pending.id,approve:true});
 const {rid}=await act(p,'save',{rule:{name:'Daily',days:[0,1,2,3,4,5,6],targets:[app],chores:['Tidy'],minutes:60,time:'00:00'}});
 await act(c,'betaMinutes',{app,minutes:30});
 const photo='data:image/jpeg;base64,/9j/AAAA';
 await act(c,'submit',{rid,i:0,photo});await act(c,'betaMinutes',{app,minutes:30});
 const proof=(await p('state')).family.kids[0].daily.work[rid].proofs[0];assert.equal(proof.photo,photo);
 await act(p,'review',{rid,i:0,approve:true,proof:proof.id});
 assert.equal((await c('state')).family.kids[0].daily.work[rid].proofs[0].state,'done');
 assert((await other('state')).family.alerts.some(a=>a.type==='unlock'));
});
test('practice payments are separate from app rules and proof credits only once',async()=>{
 const {client,signup,credentials}=setup(),p=client(),c=client();await p('signup',signup);
 const state=await p('state'),kid=state.family.kids[0].id,date=state.t.date,month=date.slice(0,7);
 await c('login',{...credentials,kid});const act=(as,op,body,status=200)=>as('act',{op,date,kid,...body},status);
 await act(p,'payPlan',{rev:'',plan:{mode:'fixed',source:'card',amount:1600,items:[{title:'Dishes',count:2,kids:[kid]}]}});
 const rev=(await p('state')).family.paid.plan.rev;
 await act(c,'payFund',{rev,total:1600},400);await act(p,'payFund',{rev,total:1600});
 const item=(await c('state')).family.paid.cycles[0].items[0].id;
 await act(c,'paySubmit',{month,item,photo:'data:image/jpeg;base64,/9j/AAAA'});
 const proof=(await p('state')).family.paid.cycles[0].items[0].proof;
 await act(p,'payReview',{month,item,proof,approve:true});await act(p,'payReview',{month,item,proof,approve:true},400);
 const child=(await c('state'));assert.equal(child.fundingMode,'practice');
 assert.equal(child.family.paid.cycles[0].items[0].state,'paid');assert.equal(child.family.paid.cycles[0].items[0].price,800);
});
test('password recovery invalidates old sessions and account removal permits a fresh family',async()=>{
 const {client,signup,credentials}=setup(),p=client(),next=client();
 await p('signup',signup);const {code}=await p('verify',{...credentials,manage:'code'});
 const reset={email:signup.email,password:randomBytes(16).toString('hex'),code};
 await next('recover',reset);await p('state',{},401);await next('recover',reset,400);await next('login',reset);
 await next('verify',{...reset,manage:'erase',confirm:'DELETE'});await next('state',{},401);
 await p('signup',signup);assert.equal((await p('state')).devices.length,1);
});
test('phone connection diagnostic checks an isolated record, then removes it',async()=>{
 const env={BUCKET:memory()};
 const request=(origin)=>worker.fetch(new Request(root+'/beta-status',{method:'POST',headers:{Origin:origin,'X-DoneFirst-Check':'storage'}}),env);
 assert.equal((await request('https://elsewhere.invalid')).status,403);
 assert.equal(env.BUCKET.size(),0);
 await env.BUCKET.put('beta/v1/owner','family',{onlyIf:new Headers({'If-None-Match':'*'})});
 assert.equal((await (await request(root)).json()).storage,'verified');
 assert.equal(env.BUCKET.size(),1);
 assert.equal(await (await env.BUCKET.get('beta/v1/owner')).text(),'family');
 const photo=await worker.fetch(new Request(root+'/link.png',{headers:{'oai-authenticated-user-id':'owner'}}),env);
 assert.equal(photo.headers.get('content-type'),'image/png');
 assert.deepEqual(Buffer.from(await photo.arrayBuffer()),fs.readFileSync(new URL('./DoneFirst-Beta-QR.png',import.meta.url)));
 const page=await worker.fetch(new Request(root,{headers:{'oai-authenticated-user-id':'owner'}}),env);
 const content=await page.text();assert(content.includes("case 'betaCheck':return betaCheck()"));assert(content.includes('Check connection'));
});
test('two phones share cutoff, cancellation, monthly payout and a single receipt after missed syncs',async ctx=>{
 ctx.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-30T19:00:00Z')});
 const {client,signup,credentials}=setup(),p=client(),c=client();
 await p('signup',signup);const family=(await p('state')).family,kid=family.kids[0].id,date='2027-01-30';
 await c('login',{...credentials,kid});
 const act=(fn,op,data,status=200)=>fn('act',{op,date,kid,...data},status);
 const profile={age:10,grade:null,numbers:[],payout:{period:'monthly',destination:'bank',day:31,rev:''}};
 await act(c,'settings',profile,400);await act(p,'settings',profile);
 const plan={mode:'fixed',amount:1600,source:'card',items:[{title:'Sweep',kids:[kid],count:1,cutoff:'14:10'},{title:'Dishes',kids:[kid],count:1}]};
 await act(p,'payPlan',{rev:'',plan});const rev=(await p('state')).family.paid.plan.rev;
 await act(p,'payFund',{rev,total:1600});
 const [a,b]=(await c('state')).family.paid.cycles[0].items;
 assert.equal(a.cutoff,'14:10');const month='2027-01';
 await act(c,'paySubmit',{item:a.id,month,photo:'data:image/jpeg;base64,/9j/AAAA'});
 ctx.mock.timers.tick(10*60000);
 const proof=(await p('state')).family.paid.cycles[0].items[0].proof;
 await act(p,'payReview',{month,item:a.id,proof,approve:true});
 await act(c,'payCancel',{month,item:b.id,state:'todo'},400);
 await act(p,'payCancel',{month,item:b.id,state:'todo'});
 ctx.mock.timers.tick(24*3600000);
 for(const fn of [c,p,c,p]){
   const f=(await fn('state')).family;assert.equal(f.paid.payouts.length,1);
   assert.equal(f.paid.payouts[0].total,800);assert.equal(f.kids[0].payout.next,'2027-02-28');
   assert.equal(f.paid.payouts[0].destination,fn===p?'bank':undefined);
   assert.equal(f.paid.cycles[0].items[1].state,'unpaid');
 }
});
