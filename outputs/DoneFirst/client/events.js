function go(dest='home'){
  closeSheet();filter='all';page=dest;render();window.scrollTo(0,0);
}
function confirmAction(title,body,action,txt){
  sheet('confirm',title,`<div class="gap"><p>${body}</p><div class="pair">${btn('close',txt==='Cancel chore'?'Keep chore':'Cancel','','secondary')}${btn(action,txt,'','danger')}</div></div>`);
}
async function dispatch(action,button){
 const [op,id,arg,round]=action.split(':');
 if(op.startsWith('chore'))return choreAction(op,id,arg,button);
 switch(op){
  case 'profile':kidId=id;if(demo){demoStore.id=id;who.kid=id;saveDemo()}render();return settings();
  case 'close':return closeSheet();
  case 'go':return go(id);
  case 'signin':case 'signup':case 'child':return login(op);
  case 'preview':location.assign('/preview');return;
  case 'backLogin':location.assign('/');return;
  case 'settings':return settings(id);
  case 'alerts':return notifications();
  case 'notes':return notesPage(id||k.id);
  case 'gotNotes':return acknowledgeNotes();
  case 'removePortrait':await act({op:'portrait',photo:''});updatePortrait();return notify('Profile photo removed.');
  case 'alertsOn':
    nativeCall('alerts');
    if(isParent()&&native()==='Android')nativeCall('digest',await api('agent'));
    return;
  case 'callsSetup':return nativeCall('calls');
  case 'read':await act({op:'read'});return notifications();
  case 'openAlert':{
    const item=family.alerts?.find(n=>n.id===id);if(!item)return closeSheet();
    if(!item.read)await act({op:'read',id:item.id});
    if(!kidFor(item.kid))return notifications();
    kidId=item.kid;
    if(demo){demoStore.id=item.kid;who.kid=kidId;saveDemo()}
    if(item.type==='completion'){
      go(item.chore?'chores':'home');
      return reviewCompletion(k,item.completionId);
    }
    return go(item.chore?'chores':item.type==='install'&&newFor(family.kids.find(p=>p.id===kidId)).some(a=>a.id===item.app)?'newapps':item.type==='photo'?'reviews':'home');
  }
  case 'simulate':if(demo){simulateInstall();syncDemo();notify('New app added for review.')}return;
  case 'appDecision':await act({op:'decision',app:id,approve:arg==='yes'});return notify(arg==='yes'?'Approved and moved to App access.':'Blocked by parent until approved.');
  case 'due':return openDue(id);
  case 'skip':if(!k.daily.skip)return confirmAction('Give full access today?',`${esc(k.name)} can use all apps until midnight, including denied apps and those waiting for approval. Saved rules will resume tomorrow.`,'skipOn','Give access');
      await act({op:'skip',on:false});return notify('Day pass ended.');
  case 'skipOn':await act({op:'skip',on:true});closeSheet();return notify('Full access until midnight.');
  case 'moreNumbers':$('#numbers').insertAdjacentHTML('beforeend',contactField());return $('#numbers input:last-child').focus();
  case 'moreChores':$('#choreFields').insertAdjacentHTML('beforeend',choreField($$('#choreFields .accessChore').length));return $('#choreFields .accessChore:last-child [name=chore]').focus();
  case 'emergency':{
    $('#safety').innerHTML=`<b>Add a trusted adult’s full number</b>${contactField()}${btn('saveNumber','Save emergency number','Check','secondary')}<small>Emergency services are always exempt.</small>`;
    return $('#safety input').focus();
  }
  case 'saveNumber':{
    const first=$('#safety input').value.trim();Core.need(first,'Enter a trusted contact number.');
    await act({op:'settings',age:k.age||10,grade:k.grade??null,numbers:[first],hold:k.hold!==false,prefs:family.prefs||Core.defaults});
    $('#safety').innerHTML='<b>Emergency contact saved.</b><span>Emergency services and trusted contacts are exempt. Android outgoing calls require permission. Texts and incoming calls are simulated.</span>';
    updateEditor();return;
  }
  case 'switch':
    if(!demo)return;
    demoStore.role=isParent()?'child':'parent';if(!['menu','chores','family'].includes(page))page='home';filter='all';closeSheet();syncDemo();window.scrollTo(0,0);return;
  case 'reset':return confirmAction('Restore sample family?','Changes to the preview will be discarded.','restore','Restore');
  case 'restore':demoStore=freshDemo();page='menu';closeSheet();filter='all';return syncDemo();
  case 'tomorrow':{
    const start=t.date;
    do{demoStore.offset+=60000}while(Core.clock(zone,Date.now()+demoStore.offset).date===start);
    closeSheet();syncDemo();return notify('A new day has started.');
  }
  case 'choose':return sheet('choose','Choose a child',`<div class="gap"><div>${family.kids.map(p=>`<button class="line" data-do="pick:${p.id}"><div class="profile">${avatar(p)}</div><b class="flex">${esc(p.name)}</b>${icon(p.id===k.id?'Check':'ChevronRight')}</button>`).join('')}</div>${btn('addKid','Add child','Plus','secondary')}</div>`);
  case 'pick':kidId=id;if(demo){demoStore.id=id;who.kid=id;saveDemo()}return go(['rules','newapps','chores','family'].includes(page)?page:'home');
  case 'addKid':case 'rename':return sheet(op,id?'Rename child':'Add child',form('kidForm',`<input type="hidden" name="id" value="${id||''}">${releaseMode&&!id?'<p class="hint">A separate verified parent consent code is required for each new child. Obtain it from DoneFirst before entering child information.</p>'+input('Verified consent code','consentCode','One-use code',48,'','required type="password" autocomplete="off"')+choice('guardian','yes','I am this child’s parent or legal guardian.',false):input('Child’s nickname','name','Nickname',26,family.kids.find(p=>p.id===id)?.name,'required')}${submit(id?'Save name':'Add child')}`));
  case 'filter':if(!id)return sheet('filter','App access',`<div class="gap">${['all','locked','open'].map((x,i)=>btn('filter:'+x,['All apps','Locked apps','Open apps'][i],filter===x?'Check':'',filter===x?'soft':'secondary')).join('')}</div>`);
   filter=id;closeSheet();return render();
  case 'addApp':return addApp();
  case 'app':return showApp(id);
  case 'use':{
    if(!demo)return;
    const a=v.apps.find(a=>a.id===id);
    const u=k.daily.byDevice.demo??={};u[id]=Math.min(1440,(u[id]||0)+Number(arg));
    syncDemo();
    const active=v.apps.find(x=>x.id===id).rules.find(e=>e.rule.minutes&&e.available&&!e.done);
    if(!isParent()&&active&&!k.daily.skip)return openDue(active.rule.id);
    showApp(id);if(!a.locked&&v.apps.find(x=>x.id===id)?.locked)notify('Usage limit reached. App locked.');return;
  }
  case 'new':return editor();
  case 'assign':return editor('',id);
  case 'limit':return editor('',id,true);
  case 'edit':return editor(id);
  case 'toggle':await act({op:'toggle',rid:id});return notify('Rule updated.');
  case 'remove':return confirmAction('Delete rule?','This removes its tasks and any pending photos. Other active rules will still apply.','delete:'+id,'Delete');
  case 'delete':await act({op:'remove',rid:id});closeSheet();return notify('Rule deleted.');
  case 'review':return review(id);
  case 'decision':{
    const x=pending.find(x=>x.id===id);
    if(!x)throw Error('That photo has changed.');
    await act({op:'review',proof:id,rid:x.rid,i:x.i,round:x.round,approve:arg==='yes',note:$('[name=note]').value},x.person.id);
    closeSheet();return notify(arg==='yes'?'Chore approved.':'Sent back for another try.');
  }
  case 'task':return task(id,Number(arg),Number(round));
  case 'complete':await act({op:'complete',rid:id,i:Number(arg),round:Number(round)});closeSheet();return notify('Chore marked done.');
  case 'submit':await act({op:'submit',rid:id,i:Number(arg),round:Number(round),photo:photoData});photoData='';closeSheet();return notify('Photo sent for approval.');
  case 'start':session={...await act({op:'start',rid:id,round:Number(arg)}),rid:id,round:Number(arg),answers:[],index:0,pass:k.rules.find(r=>r.id===id).quiz.pass};return question();
  case 'answer':session.answers[session.index]=Number(id);return question();
  case 'prev':session.index--;return question();
  case 'next':return nextQuestion();
  case 'account':return accountSheet(id);
  case 'eraseChild':return accountSheet('eraseChild',id);
  case 'recover':return recoverForm();
  case 'logout':await api('logout');return clearSession();
  case 'revoke':return confirmAction('Unlink device?','This installation will lose access at its next sync. Local controls may remain until the device checks in.','unlink:'+id,'Unlink');
  case 'unlink':await api('revoke',{device:id});await refresh(true);closeSheet();return notify('Device unlinked.');
  case 'release':case 'setup':
    return sheet(op,'Parent verification',form('verifyForm',`<p class="sub">Enter the family’s parent login to ${op==='release'?'unlink this device.':'set up controls. Only a parent should do this.'}</p>${credentials()}${op==='setup'&&native()==='iOS'?select('app','Match this app with Screen Time',k.apps.map(a=>[a.id,esc(a.name)]),''):''}${submit(op==='release'?'Unlink and sign out':'Continue','ShieldCheck')}`));
 }
}
async function submitForm(el){
 const fd=new FormData(el),data=Object.fromEntries(fd),all=name=>fd.getAll(name);
 if(el.id==='accountForm')return accountSubmit(data);
 if(el.id==='recoverForm'){await api('recover',data);closeSheet();login();return notify('Password changed. Sign in with your new password.')}
 if(el.id==='returnForm'){
    const result=await act({op:'returnCompletion',completionId:data.completionId,note:data.note,acceptMissed:data.late==='yes'},data.person);
    closeSheet();
    return notify(result.missed?'Chore marked missed.':result.locked?'Chore sent back. App block restored.':'Chore sent back.');
 }
 if(el.id==='noteForm'){
    const text=data.message.trim();
    Core.need(text&&text.length<=750,'Write a note of up to 750 characters.');
    await act({op:'noteAdd',text},data.recipient);
    notesPage(data.recipient);return notify('Note sent to '+kidFor(data.recipient).name+'.');
 }
 if(el.id==='choreForm'){
   await act({op:'chorePlan',plan:readPlan(),rev:data.rev});
   closeSheet();return notify('Chore plan saved.');
 }
 if(el.id==='login'){
  if(data.mode==='child'&&!data.kid){
    const {kids}=await api('children',data);
    Core.need(kids.length,'No consent-approved children are available. Use the parent dashboard first.');
    return sheet('enroll','Who uses this device?',form('enrollForm',`<p class="sub">This installation will only show the selected child’s tasks and apps. Do not save your password on a child’s device.</p>${select('kid','Child profile',kids.map(p=>[p.id,esc(p.name)]),'')}${submit('Link device','Link')}`));
  }
  if(releaseMode&&data.mode==='signup')Core.need(data.guardian==='yes','Confirm that you are the parent or legal guardian.');
  await api(data.mode==='signup'?'signup':'login',{...data,zone});page='menu';kidId='';return refresh(true);
 }
 if(el.id==='enrollForm'){
   const familyLogin=Object.fromEntries(new FormData($('#login')));
   await api('login',{...familyLogin,kid:data.kid});$('#login').reset();closeSheet();page='menu';return refresh(true);
 }
 if(el.id==='verifyForm'){
   const release=panel==='release';
   await api('verify',{...data,release,enableControls:!release});closeSheet();
   if(release){if(native())nativeCall('release');who=null;bridgeReady=false;page='home';return login()}
   nativeCall('setup',{app:data.app||''});return;
 }
 if(el.id==='kidForm'){
   if(releaseMode&&!data.id)Core.need(data.guardian==='yes','Confirm that you are the parent or legal guardian.');
   const result=await act({op:data.id?'rename':'addKid',name:data.name,consentCode:data.consentCode,guardian:data.guardian},data.id||k?.id||'');
   if(result.kid){go('family');return dispatch('profile:'+result.kid)}
   return closeSheet();
 }
 if(el.id==='appForm'){
   const {app}=await act({op:'addApp',...data});filter='all';render();closeSheet();return data.next==='yes'?editor('',app):notify('App added.');
 }
 if(el.id==='settingsForm'){
   await act({op:'settings',age:+data.age,grade:data.grade==='auto'?null:+data.grade,numbers:all('number'),hold:fd.has('hold'),prefs:Object.fromEntries(Object.keys(Core.defaults).map(key=>[key,fd.has(key)]))});
   closeSheet();return notify('Settings saved.');
 }
 if(el.id==='editorForm'){
   const rows=data.type==='quiz'?[]:$$('#choreFields .accessChore').map(row=>({
     title:row.querySelector('[name=chore]').value.trim(),photo:row.querySelector('[name=photoRequired]').checked
   })).filter(x=>x.title);
   const chores=rows.map(x=>x.title),chorePhotos=rows.map(x=>x.photo);
   Core.need(data.type==='quiz'||chores.length,'Enter at least one chore.');
   const quiz=data.type==='chores'?null:{difficulty:+data.difficulty,count:+data.count,pass:+data.pass,subjects:all('subjects')};
   const minutes=data.trigger==='usage'?Number(data.hours)*60+Number(data.minutes):0;
   Core.need(data.trigger!=='usage'||minutes>0,'Usage must be at least one minute.');
   const rule={name:data.name.trim()||chores[0]?.slice(0,60)||quiz.subjects.join(' + ')+' test',targets:data.all?['all']:all('apps'),chores,chorePhotos,quiz,once:data.repeat==='today',days:data.repeat==='custom'?all('days').map(Number):Core.allDays,minutes,repeatUsage:minutes>0&&fd.has('repeatUsage'),time:data.trigger==='time'?data.time:'00:00'};
   const result=await act({op:'save',rid:data.rid,rule});
   closeSheet();return notify(v.entries.find(x=>x.rule.id===result.rid)?.locked?'Rule active. Tasks are due now.':'Rule saved.');
 }
}
async function runAction(fn,el){
 if(working)return;
 working=true;
 try{await fn()}catch(err){const node=el?.querySelector('.error');if(node&&node.isConnected)node.textContent=err.message;else notify(err.message)}finally{working=false}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b){e.preventDefault();runAction(()=>dispatch(b.dataset.do,b))}});
