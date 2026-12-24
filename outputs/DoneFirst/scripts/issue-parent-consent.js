'use strict';
// Run privately on the operator-controlled server only, after delivering the
// direct notice and verifying the parent/guardian's signed consent or equivalent
// reviewed method. Do not paste actual consent documents or credentials in Git.
const {DatabaseSync}=require('node:sqlite');
const path=require('node:path');
const {existsSync}=require('node:fs');
const consent=require('../consent');
if(process.env.NODE_ENV==='production')throw Error('In production, verified managed consent must be obtained through the provider flow. This script is only for isolated operator-reviewed tests.');
const dbFile=process.env.DAYKEY_DB;
if(!dbFile||!path.isAbsolute(dbFile)||!existsSync(dbFile)||process.env.DONEFIRST_PRIVACY_APPROVED!=='true')
  throw Error('Use the existing private release database after the privacy notice has been approved.');
const [email,purpose,age,method,receipt,verifiedAt,confirmation]=process.argv.slice(2);
if(confirmation!=='VERIFIED_PARENT_CONSENT')throw Error('Confirm only after actual guardian verification and direct notice.');
const db=new DatabaseSync(dbFile);db.exec('PRAGMA foreign_keys=ON');
try{
  consent.init(db);
  const code=consent.issue(db,{email,purpose,age:Number(age),method,receipt,verifiedAt:Date.parse(verifiedAt)});
  process.stdout.write('One-use code, valid 72 hours (deliver privately to the verified parent): '+code+'\n');
}finally{db.close();}
