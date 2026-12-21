'use strict';
// A server-owned checkout survives browser closes. Webhooks request reconciliation.
// Amounts, recipients, proof and payment status always come from the database and provider.
const Ledger=require('./ledger'),Core=require('./core');
const {clock,makeId,need}=Core;
const {verifyEvent}=require('./billing');
module.exports=function payments({db,stripe,time,save,hookSecret,decode}){
 const locks=new Set(),query=sql=>db.prepare(sql);
 const read=id=>decode(id,query('SELECT family FROM households WHERE id=?').get(id).family);
 const rows=()=>query('SELECT id,family FROM households').all().map(r=>[r.id,decode(r.id,r.family).paid]);
 db.exec('CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, fid TEXT REFERENCES households(id) ON DELETE CASCADE, created INTEGER, done INTEGER DEFAULT 0)');
 const mode=stripe.enabled?'sandbox':'practice';
 for(const [,paid] of rows()){
   for(const cycle of paid?.cycles||[])need(!!cycle.receipt===stripe.enabled,'Use a separate database for practice and Stripe test checkouts.');
   need(!paid?.checkout||stripe.enabled,'Restore the previous sandbox configuration.');
 }
 function guard(fid,body){
   if(['payPlan','payStop','payFund','payReturn','payCancel','payRemovePlan'].includes(body.op))need(!locks.has(fid),'Payment processing. Refresh before retrying.');
   if(stripe.enabled)need(!['payFund','payStop','payReturn'].includes(body.op),'Use test checkout to manage this balance.');
 }
 function prepare(f,op){
   if(stripe.enabled&&f.paid?.plan&&['payPlan','payRemovePlan'].includes(op)){
     need(f.paid.plan.amount>=50,'Use at least $0.50 for Stripe USD test checkout.');
     f.paid.enabled=false;
   }
 }
 async function returns(fid,body){
   let f=read(fid),p=f.paid;
   if(body.op==='refund'){
     const items=Ledger.unpaid(p);
     need(!p.jobs?.length&&items.length&&body.total===Ledger.value(items)&&body.count===items.length,'Review the latest unpaid amount before confirming.');
     p.jobs=p.cycles.flatMap(b=>{
       const missed=b.items.filter(x=>x.state==='unpaid');
       return missed.length?[{id:makeId(),month:b.month,items:missed.map(i=>i.id),total:Ledger.value(missed),at:time()}]:[];
     });
     save(fid,f);
   }
   need(p.jobs?.length,'No pending returns.');
   for(const job of [...p.jobs]){
     const cycle=p.cycles.find(b=>b.month===job.month);
     need(job.external||time()-job.at<23*3600000,'Check this refund in Stripe before retrying. No new refund requested.');
     const state=await stripe.refund(cycle,job);
     f=read(fid);p=f.paid;
     const target=p.jobs.find(j=>j.id===job.id);
     target.external=state.external;
     if(state.status==='succeeded'){
       const t=clock(f.zone,time());
       const closed=p.cycles.find(b=>b.month===job.month).items.filter(x=>job.items.includes(x.id));
       need(closed.length===job.items.length&&closed.every(i=>i.state==='unpaid')&&Ledger.value(closed)===job.total,'Refund needs review.');
       for(const item of closed)Object.assign(item,{state:'returned',returnId:job.id});
       (p.returns??=[]).unshift({id:job.id,total:job.total,at:t.date+' '+t.time,count:closed.length,sandbox:true});
       p.jobs=p.jobs.filter(j=>j.id!==job.id);
     }else if(['failed','canceled'].includes(state.status)){
       p.jobs=p.jobs.filter(j=>j.id!==job.id);save(fid,f);
       return {message:'A test refund failed. The amount is still unpaid.'};
     }
     save(fid,f);
   }
   return {message:p.jobs.length?'Test refund pending. Check again later.':'Stripe confirmed the test refund. See payment history.'};
 }
 async function bill(fid,body){
   need(stripe.enabled&&!locks.has(fid),'Test billing unavailable or already processing.');
   locks.add(fid);
   try{
     let f=read(fid),p=f.paid;
     const t=clock(f.zone,time()),period=Ledger.month(t);
     need(p?.plan,'Save a chore plan first.');
     if(['refund','refundCheck'].includes(body.op))return await returns(fid,body);
     if(body.op==='start'){
       need(!p.checkout&&p.plan.rev===body.rev&&!p.cycles.some(b=>b.month===period),'Confirm the latest unfunded plan.');
       need(p.plan.amount>=50,'Use at least $0.50 for Stripe USD test checkout.');
       p.enabled=false;
       p.checkout={period,active:false,open:true,started:time(),origin:stripe.origin,revision:p.plan.rev};
       save(fid,f);
     }
     if(p.checkout&&!p.checkout.session&&['start','check','resume','cancel'].includes(body.op)){
       const pending=p.checkout;
       need(time()-pending.started<23*3600000&&pending.origin===stripe.origin&&pending.revision===p.plan.rev,
         'Checkout needs review in Stripe before retrying.');
       let session;
       try{session=await stripe.start(fid,p.plan,pending.period)}
       catch(err){
         if(err.rejected){
           f=read(fid);delete f.paid.checkout;f.paid.plan.rev=makeId();save(fid,f);
         }
         throw err;
       }
       f=read(fid);p=f.paid;
       p.checkout.session=session.session;
       save(fid,f);
       if(body.op==='start')return {url:session.url};
     }
     need(['resume','check','cancel'].includes(body.op)&&p.checkout,'No checkout to check. Refresh the page.');
     const checked=await stripe.check(fid,p.plan,p.checkout,body.op==='cancel');
     const receipts=checked.subscription?await stripe.paidInvoices(checked.subscription,p.plan):checked.receipt?[checked]:[];
     if(checked.subscription&&checked.receipt){
       need(receipts.some(i=>i.receipt===checked.receipt),'The latest payment is still syncing. Check again shortly.');
     }
     f=read(fid);p=f.paid;
     const current=clock(f.zone,time());
     let message=checked.failed?'Payment failed. No funds were added.':checked.processing?'Payment processing. Awaiting confirmation.':checked.url?'Checkout is still open.':'No new payment.';
     if(checked.subscription)p.checkout.subscription=checked.subscription;
     p.checkout.open=!!checked.url;
     let added=0;
     for(const receipt of receipts){
       if(p.cycles.some(b=>b.receipt===receipt.receipt))continue;
       const settled=receipt.paidAt?clock(f.zone,receipt.paidAt):current;
       const billed=receipt.periodAt?clock(f.zone,receipt.periodAt):settled;
       // Late collection must not replace the budget for a newer month.
       const at=Ledger.month(billed)===Ledger.month(settled)?settled:billed;
       need(Ledger.month(at)<=Ledger.month(current),'Future invoice needs review.');
       const cycle=Ledger.fund(f,at,Core,receipt.receipt);
       if(receipt.intent)cycle.intent=receipt.intent;
       added++;
     }
     if(added){
       Core.roll(f,current);
       message=added===1?'Test payment confirmed. Added to the chore balance.':added+' monthly test payments recorded. Check History and Unpaid.';
     }
     if(checked.closed){
       if(!added&&!checked.receipt&&!checked.failed)message='Test checkout closed.';
       if(body.op==='cancel'&&p.plan.recurring)message='Test billing stopped. Any settled payment is included in history.';
       delete p.checkout;p.enabled=false;p.plan.rev=makeId();
     }else if(checked.active)p.checkout.active=true;
     if(JSON.stringify(p)!==JSON.stringify(read(fid).paid))save(fid,f);
     return {message,...(body.op==='resume'&&checked.url?{url:checked.url}:{})};
   }finally{locks.delete(fid);}
 }
 function receive(raw,signature){
   need(stripe.enabled,'Checkout disabled.');
   const event=verifyEvent(raw,signature,hookSecret,time()),object=event.data.object;
   const sub=object.parent?.subscription_details?.subscription||object.subscription;
   for(const [fid,p] of rows()){
     if(!p)continue;
     if((p.checkout&&((!p.checkout.session&&object.client_reference_id===fid&&object.metadata?.revision===p.plan?.rev)||object.id===p.checkout.session||p.checkout.subscription&&[object.id,sub].includes(p.checkout.subscription)))||
        p.jobs?.some(j=>object.id===j.external||object.metadata?.operation===j.id)){
       query('INSERT OR IGNORE INTO events(id,fid,created) VALUES(?,?,?)').run(event.id,fid,time());
       break;
     }
   }
 }
 async function reconcile(full=false){
   if(!stripe.enabled)return;
   const ids=full?rows().filter(([,p])=>p?.checkout||p?.jobs?.length).map(([fid])=>fid):
      query('SELECT DISTINCT fid FROM events WHERE done=0').all().map(r=>r.fid);
   for(const fid of ids){
     if(locks.has(fid))continue;
     const events=query('SELECT id FROM events WHERE done=0 AND fid=?').all(fid);
     try{
       const paid=read(fid).paid;
       if(paid?.checkout)await bill(fid,{op:'check'});
       if(paid?.jobs?.length)await bill(fid,{op:'refundCheck'});
       for(const e of events)query('UPDATE events SET done=1 WHERE id=?').run(e.id);
     }catch{console.warn('Test billing reconciliation pending. Check provider status.')}
   }
   query('DELETE FROM events WHERE done=1 AND created<?').run(time()-31*86400000);
 }
 return {mode,guard,prepare,bill,receive,reconcile,busy:fid=>locks.has(fid)};
};
