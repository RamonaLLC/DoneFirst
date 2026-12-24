'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const C=require('../core'),generate=require('../questions');
function setup(){
 const k=C.kid('Test'),f={kids:[k]},p={role:'parent'},c={role:'child',kid:k.id,device:'demo'};
 const t={day:0,date:'2026-12-20',time:'15:00'};
 C.roll(f,t);
 k.apps=[{name:'Video',id:'vid'},{name:'Chrome',id:'chrome'}];
 const act=(op,body={},who=p)=>C.apply(f,who,{op,kid:k.id,date:t.date,...body},t,generate);
 const add=extra=>act('save',{rule:{name:'Reading time',targets:['vid'],days:C.allDays,chores:['Bed','Desk','Garden'],minutes:180,time:'00:00',...extra}}).rid;
 const cfg=(extra={})=>act('settings',{age:10,grade:null,numbers:['+1 (202) 555-0111'],prefs:C.defaults,hold:true,...extra});
 const view=()=>C.view(k,t);
 const use=n=>act('usage',{totals:{vid:n}},c);
 return {k,f,p,c,t,add,act,cfg,view,use};
}
test('communication targets and Block All require contacts and reject partial target mixes',()=>{
 const {act,cfg,view,k,add,c,f}=setup();
 for(const id of ['all','calls','texts'])a.throws(()=>add({targets:[id],minutes:0}),/emergency/);
 cfg();
 a.throws(()=>add({targets:['all','vid']}));a.throws(()=>cfg({numbers:['911']}));
 add({targets:['all'],minutes:0});a.deepEqual(view().apps.filter(x=>x.locked).map(x=>x.id),['vid','chrome','calls','texts']);
 a.throws(()=>cfg({numbers:[]}));
 a.deepEqual(k.numbers,['+12025550111']);
 a(!C.scope(f,'child',k.id).kids[0].numbers);
 for(const op of ['settings','skip','read','decision'])a.throws(()=>act(op,{},c));
});
test('early photos hold access through 3h and require all three approvals',()=>{
 const {act,view,k,add,c,use,f}=setup(),rid=add(),photo='data:image/jpeg;base64,/9j/AAAA';
 use(149);a.equal(view().tasks.length,0);a.throws(()=>act('submit',{rid,i:0,photo},c));
 use(150);a.equal(view().tasks.length,3);a(view().tasks.every(x=>x.early));
 for(let i=0;i<3;i++){
   act('submit',{rid,i,photo},c);
   if(i<2)act('review',{rid,i,proof:k.daily.work[rid].proofs[i].id,approve:true});
 }
 a.equal(f.alerts.filter(x=>x.type==='photo').length,3);
 use(179);a.equal(view().locked,1); // A submitted photo holds all targets even in the early window.
 use(180);a.equal(view().locked,1);
 act('review',{rid,i:2,approve:true,proof:k.daily.work[rid].proofs[2].id});
 a.equal(view().locked,0);a.equal(f.alerts[0].type,'unlock');
});
test('retry changes every question, early pass prevents the block, alerts are configurable',()=>{
 const {k,add,f,view,act,use,c,cfg}=setup();cfg({prefs:{test:false}});
 const rid=add({chores:[],quiz:{subjects:['Math','Reading'],difficulty:5,pass:80,count:10}});
 use(150);
 const first=act('start',{rid},c);
 const grade=(id,fail)=>act('grade',{rid,attempt:id,answers:k.daily.work[rid].challenge.questions.map(q=>(q.answer+Number(fail))%4)},c);
 a(!grade(first.id,true).passed);
 const second=act('start',{rid},c);
 a(second.questions.every(q=>q.tip&&!first.questions.some(old=>old.prompt===q.prompt)));
 a(grade(second.id,false).passed);
 use(180);a(!view().locked);a(!f.alerts?.length);
});
test('new app hold, denial, temporary full access, automatic expiry and approval',()=>{
 const {k,f,t,act,view,cfg}=setup();
 const old=[{pkg:'com.test.baseline',name:'Existing'}],items=[...old,{pkg:'com.test.new',name:'New game'}];
 C.discover(f,k,t,old,null);a(!f.alerts);
 C.discover(f,k,t,items,old);a.equal(f.alerts[0].type,'install');
 const game=k.apps.at(-1);a.equal(game.review,'pending');a.equal(view().locked,1);
 cfg({hold:false});a(!view().locked);
 act('decision',{app:game.id,approve:false});a.equal(view().locked,1);
 act('skip',{on:true});a(!view().locked);t.date='2026-12-21';C.roll(f,t);a.equal(view().locked,1);
 act('decision',{app:game.id,approve:true});a(!game.review);a(!view().locked);
});
test('each subject has fourteen 25-question tests with no repeated prompts across age bands',()=>{
 for(const [age,difficulty] of [[5,1],[8,3],[10,5],[12,8],[13,7],[17,10]]){
   const child={age};
   for(const s of C.subjects){
     const seen=new Set();
     for(let d=0;d<14;d++){
       const test=generate({subjects:[s],difficulty,count:25},child);
       for(const q of test){
         a(!seen.has(q.prompt),q.prompt);seen.add(q.prompt);
         a.equal(q.options.length,4);a.equal(new Set(q.options).size,4);
         a(q.answer>=0&&q.answer<4);a.equal(!!q.tip,age<13);
         a(!/undefined|NaN/.test(JSON.stringify(q)));
       }
     }
     a.equal(seen.size,350);
   }
 }
});
test('native warning is accepted once per day without inventing Apple usage minutes',()=>{
 const {add,act,k,view,c}=setup();const rid=add({minutes:600});
 act('usage',{warnings:[rid]},c);a(view().entries[0].early);a.equal(C.used(k,'vid'),0);
 act('usage',{hits:[rid]},c);a.equal(view().locked,1);a(!view().entries[0].early);
});
test('the daily reset sends one unlock alert only for apps that actually reopen',()=>{
 const {f,t,add,view}=setup();
 add({once:true,minutes:0});
 add({minutes:0,targets:['chrome']});
 a.equal(view().locked,2);
 t.date='2026-12-21';t.day=1;t.time='00:00';
 C.roll(f,t);C.roll(f,t);a.equal(view().locked,1);
 a.equal(f.alerts.length,1);a.equal(f.alerts[0].type,'unlock');
 a.match(f.alerts[0].text,/Video/);a.doesNotMatch(f.alerts[0].text,/Chrome/);
});

