'use strict';
// Managed consent adapter. Server-to-server only. A browser callback or an age
// gate PASS without a guardian challenge can never authorize child enrollment.
const {randomBytes,createHash}=require('node:crypto');
const {need}=require('./core');
const consent=require('./consent');
const {isLaunchJurisdiction}=require('./launch-market');
const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id);
const digest=id=>createHash('sha256').update(id).digest('hex');
const emailValid=email=>/^[^@\s]{1,90}@[^@\s]{1,90}\.[^@\s]{1,25}$/.test(email);
function safeConsentUrl(raw){
  const url=new URL(raw);
  need(url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&
    (url.hostname==='k-id.com'||url.hostname.endsWith('.k-id.com')),'Provider returned an unexpected consent URL.');
  return url.href;
}
function makeProvider({apiKey,mode='test',permission,request=fetch}){
  need(typeof apiKey==='string'&&apiKey.length>12,'Set the private k-ID API key.');
  need(['test','live'].includes(mode),'Select a k-ID API environment.');
  need(typeof permission==='string'&&/^[a-z0-9-]{3,80}$/.test(permission),'Configure the guardian-managed DoneFirst permission in k-ID.');
  const base=mode==='live'?'https://game-api.k-id.com/api/v1':'https://game-api.test.k-id.com/api/v1';
  async function call(path,body){
    const u=new URL(base+path);
    const r=await request(u,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(12000)});
    const result=await r.json().catch(()=>({}));
    if(!r.ok){const e=Error('Consent provider is unavailable or declined the request.');e.providerCode=result.error;throw e;}
    return result;
  }
  const getSession=id=>{need(uuid(id),'Invalid provider session.');return call('/session/get?sessionId='+encodeURIComponent(id));};
  function permissionOkay(session){
    return session?.status==='ACTIVE'&&uuid(session.kuid)&&session.hasApproverEmail!==false&&
      ['DIGITAL_MINOR','DIGITAL_YOUTH'].includes(session.ageStatus)&&
      Array.isArray(session.permissions)&&session.permissions.some(p=>p.name===permission&&p.managedBy==='GUARDIAN'&&p.enabled===true);
  }
  async function start(age,jurisdiction){
    need(isLaunchJurisdiction(jurisdiction),'DoneFirst is currently available only in the 50 U.S. states and District of Columbia. Select the child’s actual state.');
    // Do not transmit a child's age to the provider until its current
    // configuration says collection in years is supported in this region.
    const requirements=await call('/age-gate/get-requirements?jurisdiction='+encodeURIComponent(jurisdiction));
    need(requirements.shouldDisplay===true&&Array.isArray(requirements.approvedAgeCollectionMethods)&&requirements.approvedAgeCollectionMethods.includes('age-slider'),'Age-in-years enrollment is not available in this region. Contact DoneFirst support. Do not select another region.');
    const subject=randomBytes(16).toString('hex');
    const first=await call('/age-gate/check',{jurisdiction,age,subject:{id:subject}});
    let challenge;
    if(first.status==='CHALLENGE')challenge=first.challenge;
    else if(first.status==='PASS'&&first.session?.sessionId){
      const session=first.session;
      need(session.ageStatus!=='LEGAL_ADULT'&&session.permissions?.some(p=>p.name===permission&&p.managedBy==='GUARDIAN'),'This product must require guardian approval for this child’s age and jurisdiction.');
      const upgrade=await call('/session/upgrade',{sessionId:session.sessionId,requestedPermissions:[{name:permission}]});
      challenge=upgrade.challenge;
    }
    need(first.status!=='PROHIBITED','DoneFirst is not available for this age or jurisdiction. Do not change the region to bypass requirements.');
    need(challenge&&uuid(challenge.challengeId)&&['CHALLENGE_PARENTAL_CONSENT','CHALLENGE_SESSION_UPGRADE'].includes(challenge.type),'A verified guardian consent challenge is required.');
    return {challengeId:challenge.challengeId,url:safeConsentUrl(challenge.url)};
  }
  async function check(id,email,expectedAge){
    need(uuid(id),'Invalid provider challenge.');
    let result;
    try{result=await call('/challenge/get-status?challengeId='+encodeURIComponent(id));}
    catch(e){if(e.providerCode==='CHALLENGE_EXPIRED'||e.providerCode==='NOT_FOUND')return {status:'expired'};throw e;}
    if(result.status==='FAIL')return {status:'declined'};
    if(result.status!=='PASS'){const expires=Date.parse(result.expiresAt||'');return {status:Number.isFinite(expires)&&expires<=Date.now()?'expired':'pending'};}
    need(typeof result.approverEmail==='string'&&result.approverEmail.trim().toLowerCase()===email,'The verified guardian email must match your DoneFirst parent account.');
    const session=await getSession(result.sessionId);
    need(session.sessionId===result.sessionId&&permissionOkay(session),'The guardian did not grant or maintain the required DoneFirst consent.');
    // Do not retain the provider's birth date. If a full date is supplied,
    // confirm the parent-reported age; an inconsistent age needs a fresh review.
    if(/^\d{4}-\d{2}-\d{2}$/.test(session.dateOfBirth||'')){
      const birth=session.dateOfBirth,now=new Date().toISOString().slice(0,10);
      const age=Number(now.slice(0,4))-Number(birth.slice(0,4))-(now.slice(5)<birth.slice(5)?1:0);
      need(age>=4&&age<=17&&age===expectedAge,'Child age changed during verification. Restart with the correct age.');
    }
    return {status:'approved',receipt:result.sessionId};
  }
  async function current(id){
    try{const session=await getSession(id);return session.sessionId===id&&permissionOkay(session);}catch(e){if(e.providerCode==='NOT_FOUND')return false;throw e;}
  }
  // Provider data deletion needs the hard-delete capability enabled for the
  // operator. Do not substitute a soft revocation as erasure.
  async function erase(id){need(uuid(id),'Invalid provider session.');return call('/session/delete',{sessionId:id,hardDelete:true});}
  return {start,check,current,erase,mode};
}
function init(db){
  db.exec(`CREATE TABLE IF NOT EXISTS provider_consent_flows(
    ticket_hash TEXT PRIMARY KEY, email TEXT NOT NULL, purpose TEXT NOT NULL,
    age INTEGER NOT NULL, challenge_id TEXT NOT NULL UNIQUE, expiry INTEGER NOT NULL, last_poll INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS provider_deletion_queue(
    receipt TEXT PRIMARY KEY, requested_at INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0);`);
}
async function begin(db,provider,body,now){
  need(provider,'Managed consent is not configured. Contact DoneFirst support.');
  const email=String(body.email||'').trim().toLowerCase(),age=Number(body.age),jurisdiction=String(body.jurisdiction||'').trim().toUpperCase(),purpose=body.purpose;
  need(emailValid(email)&&Number.isInteger(age)&&age>=4&&age<=17&&/^[A-Z]{2}(-[A-Z0-9]{1,3})?$/.test(jurisdiction)&&['signup','add-child'].includes(purpose),'Enter the parent email, child age and jurisdiction.');
  need(body.guardian===true,'Only the child’s parent or legal guardian may request consent.');
  need(isLaunchJurisdiction(jurisdiction),'DoneFirst is currently available only in the 50 U.S. states and District of Columbia. Select the child’s actual state.');
  // Responses before verified consent must not enumerate parent accounts.
  const challenge=await provider.start(age,jurisdiction);
  const ticket=randomBytes(24).toString('hex');
  db.prepare('DELETE FROM provider_consent_flows WHERE expiry<=?').run(now);
  db.prepare('INSERT INTO provider_consent_flows VALUES(?,?,?,?,?,?,?)').run(digest(ticket),email,purpose,age,challenge.challengeId,now+60*60000,0);
  return {ticket,url:challenge.url,expiresAt:now+60*60000,mode:provider.mode};
}
async function finish(db,provider,ticket,now){
  need(provider&&typeof ticket==='string'&&/^[a-f0-9]{48}$/.test(ticket),'Begin the parent consent process first.');
  const id=digest(ticket),row=db.prepare('SELECT * FROM provider_consent_flows WHERE ticket_hash=?').get(id);
  need(row,'Consent request expired or already completed. Start again.');
  if(row.expiry<=now)return {status:'expired'};
  if(row.last_poll&&now-row.last_poll<5000)return {status:'pending'};
  db.prepare('UPDATE provider_consent_flows SET last_poll=? WHERE ticket_hash=?').run(now,id);
  const result=await provider.check(row.challenge_id,row.email,row.age);
  if(result.status==='pending'||result.status==='expired')return {status:result.status};
  if(result.status==='declined'){db.prepare('DELETE FROM provider_consent_flows WHERE ticket_hash=?').run(id);return {status:'declined'};}
  need(result.status==='approved'&&uuid(result.receipt),'No verified guardian approval was received.');
  db.exec('BEGIN IMMEDIATE');
  try{
    need(db.prepare('DELETE FROM provider_consent_flows WHERE ticket_hash=?').run(id).changes===1,'Consent request was already completed.');
    const code=consent.issue(db,{email:row.email,purpose:row.purpose,age:row.age,method:'verified-service',receipt:result.receipt,verifiedAt:now,now});
    db.exec('COMMIT');return {status:'approved',code};
  }catch(e){db.exec('ROLLBACK');throw e;}
}
function queueErase(db,row,now){if(row?.method==='verified-service'&&uuid(row.receipt))db.prepare('INSERT OR IGNORE INTO provider_deletion_queue(receipt,requested_at) VALUES(?,?)').run(row.receipt,now);}
function deletionWorker(db,provider){
  let working=false;
  return async ()=>{
    if(working||!provider)return;
    working=true;
    try{
      for(const row of db.prepare('SELECT receipt FROM provider_deletion_queue ORDER BY requested_at LIMIT 20').all()){
        try{await provider.erase(row.receipt);db.prepare('DELETE FROM provider_deletion_queue WHERE receipt=?').run(row.receipt);}
        catch{db.prepare('UPDATE provider_deletion_queue SET tries=tries+1 WHERE receipt=?').run(row.receipt);}
      }
    }catch{/* An unavailable database leaves the durable queue for the next run. */}finally{working=false;}
  };
}
module.exports={makeProvider,init,begin,finish,queueErase,deletionWorker};
