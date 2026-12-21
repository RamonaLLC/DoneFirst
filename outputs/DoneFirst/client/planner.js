let stripeAvailable=false;
function dayPicker(item){
 const today=Number(t.date.slice(-2));
 const base=monthly()?1:today;
 const end=monthly()?31:new Date(Date.UTC(+t.date.slice(0,4),+t.date.slice(5,7),0)).getUTCDate();
 const days=Array.from({length:end-base+1},(_,i)=>i+base);
 return select('day','Due date',days.map(day=>[day,monthly()?'Day '+day+' of the month':day===today?'Today · '+shortDate(t.date):shortDate(currentMonth()+'-'+String(day).padStart(2,'0'))]),Math.min(end,Math.max(base,item.day||today)));
}
function moneyItem(item={}){
 const kids=item.kids||[k.id];
 return `<section class="inset gap planItem">
 <div class="spread"><b class="ordinal">Paid chore</b>${ib('moneyRemove','Remove this chore','Trash2','danger')}</div>
 ${input('Chore','title','e.g. Dishes',80,item.title||'','required')}
 <div class="tight"><div class="spread"><b class="small">Assign to</b><button type="button" data-do="moneyAll" class="link">All children</button></div>
 <div class="choices">${family.kids.map(p=>choice('recipient',p.id,esc(p.name),kids.includes(p.id))).join('')}</div></div>
 ${dayPicker(item)}
 <div class="tight"><b class="small">Chore cutoff</b><div class="pair cutoffPick">
 <label><input data-cut type="checkbox" name="endMidnight" ${item.cutoff?'':'checked'}> Midnight</label>
 <label><input data-cut type="checkbox" name="endCustom" ${item.cutoff?'checked':''}> Set time</label></div>
 <div class="endTime">${input('Cutoff time','cutoff','',5,item.cutoff||'18:00','type="time" min="00:01" step="60" required')}</div></div>
 <div class="pair">${input('Times per child','count','1',2,item.count||1,'type="number" min="1" max="31" required')}<div class="unitPrice">${input('Pay each (USD)','price','0.00',9,item.price?(item.price/100).toFixed(2):'','inputmode="decimal"')}</div></div>
 </section>`;
}
function moneyPlanner(){
 const plan=family.paid?.plan||{items:[{}],source:'card',mode:'fixed',recurring:!stripeAvailable};
 if(family.paid?.checkout)return notify('Stop test billing before editing the plan.');
 sheet('planner',monthly()?'Plan for next month':'Monthly chore plan',form('moneyForm',`
 <input type="hidden" name="rev" value="${plan.rev||''}">
 <div class="pair">${choice('mode','fixed','Total balance',plan.mode==='fixed','radio')}${choice('mode','custom','Accumulative',plan.mode==='custom','radio')}</div>
 <div id="fixedBudget" class="tight">${input('Monthly total (USD)','amount','100.00',9,plan.amount?(plan.amount/100).toFixed(2):'','inputmode="decimal"')}
 <p class="sub">Split the total equally between assigned children, then equally across each child’s chores. Any leftover cents go to the first shares.</p></div>
 <p id="customBudget" class="hint">Set the price for each chore. We’ll add every occurrence for each selected child to get your total.</p>
 <p class="sub">Each chore opens on its due day and closes at the chosen time in ${esc(family.zone.replaceAll('_',' '))}. For different days, add a row for each day. Monthly plans repeat on that date or the last day of shorter months.</p>
 <div id="planItems" class="gap">${plan.items.map(moneyItem).join('')}</div>
 ${btn('moneyAdd','Add another paid chore','Plus','secondary')}
 <div class="tight"><b>${stripeAvailable?'Stripe sandbox payment method':'Practice funding method'}</b><div class="pair">${choice('source','card',icon('CreditCard',18)+'Card',plan.source==='card','radio')}${choice('source','bank',icon('Landmark',18)+'Bank account',plan.source==='bank','radio')}</div>
 ${switchRow('recurring','Repeat this plan monthly',plan.recurring)}
 <small>${monthly()?'Changes will apply next month. Current payouts are fixed.':stripeAvailable?'Recurring test payments follow the Stripe subscription date. Credits appear after payment confirmation.':'After you fund the first month, recurring practice credits renew on the first of each month.'}</small></div>
 <div id="quoteBox" class="tight" aria-live="polite"></div>
 ${submit(monthly()?'Save next month’s plan':'Save plan','Check')}`));
 updatePlan();
}
function readPlan(){
 const fd=new FormData($('#moneyForm'));
 const items=$$('.planItem').map(row=>{
  const get=name=>row.querySelector('[name="'+name+'"]').value;
  return {title:get('title'),cutoff:row.querySelector('[name=endCustom]').checked?get('cutoff'):'',count:+get('count'),day:+get('day'),price:parseCents(get('price')),kids:[...row.querySelectorAll('[name=recipient]:checked')].map(e=>e.value)};
 });
 return {mode:fd.get('mode'),amount:parseCents(fd.get('amount')),items,source:fd.get('source'),recurring:fd.has('recurring')};
}
function breakdown(q){
 return `<div class="gap calculation"><div class="spread"><b>${units(q.rows.length,'assignment')}</b><h2>${usd(q.total)}</h2></div>
 ${q.shares.map(s=>{
 const p=kidFor(s.kid),prices=[...new Set(q.rows.filter(r=>r.kid===p.id).map(r=>r.price))];
 return `<div class="row"><div class="profile">${avatar(p)}</div><div class="text flex"><b>${esc(p.name)}</b><small>${s.count} × ${prices.length===1?usd(prices[0]):usd(Math.min(...prices))+' – '+usd(Math.max(...prices))}</small></div><b>${usd(s.amount)}</b></div>`;
 }).join('')}</div>`;
}
function updatePlan(){
 const plan=readPlan(),fixed=plan.mode==='fixed';
 $('#fixedBudget').hidden=!fixed;$('#customBudget').hidden=fixed;
 $$('.planItem').forEach((el,i)=>{
   const custom=el.querySelector('[name=endCustom]').checked;
   el.querySelector('.endTime').hidden=!custom;
   el.querySelector('[name=cutoff]').disabled=!custom;
   el.querySelector('.ordinal').textContent='Chore '+(i+1);
   el.querySelector('.unitPrice').hidden=fixed;
   el.querySelector('[data-do=moneyRemove]').hidden=plan.items.length===1;
 });
 try{
   const quote=Ledger.quote(plan,family.kids);
   if(stripeAvailable&&quote.total<50)throw Error('Stripe test checkout needs a total of at least $0.50.');
   $('#quoteBox').innerHTML=breakdown(quote);
 }
 catch(e){$('#quoteBox').innerHTML=`<span class="sub">${esc(e.message)}</span>`}
}
function moneySummary(fund){
 const p=family.paid.plan,q=Ledger.quote(p,family.kids);
 sheet('moneySummary',fund?'Confirm chore balance':'Plan breakdown',`<div class="gap">
 ${breakdown(q)}
 ${q.items.map(x=>`<div class="spread"><div class="flex"><b class="break">${esc(x.title)}</b><small>${x.kids.map(id=>esc(kidFor(id).name)).join(', ')} · ${monthly()?'Day '+(x.day||1)+' · '+endText(x.cutoff):dueText(Ledger.dueDate(t,x),x.cutoff)}</small></div><span class="sub">${x.count*x.kids.length}${x.price?' × '+usd(x.price):x.count*x.kids.length===1?' assignment':' assignments'}</span></div>`).join('')}
 <p class="hint">${p.recurring?'Recurring monthly':'One time'} · ${p.source==='bank'?'Test bank account':'Test card'}. Canceled assignments move to Unpaid. All other funded amounts stay fixed. Each approved photo credits its listed amount once.</p>
 ${fund?(stripeAvailable?(native()?'<p class="hint">Open the parent website in a browser to complete test checkout.</p>':btn('moneyCheckout:'+p.rev,'Add '+usd(q.total)+' with Stripe test checkout','CreditCard')):btn('moneyFund:'+p.rev+':'+q.total,'Add '+usd(q.total)+' in practice funds','Wallet')):''}
 <small>Practice credits stay within DoneFirst. No real money moves.</small></div>`);
}
function moneyTask(id){
 const x=allPaid().find(row=>row.id===id);
 if(!x)throw Error('Paid chore not found.');
 photoData='';
 const p=kidFor(x.kid);
 let action='';
 if(Ledger.closed(x))return unpaidList();
 if(x.due>t.date)action=`<div class="hint">This chore opens on ${shortDate(x.due)} and closes at ${endText(x.cutoff)}.</div>`;
 else if(x.state==='paid')action=`<div class="hint">Credited ${usd(x.price)} to ${esc(p.name)} · ${esc(x.paidAt)}</div>`;
 else if(x.state==='pending'){
   action=isParent()?`<div class="hint">Submitted ${esc(x.sent)}${Ledger.expired(x,t)?'. The photo arrived on time. Sending it back now will lock the chore and move the payment to Unpaid.':''}</div>${photo(x.photo)}${input('Note if sending back','paidNote','Optional instructions',120)}<div class="pair">${btn('moneyReject:'+id+':'+x.proof,Ledger.expired(x,t)?'Move to Unpaid':'Send back','RotateCcw','secondary')}${btn('moneyApprove:'+id+':'+x.proof,'Approve &amp; credit '+usd(x.price),'Check')}</div>`:empty('Clock','Waiting for review','Your parent will check your photo.');
 }else if(isParent())action=`<p class="sub">Waiting for ${esc(p.name)} to send a photo.</p>${demo?btn('moneyTry:'+x.kid,'Try as '+esc(p.name),'Smartphone','secondary'):''}`;
 else action=`<p class="sub">Send a photo before ${endText(x.cutoff)}. Keep people and private details out of the photo.</p>
  <div id="uploadPreview"></div><label class="btn secondary">${icon('Camera',19)} Take or choose a photo<input id="upload" type="file" accept="image/*" hidden></label>
  <button class="btn" data-do="moneySubmit:${id}" id="sendPhoto" disabled>${icon('Send',18)} Send to parent</button>`;
 sheet('paidTask:'+id,esc(x.title),`<div class="gap"><div class="spread"><div class="row"><div class="profile">${avatar(p)}</div><div><b>${esc(p.name)}</b><small>${shortDate(x.due)} · ${endText(x.cutoff)} · ${x.n} of ${x.count}</small></div></div><h2>${usd(x.price)}</h2></div>${x.note?`<div class="hint warn">${esc(x.note)}</div>`:''}${action}<small>This chore earns in-app credit and has no effect on App Access.</small></div>`);
}
async function moneyAction(op,id,arg,button){
 const p=family.paid;
 switch(op){
  case 'moneyUnpaid':return unpaidList();
  case 'moneyPayout':return payoutSummary();
  case 'moneyReturn':if(stripeAvailable){
      const result=await api('billing',{op:'refund',total:+id,count:+arg});closeSheet();await refresh(true);return notify(result.message);
    }
    await act({op:'payReturn',total:+id,count:+arg});closeSheet();return notify(usd(+id)+' returned to the parent practice balance.');
  case 'moneyRemoveList':return removalList();
  case 'moneyCancelRow':return confirmPaidRemoval(id);
  case 'moneyCancelYes':{
    const selected=cancelSelection;
    if(!selected||selected.item!==id)return removalList();
    await act({op:'payCancel',...selected},selected.kid);
    cancelSelection=null;closeSheet();return notify('Chore canceled. Funds moved to Unpaid.');
  }
  case 'moneyDrop':return confirmPlanRemoval(id,arg);
  case 'moneyDropYes':await act({op:'payRemovePlan',index:+id,rev:arg});closeSheet();return notify('Chore removed from the plan.');
  case 'moneyPlan':return moneyPlanner();
  case 'moneyAll':for(const pick of button.closest('.planItem').querySelectorAll('[name=recipient]'))pick.checked=true;return updatePlan();
  case 'moneyAdd':$('#planItems').insertAdjacentHTML('beforeend',moneyItem());updatePlan();return $('.planItem:last-child input[name=title]').focus();
  case 'moneyRemove':button.closest('.planItem').remove();return updatePlan();
  case 'moneyConfirm':case 'moneySummary':return moneySummary(op==='moneyConfirm');
  case 'moneyFund':await act({op:'payFund',rev:id,total:+arg});closeSheet();return notify(usd(+arg)+' in practice funds added.');
  case 'moneyStop':await act({op:'payStop'});return notify('Monthly practice funding stopped.');
  case 'moneyTask':return moneyTask(id);
  case 'moneyTry':if(demo){demoStore.id=id;demoStore.role='child';closeSheet();syncDemo()}return;
  case 'moneyApprove':case 'moneyReject':case 'moneySubmit':{
    const row=allPaid().find(x=>x.id===id);
    const proof={month:row.month,item:id};
    const send=op==='moneySubmit',approve=op==='moneyApprove';
    await act(send?{...proof,op:'paySubmit',photo:photoData}:{...proof,op:'payReview',approve,proof:arg,note:$('[name=paidNote]').value},row.kid);
    photoData='';closeSheet();return notify(send?'Photo sent for review.':approve?usd(row.price)+' credited to '+kidFor(row.kid).name+'.':Ledger.expired(row,t)?'Locked and moved to Unpaid.':'Another photo requested.');
  }
  case 'moneyHistory':return sheet('history','Payment history',`<div class="gap">${payoutHistory()}${isParent()?(p?.returns||[]).map(r=>`<div class="spread calculation"><div><b>Parent payout</b><small>${esc(r.at)} · ${units(r.count,'chore')}</small></div><b>+${usd(r.total)}</b></div>`).join(''):''}${batches().map(b=>`<div class="tight"><h3>${monthText(b.month)}</h3><small>${isParent()?usd(b.total)+' funded · ':''}${usd(Ledger.earned(b,isParent()?null:k.id))} earned</small>${allPaid().filter(i=>i.month===b.month&&i.state==='paid').map(paidRow).join('')}</div>`).join('')||'<p>No funded chores yet.</p>'}</div>`);
  case 'moneyMonth':if(demo){demoStore.offset+=(new Date(t.date.slice(0,7)+'-01T12:00:00Z').setUTCMonth(Number(t.date.slice(5,7)))-Date.parse(t.date+'T12:00:00Z'));syncDemo();notify(monthText(currentMonth()))}return;
  case 'moneyResume':case 'moneyCheckout':{
    let checkout;
    try{checkout=await api('billing',{op:op==='moneyResume'?'resume':'start',rev:id})}
    catch(error){closeSheet();await refresh(true);throw error}
    closeSheet();await refresh(true);
    if(checkout.url&&new URL(checkout.url).origin==='https://checkout.stripe.com')location.assign(checkout.url);else notify(checkout.message||'Checkout has no active link.');return;
  }
  case 'moneyCheck':case 'moneyRefundCheck':case 'moneyStopCheckout':{
    const response=await api('billing',{op:op==='moneyRefundCheck'?'refundCheck':op==='moneyCheck'?'check':'cancel'});await refresh(true);notify(response.message);return;
  }
 }
}
