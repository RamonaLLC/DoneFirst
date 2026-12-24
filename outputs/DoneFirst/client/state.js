'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)],esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const root=$('#app'),modal=$('#sheet'),demo=location.protocol==='file:'||location.pathname==='/preview';
const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',key='daykey.preview.3';
const releaseMode=!demo&&document.body.dataset.release==='true';
const childPrivacyLink=()=>releaseMode&&who?.role==='child'?'<a class="link" href="/privacy">Privacy notice</a>':'';
const privacyLinks=()=>releaseMode?'<div class="row wrapline"><a class="link" href="/privacy">Privacy notice</a><a class="link" href="/terms">Terms of service</a>'+(who?.role==='child'?'':'<a class="link" href="/parent-consent">Parent consent</a><a class="link" href="/delete-account">Delete account and data</a>')+'</div>':'';
let family,who,t,k,v,devices=[],email='',revision=0,kidId='',page='menu',panel='',pending=[],demoStore,offset=0,filter='all',noticeTimer,offline=false,bridgeReady=false,working=false;
const formatTime=s=>{const [h,m]=s.split(':');return (+h%12||12)+':'+m+(+h>=12?' PM':' AM')};
const duration=m=>m<60?m+' min':Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':'');
const btn=(act,txt,ico='',cl='')=>`<button type="button" class="btn ${cl}" data-do="${act}">${ico?icon(ico,18):''}${txt}</button>`;
const link=(a,txt,ico='')=>`<button type="button" class="link" data-do="${a}">${ico?icon(ico,16):''}${txt}</button>`;
const ib=(a,txt,ico,cl='')=>`<button type="button" class="ib ${cl}" title="${txt}" aria-label="${txt}" data-do="${a}">${icon(ico)}</button>`;
const submit=(txt,ico='Check',cl='')=>`<button class="btn full ${cl}" type="submit">${icon(ico,18)}${txt}</button>`;
const brand=`<div class="brand">${logo}<span class="logo">DoneFirst</span></div>`;
const pill=(txt,ico='',cl='')=>`<span class="pill ${cl}">${ico?icon(ico,14):''}${txt}</span>`;
const tile=(ico,c='')=>`<div class="tile ${c}">${icon(ico,21)}</div>`;
const empty=(ico,title,body,cta='')=>`<div class="empty">${tile(ico,'mint')}<h3>${title}</h3><p class="sub">${body}</p>${cta}</div>`;
const head=(title,action='')=>`<div class="spread head"><h2>${title}</h2>${action}</div>`;
const form=(id,inside)=>`<form id="${id}" class="form">${inside}<div class="error" role="alert"></div></form>`;
const input=(label,name,placeholder='',max=60,val='',attrs='')=>`<label>${label}<input name="${name}" placeholder="${esc(placeholder)}" maxlength="${max}" value="${esc(val)}" ${attrs}></label>`;
const choice=(name,value,label,on=false,type='checkbox')=>`<label class="choice"><input type="${type}" name="${name}" value="${value}" ${on?'checked':''}>${label}</label>`;
const select=(name,label,opts,current)=>`<label>${label}<select name="${name}">${opts.map(x=>{const [val,txt]=Array.isArray(x)?x:[x,x];return `<option value="${val}" ${current===val?'selected':''}>${txt}</option>`}).join('')}</select></label>`;
const photo=p=>`<div class="photo">${p==='sample'?bedroom:`<img src="${esc(p)}" alt="Chore submission">`}</div>`;
const isParent=()=>who?.role==='parent',native=()=>window.DoneFirstAndroid?'Android':window.webkit?.messageHandlers?.daykey?'iOS':'';
const deviceName=()=>native()||(/Android/.test(navigator.userAgent)?'Android browser':/iPhone|iPad/.test(navigator.userAgent)?'iOS browser':'Browser');
function notify(msg){
  clearTimeout(noticeTimer);$('.toast')?.remove();const node=document.createElement('div');node.className='toast';node.setAttribute('role','status');node.textContent=msg;(modal.open?modal:document.body).append(node);noticeTimer=setTimeout(()=>node.remove(),3800);
}
function sheet(id,title,body){
  panel=id;modal.innerHTML=`<header class="spread"><h2>${title}</h2>${ib('close','Close','X')}</header><div class="inside">${body}</div>`;
  if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function closeSheet(){modal.close();panel='';modal.innerHTML='';}
modal.addEventListener('cancel',e=>{e.preventDefault();closeSheet()});
function freshDemo(){
  const m=Core.kid('Mia'),n=Core.kid('Noah',1),f={zone,kids:[m,n]},now=Core.clock(zone);
  Core.roll(f,now);
  const apps=[['Puzzle Game','game'],['Video Player','art'],['Builder Game','game'],['Music Player','music'],['Brain Teasers','book'],['Web Browser','browser']];
  const test=(subject,level='Easy')=>({subjects:[subject],count:5,pass:80,level});
  for(const person of f.kids){
    person.apps=apps.map(([name,style],i)=>({id:'app'+i,name,style}));
    const add=(name,ix,chores,quiz=null,minutes=0,chorePhotos)=>{
      const r=Core.rule(person,{targets:ix.map(i=>'app'+i),days:Core.allDays,time:'00:00',name,minutes,chores,chorePhotos,quiz},now);
      person.rules.push(r);return person.daily.work[r.id]={proofs:{}};
    };
    if(person===m){
      const w=add('Morning routine',[0,2],['Make the bed','Feed Pepper'],test('Math','Medium'),0,[true,false]);
      w.proofs[0]={state:'pending',photo:'sample',id:'sample',at:now.time};
      Core.apply(f,{role:'child',kid:m.id},{op:'complete',kid:m.id,rid:m.rules[0].id,i:1,date:now.date},now);
      add('Video time',[1],['Put toys away']);
      const science=add('Music break',[3],[],test('Science'));science.passed=true;science.score=5;
      add('Puzzle break',[4],[],test('Reading'),60);
      person.daily.byDevice.demo={app3:18,app4:25};
      simulateInstall(person,f,now);
    }else{
      person.age=8;
      add('After school',[0,2],['Water the plants'],test('Geography'));
      add('Movie time',[1],['Put books away']);
    }
  }
  return {family:f,offset:0,role:'parent',id:m.id};
}
function saveDemo(){try{localStorage.setItem(key,JSON.stringify(demoStore))}catch{notify('Preview storage is full. Changes will only last for this visit.');}}
function syncDemo(){
  family=demoStore.family;kidId=demoStore.id;offset=demoStore.offset;
  t=Core.clock(family.zone,Date.now()+offset);who={role:demoStore.role,kid:kidId,device:'demo'};
  Core.roll(family,t);
  for(const p of family.kids)if(!p.version2){
    if(!p.apps.some(a=>a.style==='browser'))p.apps.push({id:'browser',name:'Web Browser',style:'browser'});
    if(p===family.kids[0]&&!p.apps.some(a=>a.pkg===examples[0].pkg))simulateInstall(p,family,t);
    p.version2=true;
  }
  saveDemo();render();
}
async function api(route,data={}){
  const res=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await res.json();
  if(!res.ok){
    if(res.status===401)clearSession();
    throw new Error(result.error);
  }
  return result;
}
function nativeCall(action,payload={}){
  const message=JSON.stringify({action,...payload});
  if(native()==='Android')window.DoneFirstAndroid.send(message);else window.webkit.messageHandlers.daykey.postMessage(message);
}
window.deviceFeedback=msg=>notify(msg);
let seq=0;
async function refresh(force=false){
  const current=++seq;
  const state=await api('state',force?{}:{rev:revision,minute:t?.date+t?.time});
  if(current!==seq)return;
  if(offline){offline=false;$('#offline').hidden=true}
  if(!state.same){
    factsDate=state.refreshed||questions.asOf;
    const dayChanged=t&&t.date!==state.t.date;
    ({family,who,t,devices,email,rev:revision}=state);
    if(dayChanged&&modal.open){closeSheet();notify('A new day has started.')}
    if(!isParent())kidId=who.kid;
    render();
    if(location.pathname==='/delete-account'&&isParent()){history.replaceState(null,'','/');accountSheet('erase')}
    if(panel.startsWith('app:'))showApp(panel.split(':')[1]);
  }
  if(!bridgeReady&&native()&&!isParent()){
    bridgeReady=true;
    try{nativeCall('connect',await api('agent'))}catch{bridgeReady=false}
  }
}
async function act(data,person=k?.id||''){
  data={date:t.date,kid:person,...data};
  if(demo){
    const current=Core.clock(family.zone,Date.now()+offset);
    if(current.date!==t.date){closeSheet();syncDemo();throw Error('A new day has started. Check today’s tasks.');}
    t=current;
    const result=Core.apply(family,who,data,t,questions);
    syncDemo();return result||{};
  }
  const result=await api('act',data);await refresh(true);return result;
}
function login(kind='signin'){
  const deletion=location.pathname==='/delete-account';
  if(deletion)kind='signin';
  const signup=kind==='signup',child=kind==='child';
  root.innerHTML=`<div class="auth"><div class="authcard"><div class="hero">${brand}${landscape}</div><div class="pad gap">
  <h1>${signup?'Start a family':child?'Set up a child device':'Welcome back'}</h1>
  <p class="sub">${deletion?'Sign in as the parent to request permanent account and associated data deletion.':signup?'Create one parent account for your family. You can add more children in Family Management.':child?'Sign in as the parent, then choose which child uses this device.':'Use your parent account on every device.'}</p>
  ${signup||deletion?'':`<div class="tabbar"><button data-do="signin" class="${child?'':'on'}">Parent dashboard</button><button data-do="child" class="${child?'on':''}">Child device</button></div>`}
  ${form('login',credentials(signup)+(signup&&document.body.dataset.invite?input('Testing invitation','invite','Invite code',160,'','type="password" required autocomplete="off"'):'')+ (signup?(releaseMode?'<p class="hint">Only a legal parent or guardian may create an account. Obtain a verified consent code first. Do not enter any child information until verified.</p>'+input('Verified parent consent code','consentCode','One-use code',48,'','required type="password" autocomplete="off"')+choice('guardian','yes','I am the parent or legal guardian of this child.',false):input('First child’s nickname','name','Nickname',26,'','required'))+`<p class="sub">Daily reset at midnight in ${esc(zone.replaceAll('_',' '))}.</p>`:'')+input('Device name','device','Name this device',42,deviceName(),'required')+`<input type="hidden" name="mode" value="${kind}">`+submit(signup?'Create parent account':child?'Choose child':'Sign in','ArrowRight'))}
  ${deletion?'':signup?link('signin','Already have an account? Sign in'):link('signup','Create a parent account')}
  ${!child&&!signup?link('recover','Use a recovery code'):''}
  ${location.pathname==='/delete-account'?'<p class="hint">Sign in as a parent to request permanent family account deletion. You will confirm before anything is removed.</p>':''}
  ${!native()&&!releaseMode?link('preview','Explore the sample family','Eye'):''}${privacyLinks()}</div></div></div>`;
}
function credentials(signup=false){return input('Parent email','email','you@example.com',200,'','required type="email" autocomplete="username"')+input('Parent password','password','At least 10 characters',160,'',`type="password" minlength="10" required autocomplete="${signup?'new':'current'}-password"`)}
