const test=require('node:test'),assert=require('node:assert/strict'),C=require('../core'),L=require('../ledger');
function create(){
 const first=C.kid('Sam'),second=C.kid('Alex'),f={zone:'America/New_York',kids:[first,second]};
 const t={date:'2027-01-29',time:'14:00',day:5};
 C.roll(f,t);
 const parent=(op,body={},kid=first.id)=>C.apply(f,{role:'parent'},{kid,op,date:t.date,...body},t);
 const child=(op,body={},kid=first.id)=>C.apply(f,{role:'child',kid},{kid,op,date:t.date,...body},t);
 const schedule=(period,firstDate,day=31,person=first,destination='bank')=>parent('settings',{numbers:[],age:10,grade:null,payout:{period,day,first:firstDate,destination,rev:person.payout?.rev||''}},person.id);
 const custom={source:'bank',mode:'custom',recurring:false,items:[{title:'Dishes',kids:[first.id],count:2,price:1000,cutoff:'15:30'},{title:'Sweep',kids:[second.id],count:1,price:600}]};
 function fund(plan=custom){
  parent('payPlan',{plan,rev:f.paid?.plan?.rev||''});
  parent('payFund',{rev:f.paid.plan.rev,total:f.paid.plan.amount});return f.paid.cycles[0].items;
 }
 function tick(date,time='00:00'){Object.assign(t,{date,time});return C.roll(f,t)}
 const data=row=>({month:row.due.slice(0,7),item:row.id,kid:row.kid});
 const submit=row=>child('paySubmit',{...data(row),photo:'data:image/jpeg;base64,/9j/AAAA'},row.kid);
 const approve=(row,approve=true)=>parent('payReview',{...data(row),proof:row.proof,approve});
 return {first,second,f,t,parent,child,schedule,custom,fund,tick,submit,approve,data};
}
test('each chore closes at its exact minute and midnight remains the default',()=>{
 const {t,fund,tick,submit,approve}=create(),[onTime,missed,midnight]=fund();
 tick(t.date,'15:29');submit(onTime);tick(t.date,'15:30');
 assert.equal(missed.state,'unpaid');assert.throws(()=>submit(missed));
 assert.equal(onTime.state,'pending');approve(onTime);assert.equal(onTime.state,'paid');
 tick(t.date,'23:59');assert.equal(midnight.state,'todo');tick('2027-01-30');assert.equal(midnight.state,'unpaid');
});
test('a photo sent back at the cutoff is locked, and future or malformed submissions are refused',()=>{
 const {f,t,fund,tick,submit,approve,custom}=create();
 for(const cutoff of ['00:00','25:00','13:73','7:01',false,123])assert.throws(()=>L.quote({...custom,items:[{...custom.items[0],cutoff}]},f.kids));
 custom.items[1].day=31;
 const [x,,future]=fund();submit(x);tick(t.date,'15:30');approve(x,false);
 assert.equal(x.state,'unpaid');assert.throws(()=>submit(x));assert.throws(()=>submit(future));
});
test('a past cutoff prevents fresh funding, with late recurring renewals closing missed work',()=>{
 const {t,f,tick,fund,custom}=create();t.time='16:00';assert.throws(()=>fund(),/cutoff/);
 assert.equal(f.paid.cycles.length,0);custom.recurring=true;t.time='14:00';fund();
 tick('2027-02-01','17:00');assert.equal(f.paid.cycles[0].items[0].state,'unpaid');
});
test('daily credits settle exactly once and approvals after midnight wait for another day',()=>{
 const {first,f,submit,approve,fund,tick,schedule}=create();
 schedule('daily');const [x,y]=fund();submit(x);submit(y);approve(x);
 assert.equal(L.waiting(f.paid,first.id),1000);tick('2027-01-30');approve(y);tick('2027-01-30','18:00');
 assert.equal(f.paid.payouts.length,1);assert.equal(L.waiting(f.paid,first.id),1000);
 tick('2027-01-31');tick('2027-04-01');
 assert.equal(f.paid.payouts.length,2);assert.equal(L.waiting(f.paid,first.id),0);
 assert.equal(new Set(f.paid.payouts.map(x=>x.id)).size,2);
 assert.deepEqual(f.paid.payouts.map(x=>x.date),['2027-01-31','2027-01-30']);
 assert.equal(L.earned(f.paid.cycles[0],first.id),2000);
});
test('weekly and biweekly routines use separate anchors, survive downtime and preserve child privacy',()=>{
 const {first,second,f,submit,approve,fund,tick,schedule}=create();
 schedule('weekly','2027-02-01');schedule('biweekly','2027-02-03',1,second,'card');
 const [a,,b]=fund();for(const x of [a,b]){submit(x);approve(x)}
 tick('2027-02-16');assert.equal(first.payout.next,'2027-02-22');assert.equal(second.payout.next,'2027-02-17');
 assert.deepEqual(f.paid.payouts.map(x=>x.total),[600,1000]);
 const view=C.scope(f,'child',first.id);assert.equal(view.paid.payouts.length,1);
 assert(!view.paid.payouts[0].destination);assert(!view.kids[0].payout.destination);
 assert(!JSON.stringify(view).includes(second.id));
});
test('monthly dates return to day 31 after February and a paused payout retains earnings',()=>{
 const {first,f,fund,schedule,tick,submit,approve}=create();schedule('monthly');const [x]=fund();submit(x);approve(x);
 schedule('off');tick('2027-02-01');assert.equal(L.waiting(f.paid,first.id),1000);
 schedule('monthly');assert.equal(first.payout.next,'2027-02-28');tick('2027-02-28');
 assert.equal(first.payout.next,'2027-03-31');assert.equal(f.paid.payouts[0].total,1000);
 tick('2028-02-01');assert.equal(first.payout.next,'2028-02-29');
});
test('child schedule changes, mismatched versions and unrecognized payout instruments fail',()=>{
 const {first,parent,child,schedule}=create();
 assert.throws(()=>schedule('weekly','2027-02-30'));assert.throws(()=>schedule('biweekly','2027-01-29'));
 assert.throws(()=>schedule('daily',null,1,first,'untrusted'));
 schedule('daily');const edit={numbers:[],age:10,grade:null,payout:{period:'off',rev:''}};
 assert.throws(()=>parent('settings',edit));edit.payout.rev=first.payout.rev;assert.throws(()=>child('settings',edit));assert.equal(first.payout.period,'daily');
});
test('canceling only one open occurrence returns exactly its amount once and preserves the plan',()=>{
 const {first,f,parent,child,submit,approve,fund,data}=create();const [a,b,c]=fund();
 const cancel={...data(a),state:'todo'};
 assert.throws(()=>child('payCancel',cancel));submit(a);assert.throws(()=>parent('payCancel',cancel));
 parent('payCancel',{...cancel,state:'pending',proof:a.proof});assert.equal(a.state,'unpaid');assert(!a.photo);assert(!a.proof);assert(a.cancelledAt);
 assert.throws(()=>approve(a));assert.throws(()=>parent('payCancel',cancel));
 submit(b);approve(b);assert.throws(()=>parent('payCancel',{...data(b),state:'paid'}));
 assert.equal(L.waiting(f.paid,first.id),1000);assert.equal(c.state,'todo');assert.equal(L.available(f.paid.cycles[0]),600);
 const refund={total:1000,count:1};parent('payReturn',refund);assert.throws(()=>parent('payReturn',refund));
 assert.equal(f.paid.plan.amount,2600);assert.equal(a.state,'returned');assert.equal(a.price+b.price+c.price,2600);
});
test('removing plan rows has revision checks, recalculates custom pricing, and stops the last recurring row',()=>{
 const {f,custom,parent,child,fund}=create();custom.recurring=true;fund();
 const remove={index:0,rev:f.paid.plan.rev};assert.throws(()=>child('payRemovePlan',remove));parent('payRemovePlan',remove);
 assert.equal(f.paid.plan.amount,600);assert.throws(()=>parent('payRemovePlan',remove));
 parent('payRemovePlan',{index:0,rev:f.paid.plan.rev});assert(!f.paid.enabled);assert(!f.paid.plan);assert.equal(f.paid.cycles[0].total,2600);
});
test('removing a future row in a fixed plan leaves this month’s rates unchanged',()=>{
 const {f,custom,parent,fund}=create();const rows=fund({...custom,mode:'fixed',amount:900});
 parent('payRemovePlan',{index:0,rev:f.paid.plan.rev});
 assert.deepEqual(rows.map(x=>x.price),[225,225,450]);assert.equal(L.quote(f.paid.plan,f.kids).rows[0].price,900);
});
