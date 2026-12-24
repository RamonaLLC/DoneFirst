'use strict';
const {randomBytes,createHash}=require('node:crypto');
const {need}=require('./core');
const HOUR=3600000;
const NOTICE_VERSION='donefirst-parent-privacy-2026-12-v1';
const methods=new Set(['signed-form','trained-video','verified-service']);
const hash=code=>createHash('sha256').update(code).digest('hex');
const validEmail=email=>typeof email==='string'&&/^[^@\s]{1,90}@[^@\s]{1,90}\.[^@\s]{1,25}$/.test(email);
function init(db){
  db.exec(`CREATE TABLE IF NOT EXISTS parent_consent_codes(
    code_hash TEXT PRIMARY KEY, email TEXT NOT NULL, purpose TEXT NOT NULL CHECK(purpose IN ('signup','add-child')),
    age INTEGER NOT NULL CHECK(age BETWEEN 4 AND 17), method TEXT NOT NULL, receipt TEXT NOT NULL,
    version TEXT NOT NULL, verified_at INTEGER NOT NULL, expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS child_consents(
    child_id TEXT PRIMARY KEY, fid TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
    method TEXT NOT NULL, receipt TEXT NOT NULL, version TEXT NOT NULL, verified_at INTEGER NOT NULL,
    age INTEGER NOT NULL CHECK(age BETWEEN 4 AND 17));
    CREATE UNIQUE INDEX IF NOT EXISTS child_consents_unique_receipt ON child_consents(receipt);
    CREATE TABLE IF NOT EXISTS device_control_consents(
    device TEXT PRIMARY KEY REFERENCES sessions(device) ON DELETE CASCADE, approved_at INTEGER NOT NULL);`);
  // Never guess the age originally covered by an older receipt. An existing
  // populated release database must be reviewed or re-enrolled before use.
  if(!db.prepare('PRAGMA table_info(child_consents)').all().some(c=>c.name==='age'))
    db.exec('ALTER TABLE child_consents ADD COLUMN age INTEGER CHECK(age BETWEEN 4 AND 17)');
}
// Operator-only issuance. The receipt is an opaque reference to an actual
// separately verified consent record, never an identity document or signature.
// This tool does not perform identity verification or send email.
function issue(db,{email,purpose,age,method,receipt,verifiedAt,now=Date.now()}){
  email=String(email||'').trim().toLowerCase();
  need(validEmail(email),'Enter the verified parent email.');
  need(['signup','add-child'].includes(purpose),'Choose signup or add-child.');
  need(Number.isInteger(age)&&age>=4&&age<=17,'DoneFirst supports child profiles aged 4 to 17.');
  need(methods.has(method),'Choose the operator-reviewed verification method.');
  need(typeof receipt==='string'&&/^[A-Za-z0-9_-]{8,100}$/.test(receipt),'Use an opaque consent receipt ID, not personal information.');
  need(Number.isSafeInteger(verifiedAt)&&verifiedAt<=now&&now-verifiedAt<=7*24*HOUR,'Record a recent verified consent time.');
  need(!db.prepare('SELECT 1 FROM child_consents WHERE receipt=?').get(receipt),'Receipt already used for a child.');
  need(!db.prepare('SELECT 1 FROM parent_consent_codes WHERE receipt=? AND expires_at>?').get(receipt,now),'A current code already exists for this receipt.');
  const code=randomBytes(24).toString('hex');
  db.prepare('INSERT INTO parent_consent_codes VALUES(?,?,?,?,?,?,?,?,?)').run(hash(code),email,purpose,age,method,receipt,NOTICE_VERSION,verifiedAt,now+72*HOUR);
  return code;
}
function lookup(db,code,email,purpose,now){
  need(typeof code==='string'&&/^[a-f0-9]{48}$/.test(code),'A verified parent consent code is required.');
  const row=db.prepare('SELECT * FROM parent_consent_codes WHERE code_hash=? AND email=? AND purpose=? AND version=? AND expires_at>?').get(hash(code),email,purpose,NOTICE_VERSION,now);
  need(row,'Consent code is unavailable or expired. Contact DoneFirst support.');
  need(!db.prepare('SELECT 1 FROM child_consents WHERE receipt=?').get(row.receipt),'Consent receipt already used.');
  return row;
}
// Call within the same transaction that saves the profile. A code cannot be
// replayed even if another request raced the initial lookup.
function consume(db,row,fid,childId,now){
  need(db.prepare('DELETE FROM parent_consent_codes WHERE code_hash=? AND expires_at>?').run(row.code_hash,now).changes===1,'Consent code expired or already used.');
  db.prepare('INSERT INTO child_consents(child_id,fid,method,receipt,version,verified_at,age) VALUES(?,?,?,?,?,?,?)').run(childId,fid,row.method,row.receipt,row.version,row.verified_at,row.age);
}
function approvedAge(db,fid,childId){
  return db.prepare('SELECT age FROM child_consents WHERE fid=? AND child_id=? AND version=? AND age BETWEEN 4 AND 17').get(fid,childId,NOTICE_VERSION)?.age;
}
function approved(db,fid,childId){return Number.isInteger(approvedAge(db,fid,childId));}
function checkFamilies(db,decode){
  for(const row of db.prepare('SELECT id,family FROM households').all()){
    const family=decode(row.id,row.family);
    if(family.kids.some(k=>!approved(db,row.id,k.id)||approvedAge(db,row.id,k.id)!==k.age))
      throw Error('Existing child data lacks current parent consent. Keep it private and use a separate release database or an operator-reviewed migration.');
  }
}
module.exports={NOTICE_VERSION,init,issue,lookup,consume,approved,approvedAge,checkFamilies};
