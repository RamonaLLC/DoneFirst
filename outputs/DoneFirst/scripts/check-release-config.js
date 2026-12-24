'use strict';
const fs=require('node:fs'),path=require('node:path');
const env=process.env;
const errors=[];
const need=(pass,message)=>{if(!pass)errors.push(message);};
let origin;try{origin=new URL(env.ORIGIN||'')}catch{}
need(origin&&origin.protocol==='https:'&&!origin.username&&!origin.password&&origin.port===''&&origin.pathname==='/'&&!origin.search&&!origin.hash&&origin.hostname!=='localhost'&&!/\.(invalid|test|example)$/.test(origin.hostname),'Use the actual public HTTPS domain.');
need(path.isAbsolute(env.DAYKEY_DB||''),'Use an absolute persistent DB path.');
need(/^[a-f0-9]{64}$/i.test(env.DONEFIRST_DATA_KEY||''),'Use a private 32-byte data key.');
for(const [approved,file,label] of [['DONEFIRST_PRIVACY_APPROVED','DONEFIRST_PRIVACY_FILE','privacy'],['DONEFIRST_TERMS_APPROVED','DONEFIRST_TERMS_FILE','terms']]){
  let text='';try{if(path.isAbsolute(env[file]||''))text=fs.readFileSync(env[file],'utf8');}catch{}
  need(env[approved]==='true'&&text.length>=100&&!/\[CONFIRM|\[REVIEW|\[APPROVED/i.test(text),'Approve and place the actual '+label+' document privately.');
}
need(typeof env.DONEFIRST_KID_API_KEY==='string'&&env.DONEFIRST_KID_API_KEY.length>12&&!env.DONEFIRST_KID_API_KEY.includes('REPLACE'),'Configure the real managed consent provider key securely.');
need(/^[a-z0-9-]{3,80}$/.test(env.DONEFIRST_KID_PERMISSION||''),'Set the guardian-managed permission.');
need(env.DONEFIRST_KID_HARD_DELETE_ENABLED==='true','Verify provider hard deletion is enabled.');
if(errors.length){for(const e of errors)console.error('BLOCKED: '+e);process.exitCode=1;}
else console.log('Configuration shape passes. This is not live consent, hosting or Play approval verification.');
