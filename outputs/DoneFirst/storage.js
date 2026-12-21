'use strict';
const {createCipheriv,createDecipheriv,randomBytes}=require('node:crypto');
const {need}=require('./core');
// Encryption is scoped to family documents and reported catalogs. Deployment metadata
// and sign-in identifiers still require private, encrypted storage and backups.
module.exports=function storage(secret){
 if(secret)need(/^[a-f0-9]{64}$/i.test(secret),'DONEFIRST_DATA_KEY must be 32 random bytes encoded in hex.');
 const key=secret?Buffer.from(secret,'hex'):null;
 function encode(id,object){
   const plain=JSON.stringify(object);
   if(!key)return plain;
   const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
   cipher.setAAD(Buffer.from(id));
   const body=Buffer.concat([cipher.update(plain,'utf8'),cipher.final()]);
   return 'v1.'+Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64');
 }
 function decode(id,value){
   if(!value.startsWith('v1.'))return JSON.parse(value);
   need(key,'The data key is required for this database.');
   const data=Buffer.from(value.slice(3),'base64');
   const cipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12));
   cipher.setAAD(Buffer.from(id));cipher.setAuthTag(data.subarray(12,28));
   return JSON.parse(Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]).toString('utf8'));
 }
 function verify(db){
   db.exec('BEGIN IMMEDIATE');
   try{
     for(const [table,id,field] of [['households','id','family'],['catalogs','device','apps']]){
       const update=db.prepare('UPDATE '+table+' SET '+field+'=? WHERE '+id+'=?');
       for(const row of db.prepare('SELECT '+id+','+field+' FROM '+table).all()){
         const data=decode(row[id],row[field]);
         if(key&&!row[field].startsWith('v1.'))update.run(encode(row[id],data),row[id]);
       }
     }
     db.exec('COMMIT');
   }catch{db.exec('ROLLBACK');throw Error('Cannot read existing family data. Check the database key and file before starting.')}
 }
 return {encode,decode,verify};
};
