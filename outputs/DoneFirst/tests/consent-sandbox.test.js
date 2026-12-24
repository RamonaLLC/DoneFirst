'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite'),{randomUUID}=require('node:crypto');
const {createSandbox}=require('../scripts/kid-sandbox'),consent=require('../consent');
const makeServer=require('../server'),{makeProvider}=require('../kid-consent'),{jurisdictions}=require('../launch-market');
test('isolated local sandbox uses CDK adapter only in Test mode; expired consent cannot enroll',async ctx=>{
  const id=randomUUID(),session=randomUUID(),kuid=randomUUID();
  let status='PENDING',checks=0,providerRequests=0;
  const key='synthetic-cdk-test-fixture';
  const request=async(url,options)=>{
    providerRequests++;
    a.equal(url.hostname,'game-api.test.k-id.com');
    a.equal(options.headers.Authorization,'Bearer '+key);
    if(url.pathname.endsWith('/age-gate/get-requirements'))return Response.json({shouldDisplay:true,approvedAgeCollectionMethods:['age-slider']});
    if(url.pathname.endsWith('/age-gate/check')){
      a.equal(JSON.parse(options.body).age,8);
      return Response.json({status:'CHALLENGE',challenge:{challengeId:id,type:'CHALLENGE_PARENTAL_CONSENT',url:'https://family.k-id.com/fixture'}});
    }
    if(url.pathname.endsWith('/challenge/get-status')){checks++;return Response.json({status,sessionId:session,approverEmail:'guardian@example.invalid',...(status==='PENDING'?{expiresAt:'2000-01-01T00:00:00Z'}:{})});}
    if(url.pathname.endsWith('/session/get'))return Response.json({sessionId:session,kuid,status:'ACTIVE',ageStatus:'DIGITAL_MINOR',permissions:[{name:'family-controls',managedBy:'GUARDIAN',enabled:true}]});
    throw Error('Unexpected mocked route');
  };
  const server=createSandbox({port:0,apiKey:key,request});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  ctx.after(async()=>{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})});
  const base='http://127.0.0.1:'+server.address().port;
  const post=async(route,body,expected=200)=>{const response=await fetch(base+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});a.equal(response.status,expected);return response.json()};
  a.match(await (await fetch(base+'/privacy')).text(),/SANDBOX ONLY/);
  const portal=await (await fetch(base+'/parent-consent')).text();
  a.match(portal,/Start a new verification/);a.equal(jurisdictions.length,51);
  for(const state of jurisdictions)a.ok(portal.includes('<option value="'+state+'">'));
  for(const state of ['US','CA-ON','GB','US-ZZ','PR']){const response=await post('consent-start',{email:'guardian-'+state+'@example.invalid',jurisdiction:state,age:8,purpose:'signup',guardian:true},400);a.match(response.error,/only in the 50 U.S. states/);}
  a.equal(providerRequests,0);
  const started=await post('consent-start',{email:'guardian@example.invalid',jurisdiction:'US-NY',age:8,purpose:'signup',guardian:true});
  a.equal(started.mode,'test');a.ok(started.expiresAt>Date.now());
  a.deepEqual(await post('consent-status',{ticket:started.ticket}),{status:'expired'});a.equal(checks,1);
  await post('signup',{email:'guardian@example.invalid',password:'synthetic-password',guardian:'yes',zone:'UTC'},400);
});
test('sandbox launcher refuses production environment',()=>{
  const prev=process.env.NODE_ENV;
  try{process.env.NODE_ENV='production';a.throws(()=>createSandbox({apiKey:'synthetic-only'}),/may not run in production/);}
  finally{if(prev===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=prev;}
});
test('old consent records lacking enrolled age are not guessed during migration',()=>{
  const db=new DatabaseSync(':memory:');
  try{
    db.exec(`CREATE TABLE households(id TEXT PRIMARY KEY,family TEXT); CREATE TABLE sessions(device TEXT PRIMARY KEY);
      CREATE TABLE child_consents(child_id TEXT PRIMARY KEY, fid TEXT, method TEXT,receipt TEXT,version TEXT,verified_at INTEGER);
      INSERT INTO households VALUES('f','{"kids":[{"id":"k","age":8}]}');`);
    db.prepare('INSERT INTO child_consents VALUES(?,?,?,?,?,?)').run('k','f','verified-service',randomUUID(),consent.NOTICE_VERSION,Date.now());
    consent.init(db);
    a.equal(consent.approved(db,'f','k'),false);
    a.throws(()=>consent.checkFamilies(db,(_,s)=>JSON.parse(s)),/operator-reviewed migration/);
  }finally{db.close()}
});
test('provider rejects unsupported age-collection region and fails closed after guardian unlink',async()=>{
  const challengeId=randomUUID(),sessionId=randomUUID(),kuid=randomUUID(),email='guardian@example.invalid';
  let ageAllowed=false,linked=true,hasApproverEmail=true,status='PASS',ageChecks=0,allowed=true;
  const request=async(url,options)=>{
    a.equal(url.hostname,'game-api.test.k-id.com');
    if(url.pathname.endsWith('/age-gate/get-requirements'))return Response.json({shouldDisplay:true,approvedAgeCollectionMethods:ageAllowed?['age-slider']:['date-of-birth']});
    if(url.pathname.endsWith('/age-gate/check')){ageChecks++;a.equal(JSON.parse(options.body).age,8);return Response.json({status:'CHALLENGE',challenge:{challengeId,type:'CHALLENGE_PARENTAL_CONSENT',url:'https://family.k-id.com/fixture'}})}
    if(url.pathname.endsWith('/challenge/get-status')){if(status==='EXPIRED_ERROR')return Response.json({error:'CHALLENGE_EXPIRED'},{status:400});return Response.json({status,sessionId,approverEmail:email})}
    if(url.pathname.endsWith('/session/get'))return Response.json({sessionId,kuid:linked?kuid:null,hasApproverEmail,status:'ACTIVE',ageStatus:'DIGITAL_MINOR',permissions:[{name:'family-controls',managedBy:'GUARDIAN',enabled:allowed}]});
    throw Error('Unexpected test route');
  };
  const p=makeProvider({apiKey:'synthetic-cdk-test-fixture',permission:'family-controls',request});
  await a.rejects(()=>p.start(8,'CA-ON'),/only in the 50 U.S. states/);
  await a.rejects(()=>p.start(8,'US-NY'),/not available in this region/);a.equal(ageChecks,0);
  ageAllowed=true;a.equal((await p.start(8,'US-NY')).challengeId,challengeId);
  a.deepEqual(await p.check(challengeId,email,8),{status:'approved',receipt:sessionId});
  linked=false;a.equal(await p.current(sessionId),false);await a.rejects(()=>p.check(challengeId,email,8),/did not grant/);linked=true;
  hasApproverEmail=false;a.equal(await p.current(sessionId),false);hasApproverEmail=true;
  allowed=false;a.equal(await p.current(sessionId),false);allowed=true;
  a.equal(await p.current(sessionId),true);
  status='EXPIRED_ERROR';a.deepEqual(await p.check(challengeId,email,8),{status:'expired'});
});
test('release age is immutable; withdrawn child cannot receive new data or mixed group plans but siblings remain manageable',async ctx=>{
  let now=Date.parse('2026-12-24T14:00:00Z');
  const approved=new Map(),challenges=new Map();
  const provider={
    async start(age){const challengeId=randomUUID(),receipt=randomUUID();challenges.set(challengeId,{receipt,age});approved.set(receipt,true);return {challengeId,url:'https://family.k-id.com/fixture'};},
    async check(id){return {status:'approved',receipt:challenges.get(id).receipt}},
    async current(id){return approved.get(id)===true},
    async erase(id){approved.delete(id)}
  };
  const notice='Synthetic test notice only. The guardian can review, withdraw consent and delete fictional information. Do not enter any actual child data.';
  const app=makeServer({dbFile:':memory:',time:()=>now,refreshData:false,releaseMode:true,policyNotice:notice,kidProvider:provider,notify:()=>{}});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  ctx.after(async()=>{await new Promise(resolve=>{app.close(resolve);app.closeAllConnections()})});
  const base='http://127.0.0.1:'+app.address().port;
  const client=()=>{let cookie='';return async(route,body={},expected=200)=>{
    const r=await fetch(base+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
    if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
    const j=await r.json();a.equal(r.status,expected,route+' '+JSON.stringify(j));return j;
  }};
  const parent=client(),guest=client(),child=client();
  const credentials={email:'guardian@example.invalid',password:'synthetic-password',zone:'UTC',guardian:'yes'};
  const enroll=async(purpose,age)=>{
    const {ticket}=await guest('consent-start',{email:credentials.email,jurisdiction:'US-NY',guardian:true,purpose,age});
    return (await guest('consent-status',{ticket})).code;
  };
  await parent('signup',{...credentials,consentCode:await enroll('signup',8)});
  const state=await parent('state'),kid=state.family.kids[0].id,date=state.t.date;
  const act=(op,body={},expected=200)=>parent('act',{op,kid,date,...body},expected);
  const wrong=await act('settings',{age:15,grade:null,numbers:[],hold:true},400);
  a.match(wrong.error,/requires new parental consent/);
  await act('settings',{age:8,grade:3,numbers:[],hold:true});
  a.equal((await parent('state')).family.kids[0].grade,3);
  const sibling=(await act('addKid',{guardian:'yes',consentCode:await enroll('add-child',15)})).kid;
  await child('login',{...credentials,kid,device:'Synthetic child device'});
  await child('state');
  approved.set([...challenges.values()][0].receipt,false);now+=61000;
  await child('state',{},401);
  await act('rename',{name:'Blocked update'},400);
  await act('noteAdd',{text:'Blocked after withdrawal'},400);
  await act('settings',{age:8,grade:4,numbers:[],hold:true},400);
  await act('addApp',{kid:sibling,name:'Sibling game',pkg:'net.example.sibling'});
  await act('chorePlan',{rev:'',plan:{recurring:false,items:[{title:'Mixed children',kids:[kid,sibling],count:1,day:27}]}},400);
  await act('chorePlan',{rev:'',plan:{recurring:false,items:[{title:'Sibling only',kids:[sibling],count:1,day:27}]}});
  a.equal((await parent('state')).family.chores.items[0].kid,sibling);
  await parent('verify',{...credentials,manage:'eraseChild',childId:kid,confirm:'DELETE'});
  a.equal((await parent('state')).family.kids[0].id,sibling);
  await parent('verify',{...credentials,manage:'erase',confirm:'DELETE'});
});
