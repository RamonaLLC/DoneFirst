const gradeName=n=>n===0?'Kindergarten':'Grade '+n;
const notificationKinds={photo:'Chore photos submitted',test:'Tests finished or passed',unlock:'Apps unlocked',install:'New apps installed'};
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
 ${form('settingsForm',`
 ${payoutSettings(k)}
 <section class="tight"><h3>Learning profile</h3><div class="pair">${select('age','Age',Array.from({length:15},(_,i)=>i+4),age)}${select('grade','School grade',[['auto','Use age'],...Array.from({length:13},(_,n)=>[n,gradeName(n)])],k.grade??'auto')}</div>
 <p id="gradeInfo" class="sub">${learningText(age,k.grade)}</p>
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
 ${preview||btn('account:code','Get a recovery code','ShieldCheck','secondary')+btn('logout','Sign out','LogOut','secondary')+link('account:erase','Delete family account','Trash2')}</div>`);
 updateSchedule();
 if(section)$('#'+section)?.scrollIntoView({block:'start'});
}
function learningText(age,grade){return (grade==null?'Estimated US grade · ':'Selected · ')+gradeName(grade??Math.max(0,Math.min(12,age-5)))+(age<13?' · Hints for children under 13':' · No hints');}
function notifications(){
 const rows=isParent()?(family.alerts||[]).map(n=>`<button class="line" data-do="openAlert:${n.id}">${tile(({test:'BookOpen',photo:'Camera',install:'Download',unlock:'LockKeyholeOpen'})[n.type],n.read?'':'mint')}<div class="text"><b>${esc(n.text)}</b><small>${n.date===t.date?'Today':n.date} · ${formatTime(n.time)}${n.read?'':' · New'}</small></div>${icon('ChevronRight',17)}</button>`).join(''):timeAlerts().map(e=>timeBanner(e)).join('');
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
 {name:'Orbit Racers',pkg:'demo.orbit',category:'Racing',rating:'7+',about:'Race on space tracks and collect new cars. Includes optional in-game purchases.',style:'game'},
 {name:'Canvas Club',pkg:'demo.canvas',category:'Creative',rating:'12+',about:'Draw pictures, publish a gallery and comment on other artists’ work.',style:'art'},
 {name:'Forest Sounds',pkg:'demo.forest',category:'Audio',rating:'4+',about:'Play nature recordings and make your own sound mixes.',style:'music'},
 {name:'Talk Town',pkg:'demo.town',category:'Social',rating:'13+',about:'Share short videos and send messages in group chats.',style:'chat'}
];
function newPage(){
 const pendingApps=newFor(k);
 const sample=demo&&examples.some(a=>!k.apps.some(x=>x.pkg===a.pkg));
 return `<div class="stack"><section class="panel pad gap">
 <div class="spread wrapline"><div class="row">${tile('ShieldCheck','mint')}<div><h3>${k.hold!==false?'Approval required':'Review after installation'}</h3><small>${k.hold!==false?'New apps stay blocked until you approve them.':'New apps open unless you deny them or another rule applies.'}</small></div></div>${link('settings','Settings','Settings')}</div>
 ${demo?`<div class="spread wrapline"><span class="sub">Fictional apps and sample age ratings</span>${sample?btn('simulate','Simulate install','Download','secondary'):''}</div>`:'<p class="sub">Managed Android devices report eligible installations. For iPhones and iPads, enable Ask to Buy with Family Sharing. Unverified ratings are left blank.</p>'}
 </section><div class="cards">${pendingApps.map(a=>{
 const info=(demo?examples.find(x=>x.pkg===a.pkg):playInfo[a.pkg])||{};
 const denied=a.review==='denied';
 return `<article class="panel pad gap"><div class="spread"><div class="row">${appIcon(a)}<div class="break"><h2>${esc(a.name)}</h2><small>${esc(a.category||'App')} · ${esc(a.installed)}</small></div></div>${denied?pill('Denied','Ban','orange'):pill('Pending','Clock3','gold')}</div>
 <div class="row wrapline">${pill(info.rating?(demo?'Sample rating ':'US Play · ')+info.rating:'Rating unavailable','Shield')}${!demo&&a.pkg?`<a class="link" target="_blank" rel="noopener noreferrer" href="https://play.google.com/store/apps/details?id=${encodeURIComponent(a.pkg)}">Google Play details ${icon('ArrowUpRight',14)}</a>`:''}</div>
 <p class="sub break">${esc(info.about||('Android reports '+(a.category||'an app')+'. Package ID '+a.pkg+'. Check the store description and content rating before approving.'))}</p>
 <p class="hint ${!k.daily.skip&&(denied||k.hold!==false)?'warn':''}">${k.daily.skip?'Day pass active until midnight.':denied?'Blocked by parent. Approval required.':k.hold!==false?'Blocked until you approve.':'Available, subject to existing rules.'}</p>
 <div class="row">${denied?'':btn('appDecision:'+a.id+':no','Deny','Ban','secondary flex')}${btn('appDecision:'+a.id+':yes','Approve','Check','flex')}</div></article>`;
 }).join('')||`<article class="panel pad">${empty('CheckCheck','No apps waiting','Approved apps appear in App access.',link('go:home','Go to App access','ArrowRight'))}</article>`}</div></div>`;
}
function simulateInstall(p=k,f=family,now=t){
 const item=examples.find(e=>!p.apps.some(x=>x.pkg===e.pkg));
 if(item)Core.discover(f,p,now,[item],[]);
}
function remaining(e){return Math.min(30,Math.max(0,e.rule.minutes-e.minutes));}
function timeBanner(e){
 const msg=e.early?remaining(e)+' min of use left':'Time limit reached';
 return `<button class="banner ${e.early?'':'stop'}" data-do="due:${e.rule.id}">${icon(e.early?'AlarmClock':'LockKeyhole',22)}<span class="flex"><b>${msg} · ${esc(appNames(e.rule))}</b><small>${e.early?'Finish early to keep using the app.':'Complete the required tasks to continue.'}</small></span>${icon('ChevronRight',17)}</button>`;
}
function openDue(rid){
 const e=v.entries.find(e=>e.rule.id===rid);
 if(!e?.available||k.daily.skip||e.done){closeSheet();return notify('This limit is no longer due.');}
 sheet('due',e.early?'Finish early':'Time limit reached',`<div class="gap"><h3>${esc(appNames(e.rule))}</h3><p class="hint ${e.early?'':'warn'}">${e.early?remaining(e)+' minutes of use left. Complete the tasks now to avoid this block. Photos still need approval.':'You reached your '+duration(e.rule.minutes)+' limit. Finish these tasks to keep going.'}</p><div>${e.tasks.map(taskRow).join('')}</div>${btn('close',e.early?'Remind me at the limit':'Back to my day','Clock3','secondary')}</div>`);
}
function announce(){
 if(isParent()){
    const latest=family.alerts?.[0];
    if(latest&&!latest.read&&lastAlert&&lastAlert!==latest.id){
      notify(latest.text);
      if(!demo&&native()==='Android')nativeCall('notice',{id:latest.id,type:latest.type});
    }
    lastAlert=latest?.id||'empty';return;
 }
 const alerts=timeAlerts();
 const flagged=alerts.find(e=>e.locked&&!shown.has(t.date+e.rule.id));
 if(flagged&&(!panel||panel.startsWith('app:'))){
    shown.add(t.date+flagged.rule.id);openDue(flagged.rule.id);
 }
}
let lastAlert='',factsDate=questions.asOf;
const shown=new Set();
window.registerParentPush=push=>{if(!demo&&isParent())api('register',{push}).catch(()=>notify('Unable to enable push alerts.'))};
window.openDoneFirstLimit=rid=>{if(who&&!isParent()&&v?.entries.some(e=>e.rule.id===rid&&e.available))openDue(rid);else window.daykeyPendingLimit=rid};
