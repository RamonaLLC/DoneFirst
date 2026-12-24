const gradeName=n=>n===0?'Kindergarten':'Grade '+n;
const notificationKinds={photo:'Chore photos submitted',completion:'Chores marked done without a photo',test:'Tests finished or passed',unlock:'Apps unlocked',install:'New apps installed'};
const newFor=p=>p.apps.filter(a=>a.review);
const alertCount=()=>isParent()?(family.alerts||[]).filter(n=>!n.read).length:timeAlerts().length;
const timeAlerts=()=>k.daily.skip?[]:v.entries.filter(e=>e.rule.minutes&&!e.done&&e.available);
const switchRow=(name,txt,on)=>`<label class="check flip"><span>${txt}</span><input type="checkbox" name="${name}" ${on?'checked':''}></label>`;
const contactField=(n='')=>`<input aria-label="Emergency number" name="number" type="tel" maxlength="28" placeholder="Full contact number" value="${esc(n)}">`;
function settings(section=''){
 const preview=demo?`<section class="inset gap"><h3>Preview controls</h3><p class="sub">This sample family stays in this browser. No phone calls, messages or apps are actually blocked. Use fictional numbers and photos.</p><small>${t.date} at ${formatTime(t.time)} · ${esc(family.zone)}</small>${btn('tomorrow','Advance to tomorrow','CalendarClock','secondary')}${btn('reset','Restore sample family','RotateCcw','secondary')}${location.protocol!=='file:'?link('backLogin','Return to sign in'):''}</section>`:'';
 if(!isParent())return sheet('controls','Preview controls',preview);
 const age=k.age||10;
 sheet('settings','Family settings',`<div class="gap">
 ${portraitControls(k)}
 ${suggestionPanel()}
 ${form('settingsForm',`
 <section class="tight"><h3>Learning profile</h3><div class="pair">${releaseMode?input('Verified age','age','',2,age,'readonly aria-label="Verified child age"'):select('age','Age',Array.from({length:15},(_,i)=>i+4),age)}${select('grade','School grade',[['auto','Use age'],...Array.from({length:13},(_,n)=>[n,gradeName(n)])],k.grade??'auto')}</div>
 <p id="gradeInfo" class="sub">${learningText(age,k.grade)}</p>${releaseMode?'<p class="hint">The age must match the verified consent. To correct it or update it for a birthday, contact DoneFirst support before changing the profile.</p>':''}
 <small>Question sets rotate daily. ${demo?'The preview uses a saved copy of public data.':'The service checks public data every 14 days.'} World Bank and USGS data from ${new Date(factsDate).toLocaleDateString()}.</small></section>
 <section class="gap" id="emergencySection"><div class="row">${icon('Phone',18)}<h3>Emergency numbers</h3></div>
 <div class="tight" id="numbers">${(k.numbers?.length?k.numbers:['']).map(n=>contactField(n)).join('')}</div>
 ${link('moreNumbers','Add another number','Plus')}
 <p class="sub">Include the full number of a parent or trusted adult. Clear a field to remove it. Emergency services are always exempt. DoneFirst never suspends the system dialer or default messaging app.</p>
 <p class="hint warn">Only authorized Android devices can filter outgoing calls. Incoming calls and carrier texts remain available. Android is the current testing platform.</p></section>
 <section class="tight">${switchRow('hold','Block new apps until approved',k.hold!==false)}<p class="sub">Applies to apps waiting for review. Denied apps stay blocked.</p></section>
 <section class="tight" id="notifications"><h3>Parent notifications</h3><p class="sub">Applies across your family. Open the bell to see recent activity.</p>
 ${Object.entries(notificationKinds).map(([id,label])=>switchRow(id,label,family.prefs?.[id]!==false)).join('')}
 ${!demo&&native()?btn('alertsOn','Allow device notifications','Bell','secondary'):''}</section>
 ${submit('Save settings')}`)}
 ${preview||btn('account:code','Get a recovery code','ShieldCheck','secondary')+btn('logout','Sign out','LogOut','secondary')+(releaseMode?link('eraseChild:'+k.id,'Delete this child profile','Trash2'):'')+link('account:erase','Delete family account','Trash2')+privacyLinks()}</div>`);
 bindSuggestionPanel();
 if(section)$('#'+section)?.scrollIntoView({block:'start'});
}
const suggestionAddress='revenantservicesinc@gmail.com';
const suggestionTopics=['General','App access','Chores','Learning tests','Family management','New apps','Notifications'];
function suggestionPanel(){
 return `<details class="inset suggestion">
 <summary class="row">${icon('Lightbulb',21)}<span class="flex">Suggest a change</span>${icon('ChevronDown',18)}</summary>
 <div class="form">
 ${select('topic','What would you like to improve?',suggestionTopics,'General')}
 <label>Your suggestion<textarea id="suggestionText" rows="4" maxlength="750" placeholder="What would you change and how would it help?" aria-describedby="suggestionHelp" autocomplete="off"></textarea></label>
 <p class="sub break" id="suggestionHelp">Leave out personal details. Review your draft and tap Send in your email app to email <b>${suggestionAddress}</b>.</p>
 <div class="row wrapline"><a class="btn flex" id="suggestionDraft" aria-disabled="true">${icon('Send',16)}Open email draft</a>
 <button class="btn secondary" type="button" id="copySuggestion" disabled>Copy suggestion</button></div>
 <small role="status" id="suggestionStatus">No email app? Copy your suggestion and use webmail.</small>
 </div></details>`;
}
function suggestionLink(topic,message){
 const body=message.trim().replace(/\r?\n/g,'\r\n');
 if(!body||!suggestionTopics.includes(topic))return '';
 const subject='DoneFirst suggestion - '+topic;
 return 'mailto:'+suggestionAddress+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body.toWellFormed?.()??body);
}
function bindSuggestionPanel(){
 const note=$('#suggestionText'),topic=$('.suggestion select'),draft=$('#suggestionDraft'),copy=$('#copySuggestion'),status=$('#suggestionStatus');
 const help=status.textContent;
 const update=()=>{
   const url=suggestionLink(topic.value,note.value);
   if(url)draft.href=url;else draft.removeAttribute('href');
   draft.setAttribute('aria-disabled',String(!url));
   copy.disabled=!url;
   status.textContent=help;
 };
 note.addEventListener('input',update);
 topic.addEventListener('change',update);
 copy.addEventListener('click',async()=>{
   try{
     await navigator.clipboard.writeText(note.value.trim());
     status.textContent='Copied. Paste your suggestion into an email to '+suggestionAddress+'.';
   }catch{
     note.focus();note.select();
     status.textContent='Text selected. Choose Copy, then paste into your email.';
   }
 });
 update();
}
function learningText(age,grade){return (grade==null?'Estimated US grade · ':'Selected · ')+gradeName(grade??Math.max(0,Math.min(12,age-5)))+(age<13?' · Hints for children under 13':' · No hints');}
function notifications(){
 const rows=isParent()?(family.alerts||[]).map(n=>{
   const glyph={test:'BookOpen',photo:'Camera',completion:'ClipboardCheck',install:'Download',unlock:'LockKeyholeOpen'}[n.type];
   const action=n.type!=='completion'?'':n.returned?' · Returned':Core.findCompletion(family,kidFor(n.kid),n.completionId)?' · Review chore':' · Closed';
   return `<button class="line" data-do="openAlert:${n.id}">${tile(glyph,n.read?'':'mint')}<div class="text"><b>${esc(n.text)}</b><small>${n.date===t.date?'Today':n.date} · ${formatTime(n.time)}${n.read?'':' · New'}${action}</small></div>${icon('ChevronRight',17)}</button>`;
 }).join(''):timeAlerts().map(e=>timeBanner(e)).join('');
 sheet('alerts','Notifications',`<div class="gap">${isParent()?`<div class="spread">${link('settings:notifications','Preferences','Settings2')}${link('read','Mark all read','CheckCheck')}</div>`:''}<div>${rows||empty('Bell','All caught up','Activity and time-limit alerts appear here.')}</div></div>`);
}
const playInfo={
 'com.android.chrome':{rating:'Everyone',about:'A web browser with search, private tabs and access to websites. The app rating does not cover individual sites.'},
 'com.google.android.youtube':{rating:'Teen',about:'Videos, live streams, channels and comments. Content and interactions depend on the account settings.'},
 'com.roblox.client':{rating:'Teen',about:'User-created multiplayer games with social features and optional purchases.'},
 'com.mojang.minecraftpe':{rating:'Everyone 10+',about:'Build, explore and survive in block worlds. Includes multiplayer and optional purchases.'},
 'com.spotify.music':{rating:'Teen',about:'Streaming music, podcasts and audio programs. Some tracks and shows contain explicit material.'}
};
const examples=[
 {name:'Hill Climb Racing',pkg:'com.fingersoft.hillclimb',category:'Racing',rating:'Everyone',about:'Drive over steep hills, collect coins and upgrade vehicles.',style:'game'},
 {name:'Sketchbook',pkg:'com.adsk.sketchbook',category:'Creative',rating:'Everyone',about:'Draw and paint with digital brushes and layers.',style:'art'},
 {name:'Khan Academy',pkg:'org.khanacademy.android',category:'Education',rating:'Teen',about:'Watch lessons and practice skills in math, science and other subjects.',style:'game'},
 {name:'Subway Surfers',pkg:'com.kiloo.subwaysurf',category:'Arcade',rating:'Everyone 10+',about:'Run along train tracks, dodge obstacles and collect coins.',style:'game'}
];
function storeLink(pkg){
 if(typeof pkg!=='string'||!/^[a-zA-Z]\w*(?:\.\w+)+$/.test(pkg)||/^demo\.(orbit|canvas|forest|town)$/.test(pkg))return '<small>Store listing unavailable</small>';
 const href='https://play.google.com/store/apps/details?id='+encodeURIComponent(pkg);
 const inApp=native()==='Android'||location.href==='file:///android_asset/index.html';
 return `<a class="btn secondary storeLink" href="${href}" ${inApp?'':'target="_blank"'} rel="noopener noreferrer">${icon('ExternalLink',16)}View in app store</a>`;
}
function newPage(){
 const pendingApps=newFor(k);
 const sample=demo&&examples.some(a=>!k.apps.some(x=>x.pkg===a.pkg));
 return `<div class="stack"><section class="panel pad gap">
 <div class="spread wrapline"><div class="row">${tile('ShieldCheck','mint')}<div><h3>${k.hold!==false?'Approval required':'Review after installation'}</h3><small>${k.hold!==false?'New apps stay blocked until you approve them.':'New apps open unless you deny them or another rule applies.'}</small></div></div>${link('settings','Settings','Settings')}</div>
 ${demo?`<div class="spread wrapline"><span class="sub">Sample installs · Check current ratings in Google Play</span>${sample?btn('simulate','Simulate install','Download','secondary'):''}</div>`:'<p class="sub">Managed Android devices report eligible installations. For iPhones and iPads, enable Ask to Buy with Family Sharing. Unverified ratings are left blank.</p>'}
 </section><div class="cards">${pendingApps.map(a=>{
 const info=playInfo[a.pkg]||examples.find(x=>x.pkg===a.pkg)||{};
 const denied=a.review==='denied';
 return `<article class="panel pad gap"><div class="spread"><div class="row">${appIcon(a)}<div class="break"><h2>${esc(a.name)}</h2><small>${esc(a.category||'App')} · ${esc(a.installed)}</small></div></div>${denied?pill('Denied','Ban','orange'):pill('Pending','Clock3','gold')}</div>
 <div class="row wrapline">${pill(info.rating?'US Play · '+info.rating:'Rating unavailable','Shield')}</div>
 <p class="sub break">${esc(info.about||('Android reports '+(a.category||'an app')+'. Package ID '+a.pkg+'. Check the store description and content rating before approving.'))}</p>
 ${storeLink(a.pkg)}
 <p class="hint ${!k.daily.skip&&(denied||k.hold!==false)?'warn':''}">${k.daily.skip?'Day pass active until midnight.':denied?'Blocked by parent. Approval required.':k.hold!==false?'Blocked until you approve.':'Available, subject to existing rules.'}</p>
 <div class="row">${denied?'':btn('appDecision:'+a.id+':no','Deny','Ban','secondary flex')}${btn('appDecision:'+a.id+':yes','Approve','Check','flex')}</div></article>`;
 }).join('')||`<article class="panel pad">${empty('CheckCheck','No apps waiting','Approved apps appear in App access.',link('go:home','Go to App access','ArrowRight'))}</article>`}</div></div>`;
}
function simulateInstall(p=k,f=family,now=t){
 const item=examples.find(e=>!p.apps.some(x=>x.pkg===e.pkg));
 if(item)Core.discover(f,p,now,[item],[]);
}
function remaining(e){return Math.min(30,Math.max(0,e.limit-e.minutes));}
function timeBanner(e){
 const msg=e.photoHold?'Photo approval required':e.early?remaining(e)+' min of use left':'Time limit reached';
 return `<button class="banner ${e.early?'':'stop'}" data-do="due:${e.rule.id}">${icon(e.early?'AlarmClock':'LockKeyhole',22)}<span class="flex"><b>${msg} · ${esc(appNames(e.rule))}</b><small>${e.rule.repeatUsage?'Interval '+e.round+' · ':''}${e.photoHold?'Linked apps stay blocked until approval.':e.early?'Finish early to keep using the app.':'Complete the required tasks to continue.'}</small></span>${icon('ChevronRight',17)}</button>`;
}
function openDue(rid){
 const e=v.entries.find(e=>e.rule.id===rid);
 if(!e?.available||k.daily.skip||e.done){closeSheet();return notify('This limit is no longer due.');}
 const message=e.photoHold?'Linked apps stay blocked while a parent reviews a photo. If it is sent back, submit a new one.':
    e.early?remaining(e)+' minutes of use left. Finish early to avoid the limit. Sending a photo locks the apps during review.':
    'You reached '+duration(e.limit)+' of use. Finish these tasks to keep going.';
 sheet('due',e.photoHold?'Photo approval required':e.early?'Finish early':'Time limit reached',`<div class="gap"><h3>${esc(appNames(e.rule))}</h3>${e.rule.repeatUsage?pill('Interval '+e.round,'Clock3'):''}<p class="hint ${e.early?'':'warn'}">${message}</p><div>${e.tasks.map(taskRow).join('')}</div>${btn('close',e.early?'Remind me at the limit':'Back to my day','Clock3','secondary')}</div>`);
 modal.dataset.slot=e.key;
}
function announce(){
 if(isParent()){
    const alerts=family.alerts||[],latest=alerts[0];
    if(latest&&lastAlert&&lastAlert!==latest.id){
      const end=alerts.findIndex(n=>n.id===lastAlert);
      const fresh=alerts.slice(0,end===-1?alerts.length:end).filter(n=>!n.read);
      if(panel==='alerts')notifications();
      if(fresh.length)notify((fresh.find(n=>n.type==='completion')||fresh[0]).text);
      if(!demo&&native()==='Android')for(const n of fresh.reverse())nativeCall('notice',{id:n.id,type:n.type});
    }
    lastAlert=latest?.id||'empty';
    if(window.daykeyPendingNotice&&!working){
      const id=window.daykeyPendingNotice;delete window.daykeyPendingNotice;
      queueMicrotask(()=>{if(isParent())runAction(()=>alerts.some(n=>n.id===id)?dispatch('openAlert:'+id):notifications())});
    }
    return;
 }
 const alerts=timeAlerts();
 const flagged=alerts.find(e=>e.locked&&!shown.has(t.date+e.key));
 if(flagged&&(!panel||panel.startsWith('app:'))){
    shown.add(t.date+flagged.key);openDue(flagged.rule.id);
 }
}
let lastAlert='',factsDate=questions.asOf;
const shown=new Set();
window.registerParentPush=push=>{if(!demo&&isParent())api('register',{push}).catch(()=>notify('Unable to enable push alerts.'))};
window.openDoneFirstNotice=id=>{
 if(demo||!(/^[a-f0-9]{24}$/).test(id))return;
 window.daykeyPendingNotice=id;
 if(isParent()&&!working)refresh(true).catch(()=>notify('Reconnect to see the latest chore.'));
};
window.openDoneFirstLimit=rid=>{if(who&&!isParent()&&v?.entries.some(e=>e.rule.id===rid&&e.available))openDue(rid);else window.daykeyPendingLimit=rid};
