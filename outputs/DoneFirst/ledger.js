'use strict';
// All money is integer USD cents. Funded amounts never change. Cancellations leave a returnable audit record.
const Ledger=(()=>{
 const ensure=(x,msg)=>{if(!x)throw Error(msg||'Check the paid chore details.')};
 const month=t=>t.date.slice(0,7);
 const record=f=>f.paid??={cycles:[],plan:null};
 function quote(input,children){
   ensure(['fixed','custom'].includes(input.mode),'Choose a balance type.');
   ensure(['card','bank'].includes(input.source),'Choose a funding method.');
   ensure(Array.isArray(input.items)&&input.items.length>0,'Add at least one chore.');
   const fixed=input.mode==='fixed',items=[],rows=[];
   for(const item of input.items){
     const title=String(item.title||'').trim(),count=item.count,price=fixed?0:item.price;
     ensure(Array.isArray(item.kids),'Choose at least one child.');
     const kids=[...new Set(item.kids)];
     ensure(title.length&&title.length<=80,'Name each chore.');
     ensure(kids.length&&kids.every(id=>children.some(k=>k.id===id)),'Choose a child for each chore.');
     ensure(Number.isInteger(count)&&count>=1&&count<=31,'Use 1 to 31 occurrences per chore each month.');
     ensure(fixed||Number.isSafeInteger(price)&&price>0,'Enter a positive price for every chore.');
     const day=item.day??0;
     ensure(Number.isInteger(day)&&day>=0&&day<=31,'Choose a due day.');
     ensure(rows.length+count*kids.length<=1200,'This plan exceeds 1,200 assignments. Reduce occurrences.');
     const cutoff=item.cutoff??'';
     ensure(typeof cutoff==='string'&&(!cutoff||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(cutoff)&&cutoff!=='00:00'),'Choose midnight or a valid cutoff time.');
     items.push({title,kids,count,price,day,cutoff});
     for(const kid of kids)for(let n=1;n<=count;n++)rows.push({kid,title,count,n,price,day,cutoff});
   }
   const people=children.filter(c=>rows.some(r=>r.kid===c.id));
   const total=fixed?input.amount:rows.reduce((sum,r)=>sum+r.price,0);
   ensure(Number.isSafeInteger(total)&&total>0&&total<=99999999,'Use a positive total up to $999,999.99.');
   function share(sum,count,i){return Math.floor(sum/count)+(i<sum%count?1:0)}
   const shares=people.map((person,index)=>{
     const tasks=rows.filter(r=>r.kid===person.id);
     if(fixed){
       const portion=share(total,people.length,index);
       tasks.forEach((r,i)=>{r.price=share(portion,tasks.length,i);ensure(r.price>0,'Increase the balance to pay at least one cent per chore.')});
     }
     return {kid:person.id,count:tasks.length,amount:tasks.reduce((sum,r)=>sum+r.price,0)};
   });
   ensure(rows.reduce((sum,r)=>sum+r.price,0)===total);
   return {items,rows,shares,total,mode:input.mode,source:input.source,recurring:!!input.recurring};
 }
 function dueDate(t,row){
   const [year,m,first]=t.date.split('-').map(Number);
   const last=new Date(Date.UTC(year,m,0)).getUTCDate();
   const day=row.day?Math.max(first,Math.min(last,row.day)):first;
   return month(t)+'-'+String(day).padStart(2,'0');
 }
 const expired=(row,t)=>row.due<t.date||row.due===t.date&&!!row.cutoff&&t.time>=row.cutoff;
 const shift=(date,n)=>new Date(Date.parse(date+'T12:00:00Z')+86400000*n).toISOString().slice(0,10);
 function monthlyDate(date,day,offset=0){
   const [y,m]=date.split('-').map(Number);
   const last=new Date(Date.UTC(y,m+offset,0)).getUTCDate();
   return new Date(Date.UTC(y,m+offset-1,Math.min(day,last))).toISOString().slice(0,10);
 }
 const cadence={daily:1,weekly:7,biweekly:14,monthly:0};
 function configure(k,input,t,core){
   ensure(input&&input.rev===(k.payout?.rev||''),'Payout settings changed. Reopen the profile.');
   if(input.period==='off'){if(k.payout?.period)k.payout={rev:core.makeId()};return}
   const {period,destination}=input;
   ensure(Object.hasOwn(cadence,period),'Choose a payout schedule.');
   ensure(['card','bank'].includes(destination),'Choose a practice destination.');
   const day=period==='monthly'?input.day:0;
   ensure(!day&&period!=='monthly'||Number.isInteger(day)&&day>=1&&day<=31,'Choose a day of the month.');
   const prior=k.payout;
   let next=period==='monthly'?monthlyDate(t.date,day):period==='daily'?shift(t.date,1):input.first;
   if(period==='monthly'&&next<=t.date)next=monthlyDate(t.date,day,1);
   ensure(typeof next==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(next)&&next>t.date&&next<=shift(t.date,366)&&Number.isFinite(Date.parse(next))&&shift(next,0)===next,'Choose a future first payout within one year.');
   if(prior?.period===period&&prior.day===day&&prior.next===next&&prior.destination===destination)return;
   k.payout={rev:core.makeId(),destination,period,day,next};
 }
 // The ledger models practice destinations only. Each credit is linked to at most one payout.
 function settle(f,t,core){
   let changed=false;
   for(const kid of f.kids){
     const plan=kid.payout;
     if(!plan?.period||plan.next>t.date)continue;
     const credits=f.paid.cycles.flatMap(b=>b.items.filter(i=>i.kid===kid.id&&i.state==='paid'&&!i.disbursement));
     while(plan.next<=t.date){
       const date=plan.next;
       const rows=credits.filter(i=>!i.disbursement&&i.paidAt?.slice(0,10)<date);
       if(rows.length){
         const id=core.makeId();
         for(const row of rows)row.disbursement=id;
         (f.paid.payouts??=[]).unshift({id,kid:kid.id,date,destination:plan.destination,total:value(rows),count:rows.length});
       }
       plan.next=plan.period==='monthly'?monthlyDate(date,plan.day,1):shift(date,cadence[plan.period]);
       changed=true;
     }
   }
   return changed;
 }
 const waiting=(p,kid)=>value((p?.cycles||[]).flatMap(b=>b.items.filter(i=>i.kid===kid&&i.state==='paid'&&!i.disbursement)));
 const closed=i=>i.state==='unpaid'||i.state==='returned';
 const value=rows=>rows.reduce((sum,i)=>sum+i.price,0);
 const available=b=>value((b?.items||[]).filter(i=>i.state!=='paid'&&!closed(i)));
 const unpaid=p=>(p?.cycles||[]).flatMap(b=>b.items.filter(i=>i.state==='unpaid'));
 function fund(f,t,core,receipt=null){
   const p=record(f),period=month(t);
   ensure(p.plan,'Save the plan before funding it.');
   ensure(!p.cycles.some(b=>b.month===period),'This month is already funded.');
   ensure(!p.checkout||receipt,'Finish or cancel the test checkout before funding.');
   ensure(!receipt||!p.cycles.some(b=>b.receipt===receipt),'This transaction is already recorded.');
   const q=quote(p.plan,f.kids);
   const cycle={month:period,total:q.total,date:t.date,source:q.source,mode:q.mode,receipt,items:q.rows.map(r=>({...r,due:dueDate(t,r),id:core.makeId(),state:'todo'}))};
   if(!receipt)ensure(!cycle.items.some(i=>expired(i,t)),'A cutoff has already passed. Edit the plan to choose a later time or day.');
   p.cycles.unshift(cycle);
   return cycle;
 }
 function roll(f,t,core){
    if(!f.paid&&!f.kids.some(k=>k.payout?.period))return false;
    const p=record(f);
    let changed=settle(f,t,core);
    if(p.plan?.recurring&&p.enabled&&!p.checkout&&!p.cycles.some(c=>c.month===month(t))){
      fund(f,{...t,time:'00:00'},core);changed=true;
    }
    for(const cycle of p.cycles)for(const item of cycle.items){
      if(!item.due){item.due=item.sent?.slice(0,10)||cycle.date;changed=true;}
      if(expired(item,t)&&['todo','retry'].includes(item.state)){
        item.state='unpaid';changed=true;
      }
    }

    return changed;
 }
 function take(f,who,a,t,core){
   const p=record(f),parent=who.role==='parent';
   if(a.op==='payPlan'&&parent){
      ensure(!p.checkout,'Cancel test billing before editing.');
      ensure((p.plan?.rev||'')===a.rev,'This plan changed. Reopen it before saving.');
      const q=quote(a.plan,f.kids);
      p.plan={items:q.items,mode:q.mode,amount:q.total,source:q.source,recurring:q.recurring,rev:core.makeId()};
      p.enabled=p.cycles.some(c=>c.month===month(t))&&q.recurring;
      return;
   }
   if(a.op==='payRemovePlan'&&parent){
      ensure(p.plan&&p.plan.rev===a.rev&&!p.checkout,'Plan changed or billing is active. Reopen the plan.');
      ensure(Number.isInteger(a.index)&&a.index>=0&&a.index<p.plan.items.length,'Select an existing chore.');
      const items=p.plan.items.filter((_,i)=>i!==a.index);
      if(!items.length){p.plan=null;p.enabled=false;return}
      const next=quote({...p.plan,items},f.kids);
      p.plan={...p.plan,items:next.items,amount:next.total,rev:core.makeId()};return;
   }
   if(a.op==='payFund'&&parent){
      ensure(p.plan&&a.rev===p.plan.rev&&a.total===p.plan.amount,'Confirm the latest plan amount.');
      fund(f,t,core);p.enabled=p.plan.recurring;return;
   }
   if(a.op==='payStop'&&parent){
      ensure(p.plan&&!p.checkout);p.enabled=false;p.plan.recurring=false;p.plan.rev=core.makeId();return;
   }
   if(a.op==='payReturn'){
      ensure(parent,'Only the parent can request a payout.');
      const rows=unpaid(p),total=value(rows);
      ensure(total>0&&total===a.total&&rows.length===a.count,'Unpaid balance changed. Check it before paying out.');
      const id=core.makeId(),at=t.date+' '+t.time;
      for(const row of rows)Object.assign(row,{state:'returned',returnId:id});
      (p.returns??=[]).unshift({id,total,at,count:rows.length});
      return;
   }
   const cycle=p.cycles.find(b=>b.month===a.month);
   const item=cycle?.items.find(r=>r.id===a.item&&r.kid===a.kid);
   ensure(item,'Paid chore not found.');
   if(a.op==='payCancel'&&parent){
      ensure(['todo','retry','pending'].includes(item.state)&&item.state===a.state&&item.proof===a.proof,'This chore changed. Review its current status first.');
      Object.assign(item,{state:'unpaid',cancelledAt:t.date+' '+t.time});
      delete item.photo;delete item.proof;delete item.note;return;
   }
   if(a.op==='paySubmit'&&!parent&&who.kid===item.kid){
      ensure(item.due===t.date&&!expired(item,t)&&['todo','retry'].includes(item.state),'This chore can only be submitted on its due day, before its cutoff.');
      ensure(typeof a.photo==='string'&&a.photo.length<495000&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(a.photo),'Choose a valid photo.');
      Object.assign(item,{state:'pending',photo:a.photo,proof:core.makeId(),sent:t.date+' '+t.time,note:''});
      const person=f.kids.find(k=>k.id===item.kid);
      core.push(f,person,t,'photo',person.name+' submitted a paid chore · '+item.title,{paid:true});
      return;
   }
   ensure(parent&&a.op==='payReview','Only parents can review a paid chore.');
   ensure(item.state==='pending'&&item.sent?.slice(0,10)<=item.due&&item.proof===a.proof,'This photo has already been reviewed.');
   if(a.approve===true){
      ensure(available(cycle)>=item.price,'Insufficient funded balance.');
      Object.assign(item,{state:'paid',paidAt:t.date+' '+t.time,credit:core.makeId()});
   }else{
      item.state=expired(item,t)?'unpaid':'retry';item.note=String(a.note||'').trim().slice(0,120);
   }
   delete item.photo;delete item.proof;
 }
 function earned(b,kid){return (b?.items||[]).filter(r=>r.state==='paid'&&(!kid||kid===r.kid)).reduce((sum,r)=>sum+r.price,0)}
 function limit(f,kid){
   if(!f.paid)return;
   if(f.paid.checkout)f.paid.checkout={pending:true,active:!!f.paid.checkout.active,open:f.paid.checkout.open!==false};
   if(f.paid.jobs)f.paid.jobs=f.paid.jobs.map(job=>({total:job.total,month:job.month}));
   for(const cycle of f.paid.cycles){delete cycle.intent;delete cycle.receipt;}
   if(kid){
     const child=f.kids.find(k=>k.id===kid);
     if(child?.payout)child.payout={period:child.payout.period,next:child.payout.next};
     f.paid={payouts:(f.paid.payouts||[]).filter(x=>x.kid===kid).map(({destination,...x})=>x),cycles:f.paid.cycles.map(b=>({month:b.month,items:b.items.filter(i=>i.kid===kid).map(({photo,proof,...item})=>item)}))};
   }
 }
 return {configure,waiting,expired,shift,record,quote,month,roll,take,earned,limit,fund,unpaid,available,closed,value,dueDate};
})();
if(typeof module!=='undefined')module.exports=Ledger;
