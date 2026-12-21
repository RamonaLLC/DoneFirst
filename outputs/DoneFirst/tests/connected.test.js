'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {randomBytes,createHmac}=require('node:crypto');
const server=require('../server'),billing=require('../billing');
const photo='data:image/jpeg;base64,/9j/AAAA';
function simulatedStripe(){
 const state={calls:[],refundStatus:'pending',intentStatus:'processing'};
 state.client=billing('sk_test_local','https://family.example.invalid',async (url,opt)=>{
   const route=new URL(url).pathname.slice(4),fields=Object.fromEntries(opt.body||[]);
   const ok=body=>({ok:true,json:async()=>structuredClone(body)});
   state.calls.push({route,fields,key:opt.headers['Idempotency-Key'],method:opt.method});
   if(route==='checkout/sessions'){
      if(state.rejectCreate)return {status:400,ok:false,json:async()=>({error:{type:'invalid_request_error'}})};
      state.session={id:'cs_test_demo',url:'https://checkout.stripe.com/session',client_reference_id:fields.client_reference_id,
        metadata:{revision:fields['metadata[revision]']},currency:'usd',mode:fields.mode,
        amount_total:Number(fields['line_items[0][price_data][unit_amount]']),livemode:false,status:'open',payment_status:'unpaid'};
      if(state.onCreate)await state.onCreate();
      if(state.lostCreation){state.lostCreation=false;throw Error('Lost response')}
      return ok(state.session);
   }
   if(route==='checkout/sessions/cs_test_demo')return ok(state.session);
   if(route==='checkout/sessions/cs_test_demo/expire'){state.session.status='expired';return ok(state.session)}
   if(route==='payment_intents/pi_demo')return ok({id:'pi_demo',livemode:false,status:state.intentStatus});
   if(route==='invoices'){
     const params=new URL(url).searchParams;
     a.equal(params.get('subscription'),'sub_demo');a.equal(params.get('status'),'paid');
     const key=params.get('starting_after')||'first';
     if(state.pages)return ok(state.pages[key]);
     const invoice=state.subscription.latest_invoice;
     return ok({data:invoice.status==='paid'?[{...invoice,subscription:'sub_demo',billing_reason:'subscription_cycle'}]:[],has_more:false});
   }
   if(route==='subscriptions/sub_demo'){
     if(opt.method==='DELETE')state.subscription.status='canceled';
     return ok(state.subscription);
   }
   if(route==='invoice_payments')return ok({data:[{invoice:'in_demo',livemode:false,amount_paid:1600,status:'paid',currency:'usd',payment:{type:'payment_intent',payment_intent:'pi_demo'}}]});
   if(route==='refunds'){
     state.refund={id:'re_demo',currency:'usd',payment_intent:fields.payment_intent,amount:+fields.amount,metadata:{operation:fields['metadata[operation]']}};
     if(state.loseResponse){state.loseResponse=false;throw Error('Timed out')}
   }
   if(route.startsWith('refunds'))return ok({...state.refund,status:state.refundStatus});
   throw Error('Unexpected request '+route);
 });
 return state;
}
async function fixture(ctx,provider){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'donefirst-suite-'));
 const dbFile=path.join(dir,'family.sqlite'),hookSecret='whsec_'+randomBytes(32).toString('hex');
 const dataKey=randomBytes(32).toString('hex');
 const run={now:Date.parse('2026-12-19T17:00:00Z'),notices:[]};
 const stop=async()=>{await new Promise(resolve=>{run.app.close(resolve);run.app.closeAllConnections()})};
 run.start=async()=>{
   run.app=server({dbFile,provider:provider?.client||{enabled:false},hookSecret,dataKey,time:()=>run.now,origin:provider?'http://127.0.0.1:4351':'',refreshData:false,notify:(list,type)=>{if(list.length)run.notices.push({list,type})}});
   await new Promise(res=>run.app.listen(0,'127.0.0.1',res));
   run.url='http://127.0.0.1:'+run.app.address().port;
 };
 await run.start();
 ctx.after(async()=>{await stop();for(const name of ['family.sqlite','family.sqlite-journal','family.sqlite-wal','family.sqlite-shm']){
   const file=path.join(dir,name);if(fs.existsSync(file))fs.unlinkSync(file);
 }fs.rmdirSync(dir)});
 run.restart=async()=>{await stop();await run.start()};
 run.file=dbFile;
 const client=()=>{
   let cookie='';
   return async (route,data={},expected=200,bearer='')=>{
     const resp=await fetch(run.url+'/api/'+route,{method:'POST',headers:{'content-type':'application/json',cookie,authorization:bearer?'Bearer '+bearer:''},body:JSON.stringify(data)});
     if(resp.headers.has('set-cookie'))cookie=resp.headers.get('set-cookie').split(';')[0];
     if(route==='signup')a(cookie.startsWith(provider?'dk_stripe_test=':'dk='));
     const json=await resp.json();
     a.equal(resp.status,expected,route+' '+(json.error||'unexpected response'));
     return json;
   };
 };
 run.webhook=async (id='evt_demo',bad=false,age=0)=>{
   const time=Math.floor(run.now/1000)-age;
   const body=JSON.stringify({id,type:'checkout.session.completed',livemode:false,data:{object:{id:'cs_test_demo',client_reference_id:provider?.session?.client_reference_id,metadata:provider?.session?.metadata}}});
   const sig=createHmac('sha256',bad?'unrelated':hookSecret).update(time+'.'+body).digest('hex');
   return (await fetch(run.url+'/api/stripe/webhook',{method:'POST',headers:{'stripe-signature':'t='+time+',v1='+sig},body})).status;
 };
 const parent=client(),kid=client(),agent=client();
 const credentials={email:'qa@example.invalid',password:randomBytes(20).toString('hex')};
 await parent('signup',{...credentials,name:'ChildTestName',zone:'UTC'});
 const {family,t}=await parent('state'),id=family.kids[0].id;
 await kid('login',{...credentials,kid:id});
 const act=(op,body={},status=200,as=kid)=>as('act',{op,kid:id,date:new Date(run.now).toISOString().slice(0,10),...body},status);
 const edit=(op,body,status)=>act(op,body,status,parent);
 Object.assign(run,{parent,kid,agent,credentials,id,act,edit,client});
 run.paid=async()=>(await parent('state')).family.paid;
 run.plan=async(recurring=false,source='card')=>{
   const plan={mode:'custom',source,recurring,items:[{title:'Dishes',price:1000,kids:[id],count:1},{title:'Sweep kitchen',price:600,kids:[id],count:1}]};
   await edit('payPlan',{rev:'',plan});return (await run.paid()).plan.rev;
 };
 return run;
}
test('verified checkout only, signed callbacks, pending bank transactions, duplicate events, partial return and restart',async ctx=>{
 const api=simulatedStripe(),f=await fixture(ctx,api),rev=await f.plan(false,'bank');
 const start={op:'start',rev};
 await f.kid('billing',start,403);
 await f.edit('payFund',{rev,total:1600},400);
 a.equal((await f.parent('billing',start)).url,api.session.url);
 a.equal(api.calls[0].fields['allowed_payment_method_types[0]'],'us_bank_account');a.equal(api.session.amount_total,1600);
 a(!JSON.stringify(api.calls).includes('ChildTestName'));a(!JSON.stringify(api.calls).includes('Dishes'));
 await f.parent('billing',start,400);
 a.equal((await f.parent('billing',{op:'resume'})).url,api.session.url);
 a.equal(await f.webhook('evt_bad',true),400);a.equal(await f.webhook('evt_stale',false,420),400);
 Object.assign(api.session,{status:'complete',payment_intent:'pi_demo'});
 await f.parent('billing',{op:'check'});a.equal((await f.paid()).cycles.length,0);
 api.session.payment_status='paid';
 a.equal(await f.webhook(),200);a.equal(await f.webhook(),200);
 await f.restart();await f.app.reconcilePayments();
 const funded=await f.paid();a.equal(funded.cycles.length,1);a.equal(funded.cycles[0].total,1600);a(!funded.checkout);
 a(!JSON.stringify(funded).includes('pi_demo'));a(!JSON.stringify(funded).includes('cs_test_demo'));
 const first=funded.cycles[0].items[0],month='2026-12';
 await f.act('paySubmit',{month,item:first.id,photo});
 const {proof}=(await f.paid()).cycles[0].items[0];
 await f.edit('payReview',{month,item:first.id,proof,approve:true});
 f.now+=86400000;
 const payout={count:1,total:600};
 await f.edit('payReturn',payout,400);
 await f.parent('billing',{op:'refund',...payout});
 const waiting=await f.paid();a.equal(waiting.jobs.length,1);a.equal(waiting.cycles[0].items[1].state,'unpaid');
 await f.parent('billing',{op:'refund',...payout},400);
 api.refundStatus='succeeded';
 await f.restart();await f.app.reconcilePayments(true);
 const done=await f.paid();a.equal(done.returns[0].total,600);a.equal(done.cycles[0].items[0].state,'paid');
 a.equal(done.cycles[0].items[1].state,'returned');
 a.equal(api.calls.filter(x=>x.route==='refunds').length,1);
 a(!fs.readFileSync(f.file).includes(Buffer.from('ChildTestName')));
});
test('canceling an open checkout or a failed bank payment never adds funds',async ctx=>{
 const api=simulatedStripe(),f=await fixture(ctx,api),rev=await f.plan();
 await f.parent('billing',{op:'start',rev});await f.parent('billing',{op:'cancel'});
 const result=await f.paid();a.equal(result.cycles.length,0);a(!result.checkout);
 await f.parent('billing',{op:'start',rev:result.plan.rev});
 Object.assign(api.session,{status:'complete',payment_intent:'pi_demo'});api.intentStatus='requires_payment_method';
 await f.parent('billing',{op:'check'});const failed=await f.paid();a(!failed.checkout);a.equal(failed.cycles.length,0);
});
test('subscription credits once per settled invoice, no synthetic renewal, original invoice refund and cancellation',async ctx=>{
 const api=simulatedStripe(),f=await fixture(ctx,api),rev=await f.plan(true);
 await f.parent('billing',{op:'start',rev});
 Object.assign(api.session,{status:'complete',subscription:'sub_demo',payment_status:'paid'});
 const invoice={id:'in_demo',status:'paid',currency:'usd',amount_paid:1600,livemode:false,status_transitions:{paid_at:f.now/1000}};
 api.subscription={id:'sub_demo',status:'active',livemode:false,latest_invoice:invoice};
 await f.parent('billing',{op:'check'});await f.parent('billing',{op:'check'});
 a.equal((await f.paid()).cycles.length,1);
 f.now+=86400000;api.refundStatus='succeeded';api.loseResponse=true;
 await f.parent('billing',{op:'refund',total:1600,count:2},400);
 await f.parent('billing',{op:'refundCheck'});
 a.equal((await f.paid()).returns.length,1);
 const keys=api.calls.filter(c=>c.route==='refunds').map(c=>c.key);a.equal(keys.length,2);a.equal(keys[0],keys[1]);
 f.now=Date.parse('2027-01-19T10:00:00Z');a.equal((await f.paid()).cycles.length,1);
 invoice.id='in_next';invoice.status_transitions.paid_at=f.now/1000;
 await f.app.reconcilePayments(true);a.equal((await f.paid()).cycles.length,2);
 await f.parent('billing',{op:'cancel'});a(!(await f.paid()).checkout);
 f.now=Date.parse('2027-02-19T10:00:00Z');a.equal((await f.paid()).cycles.length,2);
});
test('lost checkout response survives a restart and reuses its order and parameters',async ctx=>{
 const api=simulatedStripe(),f=await fixture(ctx,api),rev=await f.plan();
 api.lostCreation=true;
 await f.parent('billing',{op:'start',rev},400);
 a.equal((await f.paid()).cycles.length,0);
 await f.edit('payPlan',{rev,plan:{}},400);
 await f.parent('verify',{...f.credentials,manage:'erase',confirm:'DELETE'},400);
 await f.restart();
 const result=await f.parent('billing',{op:'resume'});
 a.equal(result.url,api.session.url);
 const creates=api.calls.filter(c=>c.route==='checkout/sessions');
 a.equal(creates.length,2);
 a.deepEqual(creates[0],creates[1]);a(creates[0].key);
 const fields=creates[0].fields;
 a.match(fields.integration_identifier,/^donefirst_hosted_[a-z]{8}$/);a.equal(fields.origin_context,'web');a.equal(fields.ui_mode,'hosted_page');
 a.equal(fields['managed_payments[enabled]'],'false');
 a.equal(fields['allowed_payment_method_types[0]'],'card');
 a(!('payment_method_types[0]' in fields));
 Object.assign(api.session,{status:'complete',payment_status:'paid',payment_intent:'pi_demo'});
 await f.parent('billing',{op:'check'});
 await f.parent('billing',{op:'start',rev},400);
 await f.webhook('evt_older');
 await f.app.reconcilePayments(true);
 a.equal((await f.paid()).cycles.length,1);
});
test('recovery rotates the password, signs out all parents, keeps child linked, and deletion revokes every session',async ctx=>{
 const f=await fixture(ctx),parent2=f.client();
 await parent2('login',f.credentials);
 const issue={...f.credentials,manage:'code'};
 await f.kid('verify',issue,400);
 const first=await f.parent('verify',issue),second=await f.parent('verify',issue);
 const changed={email:f.credentials.email,password:randomBytes(20).toString('hex')};
 const recover=f.client();
 await recover('recover',{...changed,code:first.code},400);
 await recover('recover',{...changed,code:second.code});
 await recover('recover',{...changed,code:second.code},400);
 await f.parent('state',{},401);await parent2('state',{},401);
 await f.kid('state');await f.parent('login',f.credentials,400);
 await f.parent('login',changed);
 const erase={...changed,manage:'erase',confirm:'DELETE'};
 await f.parent('verify',{...erase,confirm:''},400);
 await f.kid('verify',erase,400);
 a((await f.parent('verify',erase)).deleted);
 await f.kid('state',{},401);await f.parent('login',changed,400);
});
test('device discovery, app decisions, timed lock, parent push, approval and midnight reset through the API',async ctx=>{
 const f=await fixture(ctx),device=await f.kid('agent'),push='a'.repeat(64);
 await f.parent('register',{push});
 const policy=(body={})=>f.agent('policy',body,200,device.secret);
 await policy({catalog:[]});
 const {apps}=await policy({catalog:[{pkg:'com.example.player',name:'Video'}],push:'b'.repeat(64)});
 const app=apps.find(x=>x.pkg==='com.example.player');
 a.equal(app.review,'pending');a(f.notices.some(x=>x.type==='install'&&x.list.includes(push)));
 await f.edit('decision',{app:app.id,approve:false});a.equal((await policy()).apps[0].review,'denied');
 await f.edit('decision',{app:app.id,approve:true});
 const {rid}=await f.edit('save',{rule:{name:'Before screen time',targets:[app.id],days:require('../core').allDays,chores:['Dishes'],minutes:180,time:'00:00'}});
 const use=minutes=>policy({date:'2026-12-19',totals:{[app.id]:minutes}});
 a(!(await use(149)).rules[0].early);a((await use(150)).rules[0].early);
 a(!(await use(179)).rules[0].locked);a((await use(180)).rules[0].locked);
 await f.act('usage',{totals:{[app.id]:0}},400);
 await f.act('submit',{rid,i:0,photo});
 const proof=(await f.parent('state')).family.kids[0].daily.work[rid].proofs[0].id;
 await f.edit('review',{rid,i:0,proof,approve:true});
 a(!(await policy()).rules[0].locked);
 a(f.notices.some(x=>x.type==='photo'));a(f.notices.some(x=>x.type==='unlock'));
 f.now=Date.parse('2026-12-20T00:00:00Z');
 const tomorrow=await policy();
 a.equal(tomorrow.date,'2026-12-20');a(!tomorrow.rules[0].done);a(!tomorrow.rules[0].hit);
 await f.parent('revoke',{device:device.device});
 await f.agent('policy',{},401,device.secret);
});
test('a webhook arriving during checkout creation funds only after a matching provider confirmation',async ctx=>{
 const api=simulatedStripe(),f=await fixture(ctx,api),rev=await f.plan();
 api.onCreate=async()=>{
   a.equal(await f.webhook('evt_early'),200);
   await f.parent('billing',{op:'start',rev},400);
 };
 await f.parent('billing',{op:'start',rev});
 a.equal(api.calls.filter(c=>c.route==='checkout/sessions').length,1);
 a.equal((await f.paid()).cycles.length,0);
 Object.assign(api.session,{status:'complete',payment_intent:'pi_demo',payment_status:'paid'});
 await f.app.reconcilePayments();
 a.equal((await f.paid()).cycles.length,1);
 await f.webhook('evt_early');await f.app.reconcilePayments(true);
 a.equal((await f.paid()).cycles.length,1);
});
test('invalid USD totals and rejected creation stay unfunded and can be corrected',async ctx=>{
 const api=simulatedStripe(),f=await fixture(ctx,api);
 await f.edit('payPlan',{rev:'',plan:{mode:'fixed',amount:25,source:'card',items:[{title:'Dishes',count:1,kids:[f.id]}]}},400);
 const rev=await f.plan();
 api.rejectCreate=true;
 await f.parent('billing',{op:'start',rev},400);
 const state=await f.paid();
 a(!state.checkout);a.equal(state.cycles.length,0);a.notEqual(state.plan.rev,rev);
 api.rejectCreate=false;
 await f.parent('billing',{op:'start',rev:state.plan.rev});
 a((await f.paid()).checkout.open);
});
test('stale or repeated funding and review actions cannot double-credit a child',async ctx=>{
 const f=await fixture(ctx),rev=await f.plan();
 await f.edit('payFund',{rev,total:1599},400);
 await f.edit('payFund',{rev,total:1600});await f.edit('payFund',{rev,total:1600},400);
 const batch=(await f.paid()).cycles[0],item=batch.items[0].id,month=batch.month;
 await f.act('paySubmit',{item,month,photo});
 const proof=(await f.paid()).cycles[0].items[0].proof;
 await f.edit('payReview',{item,month,proof,approve:true});
 await f.edit('payReview',{item,month,proof,approve:true},400);
 await f.restart();
 const result=(await f.kid('state')).family.paid;
 a(!result.plan);a.equal(result.cycles.length,1);
 const paid=result.cycles[0].items.filter(x=>x.state==='paid');
 a.equal(paid.length,1);a.equal(paid[0].price,1000);a(!paid[0].photo);
});
test('an invalid data key cannot silently reset a protected family',async ctx=>{
 const f=await fixture(ctx);
 a.throws(()=>server({dbFile:f.file,provider:{enabled:false},refreshData:false,dataKey:randomBytes(32).toString('hex')}),/Cannot read existing family/);
 a.equal((await f.kid('state')).who.kid,f.id);
});
test('hosted sandbox needs a signing secret and the client sees only configuration status',async ctx=>{
 const api=simulatedStripe();
 const start=hookSecret=>server({dbFile:':memory:',provider:api.client,origin:'https://family.example.invalid',hookSecret,refreshData:false});
 a.throws(()=>start(''),/STRIPE_WEBHOOK_SECRET/);
 a.throws(()=>start('wrong-secret-format'),/STRIPE_WEBHOOK_SECRET/);
 const f=await fixture(ctx,api);
 const state=await f.parent('state');
 a.equal(state.webhookConfigured,true);a(!JSON.stringify(state).includes('whsec_'));
 a.equal((await f.kid('state')).webhookConfigured,false);
});
test('missed renewals and late collections catch up in their original months exactly once',async ctx=>{
 const api=simulatedStripe(),f=await fixture(ctx,api),rev=await f.plan(true);
 await f.parent('billing',{op:'start',rev});
 Object.assign(api.session,{status:'complete',subscription:'sub_demo',payment_status:'paid'});
 const invoice=(id,period,paid=period)=>({id,livemode:false,status:'paid',currency:'usd',amount_paid:1600,
   parent:{subscription_details:{subscription:'sub_demo'}},billing_reason:'subscription_cycle',
   lines:{data:[{period:{start:Date.parse(period)/1000}}]},status_transitions:{paid_at:Date.parse(paid)/1000}});
 const dec=invoice('in_dec','2026-12-19'),jan=invoice('in_jan','2027-01-19','2027-02-02'),feb=invoice('in_feb','2027-02-19');
 api.subscription={id:'sub_demo',status:'active',livemode:false,latest_invoice:feb};
 api.pages={first:{data:[feb,jan],has_more:true},in_jan:{data:[dec],has_more:false}};
 f.now=Date.parse('2027-02-19T10:00:00Z');
 await f.restart();await f.app.reconcilePayments(true);await f.app.reconcilePayments(true);
 const {cycles}=await f.paid();
 a.deepEqual(cycles.map(b=>b.month),['2027-02','2027-01','2026-12']);
 a(cycles[0].items.every(i=>i.state==='todo'));
 a(cycles.slice(1).every(b=>b.items.every(i=>i.state==='unpaid')));
 a.equal(cycles.reduce((s,b)=>s+b.total,0),4800);
});
test('mismatched or incomplete Stripe invoice pages never credit the budget',async ctx=>{
 const api=simulatedStripe(),f=await fixture(ctx,api),rev=await f.plan(true);
 await f.parent('billing',{op:'start',rev});
 Object.assign(api.session,{status:'complete',subscription:'sub_demo',payment_status:'paid'});
 const invoice={id:'in_first',status:'paid',currency:'usd',amount_paid:1600,livemode:false,
    billing_reason:'subscription_create',status_transitions:{paid_at:f.now/1000},subscription:'sub_elsewhere'};
 api.subscription={id:'sub_demo',status:'active',livemode:false,latest_invoice:invoice};
 api.pages={first:{data:[invoice],has_more:false}};
 await f.parent('billing',{op:'check'},400);
 invoice.subscription='sub_demo';api.pages.first.has_more=true;api.pages.in_first=api.pages.first;
 await f.parent('billing',{op:'check'},400);
 api.pages.first={data:[],has_more:false};await f.parent('billing',{op:'check'},400);
 a.equal((await f.paid()).cycles.length,0);
 api.pages.first={data:[invoice],has_more:false};await f.parent('billing',{op:'check'});
 a.equal((await f.paid()).cycles.length,1);
});
