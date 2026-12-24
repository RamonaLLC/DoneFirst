'use strict';
// The server and the standalone preview use this same calendar and access policy.
const Core = (() => {
  const chores=typeof module!=='undefined'?require('./chores'):Chores;
  const weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const subjects = ['Math','Science','Reading','Geography'];
  const allDays = [0,1,2,3,4,5,6];
  const makeId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), x=>x.toString(16).padStart(2,'0')).join('');
  function need(ok, msg='Check your entries and try again.') { if (!ok) throw new Error(msg); }
  function clean(value, max=60) {
    need(typeof value==='string' && value.trim().length && value.trim().length<=max, `Enter a name up to ${max} characters.`);
    return value.trim();
  }
  const dateFormats=new Map();
  function clock(zone,now=Date.now()) {
    if(!dateFormats.has(zone)) dateFormats.set(zone,new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',weekday:'short'}));
    const parts=Object.fromEntries(dateFormats.get(zone).formatToParts(now).map(x=>[x.type,x.value]));
    return {date:parts.year+'-'+parts.month+'-'+parts.day, day:weekdays.indexOf(parts.weekday),time:parts.hour+':'+parts.minute};
  }
  const channels=[{id:'calls',name:'Calls',style:'calls'},{id:'texts',name:'Texts',style:'texts'}];
  const comm=r=>r.targets.some(x=>['all','calls','texts'].includes(x));
  const wide=r=>r.targets.includes('all')||r.targets.includes('*');
  const defaults={photo:true,completion:true,test:true,unlock:true,install:true};
  const levelOf=q=>q.difficulty||({Easy:2,Medium:5,Hard:9}[q.level]||5);
  const gradeOf=k=>k.grade??Math.max(0,Math.min(12,(k.age||10)-5));
  function kid(name,color=0) {return {id:makeId(),name:clean(name,26),color,apps:[],rules:[],daily:null,age:10,grade:null,numbers:[],hold:true};}
  function push(fam,k,t,type,text,extra={}){
    if(fam.prefs?.[type]===false)return;
    fam.alerts??=[];
    fam.alerts.unshift({id:makeId(),kid:k.id,date:t.date,time:t.time,type,text,...extra});
    fam.alerts.length=Math.min(fam.alerts.length,80);
  }
  function discover(fam,k,t,apps,previous){
    const known=new Set(previous?.map(a=>a.pkg)||[]);
    for(const app of apps){
      if(!app.pkg||known.has(app.pkg))continue;
      let entry=k.apps.find(a=>a.pkg===app.pkg);
      const fresh=!!previous;
      if(!entry){
        entry={id:makeId(),pkg:app.pkg,name:clean(app.name,36),style:app.style||'game',category:app.category||'App'};
        k.apps.push(entry);
        if(fresh)entry.review='pending';
      }
      if(fresh){
        entry.installed=t.date;
        push(fam,k,t,'install',k.name+' installed '+entry.name+'.',{app:entry.id});
      }
    }
  }
  // Each occurrence has its own proofs, quiz attempt and device warning.
  const slot=(id,round)=>round===1?id:id+'.'+round;
  const belongs=(key,id)=>key===id||key.startsWith(id+'.');
  const finished=(r,w)=>!!w&&(!r.quiz||w.passed===true)&&r.chores.every((_,i)=>w.proofs[i]?.state==='done');
  function clearRule(k,id){
    for(const map of [k.daily.work,k.daily.hits,k.daily.warnings||{}]){
      for(const key of Object.keys(map))if(belongs(key,id))delete map[key];
    }
  }
  function carryPhotos(k,date){
    const saved=[];
    for(const [key,w] of Object.entries(k.daily?.work||{})){
      const rule=k.rules.find(r=>belongs(key,r.id));
      if(!rule)continue;
      const chores=[],proofs={};
      rule.chores.forEach((title,i)=>{
        const proof=w.proofs[i];
        if(rule.chorePhotos?.[i]!==false&&['pending','retry'].includes(proof?.state)){
          proofs[chores.length]=proof;chores.push(title);
        }
      });
      if(chores.length){
        const id=rule.carry?rule.id:makeId();
        saved.push({rule:{...rule,id,carry:true,once:date,minutes:0,repeatUsage:false,time:'00:00',
          name:rule.carry?rule.name:'Photo review · '+rule.name.slice(0,44),chores,chorePhotos:chores.map(()=>true),quiz:null},proofs});
      }
    }
    return saved;
  }
  function roll(fam,t) {
    let changed=false;
    for(const k of fam.kids) if(k.daily?.date!==t.date) {
      const old=k.daily?.date;
      const before=old?view(k,{date:old,day:new Date(old+'T12:00:00Z').getUTCDay(),time:'23:59'}).apps.filter(a=>a.locked).map(a=>a.id):[];
      const carry=carryPhotos(k,t.date);
      k.daily={date:t.date,byDevice:{},hits:{},warnings:{},work:{},skip:false};
      k.rules=k.rules.filter(r=>!r.carry&&(!r.once||r.once>=t.date));
      // Reset today's usage independently of yesterday's photos still under review.
      for(const {rule,proofs} of carry){k.rules.push(rule);k.daily.work[rule.id]={proofs}}
      if(before.length)reportUnlocked(fam,k,t,before);
      changed=true;
    }
    // Assign stable IDs to work completed before photo-free reviews were introduced.
    for(const k of fam.kids)for(const r of k.rules){
      const work=k.daily.work[r.id];
      if(!work)continue;
      for(const [i,entry] of Object.entries(work.proofs)){
        if(entry.state==='done'&&r.chorePhotos?.[i]===false&&!entry.completionId){
          entry.completionId=makeId();changed=true;
        }
      }
    }
    return chores.roll(fam,t,{makeId})||changed;
  }
  function rule(k,r,t) {
    const targets=[...new Set(r.targets)];
    need(targets.length && (targets.length===1&&wide({targets}) || targets.every(id=>channels.some(c=>c.id===id)||k.apps.some(a=>a.id===id&&!a.review))),'Select apps or Block All.');
    if(comm({targets}))need(k.numbers?.length,'Add an emergency number in Settings first.');
    const days=allDays.filter(d=>r.days.includes(d));
    const once=r.once?t.date:'';
    need(once||days.length,'Choose at least one day.');
    const chores=r.chores.map(c=>clean(c,80));
    need(r.chorePhotos===undefined||Array.isArray(r.chorePhotos)&&r.chorePhotos.length===chores.length&&r.chorePhotos.every(x=>typeof x==='boolean'),'Choose a photo setting for each chore.');
    const chorePhotos=chores.map((_,i)=>r.chorePhotos?.[i]!==false);
    need(chores.length||r.quiz,'Add a test or chores.');
    let quiz=null;
    if (r.quiz) {
      const {count,pass}=r.quiz;
      const difficulty=levelOf(r.quiz);
      const level=difficulty<=3?'Easy':difficulty<=7?'Medium':'Hard';
      const selected=subjects.filter(s=>r.quiz.subjects.includes(s));
      need(selected.length && Number.isInteger(difficulty)&&difficulty>=1&&difficulty<=10,'Pick a subject and difficulty.');
      need(Number.isInteger(count)&&count>=3&&count<=25&&[50,60,70,80,90,100].includes(pass),'Choose a test length and passing score.');
      need(count>=selected.length,'Choose enough questions to cover all selected subjects.');
      quiz={subjects:selected,level,count,pass,difficulty};
    }
    need(/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(r.time),'Choose a start time.');
    need(Number.isInteger(r.minutes)&&r.minutes>=0&&r.minutes<=1440,'Choose up to 24 hours of daily use.');
    need(!r.minutes||wide({targets})||targets.some(id=>k.apps.some(a=>a.id===id)),'Usage limits need a measurable app. Set a start time for calls and texts.');
    need(r.repeatUsage===undefined||typeof r.repeatUsage==='boolean','Choose how often the limit applies.');
    need(!r.repeatUsage||r.minutes>0,'A repeating limit needs a positive duration.');
    return {id:makeId(),name:clean(r.name),targets,days,once,time:r.time,minutes:r.minutes,repeatUsage:r.repeatUsage===true,chores,chorePhotos,quiz,paused:false};
  }
  function used(k,id) {
    return Object.values(k.daily.byDevice).reduce((sum,u)=>sum+(u[id]||0),0);
  }
  function evaluate(k,r,t) {
    const ids=wide(r)?[...k.apps.map(a=>a.id),...(r.targets.includes('all')?['calls','texts']:[])]:r.targets;
    const minutes=ids.reduce((s,id)=>s+used(k,id),0);
    const scheduled=!r.paused&&(r.once?r.once===t.date:r.days.includes(t.day));
    let round=1;
    // Advance only after every condition passes. A jump in usage cannot skip unfinished work.
    if(r.repeatUsage)while(finished(r,k.daily.work[slot(r.id,round)]))round++;
    const key=slot(r.id,round),limit=r.minutes*round;
    const warnAt=Math.max(0,limit-30,limit-r.minutes);
    const work=k.daily.work[key]||{proofs:{}};
    const tasks=r.chores.map((title,i)=>({rid:r.id,round,i,title,type:'chore',photoRequired:r.chorePhotos?.[i]!==false,state:'todo',...work.proofs[i]}));
    if(r.quiz)tasks.push({rid:r.id,round,i:-1,title:r.quiz.subjects.join(' + ')+' test',type:'quiz',state:work.passed?'done':'todo',score:work.score});
    const required=tasks.filter(x=>x.photoRequired);
    const photoHold=required.some(x=>x.state!=='todo')&&required.some(x=>x.state!=='done');
    const reached=minutes>=limit||!!k.daily.hits[key];
    const active=scheduled&&t.time>=r.time&&(reached||photoHold);
    const early=scheduled&&t.time>=r.time&&!active&&limit>0&&(minutes>=warnAt||!!k.daily.warnings?.[key]);
    const done=finished(r,work);
    return {ids,minutes,round,key,limit,warnAt,reached,photoHold,scheduled,active,early,available:active||early,done,tasks,locked:active&&!done&&!k.daily.skip,rule:r};
  }
  // A parent can reopen an earlier completion while a later photo is still waiting.
  function pendingPhotos(k){
    const photos=[];
    for(const [key,work] of Object.entries(k.daily.work)){
      const rule=k.rules.find(r=>belongs(key,r.id));
      if(!rule)continue;
      const round=key===rule.id?1:Number(key.slice(rule.id.length+1));
      for(const [index,proof] of Object.entries(work.proofs)){
        if(proof.state==='pending')photos.push({...proof,i:Number(index),rid:rule.id,round,title:rule.chores[index],person:k});
      }
    }
    return photos;
  }
  function view(k,t) {
    const entries=k.rules.map(r=>evaluate(k,r,t));
    const managed=channels.filter(c=>entries.some(e=>e.ids.includes(c.id)));
    const apps=[...k.apps,...managed].map(a=>{
      const rules=entries.filter(e=>e.ids.includes(a.id));
      const held=a.review==='denied'||(a.review==='pending'&&k.hold!==false);
      return {...a,held,used:used(k,a.id),rules,locked:!k.daily.skip&&(held||rules.some(e=>e.locked))};
    });
    const tasks=entries.filter(e=>e.available).flatMap(e=>e.tasks.map(task=>({...task,early:e.early})));
    return {entries,apps,tasks,done:tasks.filter(x=>x.state==='done').length,locked:apps.filter(a=>a.locked).length};
  }
  function scope(fam,role,kidId) {
    const copy=structuredClone(fam);
    chores.limit(copy,role==='child'?kidId:null);
    if(role==='child'){
      copy.kids=copy.kids.filter(k=>k.id===kidId);
      delete copy.alerts;delete copy.prefs;
      for(const k of copy.kids) {delete k.history;delete k.numbers;}
    }
    for (const k of copy.kids) for(const w of Object.values(k.daily.work)) {
      delete w.challenge;
      if(role==='child') for(const proof of Object.values(w.proofs)){delete proof.photo;delete proof.completionId;}
    }
    return copy;
  }
  // The ID belongs to a single completion, never to a reusable chore or a day.
  function findCompletion(fam,k,id){
    if(!k||typeof id!=='string'||!id)return;
    const item=fam.chores?.items.find(x=>x.kid===k.id&&x.state==='done'&&x.photoRequired===false&&x.completionId===id);
    if(item)return {item};
    for(const [key,work] of Object.entries(k.daily.work)){
      const rule=k.rules.find(r=>belongs(key,r.id));
      if(!rule)continue;
      const i=rule.chores.findIndex((_,i)=>rule.chorePhotos?.[i]===false&&work.proofs[i]?.state==='done'&&work.proofs[i].completionId===id);
      if(i!==-1)return {rule,i,key,proof:work.proofs[i]};
    }
  }
  function returnCompletion(fam,k,a,t){
    const found=findCompletion(fam,k,a.completionId);
    need(found,'This completion has changed. Check the latest chore before sending it back.');
    const note=String(a.note||'').trim().slice(0,120);
    const {item,rule,i}=found;
    if(item){
      const late=chores.expired(item,t);
      need(!late||a.acceptMissed===true,'The deadline passed. Reopen the chore to mark it missed.');
      item.state=late?'missed':'retry';
      item.note=note;
      delete item.completed;delete item.completionId;
    }else{
      need(k.daily.date===t.date,'A new day has started. Check today’s tasks.');
      k.daily.work[found.key].proofs[i]={state:'retry',note};
      // A returned early completion becomes due now. Explicit passes and pauses still win.
      if(rule.minutes)k.daily.hits[found.key]=true;
    }
    const alert=fam.alerts?.find(n=>n.type==='completion'&&n.completionId===a.completionId&&n.kid===k.id);
    if(alert){alert.read=true;alert.returned=true;}
    return {missed:item?.state==='missed',locked:!!rule&&evaluate(k,rule,t).locked};
  }
  function change(fam,who,a,t,generate) {
    const parent=who.role==='parent';
    const k=fam.kids.find(k=>k.id===a.kid);
    need(parent||who.kid===a.kid,'This device is assigned to another child.');
    need(a.date===t.date,'A new day has started. Refresh to see today’s tasks.');
    if(a.op==='addKid'&&parent) {
      need(fam.kids.length<15,'This family already has 15 children.');
      const child=kid(a.name,fam.kids.length%5);
      fam.kids.push(child); roll(fam,t); return {kid:child.id};
    }
    need(k,'Select a child first.');
    if(a.op.startsWith('chore'))return chores.take(fam,who,a,t,{makeId,push});
    const r=k.rules.find(r=>r.id===a.rid);
    if(a.op==='readNotes'&&!parent){
       need(Array.isArray(a.ids));
       for(const item of k.notes||[])if(!item.read&&a.ids.includes(item.id))item.read=t.date+' '+t.time;
       return;
    }
    if(parent) switch(a.op) {
      case 'noteAdd':{
        const text=clean(a.text,750);
        (k.notes??=[]).unshift({id:makeId(),date:t.date,time:t.time,text});
        return;
      }
      case 'portrait':{
        need(a.photo===''||typeof a.photo==='string'&&a.photo.length<=100000&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(a.photo),'Choose a smaller photo.');
        if(a.photo)k.portrait=a.photo;else delete k.portrait;
        return;
      }
      case 'settings':{
        need(Number.isInteger(a.age)&&a.age>=4&&a.age<=18,'Choose an age from 4 to 18.');
        need(a.grade===null||Number.isInteger(a.grade)&&a.grade>=0&&a.grade<=12,'Choose a grade.');
        const numbers=[...new Set(a.numbers.map(n=>n.trim().replace(/[ ().-]/g,'')).filter(Boolean))];
        need(numbers.every(n=>/^\+?[0-9]{7,15}$/.test(n)),'Use complete emergency contact numbers with 7 to 15 digits.');
        need(numbers.length||!k.rules.some(comm),'Keep an emergency contact while a communication rule exists.');
        Object.assign(k,{age:a.age,grade:a.grade,numbers,hold:!!a.hold});
        fam.prefs=Object.fromEntries(Object.keys(defaults).map(key=>[key,a.prefs?.[key]!==false]));
        return;
      }
      case 'skip':k.daily.skip=!!a.on;return;
      case 'read':for(const item of fam.alerts||[])if(!a.id||a.id===item.id)item.read=true;return;
      case 'returnCompletion':return returnCompletion(fam,k,a,t);
      case 'decision':{
        const app=k.apps.find(x=>x.id===a.app);
        need(app?.review,'This app has already been approved.');
        if(a.approve)delete app.review;else app.review='denied';
        return;
      }
      case 'rename': k.name=clean(a.name,26);return;
      case 'addApp': {
        const name=clean(a.name,36);
        need(!k.apps.some(b=>b.name.toLowerCase()===name.toLowerCase()),'Choose a unique app name.');
        const pkg=a.pkg?clean(a.pkg,150):'';
        need(!pkg||/^[a-zA-Z][\w]*(?:\.[\w]+)+$/.test(pkg)&&!k.apps.some(b=>b.pkg===pkg),'Enter a unique Android package name, such as com.example.app.');
        const app={name,id:makeId(),pkg,style:['game','play','music','chat','book','art'].includes(a.style)?a.style:'game'};
        k.apps.push(app);return {app:app.id};
      }
      case 'save': {
        need(!a.rid||r,'This rule has changed. Reopen it and try again.');
        need(r||k.rules.length<60,'This child has 60 rules already.');
        const next=rule(k,a.rule,t);
        if(r) {
          k.rules.splice(k.rules.indexOf(r),1,next);
          clearRule(k,r.id);
        } else k.rules.unshift(next);
        return {rid:next.id};
      }
      case 'toggle': need(r); r.paused=!r.paused; return;
      case 'remove': need(r); k.rules.splice(k.rules.indexOf(r),1);clearRule(k,r.id);return;
      case 'review': {
        need(r&&Number.isInteger(a.i)&&Number.isInteger(a.round??1)&&(a.round??1)>=1&&typeof a.approve==='boolean'&&typeof a.proof==='string','Choose a photo and a decision.');
        const key=slot(r.id,a.round??1),work=k.daily.work[key];
        const proof=work?.proofs[a.i];
        need(proof?.state==='pending'&&proof.id===a.proof&&!!proof.photo,'That submission has already changed.');
        proof.state=a.approve?'done':'retry';
        proof.note=a.approve?'':String(a.note||'').trim().slice(0,120);
        delete proof.photo;
        if(r.carry&&finished(r,work)){k.rules.splice(k.rules.indexOf(r),1);clearRule(k,r.id)}
        return;
      }
    }
    need(!parent,'Use a child device to complete tasks.');
    if(a.op==='usage') {
      const totals=k.daily.byDevice[who.device]??={};
      for (const app of k.apps) {
        const val=a.totals?.[app.id];
        if(Number.isFinite(val)&&val>=0&&val<=1440) totals[app.id]=Math.max(val,totals[app.id]||0);
      }
      const keys=new Set(k.rules.filter(x=>x.minutes).map(x=>evaluate(k,x,t).key));
      for(const id of a.hits||[])if(keys.has(id))k.daily.hits[id]=true;
      for(const id of a.warnings||[])if(keys.has(id))(k.daily.warnings??={})[id]=true;
      return;
    }
    const entry=r&&evaluate(k,r,t);
    need(entry?.available,'This task is no longer active.');
    need(!r.repeatUsage||a.round===entry.round,'This usage interval has changed. Reopen the current task.');
    const w=k.daily.work[entry.key]??={proofs:{}};
    if(a.op==='submit'||a.op==='complete') {
      need(Number.isInteger(a.i)&&!!r.chores[a.i]&&!['done','pending'].includes(w.proofs[a.i]?.state),'This chore was already submitted.');
      if(a.op==='complete'){
        need(who.role==='child'&&r.chorePhotos?.[a.i]===false,'This chore needs a photo for approval.');
        w.proofs[a.i]={state:'done',at:t.time,completionId:makeId()};return;
      }
      need(r.chorePhotos?.[a.i]!==false,'This chore does not need a photo. Reopen it to mark it done.');
      need(typeof a.photo==='string' && a.photo.length<495000 && /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(a.photo),'Choose a smaller photo.');
      w.proofs[a.i]={state:'pending',photo:a.photo,at:t.time,sentOn:t.date,id:makeId()};return;
    }
    need(r.quiz&&!w.passed,'This test is already complete.');
    if(a.op==='start') {
      w.challenge??={id:makeId(),questions:generate(r.quiz,k,t)};
      return {id:w.challenge.id,questions:w.challenge.questions.map(({answer,...q})=>q)};
    }
    need(a.op==='grade'&&w.challenge&&w.challenge.id===a.attempt,'Restart the test to try again.');
    const questions=w.challenge.questions;
    need(Array.isArray(a.answers)&&a.answers.length===questions.length&&a.answers.every(x=>Number.isInteger(x)&&x>=0&&x<4),'Answer every question.');
    const score=questions.filter((q,i)=>a.answers[i]===q.answer).length;
    w.passed=score*100>=r.quiz.pass*questions.length; w.score=score;
    delete w.challenge;
    return {passed:w.passed,score,total:questions.length};
  }
  function reportUnlocked(fam,k,t,before){
    const open=view(k,t).apps.filter(x=>before.includes(x.id)&&!x.locked);
    if(open.length)push(fam,k,t,'unlock',k.name+' can now use '+open.map(x=>x.name).join(', ')+'.');
  }
  function apply(fam,who,a,t,generate){
    const k=fam.kids.find(k=>k.id===a.kid);
    const before=k?view(k,t).apps.filter(x=>x.locked).map(x=>x.id):[];
    const result=change(fam,who,a,t,generate);
    if(k){
      const rule=k.rules.find(r=>r.id===a.rid);
      if(a.op==='submit')push(fam,k,t,'photo',k.name+' sent a photo for “'+rule.chores[a.i]+'”.');
      if(a.op==='grade')push(fam,k,t,'test',k.name+(result.passed?' passed ':' finished ')+rule.quiz.subjects.join(' + ')+' · '+result.score+'/'+result.total+'.');
      if(before.length)reportUnlocked(fam,k,t,before);
      if(a.op==='complete'){
        const {completionId}=k.daily.work[slot(rule.id,rule.repeatUsage?a.round:1)].proofs[a.i];
        push(fam,k,t,'completion',k.name+' marked “'+rule.chores[a.i]+'” done without a photo.',{completionId});
      }
    }
    return result;
  }
  return {clock,roll,rule,view,evaluate,used,scope,apply,kid,subjects,allDays,weekdays,makeId,need,clean,levelOf,gradeOf,comm,wide,channels,defaults,discover,push,findCompletion,pendingPhotos};
})();
if(typeof module!=='undefined') module.exports=Core;
