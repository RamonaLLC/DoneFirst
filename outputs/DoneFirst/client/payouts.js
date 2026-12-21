const periods={off:'Off',daily:'Daily',weekly:'Weekly',biweekly:'Every two weeks',monthly:'Monthly'};
const payoutDate=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'});
function destinationName(kid,type){
 const n=parseInt(kid.id.slice(0,6),16)||0;
 return (type==='bank'?'Test bank account':'Test debit card')+' •• '+String(1000+(n+(type==='bank'?3000:0))%9000);
}
function payoutSettings(child){
 const saved=child.payout||{},period=saved.period||'off';
 return `<section class="inset gap" id="payoutSettings">
 <div class="row">${icon('Wallet',19)}<h3>Child payouts</h3></div>
 <div class="spread"><span class="sub">${esc(child.name)} · awaiting payout</span><b>${usd(Ledger.waiting(family.paid,child.id))}</b></div>
 <input type="hidden" name="payoutRev" value="${saved.rev||''}">
 ${select('payoutPeriod','Payout schedule',Object.entries(periods),period)}
 <div id="scheduleFields" class="gap">
 ${select('destination','Practice destination',['card','bank'].map(type=>[type,destinationName(child,type)]),saved.destination||'card')}
 <div id="payoutWeekly">${input('First payout date','payFirst','',10,['weekly','biweekly'].includes(period)?saved.next:Ledger.shift(t.date,7),'type="date" min="'+Ledger.shift(t.date,1)+'" max="'+Ledger.shift(t.date,366)+'"')}</div>
 <div id="payoutMonthly">${select('payDay','Day of the month',Array.from({length:31},(_,i)=>[i+1,'Day '+(i+1)]),saved.day||1)}<small>Shorter months use their last day.</small></div>
 <p class="sub" id="nextPay" aria-live="polite"></p></div>
 <small>Practice only. Approved earnings move to a simulated destination at midnight in ${esc(family.zone.replaceAll('_',' '))}. Real card and bank details are never needed.</small></section>`;
}
function scheduleData(data){
 return {period:data.payoutPeriod,destination:data.destination,day:+data.payDay,first:data.payFirst,rev:data.payoutRev};
}
function updateSchedule(periodChanged=false){
 const fields=$('#settingsForm'),period=fields.elements.payoutPeriod.value;
 $('#scheduleFields').hidden=period==='off';
 $('#payoutWeekly').hidden=!['weekly','biweekly'].includes(period);
 $('#payoutMonthly').hidden=period!=='monthly';
 fields.elements.payFirst.disabled=$('#payoutWeekly').hidden;
 if(periodChanged&&!fields.elements.payFirst.disabled){
   fields.elements.payFirst.value=k.payout?.period===period?k.payout.next:Ledger.shift(t.date,period==='biweekly'?14:7);
 }
 fields.elements.payFirst.required=!fields.elements.payFirst.disabled;
 if(period==='off')return;
 const copy={payout:k.payout};
 try{
   Ledger.configure(copy,scheduleData(Object.fromEntries(new FormData(fields))),t,Core);
   $('#nextPay').textContent='Next payout · '+payoutDate(copy.payout.next);
 }catch(e){$('#nextPay').textContent=e.message}
}
function payoutCard(child){
 const waiting=Ledger.waiting(family.paid,child.id),plan=child.payout,parent=isParent();
 const sent=(family.paid?.payouts||[]).filter(x=>x.kid===child.id).reduce((s,x)=>s+x.total,0);
 return `<section class="panel pad gap">
 <div class="spread"><h2>${parent?esc(child.name)+'’s payouts':'My payouts'}</h2>${tile('Wallet','mint')}</div>
 <div class="spread"><span>Awaiting payout</span><b>${usd(waiting)}</b></div>
 <div class="spread"><span>Paid out</span><b>${usd(sent)}</b></div>
 <div class="inset tight">${plan?.period?`<b>${periods[plan.period]} · ${payoutDate(plan.next)}</b><small>Next practice payout${parent?' to '+destinationName(child,plan.destination):''}</small>`:'<b>Schedule off</b><small>Approved earnings stay here until a parent sets a payout schedule.</small>'}</div>
 <div class="spread wrapline">${parent?link('settings:payoutSettings',plan?.period?'Edit payouts':'Set up payouts','Settings2'):''}${link('moneyHistory','View history','ReceiptText')}</div></section>`;
}
function payoutHistory(){
 const items=(family.paid?.payouts||[]).filter(x=>isParent()||x.kid===k.id).sort((a,b)=>b.date.localeCompare(a.date));
 if(!items.length)return '';
 return `<section class="gap"><h3>Practice payouts</h3>${items.map(x=>`<div class="spread calculation"><div class="flex"><b>${esc(kidFor(x.kid).name)} · ${payoutDate(x.date)}</b><small>${units(x.count,'chore')}${isParent()?' · '+destinationName(kidFor(x.kid),x.destination):''}</small></div><b>${usd(x.total)}</b></div>`).join('')}</section>`;
}
function removalList(){
 const plan=family.paid?.plan,rows=allPaid().filter(x=>['todo','pending','retry'].includes(x.state));
 const planned=plan&&!family.paid?.checkout?plan.items.map((x,i)=>`<button type="button" class="line" data-do="moneyDrop:${i}:${plan.rev}">${tile('Trash2','yellow')}<div class="text"><b>${esc(x.title)}</b><small>${x.kids.map(id=>esc(kidFor(id).name)).join(', ')} · ${units(x.count*x.kids.length,'assignment')}</small></div>${icon('ChevronRight',16)}</button>`).join(''):'';
 sheet('removePaid','Remove chore',`<div class="gap">
 ${rows.length?`<h3>Funded assignments</h3><p class="sub">Cancel one assignment and move its value to Unpaid. The plan for future months stays unchanged.</p>
 <div>${rows.map(x=>`<button class="line" data-do="moneyCancelRow:${x.id}">${tile('Trash2','yellow')}<div class="text"><b>${esc(x.title)}${x.count>1?' · '+x.n+'/'+x.count:''}</b><small>${esc(kidFor(x.kid).name)} · ${shortDate(x.due)}${x.state==='pending'?' · Photo waiting':''}</small></div><b>${usd(x.price)}</b></button>`).join('')}</div>`:''}
 ${planned?`<h3>${monthly()?'Next month’s plan':'Unfunded plan'}</h3><p class="sub">Remove a chore and its repetitions for all assigned children. Funded assignments stay unchanged.</p><div>${planned}</div>`:''}
 ${family.paid?.checkout?'<small>Stop test billing to change future assignments.</small>':''}
 ${!rows.length&&!planned?'<p>No removable chores. Approved earnings stay protected.</p>':''}</div>`);
}
let cancelSelection=null;
function confirmPaidRemoval(id){
 const x=allPaid().find(row=>row.id===id);
 if(!x||!['pending','retry','todo'].includes(x.state))return removalList();
 cancelSelection={item:x.id,kid:x.kid,month:x.month,state:x.state,proof:x.proof};
 confirmAction('Cancel this assignment?',`Remove <b>${esc(x.title)}</b> for ${esc(kidFor(x.kid).name)} on ${shortDate(x.due)}? ${x.state==='pending'?'The submitted photo will be deleted. ':''}${usd(x.price)} will move to Unpaid. Other assignments stay unchanged.`,'moneyCancelYes:'+id,'Remove chore');
}
function confirmPlanRemoval(index,rev){
 const p=family.paid?.plan;
 if(!p||rev!==p.rev||!p.items[index])return removalList();
 const rest=p.items.length===1?'This removes the last chore and stops future funding.':p.mode==='fixed'?'The remaining assignments will share the same '+usd(p.amount)+' total.':'The new plan total will be '+usd(Ledger.quote({...p,items:p.items.filter((_,i)=>i!==+index)},family.kids).total)+'.';
 confirmAction('Remove from plan?',`Remove <b>${esc(p.items[index].title)}</b> from ${monthly()?'next month’s':'the unfunded'} plan? ${rest} Funded assignments stay unchanged.`,'moneyDropYes:'+index+':'+rev,'Remove chore');
}
