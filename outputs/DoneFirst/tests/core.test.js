const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../core');
const generate=require('../questions');
const time={date:'2026-12-21',day:1,time:'09:05'};
function fixture(){
 const p={role:'parent'},k=C.kid('Sam'),f={kids:[k],zone:'America/New_York'};
 const c={role:'child',kid:k.id,device:'phone'};
 C.roll(f,time);
 k.apps=['a','b','c'].map(id=>({id,name:id}));
 const act=(who,op,args)=>C.apply(f,who,{op,kid:k.id,date:time.date,...args},time,generate);
 const add=(options={})=>act(p,'save',{rule:{name:'Desk',targets:['a','b'],days:[1],chores:['Tidy up'],minutes:0,time:'00:00',...options}}).rid;
 const locks=(t=time)=>C.view(k,t).apps.map(a=>a.locked);
 return {p,c,k,f,act,add,locks};
}
test('app groups, several chores, approval, retry and overlapping rules',()=>{
 const {p,c,k,f,act,add,locks}=fixture();
 const rid=add({chores:['Tidy up','Feed the dog']}),other=add({targets:['b']});
 assert.deepEqual(locks(),[true,true,false]);
 const send=i=>act(c,'submit',{rid,i,photo:'data:image/jpeg;base64,/9j/AAA='});
 const review=(i,approve)=>act(p,'review',{rid,i,proof:k.daily.work[rid].proofs[i].id,approve});
 send(0);review(0,false);send(0);send(1);
 assert.equal(C.scope(f,'child',k.id).kids[0].daily.work[rid].proofs[0].photo,undefined);
 review(0,true);
 assert.deepEqual(locks(),[true,true,false]);
 review(1,true);
 assert.deepEqual(locks(),[false,true,false]);
 assert(!k.daily.work[rid].proofs[1].photo);
 act(p,'toggle',{rid:other});assert.deepEqual(locks(),[false,false,false]);
 act(p,'remove',{rid:other});assert.equal(k.rules.length,1);
});
test('group usage adds devices without recounting repeated readings',()=>{
 const {c,act,add,locks}=fixture();
 add({minutes:600});
 for(let i=0;i<3;i++)act(c,'usage',{totals:{a:450,b:20}});
 assert.deepEqual(locks(),[false,false,false]);
 act({...c,device:'tablet'},'usage',{totals:{b:130}});
 assert.deepEqual(locks(),[true,true,false]);
});
test('calendar boundaries, whole catalog and one-day expiry',()=>{
 const {k,f,add,locks}=fixture();
 add({targets:['*'],time:'09:06'});
 assert.deepEqual(locks(),[false,false,false]);
 assert.deepEqual(locks({...time,time:'09:06'}),[true,true,true]);
 add({once:true,days:[]});assert.deepEqual(locks(),[true,true,false]);
 const midnight=C.clock('America/New_York',Date.parse('2026-12-22T05:00:00Z'));
 assert.equal(midnight.time,'00:00');C.roll(f,midnight);
 assert.deepEqual(locks(midnight),[false,false,false]);assert.equal(k.rules.length,1);
});
test('tests require real answers, hide keys, allow retries and reset at local midnight',()=>{
 const {k,f,p,c,act,add,locks}=fixture();
 const rid=add({days:C.allDays,chores:[],quiz:{subjects:C.subjects,level:'Medium',count:5,pass:80}});
 const start=()=>act(c,'start',{rid});
 const grade=(attempt,n)=>act(c,'grade',{rid,attempt,answers:k.daily.work[rid].challenge.questions.map((q,i)=>i<n?q.answer:(q.answer+1)%4)});
 const first=start();
 assert.equal(first.questions[0].answer,undefined);
 assert(!C.scope(f,'child',k.id).kids[0].daily.work[rid].challenge);
 assert(!grade(first.id,3).passed);assert(locks()[0]);
 assert(grade(start().id,4).passed);assert(!locks()[0]);
 assert.throws(()=>act(p,'start',{rid}));
 C.roll(f,{...time,date:'2026-12-22'});assert(locks()[0]);
});
test('each subject and level produces 10 distinct, valid four-option questions',()=>{
 for(const s of C.subjects)for(const level of ['Easy','Medium','Hard']){
   const q=generate({subjects:[s],level,count:10});
   assert.equal(new Set(q.map(a=>a.prompt)).size,10);
   for(const a of q){assert.equal(new Set(a.options).size,4);assert(a.answer>=0&&a.answer<4);}
 }
});
test('child cannot make parent decisions, change another child or skip days',()=>{
 const {c,act,add}=fixture();const rid=add();
 for(const op of ['save','review','toggle','remove','addApp','addKid','rename'])assert.throws(()=>act(c,op,{rid,name:'Test'}));
 assert.throws(()=>act(c,'usage',{kid:'other'}));assert.throws(()=>act(c,'usage',{date:'2026-12-20'}));
});

test('mixed photo settings enforce each chore and keep other tasks locked until complete',()=>{
 const {p,c,k,f,act,add,locks}=fixture();
 const rid=add({chores:['Dishes','Sweep'],chorePhotos:[true,false]});
 const finish=i=>act(c,'complete',{rid,i,photoRequired:false});
 assert.throws(()=>finish(0));assert.throws(()=>act(p,'complete',{rid,i:1}));
 finish(1);assert.throws(()=>finish(1));
 assert.deepEqual(locks(),[true,true,false]);assert(!f.alerts?.length);
 act(c,'submit',{rid,i:0,photo:'data:image/jpeg;base64,/9j/AAA='});
 assert.deepEqual(locks(),[true,true,false]);assert.throws(()=>finish(0));
 act(p,'review',{rid,i:0,proof:k.daily.work[rid].proofs[0].id,approve:true});
 assert.deepEqual(locks(),[false,false,false]);
 assert.deepEqual(f.alerts.map(a=>a.type),['unlock','photo']);
 const legacy=add();delete k.rules.find(x=>x.id===legacy).chorePhotos;
 assert.throws(()=>act(c,'complete',{rid:legacy,i:0}));
 assert.throws(()=>add({chorePhotos:['false']}));
});