test('25-question interval retries and later limits all use distinct tests',()=>{
 const {k,f,add,act,c,use,view}=setup();
 const config={subjects:['Science'],difficulty:2,count:25,pass:80};
 for(const count of [2,26,3.5,'25'])a.throws(()=>add({chores:[],quiz:{...config,count}}));
 for(const count of [3,4,11,15,20,24,25]){
   const id=add({chores:[],quiz:{...config,count}});
   act('remove',{rid:id});
 }
 const rid=add({repeatUsage:true,chores:[],quiz:config});
 const first=()=>view().entries[0];
 const prompts=new Set();
 function attempt(round,fail=false){
   const exam=act('start',{rid,round},c);
   a.equal(exam.questions.length,25);
   for(const q of exam.questions){a(!prompts.has(q.prompt));prompts.add(q.prompt);a(!('answer' in q))}
   const work=k.daily.work[first().key];
   const answers=work.challenge.questions.map(q=>(q.answer+Number(fail))%4);
   a.equal(act('grade',{rid,round,attempt:exam.id,answers},c).passed,!fail);
   a.throws(()=>act('grade',{rid,round,attempt:exam.id,answers},c));
 }
 use(150);a(first().early);attempt(1,true);attempt(1);
 a.equal(first().limit,360);a(!first().available);
 use(180);a(!view().locked);
 act('usage',{hits:[rid],warnings:[rid]},c);
 use(329);a(!first().early);
 use(330);a(first().early);
 use(360);a(view().locked);
 a.throws(()=>act('start',{rid,round:1},c));attempt(2);
 a(!view().locked);a.equal(first().limit,540);
 use(540);a(view().locked);attempt(3);
 a.equal(prompts.size,100);a(!view().locked);
 a.equal(f.alerts.filter(n=>n.type==='unlock').length,2);
});
test('advancing several intervals never skips a task, and old completion returns preserve later work',()=>{
 const {k,f,add,act,c,use,view,t}=setup();
 const rid=add({minutes:60,repeatUsage:true,chores:['Tidy'],chorePhotos:[false]});
 const finish=round=>act('complete',{rid,i:0,round},c);
 use(180);finish(1);a.equal(view().locked,1);
 const completionId=f.alerts[0].completionId;
 a.throws(()=>finish(1));finish(2);a.equal(view().locked,1);
 finish(3);a.equal(view().locked,0);
 act('returnCompletion',{completionId});a(view().locked);
 finish(1);a(!view().locked);a.equal(view().entries[0].limit,240);
 t.date='2026-12-21';t.day=1;C.roll(f,t);
 a.equal(view().entries[0].limit,60);a.deepEqual(k.daily.work,{});
});
test('a short interval can be completed early only once before its boundary',()=>{
 const {add,act,c,use,view}=setup();
 const rid=add({minutes:15,repeatUsage:true,chores:['Read'],chorePhotos:[false]});
 act('complete',{rid,i:0,round:1},c);
 a(!view().entries[0].available);
 a.throws(()=>act('complete',{rid,i:0,round:2},c));
 use(15);a(view().entries[0].early);use(30);a.equal(view().locked,1);
});
test('a denied photo survives midnight without granting the next interval',()=>{
 const {k,f,t,add,act,c,use,view}=setup();
 const rid=add({repeatUsage:true,chores:['Dishes'],targets:['vid','chrome']});
 use(180);act('submit',{rid,round:1,i:0,photo:'data:image/jpeg;base64,/9j/AAAA'},c);
 const proof=k.daily.work[rid].proofs[0].id;
 act('review',{rid,round:1,i:0,proof,approve:false,note:'Try again'});
 t.date='2026-12-21';t.day=1;C.roll(f,t);
 const carry=k.rules.find(r=>r.carry);
 a.equal(view().locked,2);a.equal(view().tasks[0].note,'Try again');
 act('submit',{rid:carry.id,i:0,photo:'data:image/jpeg;base64,/9j/AAAA'},c);
 t.date='2026-12-22';t.day=2;C.roll(f,t);
 a.equal(view().locked,2);a.equal(view().tasks[0].state,'pending');
 act('review',{rid:carry.id,i:0,proof:view().tasks[0].id,approve:true});
 a.equal(view().locked,0);a.equal(k.rules.length,1);
 use(180);a.equal(view().locked,2);
});
