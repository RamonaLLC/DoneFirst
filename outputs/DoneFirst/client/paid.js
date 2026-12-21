const units=(n,label,plural=label+'s')=>n+' '+(n===1?label:plural);
const usd=cents=>(cents/100).toLocaleString('en-US',{style:'currency',currency:'USD'});
const parseCents=s=>/^\d{1,6}(\.\d{1,2})?$/.test(String(s).trim())?Math.round(Number(s)*100):0;
const currentMonth=()=>Ledger.month(t);
const monthly=()=>family.paid?.cycles?.find(b=>b.month===currentMonth());
const batches=()=>family.paid?.cycles||[];
const allPaid=()=>batches().flatMap(b=>b.items.map(x=>({...x,month:b.month}))).filter(x=>isParent()||x.kid===k.id);
const paidPending=()=>allPaid().filter(x=>x.state==='pending');
const kidFor=id=>family.kids.find(p=>p.id===id);
const paidDue=()=>allPaid().filter(x=>!Ledger.closed(x)&&(x.month===currentMonth()||x.state==='pending')).sort((a,b)=>a.due.localeCompare(b.due));
const shortDate=date=>new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const endText=cutoff=>cutoff?formatTime(cutoff):'midnight';
const dueText=(day,cutoff)=>day===t.date?'Due by '+endText(cutoff):shortDate(day)+' · by '+endText(cutoff);
function unpaidPanel(){
 const parent=isParent(),closed=allPaid().filter(Ledger.closed);
 const rows=closed.filter(i=>i.state==='unpaid'),total=Ledger.value(rows);
 if(!closed.length&&(!parent||!family.paid?.cycles?.length))return '';
 const returned=(family.paid?.returns||[]).reduce((s,r)=>s+r.total,0);
 return `<section class="panel pad gap unpaidBox ${total?'hasUnpaid':''}"><div class="spread"><h2>Unpaid</h2>${icon('LockKeyhole',19)}</div>
 ${parent?`<div class="spread"><h3>${usd(total)}</h3><span class="sub">${rows.length?units(rows.length,'closed chore'):'No payout due'}</span></div>`:''}
 <p class="sub">${parent?'Missed or canceled chores move here. Photos sent on time stay in review.':'These chores closed at their cutoff or were canceled.'}</p>
 ${parent&&family.paid?.jobs?.length?btn('moneyRefundCheck','Check pending refund','RefreshCw'):parent&&total?btn('moneyPayout','Payout '+usd(total),'Wallet'):''}
 ${closed.length?link('moneyUnpaid',parent?'View unpaid chores':'View closed chores','ListChecks'):''}
 ${parent&&returned?`<div class="spread refundSum"><small>Returned to parent</small><b>${usd(returned)}</b></div>`:''}</section>`;
}
function unpaidList(){
 const rows=allPaid().filter(Ledger.closed);
 sheet('unpaid','Unpaid chores',`<div class="gap"><p class="sub">Closed chores cannot be submitted or approved.</p>
 ${rows.map(i=>`<div class="line">${tile('LockKeyhole','yellow')}<div class="text"><b>${esc(i.title)}</b><small>${esc(kidFor(i.kid).name)} · ${esc(i.due)} · ${i.cancelledAt?'Canceled':endText(i.cutoff)}</small></div><div class="amount tight"><b>${usd(i.price)}</b>${pill(isParent()&&i.state==='returned'?'Returned':i.cancelledAt?'Canceled':'Locked','','orange')}</div></div>`).join('')}</div>`);
}
function payoutSummary(){
 const rows=Ledger.unpaid(family.paid),total=Ledger.value(rows);
 if(!isParent()||!total)return closeSheet();
 sheet('payout','Return unpaid balance?',`<div class="gap">
 <div class="calculation spread"><b>${units(rows.length,'missed chore')}</b><h2>${usd(total)}</h2></div>
 <p>This will return ${usd(total)} ${stripeAvailable?'to the original Stripe test payment method after confirmation.':'to your parent practice balance.'} The chores stay locked.</p>
 <small>No real money moves. The return will appear in payment history.</small>
 <div class="pair">${btn('close','Cancel','','secondary')}${btn('moneyReturn:'+total+':'+rows.length,'Confirm payout','Wallet')}</div></div>`);
}
const monthText=value=>new Date(value+'-01T12:00:00Z').toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
function header(nav=''){
 return `<div class="top"><div class="wrap bar"><button aria-label="DoneFirst main menu" data-do="go:menu">${brand}</button>${nav}
 <div class="actions">${demo?`<button data-do="switch" class="switch">${icon(isParent()?'Smartphone':'Users',17)}${isParent()?'Child view':'Parent view'}</button>`:''}
 ${notesButton()}<button class="bell" data-do="alerts" aria-label="Notifications">${icon('Bell',20)}${alertCount()?`<span>${alertCount()}</span>`:''}</button>
 ${isParent()?`<button data-do="settings" class="round" aria-label="Parent account">${demo?'JD':esc(email.slice(0,2).toUpperCase())}</button>`:`<button class="profile" aria-label="My profile" data-do="go:family">${avatar(k)}</button>`}</div></div></div>`;
}
function menu(){
 const p=isParent(),today=new Date(t.date+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'});
 const count=family.kids.length,due=paidPending().length,unpaid=Ledger.value(Ledger.unpaid(family.paid)),earned=batches().reduce((sum,b)=>sum+Ledger.earned(b,k.id),0);
 const openApps=family.kids.reduce((n,c)=>n+newFor(c).length,0);
 const entries=[
   ['home','App Access','ShieldCheck','mint',p?'Set limits, assign learning tests and review everyday chores.':'Finish your tasks and check which apps are open.',p?(units(pending.length,'photo')+' to review · '+units(openApps,'new app')):v.done+' of '+units(v.tasks.length,'task')+' done'],
   ['paid','Paid Chores','PiggyBank','yellow',p?'Set a monthly budget and approve chores to credit each child.':'Send a photo of your work and see your earnings.',p?due?due+' waiting for approval':unpaid?usd(unpaid)+' unpaid':monthly()?usd(Ledger.available(monthly()))+' remaining':'Set up a balance':usd(earned)+' earned'],
   ['family','Family Management','UsersRound','violet',p?'Manage children, devices, school grades and emergency contacts.':'See your profile and device settings.',p?units(count,'child','children')+' · '+units(demo?count:devices.length,'device'):'Your device']
 ];
 return `<section class="hero welcome"><div class="tight"><div class="eyebrow">${today}</div><h1>${p?'Family home':'Hi, '+esc(k.name)+'!'}</h1>
 <div class="row faces">${(p?family.kids.slice(0,5):[k]).map(c=>avatar(c)).join('')}<span>${p?esc(family.kids.slice(0,3).map(c=>c.name).join(', '))+(count>3?' +'+(count-3):''):'My profile'}</span></div></div>${landscape}</section>
 <div class="destinations">${entries.map(([id,name,glyph,theme,desc,summary])=>`<button class="panel destination" data-do="go:${id}">${tile(glyph,theme)}<div class="tight flex"><h2>${name}</h2><p class="sub">${desc}</p><span class="small">${summary}</span></div>${icon('ChevronRight',19,'arrow')}</button>`).join('')}</div>
 ${demo?`<div class="footer"><span>Practice family · No real payments or device blocking</span>${link('settings','Preview controls','Settings2')}</div>`:''}`;
}
function hub(){
 const parent=isParent(),main=page==='menu',paid=page==='paid';
 const back=`<div class="spread wrapline subpage">${link('go:menu','Main menu','ChevronLeft')}${paid&&parent?`<button class="profilePick" data-do="choose">${avatar(k)}${esc(k.name)}${icon('ChevronDown',15)}</button>`:''}</div>`;
 const title=paid?'Paid Chores':'Family Management';
 const action=!parent?'':paid?`<div class="planActions">${btn('moneyPlan',family.paid?.plan?'Edit plan':'Create plan',family.paid?.plan?'Pencil':'Plus')}${family.paid?.plan||allPaid().some(x=>['todo','retry','pending'].includes(x.state))?btn('moneyRemoveList','Remove chore','Trash2','secondary'):''}</div>`:btn('addKid','Add child','Plus');
 const childInfo=`<div class="stack"><div class="panel pad row">${avatar(k)}<div><h2>${esc(k.name)}</h2><small>Age ${k.age||10} · ${gradeName(Core.gradeOf(k))}</small></div></div>${devicePage()}</div>`;
 root.innerHTML=header()+`<main class="wrap hub">${main?menu():back+`<div class="title"><div class="flex"><h1>${title}</h1><div class="sub">${paid?monthText(currentMonth())+(stripeAvailable?' · Stripe sandbox':' · Practice USD'):parent?'Children, profiles and linked devices':'Profile and device'}</div></div>${action}</div>`+(paid?paidPage():parent?familyPage():childInfo)} </main>`;
}
function paidRow(item){
 const p=kidFor(item.kid),status=item.due>t.date?'Upcoming':{todo:'To do',pending:'Review',retry:'Try again',paid:item.disbursement?'Paid out':'Earned'}[item.state];
 const title=esc(item.title)+(item.count>1?' · '+item.n+'/'+item.count:'');
 return `<button class="line" data-do="moneyTask:${item.id}"><div class="profile">${avatar(p)}</div><div class="text"><b>${title}</b><small>${esc(p.name)} · ${item.state==='paid'?'Credited':item.state==='pending'?'Waiting for approval':item.state==='retry'?'Photo requested':'Photo required'}${['todo','retry'].includes(item.state)?' · '+dueText(item.due,item.cutoff):item.month!==currentMonth()?' · '+monthText(item.month):''}</small></div><div class="tight amount"><b>${usd(item.price)}</b>${pill(status,'',item.state==='paid'?'green':item.state==='pending'?'gold':'orange')}</div>${icon('ChevronRight',16)}</button>`;
}
function paidPage(){
 const cycle=monthly(),p=family.paid||{},plan=p.plan,items=paidDue();
 const parent=isParent(),credited=Ledger.earned(cycle,parent?null:k.id),amount=parent?cycle?.total||0:(cycle?.items||[]).filter(i=>i.kid===k.id).reduce((sum,item)=>sum+item.price,0);
 const totalEarned=batches().reduce((s,b)=>s+Ledger.earned(b,k.id),0);
 const subtitle=parent?(cycle?'Available this month':'Proposed balance'):'My total earnings';
 const thisMonth=items.filter(i=>i.month===currentMonth());
 const missed=(cycle?.items||[]).filter(i=>Ledger.closed(i)&&(parent||i.kid===k.id));
 const count=thisMonth.filter(i=>i.state==='paid').length;
 const money=parent?cycle?Ledger.available(cycle):plan?.amount||0:totalEarned;
 const intro=`<div class="wallet"><div class="spread"><span class="eyebrow">${subtitle}</span>${icon('Wallet',25)}</div>
 <h2>${usd(money)}</h2><p>${parent?cycle?usd(credited)+' credited of '+usd(amount)+' funded':plan?'Review the breakdown before adding funds.':'Create a plan to assign your first paid chore.':usd(credited)+' earned this month'}</p>
 <div class="moneybar"><i style="width:${amount?Math.round(credited/amount*100):0}%"></i></div>
 <div class="spread"><span>${count} of ${thisMonth.length+missed.length} approved${missed.length?' · '+missed.length+' closed':''}</span>${parent&&cycle?link('moneyHistory','History','ReceiptText'):parent&&plan?link('moneySummary','Breakdown','ListChecks'):!parent?link('moneyHistory','History','ReceiptText'):''}</div></div>`;
 const pendingRows=items.filter(x=>x.state==='pending'),remaining=items.filter(x=>x.state!=='pending');
 const summary=parent&&plan?`<div class="panel pad gap"><div class="spread"><h2>${cycle?'Next month’s plan':'Chore balance'}</h2>${tile(plan.mode==='fixed'?'WalletCards':'Coins','yellow')}</div>
 <div class="spread"><b>${plan.mode==='fixed'?'Total balance':'Accumulative'}</b><h3>${usd(plan.amount)}</h3></div>
 <div class="sub">${plan.source==='card'?'Test card':'Test bank account'} · ${plan.recurring?'Monthly':'One time'} · ${units(plan.items.length,'chore type')}</div>
 ${cycle?link('moneySummary','See breakdown','ListChecks'):''}
 ${!cycle&&!p.checkout?btn('moneyConfirm','Add '+usd(plan.amount)+' to balance','Plus'):''}
 ${p.checkout?`<div class="hint">${p.checkout.active?'Stripe test subscription active.':'Waiting for Stripe test payment.'}</div>${p.checkout.open&&!native()?btn('moneyResume','Resume test checkout','CreditCard'):''}${btn('moneyCheck','Check payment','RefreshCw','secondary')}${btn('moneyStopCheckout','Stop test billing','CircleX','secondary')}`:p.enabled?btn('moneyStop','Stop monthly funding','CirclePause','secondary'):''}
 ${cycle&&!p.checkout&&stripeAvailable?'<p class="sub">There is no active subscription. Return next month to fund this plan with Stripe.</p>':cycle&&!plan.recurring?'<p class="sub">Automatic funding is off. You can reuse this plan next month.</p>':''}</div>`:'';
 const balances=parent?`<div class="panel">${head('Child balances',cycle?'':link('moneyHistory','History'))}<div class="list">${family.kids.map(person=>`<div class="line"><div class="profile">${avatar(person)}</div><div class="text"><b>${esc(person.name)}</b><small>${usd(Ledger.earned(cycle,person.id))} earned this month</small></div><b>${usd(batches().reduce((s,b)=>s+Ledger.earned(b,person.id),0))}</b></div>`).join('')}</div></div>`:'';
 const preview=demo&&parent&&plan?btn('tomorrow','Advance to tomorrow','CalendarClock','secondary full')+btn('moneyMonth','Preview next month','CalendarClock','secondary full'):'';
 const work=`<div class="stack workList">${pendingRows.length?`<div class="panel">${head(parent?'Review paid chores':'Waiting for review',pill(pendingRows.length,'Clock','gold'))}<div class="list">${pendingRows.map(paidRow).join('')}</div></div>`:''}
 ${unpaidPanel()}<div class="panel">${head('Monthly chores',pill(remaining.length+' listed'))}<div class="list">${remaining.map(paidRow).join('')||(missed.length&&!pendingRows.length?empty('Clock','No open chores','Missed chores are in Unpaid.'):empty('ClipboardList',pendingRows.length?'All submitted':plan&&!cycle?'Ready for funding':'No paid chores yet',parent?plan&&!cycle?'Add the proposed balance to make these chores available.':pendingRows.length?'Review each photo to credit the child.':'Assign chores and a budget to start.':pendingRows.length?'Your parent will review each photo.':'Your parent can add paid chores here.',parent&&!plan?btn('moneyPlan','Set up paid chores','Plus'):''))}</div></div></div>`;
 return `<div class="hint practice">${icon('Info',17)} ${stripeAvailable?'Stripe sandbox. Funding and refunds use test payments. Children earn in-app credits.':'Practice balance only. Approvals add credits inside DoneFirst.'} No real charges or transfers.</div><div class="grid moneyGrid"><div class="stack">${intro}${payoutCard(k)}${summary}${balances}${preview}</div>${work}</div>`;
}
