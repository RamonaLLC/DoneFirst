const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../core');
function setup(){
 const kids=['A','B','C','D','E'].map((s,i)=>C.kid(s,i)),f={kids},ids=kids.map(k=>k.id),t={date:'2026-12-19',day:6,time:'17:00'};
 C.roll(f,t);
 function run(op,data={},kid=ids[0],role='parent'){
   return C.apply(f,{role,kid},{op,kid,date:t.date,...data},t);
 }
 function plan(items,recurring=false){run('chorePlan',{rev:f.chores?.plan?.rev||'',plan:{items,recurring}})}
 return {f,t,kids,ids,run,plan};
}
const photo='data:image/jpeg;base64,/9j/AAAA';
test('independent assignments, one photo each, child isolation and late review',()=>{
 const {f,run,ids,plan,t}=setup();
 plan([{title:'Sweep',kids:ids.slice(0,2),count:2,day:19,cutoff:'18:00'}]);
 assert.equal(f.chores.items.length,4);
 const [a,b]=f.chores.items;
 const send=()=>run('choreSubmit',{item:a.id,photo},a.kid,'child');
 assert.throws(()=>run('choreSubmit',{item:a.id,photo},ids[1],'child'));
 send();assert.throws(send);
 const child=C.scope(f,'child',a.kid);
 assert.equal(child.chores.items.length,2);assert(!child.chores.items[0].photo);assert(!child.chores.plan);
 const review={item:a.id,proof:a.proof,approve:false,note:'Please try again'};
 assert.throws(()=>run('choreReview',review,a.kid,'child'));
 run('choreReview',review);assert.equal(a.state,'retry');send();
 assert.throws(()=>run('choreReview',review));
 t.time='18:00';C.roll(f,t);assert.equal(b.state,'missed');assert.equal(a.state,'pending');
 run('choreReview',{item:a.id,proof:a.proof,approve:true});assert.equal(a.state,'done');assert(!a.photo);
 assert.throws(send);assert.equal(f.kids[0].rules.length,0);
});
test('plans update open work, respect cancellation and repeat once in short months',()=>{
 const {f,ids,run,t,plan}=setup();
 const item={title:'Sweep',kids:ids.slice(0,1),count:2,day:31};
 plan([item],true);
 const [a]=f.chores.items;
 assert.throws(()=>run('choreSubmit',{item:a.id,photo},a.kid,'child'));
 run('choreCancel',{item:a.id,state:a.state});assert.equal(a.state,'cancelled');
 plan([{...f.chores.plan.items[0],title:'Dust'}],true);
 assert.equal(f.chores.items.length,2);assert.equal(f.chores.items.filter(x=>x.title==='Dust').length,1);
 t.date='2027-02-01';C.roll(f,t);C.roll(f,t);
 assert.equal(f.chores.items.filter(x=>x.due==='2027-02-28').length,2);
 const {items,rev}=f.chores.plan;
 run('choreRemovePlan',{slot:items[0].id,rev});
 t.date='2027-03-01';C.roll(f,t);
 assert.equal(f.chores.items.length,4);assert(!f.chores.plan);
});
test('previous families keep their work, pending submissions and no old account fields',()=>{
 const {f,t,kids,ids,run}=setup(),kid=ids[0];
 kids[0].payout={period:'daily'};
 const item={kid,title:'Dishes',count:1,n:1,day:19,price:500,due:t.date};
 f.paid={enabled:true,plan:{items:[{...item,kids:[kid]}],recurring:true},cycles:[{month:'2026-12',date:t.date,items:[
 {...item,id:'a',state:'pending',photo,proof:'abc',sent:t.date+' 16:00'},
 {...item,id:'b',state:'paid',credit:'xyz'},{...item,id:'c',state:'unpaid'}
 ]}],payouts:[{}],checkout:{},returns:[{}]};
 assert(C.roll(f,t));assert(!C.roll(f,t));
 assert.deepEqual(f.chores.items.map(x=>x.state),['pending','done','missed']);
 assert(!/paid|payout|price|credit|checkout|returns/i.test(JSON.stringify(f)));
 assert.equal(f.chores.items[0].photo,photo);
 run('choreReview',{item:'a',proof:'abc',approve:true});assert.equal(f.chores.items[0].state,'done');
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
