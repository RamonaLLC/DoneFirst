'use strict';
// Hosted sandbox checkout. Only a test key can reach the provider.
const {need}=require('./core');
const {createHmac,timingSafeEqual}=require('node:crypto');
function verifyEvent(raw,header,secret,now){
 need(secret?.startsWith('whsec_')&&header,'Missing webhook configuration.');
 const parts=header.split(',').map(x=>x.trim().split('='));
 const timestamp=parts.find(([name])=>name==='t')?.[1];
 need(/^\d+$/.test(timestamp)&&Math.abs(now/1000-Number(timestamp))<=300,'Stale webhook.');
 const actual=createHmac('sha256',secret).update(timestamp+'.').update(raw).digest();
 need(parts.some(([name,sig])=>name==='v1'&&/^[\da-f]{64}$/i.test(sig)&&timingSafeEqual(actual,Buffer.from(sig,'hex'))),'Invalid webhook signature.');
 const event=JSON.parse(raw);
 need(event.livemode===false&&/^evt_[A-Za-z0-9_]+$/.test(event.id)&&event.data?.object,'Invalid test event.');
 return event;
}
function stripeClient(key,origin,fetcher=fetch){
 const enabled=!!(/^[sr]k_test_[A-Za-z0-9_]+$/.test(key)&&(/^https:\/\/[A-Za-z0-9.-]+(:\d+)?$/.test(origin)||/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)));
 async function request(path,method='GET',fields,once){
   need(enabled,'A Stripe test key and trusted return address are required.');
   let result,res;
   try{
     res=await fetcher('https://api.stripe.com/v1/'+path,{method,redirect:'error',signal:AbortSignal.timeout(12000),
       headers:{Authorization:'Bearer '+key,'Stripe-Version':'2026-12-16.endive',...(once?{'Idempotency-Key':once}:{})},
       ...(fields?{body:new URLSearchParams(fields)}:{})});
     result=await res.json();
   }catch{throw Error('Stripe did not respond. Check the payment again before retrying.')}
   if(!res.ok&&[400,401,402,403,404,422].includes(res.status)&&result?.error?.type!=='idempotency_error'){
     const error=Error('Stripe rejected the test request. Check the payment method, amount and sandbox permissions.');
     error.rejected=true;throw error;
   }
   need(res.ok&&result&&result.livemode!==true,'Stripe could not complete the test request. Check payment status before retrying.');
   return result;
 }
 const encode=encodeURIComponent;
 function same(session,fid,plan){
   need(session.livemode===false&&session.client_reference_id===fid&&session.metadata?.revision===plan.rev&&
     session.currency==='usd'&&session.amount_total===plan.amount&&session.mode===(plan.recurring?'subscription':'payment'),
     'Checkout does not match this family and plan.');
 }
 function address(s){
   need(s.url&&new URL(s.url).origin==='https://checkout.stripe.com','The test checkout link is unavailable.');
   return s.url;
 }
 async function start(fid,plan,period){
   need(plan.amount>=50,'Use at least $0.50 for Stripe USD test checkout.');
   const fields={origin_context:'web',ui_mode:'hosted_page',integration_identifier:'donefirst_hosted_wqzawial',mode:plan.recurring?'subscription':'payment',client_reference_id:fid,
     'managed_payments[enabled]':'false','adaptive_pricing[enabled]':'false',
     'metadata[revision]':plan.rev,'allowed_payment_method_types[0]':plan.source==='card'?'card':'us_bank_account',
     'line_items[0][quantity]':1,'line_items[0][price_data][currency]':'usd',
     'line_items[0][price_data][unit_amount]':plan.amount,
     'line_items[0][price_data][product_data][name]':'DoneFirst chore balance (sandbox)',
     success_url:origin+'/#paid',cancel_url:origin+'/#paid'};
   if(plan.recurring)fields['line_items[0][price_data][recurring][interval]']='month';
   const s=await request('checkout/sessions','POST',fields,'df-'+fid+'-'+period+'-'+plan.rev);
   same(s,fid,plan);need(s.id?.startsWith('cs_test_'),'Missing test session.');
   return {session:s.id,url:address(s)};
 }
 async function check(fid,plan,checkout,cancel=false){
   const s=await request('checkout/sessions/'+encode(checkout.session));
   same(s,fid,plan);need(s.id===checkout.session,'Unexpected test session.');
   if(s.status==='expired')return {closed:true};
   if(s.status==='open'){
     if(!cancel)return {url:address(s)};
     const ended=await request('checkout/sessions/'+encode(s.id)+'/expire','POST');
     need(ended.status==='expired'&&ended.id===s.id,'Could not confirm cancellation.');
     return {closed:true};
   }
   need(s.status==='complete','Check the checkout session.');
   if(!plan.recurring){
     if(s.payment_status!=='paid'){
       if(!s.payment_intent)return {processing:true};
       const intent=await request('payment_intents/'+encode(s.payment_intent));
       need(intent.id===s.payment_intent&&intent.livemode===false,'Unexpected test payment.');
       return ['canceled','requires_payment_method'].includes(intent.status)?{failed:true,closed:true}:{processing:true};
     }
     need(s.payment_intent?.startsWith('pi_'),'Missing payment reference.');
     return {receipt:s.id,intent:s.payment_intent,closed:true};
   }
   need(s.subscription&&(!checkout.subscription||s.subscription===checkout.subscription),'Unexpected subscription.');
   const sub=await request('subscriptions/'+encode(s.subscription)+'?expand[]=latest_invoice');
   need(sub.id===s.subscription&&sub.livemode===false,'Unexpected test subscription.');
   const inv=sub.latest_invoice;
   const out={subscription:s.subscription};
   if(inv?.status==='paid'){
     need(inv.id&&inv.livemode===false&&inv.currency==='usd'&&inv.amount_paid===plan.amount&&inv.status_transitions?.paid_at,'Invoice does not match this plan.');
     Object.assign(out,{active:true,receipt:inv.id,paidAt:inv.status_transitions.paid_at*1000});
   }else out.processing=true;
   if(['canceled','incomplete_expired'].includes(sub.status))out.closed=true;
   else if(cancel){
     need(!out.processing,'Wait for this bank payment to settle before canceling.');
     const ended=await request('subscriptions/'+encode(s.subscription),'DELETE');
     need(ended.id===s.subscription&&ended.status==='canceled','Cancellation is unconfirmed.');
     out.closed=true;
   }
   return out;
 }
 // A newer invoice can hide older paid ones after downtime or a delayed collection.
 async function paidInvoices(subscription,plan){
   need(subscription?.startsWith('sub_')&&plan.recurring,'Missing subscription reference.');
   const found=new Map(),cursors=new Set();
   let cursor='';
   do{
     const list=await request('invoices?subscription='+encode(subscription)+'&status=paid&limit=100'+(cursor?'&starting_after='+encode(cursor):''));
     need(Array.isArray(list.data)&&typeof list.has_more==='boolean','Incomplete invoice history.');
     for(const inv of list.data){
       const owner=inv.parent?.subscription_details?.subscription||inv.subscription;
       const start=inv.lines?.data?.[0]?.period?.start,settled=inv.status_transitions?.paid_at;
       need(inv.id?.startsWith('in_')&&owner===subscription&&inv.livemode===false&&inv.status==='paid'&&
          inv.currency==='usd'&&inv.amount_paid===plan.amount&&Number.isSafeInteger(settled)&&settled>0&&
          ['subscription_create','subscription_cycle'].includes(inv.billing_reason),'Subscription invoice needs review.');
       found.set(inv.id,{receipt:inv.id,paidAt:settled*1000,periodAt:(Number.isSafeInteger(start)&&start>0?start:settled)*1000});
     }
     if(!list.has_more)break;
     cursor=list.data.at(-1)?.id;
     need(cursor&&!cursors.has(cursor),'Incomplete invoice history.');
     cursors.add(cursor);
   }while(cursor);
   return [...found.values()].sort((a,b)=>a.periodAt-b.periodAt);
 }
 async function intentFor(cycle){
   if(cycle.intent)return cycle.intent;
   if(cycle.receipt?.startsWith('cs_test_')){
     const s=await request('checkout/sessions/'+encode(cycle.receipt));
     need(s.id===cycle.receipt&&s.livemode===false&&s.payment_status==='paid'&&s.amount_total===cycle.total&&s.currency==='usd','Check the original payment.');
     return s.payment_intent;
   }
   need(cycle.receipt?.startsWith('in_'),'Missing sandbox invoice.');
   const list=await request('invoice_payments?invoice='+encode(cycle.receipt)+'&status=paid');
   const pay=list.data?.find(x=>x.invoice===cycle.receipt&&x.status==='paid'&&x.currency==='usd'&&x.amount_paid===cycle.total&&x.livemode===false);
   need(pay?.payment?.type==='payment_intent','Check the original invoice payment.');
   return pay.payment.payment_intent;
 }
 async function refund(cycle,job){
   const intent=await intentFor(cycle);
   need(intent?.startsWith('pi_'),'Missing original payment.');
   const data=job.external?await request('refunds/'+encode(job.external)):
     await request('refunds','POST',{payment_intent:intent,amount:job.total,'metadata[operation]':job.id},'donefirst-return-'+job.id);
   need(data.id?.startsWith('re_')&&(!job.external||job.external===data.id)&&data.currency==='usd'&&
      data.amount===job.total&&data.payment_intent===intent&&data.metadata?.operation===job.id,'Unexpected refund response.');
   return {external:data.id,status:data.status};
 }
 return {enabled,start,check,paidInvoices,refund,origin};
}
module.exports=stripeClient;
module.exports.verifyEvent=verifyEvent;
