function render(){
  if(panel.startsWith('completion:')){
    const [,person,id,late]=panel.split(':');
    const found=isParent()&&Core.findCompletion(family,kidFor(person),id);
    if(!found||String(!!found.item&&Chores.expired(found.item,t))!==late){
      closeSheet();if(!working)notify('This completion has changed. Check the updated chore.');
    }
  }
  if(panel.startsWith('choreTask:')){
    const [,id,state,proof,mode]=panel.split(':');
    const row=family.chores?.items.find(x=>x.id===id);
    if(!row||row.state!==state||(row.proof||'')!==proof||mode!==String(row.photoRequired!==false)){photoData='';closeSheet();if(!working)notify('This chore has changed. Check the updated list.')}
  }
  if(isParent()&&!family.kids.length){
    k=null;v=null;pending=[];root.innerHTML=`<main class="wrap pad gap">${brand}<div class="panel pad gap"><h1>No child profiles</h1><p>Only a parent or legal guardian can add a child. ${releaseMode?'Obtain a separate verified consent code for each child.':''}</p>${btn('addKid','Add a child','Plus')}${btn('account:code','Get recovery code','ShieldCheck','secondary')}${btn('logout','Sign out','LogOut','secondary')}${link('account:erase','Delete family account','Trash2')}${privacyLinks()}</div></main>`;return;
  }
  queueMicrotask(popNotes);
  k=family.kids.find(x=>x.id===kidId)||family.kids[0];kidId=k.id;v=Core.view(k,t);
  const parent=isParent();
  pending=parent?family.kids.flatMap(Core.pendingPhotos):[];
  if(panel==='review'&&!pending.some(x=>x.id===modal.dataset.proof)){
    closeSheet();if(!working)notify('This photo has already been reviewed.');
  }
  if(panel==='due'&&!v.entries.some(e=>e.key===modal.dataset.slot&&e.available&&!e.done)){
    closeSheet();
  }
  if(['menu','chores','family'].includes(page)){
    hub();announce();
    if(window.daykeyPendingLimit&&!parent&&v.entries.some(e=>e.available&&e.rule.id===window.daykeyPendingLimit)){const rid=window.daykeyPendingLimit;delete window.daykeyPendingLimit;openDue(rid);}
    return;
  }
  const nav=parent?[['home','Overview','House'],['rules','Rules','SlidersHorizontal'],['reviews','Approvals','ClipboardCheck'],['family','Family','Users'],['newapps','New apps','AppWindow']]:[['home','My day','House'],['tasks','My tasks','ListChecks'],['apps','My apps','Grid2x2'],['device','Device','Smartphone']];
  const area=nav.find(n=>n[0]===page)||nav[0];
  const title=page==='home'?(parent?esc(k.name)+'’s day':'Hi, '+esc(k.name)+'!'):area[1];
  const date=new Date(t.date+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'long',weekday:'long',day:'numeric'});
  const personal=!['family','reviews'].includes(page);
  const body=page==='home'?overview(parent):page==='rules'?rulesPage():page==='reviews'?approvals():page==='family'?familyPage():page==='newapps'?newPage():page==='tasks'?taskList():page==='apps'?appList():devicePage();
  const inactive=!demo&&parent&&personal&&!devices.some(d=>d.kid===k.id&&d.status&&!/needs Screen Time|error/i.test(d.status));
  root.innerHTML=`<div class="top"><div class="wrap bar"><button data-do="go:menu" aria-label="DoneFirst main menu">${brand}</button>
  <nav class="nav">${nav.map(([id,name,ico])=>`<button data-do="go:${id}" class="${page===id?'active':''}">${icon(ico,18)}${name}${id==='reviews'&&pending.length?`<span class="dotCount">${pending.length}</span>`:id==='newapps'&&newFor(k).length?`<span class="dotCount">${newFor(k).length}</span>`:''}</button>`).join('')}</nav>
  <div class="actions">${demo?`<button data-do="switch" class="switch">${icon(parent?'Smartphone':'Users',17)}${parent?'Child view':'Parent view'}</button>`:''}
  ${notesButton()}<button class="bell" data-do="alerts" aria-label="Notifications">${icon('Bell',20)}${alertCount()?`<span>${alertCount()}</span>`:''}</button>
  ${parent?`<button data-do="settings" class="round" aria-label="Parent account">${demo?'JD':esc(email.slice(0,2).toUpperCase())}</button>`:`<button class="profile" aria-label="My device" data-do="go:device">${avatar(k)}</button>`}</div></div></div>
  <main class="wrap"><div class="subpage">${link("go:menu","Main menu","ChevronLeft")}</div><div class="title"><button class="who" data-do="${parent&&personal?'choose':parent?'settings':'go:device'}">
  ${personal&&parent?avatar(k):''}<div><h1>${title}${personal&&parent?icon('ChevronDown',21):''}</h1><div class="sub">${page==='home'?date:personal?esc(k.name)+' · '+date:page==='reviews'?'All children · Today':'Parent account'}</div></div></button>
  ${parent&&personal&&page!=='newapps'?btn('new','New rule','Plus'):page==='family'?btn('addKid','Add child','Plus'):''}</div>
  ${inactive?`<div class="hint warn" style="margin-bottom:18px">Showing rule status. Device blocking is unconfirmed. ${link('go:family','Check linked devices','Smartphone')}</div>`:''}
  ${k.daily.skip&&personal?`<div class="spread dayPass"><span>${icon('Sun',19)} Full access until midnight</span>${parent?link('skip','End pass'):''}</div>`:''}
  ${!parent&&page==='home'?timeAlerts().map(timeBanner).join(''):''}
  ${body}
  ${childPrivacyLink()}
  <div class="footer">${parent&&personal?link('skip',k.daily.skip?'End day pass':'Skip today’s blocks','SkipForward'):''}<div class="row">${icon('Clock3',16)}<span>Resets at midnight · ${esc(family.zone.replaceAll('_',' '))}</span></div>${parent?link('settings','Settings','Settings2'):demo?link('settings','Preview controls','Settings2'):link('go:device','Device details','Settings')}</div></main>`;
  announce();
  if(window.daykeyPendingLimit&&!parent&&v.entries.some(e=>e.available&&e.rule.id===window.daykeyPendingLimit)){const pendingId=window.daykeyPendingLimit;delete window.daykeyPendingLimit;openDue(pendingId);}
}
function hero(){
  let total=v.tasks.length;
  return `<section class="hero first"><div><div class="eyebrow">Daily progress</div><h2>${total?v.done===total?'All tasks done!':v.done+' of '+units(total,'task')+' done':'No tasks due'}</h2>
   <div class="meter"><i style="width:${total?v.done/total*100:0}%"></i></div>
   <div class="row">${icon(v.locked?'LockKeyhole':'LockKeyholeOpen',16)}${v.locked? v.locked+' app'+(v.locked===1?'':'s')+' locked':'No apps locked'} <span>·</span> ${v.apps.length-v.locked} open</div></div>${landscape}</section>`;
}
function overview(parent){
  return `<div class="grid"><div class="stack">${hero()}${parent?appList():taskList()}</div><div class="stack">${parent?reviewCard()+taskList():appList()}</div></div>`;
}
function reviewCard(){
  const x=pending.find(x=>x.person.id===k.id);
  if(!x)return `<div class="panel review emptyReview">${empty('CircleCheck','All caught up','No photos waiting for review.')}</div>`;
  return `<section class="panel review second"><div class="spread reviewHead"><h2>Needs review</h2>${pill('Pending','Clock3','gold')}</div>
  <div class="row">${photo(x.photo)}<div class="text"><b>${esc(x.title)}</b><small>${esc(k.name)} · ${formatTime(x.at)}</small></div></div>
  ${btn('review:'+x.id,'Review photo','Eye','soft full')}</section>`;
}
const appNames=(r,p=k)=>r.targets.includes('all')?'Block All':r.targets.includes('*')?'All eligible apps':r.targets.map(id=>[...p.apps,...Core.channels].find(a=>a.id===id)?.name).join(', ');
const badge=a=>a.locked?pill('Locked','LockKeyhole','orange'):pill('Open','LockKeyholeOpen','green');
function appList(){
  let apps=v.apps.filter(a=>!isParent()||!a.review).filter(a=>filter==='all'||(filter==='locked'?a.locked:!a.locked));
  return `<section class="panel ${isParent()?'third':''}">${head(isParent()?'App access':'Your apps',`<div class="row">${link('filter',filter==='all'?'Filter':filter==='locked'?'Locked':'Open','Filter')}${isParent()?link('addApp','Add app','Plus'):''}</div>`)}
  <div class="list">${apps.map(a=>{
    const active=a.rules.filter(e=>e.locked);
    const upcoming=a.rules.find(e=>e.scheduled&&!e.active);
    const text=k.daily.skip?'Day pass active':a.review==='denied'?'Blocked by parent · Approval required':a.held?'Waiting for parent approval':active.length?active.map(e=>e.rule.name).join(' · '):upcoming?upcoming.rule.minutes?duration(upcoming.minutes)+' / '+duration(upcoming.limit)+' used':'Starts at '+formatTime(upcoming.rule.time):a.rules.some(e=>e.active)?'All tasks complete':a.rules.length?'No active rules':'No restrictions';
    return `<button class="line" data-do="app:${a.id}">${appIcon(a)}<div class="text"><b>${esc(a.name)}</b><small>${esc(text)}</small></div><div class="tail">${badge(a)}${icon('ChevronRight',17,'arrow')}</div></button>`;
  }).join('')||empty('Grid2x2',filter==='all'?'No apps yet':'No matching apps',filter==='all'?'Add apps to start assigning tasks.':'Try another filter.',filter!=='all'?link('filter:all','Show all apps'):isParent()?btn('addApp','Add an app','Plus'):'')}</div></section>`;
}
function taskRow(task){
  const {state,rid,i,title,type}=task;
  const r=k.rules.find(r=>r.id===rid),isTest=type==='quiz',ico=isTest?(r.quiz.subjects.length>1?'BookOpen':({Math:'Calculator',Science:'FlaskConical',Reading:'BookOpen',Geography:'Globe'})[r.quiz.subjects]):/bed/i.test(title)?'BedDouble':/feed|walk/i.test(title)?'PawPrint':/toy/i.test(title)?'Shapes':'ClipboardCheck';
  const sym={done:'CircleCheck',pending:'Clock3',todo:'Circle',retry:'RotateCcw'}[state];
  const desc=state==='pending'?'Waiting for approval':state==='done'?task.photoRequired===false?'Done without a photo':'Completed':state==='retry'?'Sent back':task.early?'Available early':isTest?'Level '+Core.levelOf(r.quiz)+' · '+r.quiz.count+' questions':appNames(r);
  return `<button class="line taskLine ${state==='done'?'complete':'incomplete'}" data-do="task:${rid}:${i}:${task.round}">${tile(ico,isTest?'violet':i%2?'mint':'yellow')}<div class="text"><b>${esc(title)}</b><small>${r.repeatUsage?'Interval '+task.round+' · ':''}${esc(desc)}${!isTest&&['todo','retry'].includes(state)?task.photoRequired?' · Photo required':' · No photo needed':''}</small></div>${!isParent()&&['retry','todo'].includes(state)?pill('Start','ArrowRight','orange'):icon(sym,21,'status '+state)}</button>`;
}
function taskList(){
 return `<section class="panel ${isParent()?'':'second'}">${head('Today’s tasks',pill(v.done+' / '+v.tasks.length,'',v.done===v.tasks.length?'green':'orange'))}<div class="list compact">${v.tasks.map(taskRow).join('')||empty('PartyPopper','Nothing due right now','Tasks appear when a rule starts.')}</div></section>`;
}
