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
test('three hours of use opens work at 2h30, locks at 3h and waits for all three photos',()=>{
 const {act,view,k,add,c,use,f}=setup(),rid=add(),photo='data:image/jpeg;base64,/9j/AAAA';
 use(149);a.equal(view().tasks.length,0);a.throws(()=>act('submit',{rid,i:0,photo},c));
 use(150);a.equal(view().tasks.length,3);a(view().tasks.every(x=>x.early));
 for(let i=0;i<3;i++){
   act('submit',{rid,i,photo},c);
   if(i<2)act('review',{rid,i,proof:k.daily.work[rid].proofs[i].id,approve:true});
 }
 a.equal(f.alerts.filter(x=>x.type==='photo').length,3);
 use(179);a.equal(view().locked,0);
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
test('each subject has fourteen 10-question tests with no repeated prompts across age bands',()=>{
 for(const [age,difficulty] of [[5,1],[8,3],[10,5],[12,8],[13,7],[17,10]]){
   const child={age};
   for(const s of C.subjects){
     const seen=new Set();
     for(let d=0;d<14;d++){
       const test=generate({subjects:[s],difficulty,count:10},child);
       for(const q of test){
         a(!seen.has(q.prompt),q.prompt);seen.add(q.prompt);
         a.equal(q.options.length,4);a.equal(new Set(q.options).size,4);
         a(q.answer>=0&&q.answer<4);a.equal(!!q.tip,age<13);
         a(!/undefined|NaN/.test(JSON.stringify(q)));
       }
     }
     a.equal(seen.size,140);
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
