function intervalStatus(e){
  return 'Interval '+e.round+' · '+(e.photoHold?'Photo approval required':e.locked?'Limit reached':duration(Math.max(0,e.limit-e.minutes))+' left')+' · '+duration(e.limit)+' total';
}
function schedule(r){
  const days=r.once?'Today only':r.days.length===7?'Every day':r.days.map(i=>Core.weekdays[i]).join(', ');
  return days+' · '+(r.minutes?(r.repeatUsage?'Every ':'After ')+duration(r.minutes)+' of use':r.time==='00:00'?'Midnight':formatTime(r.time));
}
function rulesPage(){
  return `<div class="cards">${v.entries.map(e=>{
    const r=e.rule;
    return `<article class="panel pad rule"><div class="spread"><h2>${esc(r.name)}</h2>${r.paused?pill('Paused','Pause'):e.locked?pill('Locked','LockKeyhole','orange'):e.active?pill('Done','Check','green'):pill('Scheduled','Clock','blue')}</div>
    <div class="row">${v.apps.filter(a=>e.ids.includes(a.id)).slice(0,4).map(appIcon).join('')}<span class="sub break">${esc(appNames(r))}</span></div>
    <div class="tight">${e.tasks.map(x=>`<div class="row small">${icon(x.i===-1?'BookOpen':'Camera',17)}${esc(x.title)}${x.i===-1?' · '+'Level '+Core.levelOf(r.quiz)+'/10 · '+r.quiz.pass+'%':''}</div>`).join('')}</div>
    <div class="row sub">${icon('CalendarClock',17)}${schedule(r)}</div>
    ${r.repeatUsage&&e.scheduled?`<small>${intervalStatus(e)}</small>`:''}
    <div class="row">${btn('edit:'+r.id,'Edit','Pencil','secondary')}${btn('toggle:'+r.id,r.paused?'Resume':'Pause',r.paused?'Play':'Pause','secondary')}${ib('remove:'+r.id,'Remove rule','Trash2','danger')}</div></article>`;
  }).join('')||`<div class="panel">${empty('ShieldCheck','Set your first rule','Choose apps and what it takes to unlock them.',btn('new','New rule','Plus'))}</div>`}</div>`;
}
function approvals(){
  if(!pending.length)return `<div class="panel pad">${empty('CheckCheck','All caught up','New chore photos from your children will appear here.')}</div>`;
  return `<div class="cards">${pending.map(x=>`<div class="panel pad gap"><div class="spread"><h2>${esc(x.title)}</h2>${pill('Pending','Clock','gold')}</div><div class="sub">${esc(x.person.name)} · ${formatTime(x.at)} · ${esc(appNames(x.person.rules.find(r=>r.id===x.rid),x.person))}</div><div style="max-height:230px;overflow:hidden;border-radius:14px">${photo(x.photo)}</div>${btn('review:'+x.id,'Review photo','Eye')}</div>`).join('')}</div>`;
}
function familyPage(){
 const deviceRows=demo?family.kids.map(p=>({device:p.id,name:p.name+'’s tablet',kid:p.id,status:'Preview only'})):devices;
 return `<div class="grid"><div class="stack"><div class="panel">${head('Children',pill(units(family.kids.length,'profile')))}<div class="list">${family.kids.map(p=>{
  return `<div class="line"><button class="row flex" data-do="profile:${p.id}"><div class="profile">${avatar(p)}</div><div class="text"><b>${esc(p.name)}</b><small>Age ${p.age||10} · ${gradeName(Core.gradeOf(p))} · ${units(p.numbers?.length||0,'emergency number')} </small></div></button>${ib('rename:'+p.id,'Rename '+esc(p.name),'Pencil')}${ib('profile:'+p.id,'Manage profile','Settings')}</div>`;
 }).join('')}</div></div>
 <div class="hint">${icon("Settings",16)} Choose a child to set age, grade, emergency numbers, device restrictions and notification preferences.</div><div class="panel">${head('Linked devices')}<div class="list">${deviceRows.map(d=>`<div class="line">${tile('Smartphone','mint')}<div class="text"><b>${esc(d.name)}</b><small>${d.kid?esc(family.kids.find(p=>p.id===d.kid)?.name):'Parent'} · ${esc(d.status||(d.kid?'App controls not confirmed':'Dashboard'))}</small>${d.seen?`<small>Last seen ${new Date(d.seen).toLocaleString()}</small>`:''}</div>${demo||d.device===who.device?'':ib('revoke:'+d.device,'Unlink device','Unlink','danger')}</div>`).join('')}</div></div></div>
 <section class="panel pad gap"><h2>Link another device</h2><p>Open DoneFirst on the new device and sign in with your parent account.</p><p class="sub">Choose <b>Child device</b>, name it and select the child who will use it. Repeat for each phone or tablet. Choose <b>Parent dashboard</b> on your own devices.</p><div class="hint">Each child has their own rules. Completing tasks on one device counts on all devices linked to that child.</div>${demo?link('settings','About this preview','Info'):link('settings','Parent settings','Settings')}</section></div>`;
}
function devicePage(){
 return `<div class="panel pad gap"><h2>${esc(k.name)}’s device</h2><p>${demo?'This sample device simulates blocking. Switch to Parent view to change rules.':native()?'This device syncs with your parent account. Ask a parent to finish setting up controls.':'This browser supports tasks and approvals. A configured native app is required to control other apps.'}</p>
 ${!demo?'<p class="hint">DoneFirst is a visible parent-controlled app. It can share selected app usage and task progress with your parent. Do not submit photos containing people, identifying details, or private information.</p>':''}${privacyLinks()}
 ${demo?btn('switch','Parent view','Users'):`<div class="row wrapline">${native()?btn('setup','Set up app controls','Settings')+(native()==='Android'?btn('callsSetup','Outgoing call settings','Phone','secondary'):'')+btn('alertsOn','Allow time alerts','Bell','secondary'):''}${btn('release','Unlink this device','Unlink','secondary')}</div>`}</div>`;
}
