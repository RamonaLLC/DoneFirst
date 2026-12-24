'use strict';
// Shared by the server, the hosted family and the offline sample.
const Chores=(()=>{
 const month=t=>t.date.slice(0,7);
 const dayOf=date=>Number(date.slice(-2));
 const dueDate=(period,day)=>{
   const [year,m]=period.split('-').map(Number);
   const last=new Date(Date.UTC(year,m,0)).getUTCDate();
   return period+'-'+String(Math.min(day,last)).padStart(2,'0');
 };
 const expired=(row,t)=>row.due<t.date||row.due===t.date&&!!row.cutoff&&t.time>=row.cutoff;
 const open=row=>['todo','retry'].includes(row.state);
 const closed=row=>['missed','cancelled'].includes(row.state);
 function ensure(ok,message){if(!ok)throw Error(message)}
 function normalize(input,kids){
   ensure(Array.isArray(input)&&input.length,'Add at least one chore.');
   let total=0;
   const items=input.map(item=>{
      const title=String(item.title||'').trim(),count=item.count??1,day=item.day,cutoff=item.cutoff??'';
      ensure(title.length&&title.length<=80,'Name each chore.');
      ensure(Array.isArray(item.kids)&&item.kids.length,'Choose a child for each chore.');
      const people=[...new Set(item.kids)];
      ensure(people.every(id=>kids.some(k=>k.id===id)),'Select a current child.');
      ensure(Number.isInteger(count)&&count>=1&&count<=31,'Use 1 to 31 chores per child.');
      ensure(Number.isInteger(day)&&day>=1&&day<=31,'Choose a day of the month.');
      ensure(typeof cutoff==='string'&&(!cutoff||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(cutoff)&&cutoff!=='00:00'),'Select midnight or a valid cutoff time.');
      total+=people.length*count;
      ensure(total<=1200,'Use at most 1,200 assignments in a plan.');
      ensure(item.photoRequired===undefined||typeof item.photoRequired==='boolean','Choose whether a photo is required.');
      return {title,kids:people,count,day,cutoff,photoRequired:item.photoRequired!==false};
   });
   return {items,total};
 }
 // Import pre-0.6 families once. Copy only scheduling, review and proof fields.
 function migrate(f,t,makeId){
   let changed=false;
   for(const k of f.kids)if('payout' in k){delete k.payout;changed=true}
   for(const alert of f.alerts||[])if(alert.paid){
     delete alert.paid;alert.chore=true;
     alert.text=alert.text.replace('submitted a paid chore','submitted a chore');changed=true;
   }
   if(!('paid' in f))return changed;
   const old=f.paid||{},cycles=old.cycles||[],latest=cycles[0],rows=[];
   const plan=old.plan?.items?.length?{
     rev:makeId(),recurring:!!(old.plan.recurring&&old.enabled),
     month:latest?.month||'',items:old.plan.items.map(({title,kids,count,day,cutoff})=>({
       id:makeId(),title,kids,count,day:day||dayOf(latest?.date||t.date),cutoff:cutoff||''
     }))
   }:null;
   const used=new Set();
   for(const cycle of cycles)for(const x of cycle.items){
     const state=x.cancelledAt?'cancelled':x.state==='paid'?'done':['todo','retry','pending'].includes(x.state)?x.state:'missed';
     const row={id:x.id,kid:x.kid,title:x.title,n:x.n||1,count:x.count||1,cutoff:x.cutoff||'',
       due:x.due||x.sent?.slice(0,10)||cycle.date,state};
     if(x.note)row.note=x.note;
     if(x.sent)row.sent=x.sent;
     if(state==='pending'){row.photo=x.photo;row.proof=x.proof}
     if(state==='done'&&x.paidAt)row.completed=x.paidAt;
     if(cycle===latest&&plan){
       const match=plan.items.find(i=>i.title===x.title&&i.kids.includes(x.kid)&&i.cutoff===row.cutoff&&
         !used.has(i.id+':'+x.kid+':'+row.n)&&dueDate(cycle.month,i.day)===row.due);
       if(match){row.slot=match.id;used.add(match.id+':'+x.kid+':'+row.n)}
     }
     rows.push(row);
   }
   f.chores??={items:rows,plan};
   delete f.paid;
   return true;
 }
 function assign(board,plan,t,makeId,automatic=false){
   const period=month(t),existing=new Map(),added=[],retained=new Set();
   const key=(id,kid,n)=>id+':'+kid+':'+n;
   for(const row of board.items)if(row.slot&&row.due.startsWith(period))existing.set(key(row.slot,row.kid,row.n),row);
   for(const slot of plan.items)for(const kid of slot.kids)for(let n=1;n<=slot.count;n++){
     const row=existing.get(key(slot.id,kid,n));
     const next={slot:slot.id,title:slot.title,kid,n,count:slot.count,due:dueDate(period,slot.day),cutoff:slot.cutoff,photoRequired:slot.photoRequired!==false};
     if(row&&!open(row))continue;
     if(expired(next,t)&&!automatic){
       if(plan.recurring&&next.due<t.date&&!row)continue;
       throw Error('The cutoff for “'+slot.title+'” has passed. Choose a later day or time.');
     }
     if(row)retained.add(row.id);
     added.push({...row,...next,id:row?.id||makeId(),state:row?.state||'todo'});
   }
   // Validate the entire edit before replacing any rows. Keep all submitted and historical work.
   const previous=new Set(board.plan?.items.map(x=>x.id)||[]);
   const keep=board.items.filter(row=>!retained.has(row.id)&&!(previous.has(row.slot)&&row.due.startsWith(period)&&open(row)));
   board.items=added.concat(keep);
   board.plan={...plan,month:period,rev:makeId()};
 }
 function roll(f,t,{makeId}){
   let changed=migrate(f,t,makeId);
   const b=f.chores;
   if(!b)return changed;
   if(b.plan?.recurring&&b.plan.month<month(t)){
      assign(b,b.plan,t,makeId,true);changed=true;
   }
   for(const row of b.items){
     if(open(row)&&expired(row,t)){row.state='missed';changed=true}
     // Older photo-free assignments can be reviewed without sending retrospective alerts.
     if(row.state==='done'&&row.photoRequired===false&&!row.completionId){
       row.completionId=makeId();changed=true;
     }
   }
   return changed;
 }
 function take(f,who,a,t,core){
   const b=f.chores||{items:[],plan:null},parent=who.role==='parent';
   if(a.op==='chorePlan'){
     ensure(parent,'Only a parent can assign chores.');
     ensure((b.plan?.rev||'')===a.rev,'The plan changed. Reopen it and try again.');
     const {items}=normalize(a.plan.items,f.kids),seen=new Set();
     items.forEach((item,i)=>{
       const id=a.plan.items[i].id;
       if(id){
         ensure(!seen.has(id)&&b.plan?.items.some(x=>x.id===id),'Reopen the current plan.');
         seen.add(id);
       }
       item.id=id||core.makeId();
     });
     assign(b,{items,recurring:a.plan.recurring===true},t,core.makeId);
     f.chores=b;return;
   }
   if(a.op==='choreRemovePlan'){
     const plan=b.plan;
     ensure(parent&&plan&&plan.rev===a.rev&&plan.items.some(i=>i.id===a.slot),'Reopen the current plan.');
     plan.items=plan.items.filter(i=>i.id!==a.slot);
     if(plan.items.length)plan.rev=core.makeId();else b.plan=null;
     return;
   }
   const x=b.items.find(i=>i.id===a.item&&i.kid===a.kid);
   ensure(x,'Chore not found.');
   if(a.op==='choreCancel'){
     ensure(parent&&(open(x)||x.state==='pending')&&x.state===a.state&&x.proof===a.proof,'Review the latest assignment before canceling.');
     x.state='cancelled';delete x.photo;delete x.proof;delete x.note;return;
   }
   if(a.op==='choreSubmit'||a.op==='choreComplete'){
     ensure(who.role==='child'&&who.kid===x.kid&&open(x)&&x.due===t.date&&!expired(x,t),'Complete this chore on its due day before the cutoff.');
     if(a.op==='choreComplete'){
       ensure(x.photoRequired===false,'This chore needs a photo for approval.');
       x.state='done';x.completed=t.date+' '+t.time;x.completionId=core.makeId();
       delete x.note;
       const child=f.kids.find(k=>k.id===x.kid);
       const label=x.title+(x.count>1?' ('+x.n+'/'+x.count+')':'');
       core.push(f,child,t,'completion',child.name+' marked “'+label+'” done without a photo.',{completionId:x.completionId,chore:true});
       return;
     }
     ensure(x.photoRequired!==false,'This chore no longer needs a photo. Reopen it to mark it done.');
     ensure(typeof a.photo==='string'&&a.photo.length<495000&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(a.photo),'Choose a valid photo.');
     Object.assign(x,{state:'pending',sent:t.date+' '+t.time,photo:a.photo,proof:core.makeId(),note:''});
     const person=f.kids.find(k=>k.id===x.kid);
     core.push(f,person,t,'photo',person.name+' submitted a chore · '+x.title,{chore:true});return;
   }
   ensure(parent&&a.op==='choreReview'&&typeof a.approve==='boolean','Only a parent can review this photo.');
   ensure(x.state==='pending'&&x.proof&&x.proof===a.proof,'This submission has changed.');
   if(a.approve){x.state='done';x.completed=t.date+' '+t.time}
   else{x.state=expired(x,t)?'missed':'retry';x.note=String(a.note||'').trim().slice(0,120)}
   delete x.photo;delete x.proof;
 }
 function limit(f,kid){
   if(!kid||!f.chores)return;
   f.chores={items:f.chores.items.filter(i=>i.kid===kid).map(({photo,proof,slot,completionId,...row})=>row)};
 }
 return {month,dueDate,expired,open,closed,normalize,roll,take,limit};
})();
if(typeof module!=='undefined')module.exports=Chores;
