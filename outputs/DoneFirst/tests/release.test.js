'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {randomUUID,randomBytes}=require('node:crypto');
const makeServer=require('../server'),consent=require('../consent'),privacy=require('../privacy'),{cleanJpeg}=require('../image-privacy'),{makeProvider}=require('../kid-consent');
const synthetic='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAACAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8tNW1a+1/Vb3U9TvbjUdSvZnubq8u5WlmnldizyO7ElmZiSWJJJJJooooA//Z';
test('release enrollment requires authoritative managed consent, child roles are isolated, and deletion revokes access',async ctx=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'donefirst-release-test-')),dbFile=path.join(dir,'family.sqlite');
  let now=Date.parse('2026-12-24T14:00:00Z');
  const approved=new Map(),challenges=new Map(),erased=[];
  const provider={
    async start(age,jurisdiction){a.equal(jurisdiction,'US-NY');const challengeId=randomUUID();challenges.set(challengeId,{age,status:'pending'});return {challengeId,url:'https://family.k-id.com/fixture'};},
    async check(id,email,age){const c=challenges.get(id);a.equal(c.age,age);if(c.status!=='approved')return {status:c.status};if(c.email!==email)throw Error('Verified guardian email mismatch.');return {status:'approved',receipt:c.receipt};},
    async current(id){return approved.get(id)===true;},
    async erase(id){erased.push(id);approved.set(id,false);return {};}
  };
  const policy='Synthetic test notice only. This fixture describes how a test parent can review, withdraw consent, and delete test information. No actual child data.';
  const app=makeServer({dbFile,dataKey:randomBytes(32).toString('hex'),time:()=>now,refreshData:false,releaseMode:true,policyNotice:policy,kidProvider:provider});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+app.address().port;
  const db=new DatabaseSync(dbFile);
  ctx.after(async()=>{db.close();await new Promise(resolve=>{app.close(resolve);app.closeAllConnections()});for(const f of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,f));fs.rmdirSync(dir);});
  const client=()=>{let cookie='';return async(route,body={},expected=200,bearer='')=>{
    const r=await fetch(base+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie,...(bearer?{Authorization:'Bearer '+bearer}:{})},body:JSON.stringify(body)});
    if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];const json=await r.json();a.equal(r.status,expected,route+' '+JSON.stringify(json));return json;
  }};
  const parent=client(),child=client(),agent=client(),unverified=client();
  const credentials={email:'guardian@example.invalid',password:randomBytes(20).toString('hex'),zone:'UTC',guardian:'yes'};
  const notice=await fetch(base+'/privacy');a.equal(notice.status,200);a.match(notice.headers.get('content-type'),/text\/html/);a.ok((await notice.text()).includes(policy));
  a.match(await (await fetch(base+'/parent-consent')).text(),/Verified guardian consent/);
  a.match(await (await fetch(base+'/delete-account')).text(),/data-release="true"/);
  await unverified('signup',{...credentials,name:'Do not store'},400);
  a.equal(db.prepare('SELECT COUNT(*) n FROM households').get().n,0);
  const enrollment=async(purpose,age)=>{
    const started=await unverified('consent-start',{email:credentials.email,age,purpose,jurisdiction:'US-NY',guardian:true});
    a.match(started.url,/^https:/);a.equal((await unverified('consent-status',{ticket:started.ticket})).status,'pending');
    const c=[...challenges.values()].at(-1);c.status='approved';c.email=credentials.email;c.receipt=randomUUID();approved.set(c.receipt,true);
    now+=6000;
    const done=await unverified('consent-status',{ticket:started.ticket});a.equal(done.status,'approved');
    await unverified('consent-status',{ticket:started.ticket},400);
    return {code:done.code,receipt:c.receipt};
  };
  const first=await enrollment('signup',8);
  await unverified('signup',{...credentials,email:'wrong@example.invalid',consentCode:first.code},400);
  await parent('signup',{...credentials,guardian:'no',consentCode:first.code},400);
  await parent('signup',{...credentials,name:'ignored',consentCode:first.code});
  a.equal(db.prepare('SELECT COUNT(*) n FROM child_consents').get().n,1);
  a.equal(db.prepare('SELECT COUNT(*) n FROM parent_consent_codes').get().n,0);
  let st=await parent('state');const kid=st.family.kids[0].id,date=st.t.date;
  a.equal(st.family.kids[0].age,8);a.equal(st.family.kids[0].name,'Child');
  const act=(op,body={},expected=200)=>parent('act',{op,date,kid,...body},expected);
  await act('rename',{name:'Test nickname'});
  await act('addKid',{name:'Not approved',guardian:'yes'},400);
  const second=await enrollment('add-child',15);
  const sibling=(await act('addKid',{guardian:'yes',consentCode:second.code})).kid;
  await act('addKid',{guardian:'yes',consentCode:second.code},400);
  await act('settings',{age:18,grade:null,numbers:[],hold:true},400);
  await child('login',{...credentials,kid,device:'Synthetic child device'});
  const childState=await child('state');a.equal(childState.family.kids.length,1);a.equal(childState.family.kids[0].age,8);a.equal(childState.email,'');a.equal(childState.devices.length,0);
  await child('act',{kid,date,op:'rename',name:'Unauthorized'},400);
  await child('act',{kid,date,op:'addKid',guardian:'yes',consentCode:second.code},400);
  const game=(await act('addApp',{name:'Game',pkg:'net.example.game'})).app;
  const other=(await act('addApp',{name:'Other',pkg:'net.example.other'})).app;
  await act('save',{rule:{name:'Usage limit',targets:[game],days:[0,1,2,3,4,5,6],time:'00:00',minutes:60,chores:['Tidy'],chorePhotos:[true],repeatUsage:true}});
  const secret=(await child('agent')).secret;
  const policyBody={visible:true,date,totals:{[game]:60,[other]:333}};
  await agent('policy',policyBody,403,secret);
  await child('verify',{...credentials,enableControls:true});
  await agent('policy',{...policyBody,visible:false},403,secret);
  a.equal((await agent('policy',policyBody,200,secret)).rules[0].locked,true);
  st=await parent('state');const work=st.family.kids[0];
  a.equal(Object.values(work.daily.byDevice)[0][game],60);a.equal(Object.values(work.daily.byDevice)[0][other],undefined);
  const rule=work.rules.find(r=>r.name==='Usage limit');
  await child('act',{kid,date,op:'submit',rid:rule.id,i:0,round:1,photo:'not an image'},400);
  await child('act',{kid,date,op:'submit',rid:rule.id,i:0,round:1,photo:synthetic});
  a.match((await parent('state')).family.kids[0].daily.work[rule.id].proofs[0].photo,/^data:image\/jpeg;base64,/);
  // Provider revocation prevents subsequent usage collection; sibling remains independent.
  approved.set(first.receipt,false);now+=61000;
  await agent('policy',{visible:true},401,secret);
  await child('state',{},401);
  await parent('verify',{...credentials,manage:'eraseChild',childId:kid,confirm:'DELETE'});
  const left=(await parent('state')).family.kids;a.equal(left.length,1);a.equal(left[0].id,sibling);
  a.equal(db.prepare('SELECT COUNT(*) n FROM child_consents WHERE child_id=?').get(kid).n,0);
  await agent('policy',{visible:true},401,secret);
  a.equal(db.prepare('SELECT COUNT(*) n FROM sessions WHERE kid=?').get(kid).n,0);
  await parent('verify',{...credentials,manage:'erase',confirm:'DELETE'});
  a.equal(db.prepare('SELECT COUNT(*) n FROM households').get().n,0);
  a.equal(db.prepare('SELECT COUNT(*) n FROM child_consents').get().n,0);
  await new Promise(resolve=>setTimeout(resolve,20));
  a.ok(erased.includes(first.receipt)&&erased.includes(second.receipt));
});
test('managed provider adapter requires guardian challenge, matching approver and permission; revocation fails closed',async()=>{
  const challengeId=randomUUID(),sessionId=randomUUID(),apiKey='synthetic-test-key-123456';
  let phase='challenge',status='PASS',approver='guardian@example.invalid',allowed=true;
  const request=async(url,options)=>{
    a.equal(url.hostname,'game-api.test.k-id.com');a.equal(options.headers.Authorization,'Bearer '+apiKey);a.equal(options.redirect,'error');
    const route=url.pathname.replace('/api/v1','');
    const session={sessionId,kuid:randomUUID(),status:'ACTIVE',ageStatus:'DIGITAL_MINOR',permissions:[{name:'family-controls',managedBy:'GUARDIAN',enabled:allowed}]};
    if(route==='/age-gate/get-requirements')return Response.json({shouldDisplay:true,approvedAgeCollectionMethods:['age-slider','date-of-birth']});
    if(route==='/age-gate/check'){
      const input=JSON.parse(options.body);a.equal(input.age,8);a.ok(!input.dateOfBirth);a.ok(!input.email);
      if(phase==='direct')return Response.json({status:'PASS',session:{...session,ageStatus:'LEGAL_ADULT'}});
      if(phase==='upgrade')return Response.json({status:'PASS',session:{...session,permissions:[{name:'family-controls',managedBy:'GUARDIAN',enabled:false}]}});
      return Response.json({status:'CHALLENGE',challenge:{challengeId,type:'CHALLENGE_PARENTAL_CONSENT',url:'https://family.k-id.com/fixture'}});
    }
    if(route==='/session/upgrade')return Response.json({challenge:{challengeId,type:'CHALLENGE_SESSION_UPGRADE',url:'https://family.k-id.com/fixture'}});
    if(route==='/challenge/get-status')return Response.json({status,sessionId,approverEmail:approver});
    if(route==='/session/get')return Response.json(session);
    if(route==='/session/delete'){a.deepEqual(JSON.parse(options.body),{sessionId,hardDelete:true});return Response.json({});}
    throw Error('Unexpected provider request');
  };
  const p=makeProvider({apiKey,permission:'family-controls',request});
  a.equal((await p.start(8,'US-NY')).challengeId,challengeId);
  phase='direct';await a.rejects(()=>p.start(8,'US-NY'),/guardian approval/);
  phase='upgrade';a.equal((await p.start(8,'US-NY')).challengeId,challengeId);
  status='PENDING';a.equal((await p.check(challengeId,approver,8)).status,'pending');
  status='PASS';await a.rejects(()=>p.check(challengeId,'wrong@example.invalid',8),/email must match/);
  allowed=false;await a.rejects(()=>p.check(challengeId,approver,8),/did not grant/);
  a.equal(await p.current(sessionId),false);allowed=true;
  a.deepEqual(await p.check(challengeId,approver,8),{status:'approved',receipt:sessionId});
  await p.erase(sessionId);
});
test('photo metadata is stripped and retention never treats expired proof as approved',()=>{
  const raw=Buffer.from(synthetic.split(',')[1],'base64'),privateTag=Buffer.from('private-exif-TEST');
  const header=Buffer.alloc(4);header[0]=255;header[1]=225;header.writeUInt16BE(privateTag.length+2,2);
  const input='data:image/jpeg;base64,'+Buffer.concat([raw.subarray(0,2),header,privateTag,raw.subarray(2)]).toString('base64');
  const clean=cleanJpeg(input,900);
  a.equal(Buffer.from(clean.split(',')[1],'base64').includes(privateTag),false);
  a.throws(()=>cleanJpeg(input,1),/smaller/);a.throws(()=>cleanJpeg('data:image/jpeg;base64,/9j/AAAA',900),/valid JPEG/);
  const f={kids:[{id:'a',notes:[{date:'2026-08-01'},{date:'2026-12-20'}],daily:{date:'2026-12-24',work:{r:{proofs:{0:{state:'pending',photo:clean,id:'old',sentOn:'2026-11-01'},1:{state:'pending',photo:clean,id:'recent',sentOn:'2026-12-23'}}}}}}],
    alerts:[{date:'2026-11-01'},{date:'2026-12-23'}],chores:{items:[{state:'pending',due:'2026-11-01',sent:'2026-11-01 12:00',photo:clean,proof:'old'}]}};
  a.equal(privacy.retain(f,{date:'2026-12-24'}),true);
  a.equal(f.kids[0].daily.work.r.proofs[0].state,'retry');a.equal(f.kids[0].daily.work.r.proofs[0].photo,undefined);
  a.equal(f.kids[0].daily.work.r.proofs[1].state,'pending');a.equal(f.kids[0].notes.length,1);a.equal(f.alerts.length,1);
  a.equal(f.chores.items[0].state,'missed');a.equal(f.chores.items[0].photo,undefined);
});
