function editor(id,app,limitMode=false){
  const emergency=!!k.numbers?.length;
  const r=k.rules.find(r=>r.id===id)||{targets:app?[app]:[],chores:[],days:Core.allDays,time:'00:00',minutes:limitMode?180:0,once:!!app&&!limitMode,repeatUsage:limitMode};
  const q=r.quiz||{subjects:['Math'],level:'Easy',count:5,pass:80};
  const ss=r.once?'today':r.days.length===7?'daily':'custom';
  const trigger=r.minutes?'usage':r.time==='00:00'?'now':'time';
  const taskType=r.chores.length?(r.quiz?'both':'chores'):'quiz';
  const timing=`
    <div class="gap usageSetup">
    <div class="pair">${select('repeat','Repeat',[['daily','Every day'],['custom','Specific days'],['today','Today only']],ss)}
    ${select('trigger','Starts',[['now','Immediately'],['time','At a time'],['usage','After usage']],trigger)}</div>
    <div class="choices days" id="days">${Core.weekdays.map((s,i)=>choice('days',i,s.slice(0,2),r.days.includes(i))).join('')}</div>
    <label id="clockConfig">Start time<input name="time" type="time" value="${r.time}"></label>
    <section id="usageConfig" class="gap inset">
      <div class="row">${icon('Clock3',19)}<b>Usage limit</b></div>
      <div class="pair">${input('Hours','hours','0',2,Math.floor(r.minutes/60),'type="number" min="0" max="24"') }${input('Minutes','minutes','0',2,r.minutes%60,'type="number" min="0" max="59"')}</div>
      ${switchRow('repeatUsage','Repeat after every interval',r.repeatUsage===true)}
      <p class="hint" id="intervalInfo"></p>
      <small>Counts today’s use across selected apps. Tasks open up to 30 minutes early. A submitted photo blocks the linked apps until a parent approves it.</small>
    </section></div>`;
  sheet('editor',id?'Edit rule':limitMode?'Set usage limit':app?'Assign now':'New rule',form('editorForm',`
    <input type="hidden" name="rid" value="${id||''}">
    ${limitMode?`<div class="row">${appIcon(k.apps.find(x=>x.id===app))}<h3>${esc(k.apps.find(x=>x.id===app).name)}</h3></div>`+timing:''}
    ${input('Rule name','name','e.g. Before screen time',60,r.name||'')}
    <div class="tight"><div class="label">Choose apps for ${esc(k.name)}</div>
    <div class="choices selectApps" id="appChoices">
    ${choice('all','all',icon('Shield',18)+'Block All',r.targets.includes('all'))}
    ${[...Core.channels,...k.apps.filter(a=>!a.review)].map(a=>choice('apps',a.id,appIcon(a)+esc(a.name),r.targets.includes(a.id)||r.targets.includes('*')&&k.apps.some(x=>x.id===a.id))).join('')}</div>
    ${!k.apps.length?link('addApp','Add an app','Plus'):''}
    <div id="safety" class="tight hint warn"><b>Emergency contacts always stay available</b>
      ${emergency?'Emergency services and your saved numbers are exempt.':`<span>Add a trusted number before saving Calls, Texts or Block All.</span>${link('emergency','Add emergency number','Phone')}`}
      <span>${demo?'Preview only. ':''}Block All includes browsers and eligible apps. Managed Android devices can filter outgoing calls with permission. Texts and incoming calls are simulated.</span>
    </div></div>
    <div class="tight"><div class="label">What unlocks them?</div><div class="choices">${[['quiz','Test'],['chores','Chores'],['both','Test + chores']].map(([id,n])=>choice('type',id,n,id===taskType,'radio')).join('')}</div></div>
    <div id="testConfig" class="gap inset"><div class="label">Subjects</div><div class="choices">${Core.subjects.map(s=>choice('subjects',s,s,q.subjects.includes(s))).join('')}</div>
    <label class="difficulty"><div class="spread"><b>Difficulty</b><output id="levelTag">${Core.levelOf(q)} / 10</output></div>
    <input name="difficulty" aria-label="Test difficulty" type="range" min="1" max="10" step="1" value="${Core.levelOf(q)}">
    <div class="spread sub"><span>Easiest</span><span>Hardest</span></div></label>
    <span class="sub">Age ${k.age||10} · ${gradeName(Core.gradeOf(k))}${(k.age||10)<13?' · Tips included':''} · Adjust in Settings</span>
    <div class="pair">${select('count','Questions',Array.from({length:23},(_,i)=>i+3),q.count)}${select('pass','Pass mark',[50,60,70,80,90,100].map(n=>[n,n+'%']),q.pass)}</div></div>
    <div id="choreConfig" class="gap inset"><b>Chores</b><div class="tight" id="choreFields">${Array.from({length:Math.max(3,r.chores.length)},(_,i)=>choreField(i,r.chores[i],r.chorePhotos?.[i])).join('')}</div>${link('moreChores','Add more chores','Plus')}<p class="sub">Leave unused chores blank. Turn off the photo requirement to let your child mark a chore done without approval.</p></div>
    ${!limitMode?timing:''}
    <p class="hint" id="summary"></p>
    ${id?'<p class="hint warn">Saving replaces the rule, enables it and resets its tasks for today.</p>':''}
    ${submit(id?'Save changes':limitMode?'Save usage limit':app?'Assign rule':'Create rule','Check')}`));
  updateEditor();
}
function photoSwitch(required=true){
  return `<label class="check flip photoSwitch"><span>${icon('Camera',16)} Require photo</span><input type="checkbox" name="photoRequired" role="switch" ${required?'checked':''}></label>`;
}
function choreField(i,value='',required=true){
  return `<div class="accessChore"><div class="row choreField"><span>${i+1}</span><input name="chore" aria-label="Chore ${i+1}" placeholder="${['Make the bed','Feed the dog','Put toys away'][i]||'Another chore'}" maxlength="80" value="${esc(value)}"></div>
  ${photoSwitch(required)}</div>`;
}
function updateEditor(changed){

  const f=$('#editorForm');if(!f)return;
  if(changed?.checked&&changed.name==='all')for(const input of $$('#appChoices input[name=apps]'))input.checked=false;
  if(changed?.checked&&changed.name==='apps')f.elements.all.checked=false;
  const meter=f.elements.difficulty;
  $('#levelTag').textContent=meter.value+' / 10';
  meter.style.setProperty('--level',(meter.value-1)/9*100+'%');
  const fd=new FormData(f),rep=fd.get('repeat'),tr=fd.get('trigger'),type=fd.get('type');
  $('#testConfig').hidden=type==='chores';$('#choreConfig').hidden=type==='quiz';$('#safety').hidden=!!k.numbers?.length&&!fd.has('all')&&!fd.getAll('apps').some(v=>['calls','texts'].includes(v));$('#days').hidden=rep!=='custom';$('#clockConfig').hidden=tr!=='time';$('#usageConfig').hidden=tr!=='usage';
  const minutes=Number(fd.get('hours'))*60+Number(fd.get('minutes')),repeat=fd.has('repeatUsage');
  const marks=[1,2,3].map(n=>minutes*n).filter(n=>n<=1440).map(duration);
  $('#intervalInfo').textContent=!(minutes>0&&minutes<=1440)?'Choose a limit between 1 minute and 24 hours.':
    repeat?'New tasks every '+duration(minutes)+' of use. '+(marks.length>1?'Limits at '+marks.join(', ')+(minutes*4<=1440?' and so on.':'.'):''):
    'Tasks trigger once at '+duration(minutes)+' of use each day.';
  $('#summary').textContent=(tr==='now'?'Blocks immediately on selected days. ':tr==='usage'?repeat?'Each interval needs its own completed tasks. ':'Blocks once the daily limit is reached. ':'Blocks at the scheduled time. ')+(rep==='today'?'Expires at midnight.':'Usage resets at midnight.')+' Times use '+family.zone.replaceAll('_',' ')+'.';
}
function addApp(next=false){
  const installed=[...new Map(devices.filter(d=>d.kid===k.id).flatMap(d=>d.catalog||[]).filter(app=>!k.apps.some(a=>a.pkg===app.pkg)).map(app=>[app.pkg,app])).values()];
  const picker=installed.length?select('installed','From linked Android devices',[['','Choose an app or add manually'],...installed.map(a=>[a.pkg,esc(a.name)])],''):'';
  sheet('addApp','Add an app',form('appForm',`<input type="hidden" name="next" value="${next?'yes':''}">${picker}${input('App name','name','e.g. YouTube',36,'','required')}
    <div class="tight"><span class="label">App icon</span><div class="choices">${['game','play','chat','music','book','art'].map((style,i)=>choice('style',style,`<span aria-label="${style}">${appIcon({style})}</span>`,!i,'radio')).join('')}</div></div>
    ${demo?'':input('Android package name, if applicable','pkg','com.google.android.youtube',150)+`<p class="hint">Use the package ID from the Play Store link when testing on a managed Android device.</p>`}${submit('Add app','Plus')}`));
}
function showApp(id){
 const a=v.apps.find(a=>a.id===id);
 if(!a)return closeSheet();
 const tasks=a.rules.filter(e=>e.locked||e.early&&!e.done&&!k.daily.skip).flatMap(e=>e.tasks);
 sheet('app:'+id,esc(a.name),`<div class="gap"><div class="spread"><div class="row">${appIcon(a)}<b>${esc(a.name)}</b></div>${badge(a)}</div>
 ${a.review?`<div class="hint warn">${k.daily.skip?'Day pass active until midnight.':a.review==='denied'?'Blocked by parent. Approval required.':a.held?'Waiting for parent approval.':'Your parent is reviewing this app.'}</div>`:''}
 ${['calls','texts'].includes(a.id)?'<div class="hint">Emergency services and parent-approved contacts are exempt. Status shows your rule. Phone and text restrictions depend on device support.</div>':''}
 ${tasks.length?`<div class="tight"><div class="label">${a.locked?'Complete these tasks to unlock':'Finish early to keep access'}</div><div>${tasks.map(taskRow).join('')}</div></div>`:a.review?'':`<div class="hint">No tasks are blocking this app right now.${demo?' This is a simulation.':''}</div>`}
 ${a.rules.map(e=>`<div class="spread inset"><div class="text break"><b>${esc(e.rule.name)}</b><small>${e.rule.paused?'Paused · ':''}${schedule(e.rule)}</small>${e.rule.repeatUsage&&e.scheduled?`<small>${intervalStatus(e)}</small>`:''}</div>${isParent()?ib('edit:'+e.rule.id,'Edit rule','Pencil'):''}</div>`).join('')}
 ${isParent()&&!a.review?btn('assign:'+a.id,'Assign a test or chore now','Zap','full'):''}
  ${isParent()&&!a.review&&!['calls','texts'].includes(a.id)?btn('limit:'+a.id,'Set usage limit','Clock3','secondary full'):''}
 ${demo&&!['calls','texts'].includes(id)?`<div class="sep"></div><small>Preview usage · ${duration(a.used)} today</small>${a.locked?'':`<div class="row wrapline">${[1,5,15,30,60,600].map(n=>btn('use:'+id+':'+n,'+'+duration(n),'Clock3','secondary')).join('')}</div>`}`:''}</div>`);
}
function review(id){
 const x=pending.find(x=>x.id===id);
 if(!x)throw Error('That photo is no longer waiting for review.');
 sheet('review','Review photo',`<div class="gap"><div><h2>${esc(x.title)}</h2><small>${esc(x.person.name)} · ${formatTime(x.at)}${x.photo==='sample'?' · Sample illustration':''}</small></div>${photo(x.photo)}
 <p class="sub">${x.person.rules.find(r=>r.id===x.rid)?.repeatUsage?'Interval '+x.round+' · ':''}For ${esc(appNames(x.person.rules.find(r=>r.id===x.rid),x.person))}. The apps stay blocked during review and if you send the photo back. Other active tasks still apply.</p>
 ${input('Note if sending back','note','e.g. Please tidy up the pillows too',120)}<div class="pair">${btn('decision:'+id+':no','Send back','RotateCcw','secondary')}${btn('decision:'+id+':yes','Approve','Check')}</div></div>`);
 modal.dataset.proof=x.id;
}
