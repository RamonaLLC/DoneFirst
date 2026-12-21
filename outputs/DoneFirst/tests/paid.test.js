const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../core'),L=require('../ledger'),stripe=require('../billing');
function setup(){
 const kids=['A','B','C','D','E'].map((s,i)=>C.kid(s,i)),f={kids},ids=kids.map(k=>k.id),t={date:'2026-12-19',day:6,time:'17:00'};
 C.roll(f,t);
 function fixed(n){return {mode:'fixed',source:'bank',recurring:true,amount:10000,items:[{title:'Dishes',kids:ids,count:n}]}}
 const custom={mode:'custom',source:'card',recurring:true,items:[{title:'Dishes',kids:[ids[0]],count:1,price:1000},{title:'Sweep kitchen',kids:[ids[1]],count:1,price:600}]};
 function run(op,data={},kid=ids[0],role='parent'){
   return C.apply(f,{role,kid},{op,kid,date:t.date,...data},t);
 }
 function activate(){
    run('payPlan',{plan:custom,rev:''});
    run('payFund',{rev:f.paid.plan.rev,total:1600});
    const b=f.paid.cycles[0];
    return {item:b.items[0].id,month:b.month};
 }
 return {kids,ids,f,t,run,custom,fixed,activate};
}
test('a $100 total split across five children is $1 for 20 chores each and $2 for 10 each',()=>{
 const {kids,fixed}=setup();
 for(const count of [20,10]){
   const quote=L.quote(fixed(count),kids);
   assert.equal(quote.total,10000);assert.equal(quote.rows.length,count*5);
   assert(quote.rows.every(x=>x.price===2000/count));assert(quote.shares.every(x=>x.amount===2000));
 }
});
test('custom rates add to $16, mixed counts split exactly down to the cent',()=>{
 const {kids,custom}=setup();
 assert.equal(L.quote(custom,kids).total,1600);
 const uneven=structuredClone(custom);uneven.mode='fixed';uneven.amount=10001;uneven.items[0].count=3;
 const q=L.quote(uneven,kids);assert.deepEqual(q.shares.map(x=>x.amount),[5001,5000]);
 assert.deepEqual(q.rows.map(r=>r.price),[1667,1667,1667,5000]);
 assert.throws(()=>L.quote({...uneven,amount:1},kids));
});
test('photo rejection, resubmission and exactly one credit without any app changes',()=>{
 const {ids,activate,run,f,kids,t}=setup(),id=activate();
 const cycle=f.paid.cycles[0],entry=cycle.items[0],photo='data:image/jpeg;base64,/9j/AAAA';
 const before=JSON.stringify(C.view(kids[0],t));
 const send=()=>run('paySubmit',{...id,photo},ids[0],'child');
 assert.throws(()=>run('paySubmit',{...id,photo},ids[1],'child'));
 send();
 assert.equal(L.earned(cycle),0);
 assert.equal(C.scope(f,'child',ids[0]).paid.cycles[0].items.length,1);
 assert.equal(C.scope(f,'child',ids[0]).paid.cycles[0].items[0].photo,undefined);
 assert.throws(()=>run('payReview',{...id,proof:entry.proof,approve:true},ids[0],'child'));
 const stale=entry.proof;
 run('payReview',{...id,proof:stale,approve:false,note:'Try again'});
 assert.equal(entry.state,'retry');assert(!entry.photo);
 send();
 assert.throws(()=>run('payReview',{...id,proof:stale,approve:true}));
 const credit={...id,approve:true,proof:entry.proof};run('payReview',credit);
 assert.equal(L.earned(cycle,ids[0]),1000);assert.equal(cycle.total-L.earned(cycle),600);
 assert.throws(()=>run('payReview',credit));assert.throws(send);assert(!entry.photo);
 assert.equal(JSON.stringify(C.view(kids[0],t)),before);
});
test('only the parent can fund, recurring plan funds once a month, and stops on request',()=>{
 const {ids,activate,run,f,t}=setup();
 activate();const pay={rev:f.paid.plan.rev,total:1600};
 assert.throws(()=>run('payFund',pay));assert.throws(()=>run('payStop',{},ids[1],'child'));
 t.date='2027-01-01';C.roll(f,t);C.roll(f,t);assert.equal(f.paid.cycles.length,2);
 assert.equal(f.paid.cycles[0].total,1600);assert.equal(f.paid.cycles[0].month,'2027-01');
 run('payStop');t.date='2027-02-01';C.roll(f,t);assert.equal(f.paid.cycles.length,2);
 assert.throws(()=>run('payFund',pay,ids[0],'child'));
});
test('test checkout rejects live keys, unfinished payments and amount mismatches',async()=>{
 const {custom}=setup(),plan={...custom,amount:1600,rev:'rev'};
 const fake={id:'cs_test_sample',mode:'subscription',url:'https://checkout.stripe.com/mock',client_reference_id:'fid',metadata:{revision:'rev'},currency:'usd',amount_total:1600,status:'open',livemode:false};
 const api=stripe('sk_test_fixture','https://test.invalid',async url=>({ok:true,json:async()=>url.includes('/subscriptions/')?{id:'sub_test',livemode:false,status:'active',latest_invoice:{id:'inv',status:'paid',status_transitions:{paid_at:123},currency:'usd',amount_paid:1600,livemode:false}}:fake}));
 assert(!stripe('sk_live_fixture','https://test.invalid').enabled);
 const session=await api.start('fid',plan,'2026-12');
 assert(!(await api.check('fid',plan,session)).receipt);
 Object.assign(fake,{status:'complete',subscription:'sub_test'});
 assert.equal((await api.check('fid',plan,session)).receipt,'inv');
 fake.amount_total=1;await assert.rejects(api.check('fid',plan,session));
});
test('midnight locks missed work, preserves on-time proof and allows one parent payout only',()=>{
 const {f,t,ids,activate,run}=setup();
 const onTime=activate(),cycle=f.paid.cycles[0],first=cycle.items[0],late=cycle.items[1];
 const photo='data:image/jpeg;base64,/9j/AAAA';
 t.time='23:59';run('paySubmit',{...onTime,photo},ids[0],'child');
 t.date='2026-12-20';t.time='00:00';C.roll(f,t);
 assert.equal(first.state,'pending');assert.equal(late.state,'unpaid');
 assert.equal(L.available(cycle),1000);assert.equal(L.value(L.unpaid(f.paid)),600);
 assert.throws(()=>run('paySubmit',{...onTime,item:late.id,photo},ids[1],'child'));
 assert.throws(()=>run('payReview',{...onTime,item:late.id,approve:true},ids[1]));
 const pay={count:1,total:600};
 assert.throws(()=>run('payReturn',pay,ids[1],'child'));assert.throws(()=>run('payReturn',{...pay,total:601}));
 run('payReturn',pay);assert.equal(late.state,'returned');assert.throws(()=>run('payReturn',pay));
 assert.equal(f.paid.returns[0].total,600);assert.equal(L.unpaid(f.paid).length,0);
 assert(!C.scope(f,'child',ids[0]).paid.returns);
 run('payReview',{...onTime,proof:first.proof,approve:true});
 assert.equal(L.earned(cycle),1000);assert.equal(L.available(cycle),0);
});
test('a rejected submission cannot be resubmitted past its deadline',()=>{
 for(const rejectLate of [false,true]){
  const {f,t,ids,activate,run}=setup(),item=activate(),entry=f.paid.cycles[0].items[0];
  const send=()=>run('paySubmit',{...item,photo:'data:image/jpeg;base64,/9j/AAAA'},ids[0],'child');
  send();const reject=()=>run('payReview',{...item,proof:entry.proof,approve:false});
  if(!rejectLate)reject();
  t.date='2026-12-20';C.roll(f,t);
  if(rejectLate)reject();
  assert.equal(entry.state,'unpaid');assert.throws(send);
 }
});
test('future assignments open on the chosen day and recur on the last day of shorter months',()=>{
 const {f,t,ids,custom,run,activate}=setup();
 custom.items[0].day=31;const id=activate();
 const send=()=>run('paySubmit',{...id,photo:'data:image/jpeg;base64,/9j/AAAA'},ids[0],'child');
 assert.throws(send);t.date='2026-12-31';C.roll(f,t);send();
 t.date='2027-02-01';C.roll(f,t);assert.equal(f.paid.cycles[0].items[0].due,'2027-02-28');
});
test('only parents can send notes and change portraits, children can acknowledge only their own notes',()=>{
 const {f,run,ids,kids}=setup(),photo='data:image/jpeg;base64,/9j/AAAA',text='Remember your book.';
 run('noteAdd',{text});run('portrait',{photo});
 const id=kids[0].notes[0].id;
 assert.equal(C.scope(f,'child',ids[0]).kids[0].portrait,photo);
 assert(!JSON.stringify(C.scope(f,'child',ids[1])).includes(text));
 assert(!JSON.stringify(C.scope(f,'child',ids[1])).includes(photo));
 assert.throws(()=>run('portrait',{photo},ids[0],'child'));assert.throws(()=>run('noteAdd',{text},ids[0],'child'));
 run('readNotes',{ids:[id]},ids[1],'child');assert(!kids[0].notes[0].read);
 run('readNotes',{ids:[id]},ids[0],'child');assert(kids[0].notes[0].read);
 run('portrait',{photo:''});assert(!kids[0].portrait);
});