document.addEventListener('submit',e=>{e.preventDefault();runAction(()=>submitForm(e.target),e.target)});
document.addEventListener('input',e=>{if(panel==='editor'&&['difficulty','hours','minutes'].includes(e.target.name))updateEditor();if(panel==='planner')updatePlan()});
document.addEventListener('change',e=>{
 if(e.target.id==='portraitFile')runAction(()=>savePortrait(e.target));
 else if(e.target.name==='recipient'&&panel==='notes')$('#noteHistory').innerHTML=noteCards(kidFor(e.target.value).notes||[],true);
 else if(e.target.id==='upload')loadPhoto(e.target.files[0]);
 else if(panel==='planner'){
    const row=e.target.closest('.planItem');
    if(row&&e.target.matches('[data-cut]')){
      for(const el of row.querySelectorAll('[data-cut]'))el.checked=el===e.target;
    }
    updatePlan();
 }
 else if(panel==='editor')updateEditor(e.target);
 else if(panel==='settings'&&$('#settingsForm')){const d=new FormData($('#settingsForm'));$('#gradeInfo').textContent=learningText(+d.get('age'),d.get('grade')==='auto'?null:+d.get('grade'))}
 else if(e.target.name==='installed'){
    const pkg=e.target.value;
    $('#appForm [name=pkg]').value=pkg;
    $('#appForm [name=name]').value=pkg?e.target.selectedOptions[0].text.slice(0,36):'';
 }
});
async function tick(){
 if(document.hidden||working)return;
 if(who&&!isParent())popNotes();
 if(demo){
   const now=Core.clock(zone,Date.now()+offset);
   if(now.date!==t.date||now.time!==t.time){
     if(now.date!==t.date)closeSheet();syncDemo();if(panel.startsWith('app:'))showApp(panel.split(':')[1]);
   }
 }else if(who){
   try{await refresh(!!window.daykeyPendingNotice&&isParent())}catch{if(who){offline=true;$('#offline').hidden=false}}
 }
}
if(demo){
 try{demoStore=JSON.parse(localStorage.getItem(key))}catch{}
 demoStore??=freshDemo();syncDemo();
}else refresh(true).catch(()=>{if(!$('#login'))login()});
setInterval(tick,demo?750:3000);
document.addEventListener('visibilitychange',tick);
