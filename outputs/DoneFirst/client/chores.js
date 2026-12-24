const units=(n,label,plural=label+'s')=>n+' '+(n===1?label:plural);
const kidFor=id=>family.kids.find(p=>p.id===id);
const shortDate=date=>new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const endText=cutoff=>cutoff?formatTime(cutoff):'midnight';
const dueText=(day,cutoff)=>day===t.date?'Due by '+endText(cutoff):shortDate(day)+' · by '+endText(cutoff);
const currentMonth=()=>Chores.month(t);
const allChores=()=> (family.chores?.items||[]).filter(x=>isParent()||x.kid===k.id);
const orderedChores=()=>allChores().sort((a,b)=>a.due.localeCompare(b.due)||(a.cutoff||'24:00').localeCompare(b.cutoff||'24:00'));
const taskTitle=x=>esc(x.title)+(x.count>1?' · '+x.n+'/'+x.count:'');
const activeChores=()=>allChores().filter(x=>Chores.open(x)||x.state==='pending');
const monthText=value=>new Date(value+'-01T12:00:00Z').toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
function header(nav=''){
 return `<div class="top"><div class="wrap bar"><button aria-label="DoneFirst main menu" data-do="go:menu">${brand}</button>${nav}
 <div class="actions">${demo?`<button data-do="switch" class="switch">${icon(isParent()?'Smartphone':'Users',17)}${isParent()?'Child view':'Parent view'}</button>`:''}
 ${notesButton()}<button class="bell" data-do="alerts" aria-label="Notifications">${icon('Bell',20)}${alertCount()?`<span>${alertCount()}</span>`:''}</button>
 ${isParent()?`<button data-do="settings" class="round" aria-label="Parent account">${demo?'JD':esc(email.slice(0,2).toUpperCase())}</button>`:`<button class="profile" aria-label="My profile" data-do="go:family">${avatar(k)}</button>`}</div></div></div>`;
}
function menu(){
 const p=isParent(),today=new Date(t.date+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'});
  const count=family.kids.length,rows=allChores(),review=rows.filter(x=>x.state==='pending').length;
  const todayRows=rows.filter(x=>x.due===t.date&&x.state!=='cancelled');
  const progress=todayRows.length?todayRows.filter(x=>x.state==='done').length+' of '+todayRows.length+' done today':'No chores due today';
 const openApps=family.kids.reduce((n,c)=>n+newFor(c).length,0);
 const entries=[
   ['home','App Access','ShieldCheck','mint',p?'Set limits, assign learning tests and review everyday chores.':'Finish your tasks and check which apps are open.',p?(units(pending.length,'photo')+' to review · '+units(openApps,'new app')):v.done+' of '+units(v.tasks.length,'task')+' done'],
   ['chores','Chores','ClipboardCheck','yellow',p?'Assign household tasks, set deadlines and review photos.':'See what’s due and mark chores done or send photos.',review?units(review,'photo')+' awaiting review':progress],
   ['family','Family Management','UsersRound','violet',p?'Manage children, devices, school grades and emergency contacts.':'See your profile and device settings.',p?units(count,'child','children')+' · '+units(demo?count:devices.length,'device'):'Your device']
 ];
 return `<section class="hero welcome"><div class="tight"><div class="eyebrow">${today}</div><h1>${p?'Family home':'Hi, '+esc(k.name)+'!'}</h1>
 <div class="row faces">${(p?family.kids.slice(0,5):[k]).map(c=>avatar(c)).join('')}<span>${p?esc(family.kids.slice(0,3).map(c=>c.name).join(', '))+(count>3?' +'+(count-3):''):'My profile'}</span></div></div>${landscape}</section>
 <div class="destinations">${entries.map(([id,name,glyph,theme,desc,summary])=>`<button class="panel destination" data-do="go:${id}">${tile(glyph,theme)}<div class="tight flex"><h2>${name}</h2><p class="sub">${desc}</p><span class="small">${summary}</span></div>${icon('ChevronRight',19,'arrow')}</button>`).join('')}</div>
 ${demo?`<div class="footer"><span>Sample family · Device blocking is simulated</span>${link('settings','Preview controls','Settings2')}</div>`:''}`;
}
function hub(){
 const parent=isParent(),main=page==='menu',tasks=page==='chores',plan=family.chores?.plan;
 const back=`<div class="spread wrapline subpage">${link('go:menu','Main menu','ChevronLeft')}${tasks&&parent?`<button class="profilePick" data-do="choose">${avatar(k)}${esc(k.name)}${icon('ChevronDown',15)}</button>`:''}</div>`;
 const title=tasks?'Chores':'Family Management';
 const action=!parent?'':tasks?`<div class="planActions">${btn('chorePlan',plan?(plan.month===currentMonth()?'Edit plan':'Reuse plan'):'Create plan',plan?'Pencil':'Plus')}${plan||activeChores().length?btn('choreRemoveList','Remove chore','Trash2','secondary'):''}</div>`:btn('addKid','Add child','Plus');
 const childInfo=`<div class="stack"><div class="panel pad row">${avatar(k)}<div><h2>${esc(k.name)}</h2><small>Age ${k.age||10} · ${gradeName(Core.gradeOf(k))}</small></div></div>${devicePage()}</div>`;
 const subtitle=tasks?monthText(currentMonth())+' · '+(parent?'All children':esc(k.name)):parent?'Children, profiles and linked devices':'Profile and device';
 root.innerHTML=header()+`<main class="wrap hub">${main?menu():back+`<div class="title"><div class="flex"><h1>${title}</h1><div class="sub">${subtitle}</div></div>${action}</div>`+(tasks?choresPage():parent?familyPage():childInfo)}${childPrivacyLink()}</main>`;
}
function choreRow(item){
 const p=kidFor(item.kid),state=item.state;
 const status=state==='todo'&&item.due>t.date?'Upcoming':{todo:'To do',pending:'In review',retry:'Sent back',done:item.photoRequired===false?'Done':'Approved',missed:'Missed',cancelled:'Canceled'}[state];
 const detail=Chores.open(item)?dueText(item.due,item.cutoff):state==='pending'?'Sent '+shortDate(item.sent.slice(0,10))+' · '+formatTime(item.sent.slice(-5)):shortDate(item.due);
 return `<button class="line" data-do="choreTask:${item.id}"><div class="profile">${avatar(p)}</div><div class="text"><b>${taskTitle(item)}</b><small>${esc(p.name)} · ${detail}${Chores.open(item)?item.photoRequired===false?' · No photo needed':' · Photo required':state==='done'&&item.photoRequired===false?' · No photo':''}</small></div>${pill(status,'',state==='done'?'green':state==='pending'?'gold':state==='cancelled'?'':'orange')}</button>`;
}
function choreGroup(title,list){
 return list.length?`<section class="panel">${head(title,pill(list.length))}<div class="list">${list.map(choreRow).join('')}</div></section>`:'';
}
function choresPage(){
 const rows=orderedChores(),parent=isParent(),plan=family.chores?.plan;
 const today=rows.filter(x=>x.due===t.date&&x.state!=='cancelled'),done=today.filter(x=>x.state==='done').length;
 const review=rows.filter(x=>x.state==='pending'),open=rows.filter(Chores.open);
 const due=open.filter(x=>x.due===t.date),upcoming=open.filter(x=>x.due>t.date);
 const finished=rows.filter(x=>x.state==='done'&&x.due.startsWith(currentMonth()));
 const progress=`<section class="dailyChores"><div class="spread"><span class="eyebrow">Today’s progress</span>${icon('ClipboardCheck',24)}</div>
 <h2>${today.length?done+' of '+today.length+' done':'No chores due today'}</h2>
 ${today.length?`<progress aria-label="Chores completed today" value="${done}" max="${today.length}"></progress>`:''}
 <p>${review.length?units(review.length,'photo')+' waiting for review':due.length?units(due.length,'chore')+' still to do':today.length&&done===today.length?'All done for today!':'Check the schedule for upcoming chores.'}</p></section>`;
 const summary=`<section class="panel pad gap"><div class="spread"><h2>${parent?'Chore plan':'My chores'}</h2>${tile('CalendarCheck','mint')}</div>
 ${parent&&plan?`<b>${units(plan.items.length,'chore')} · ${plan.recurring?'Repeats monthly':plan.month===currentMonth()?'This month only':'Saved template'}</b>`:''}
 <p class="sub">${parent?'Choose whether each chore needs a photo for approval.':'Mark each chore done or send a photo before its deadline.'} These chores are separate from App Access.</p>
 <small>Deadlines follow ${esc(family.zone.replaceAll('_',' '))} time. Photos sent on time stay open for review.</small>
 ${rows.length?link('choreHistory','Chore history','CalendarDays'):''}</section>`;
 const work=choreGroup(parent?'Photos to review':'Waiting for review',review)+choreGroup('Due today',due)+choreGroup('Upcoming',upcoming)+choreGroup('Completed this month',finished);
 const blank=`<div class="panel">${empty('ListChecks',rows.length?'No open chores':'No chores yet',parent?'Create or update your plan to assign a chore.':'Chores will appear here when your parent assigns them.',parent&&!plan?btn('chorePlan','Create plan','Plus'):'' )}</div>`;
 return `<div class="grid choreGrid"><div class="stack">${progress}${summary}${demo?btn('tomorrow','Advance to tomorrow','CalendarClock','secondary full'):''}</div><div class="stack">${work||blank}</div></div>`;
}
function choreHistory(){
 const rows=orderedChores().filter(x=>Chores.closed(x)||x.state==='done').reverse();
 sheet('choreHistory','Chore history',rows.map(choreRow).join('')||empty('CalendarDays','No history yet','Completed, missed and canceled chores will appear here.'));
}
