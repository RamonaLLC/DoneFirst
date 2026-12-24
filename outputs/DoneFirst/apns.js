'use strict';
// Optional background sync for the signed iOS client. No family data goes to APNs.
const http2=require('node:http2'),{sign}=require('node:crypto'),fs=require('node:fs');
const {APNS_KEY_FILE,APNS_KEY_ID,APNS_TEAM_ID,APNS_TOPIC,APNS_PRODUCTION}=process.env;
let jwt='',renew=0;
function auth(){
  const now=Math.floor(Date.now()/1000);
  if(now<renew)return jwt;
  const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const plain=encode({alg:'ES256',kid:APNS_KEY_ID})+'.'+encode({iss:APNS_TEAM_ID,iat:now});
  const sig=sign('sha256',Buffer.from(plain),{key:fs.readFileSync(APNS_KEY_FILE),dsaEncoding:'ieee-p1363'});
  jwt=plain+'.'+sig.toString('base64url');renew=now+2400;return jwt;
}
module.exports=function wake(devices,type){
  if(!devices.length||!APNS_KEY_FILE||!APNS_TOPIC||!APNS_TEAM_ID||!APNS_KEY_ID)return;
  try{
    const token=auth();
    const session=http2.connect(APNS_PRODUCTION==='1'?'https://api.push.apple.com':'https://api.sandbox.push.apple.com');
    session.on('error',()=>console.warn('APNs connection unavailable'));
    session.setTimeout(10000,()=>session.destroy());
    for(const device of devices){
      const req=session.request({':method':'POST',':path':'/3/device/'+device,authorization:'bearer '+token,
        'apns-topic':APNS_TOPIC,'apns-push-type':type?'alert':'background','apns-priority':type?'10':'5','apns-collapse-id':'daykey-'+(type||'policy'),'apns-expiration':'0'});
      req.on('response',h=>{if(h[':status']!==200)console.warn('APNs returned',h[':status']);});
      req.on('error',()=>console.warn('APNs request failed'));req.resume();
      const body={install:'New app detected.',test:'Test results are ready.',photo:'A chore photo needs review.',completion:'A chore was marked done without a photo.',unlock:'App access unlocked.'}[type];
      req.end(JSON.stringify({aps:body?{alert:{title:'DoneFirst',body},sound:'default'}:{'content-available':1}}));
    }
    session.close();
  }catch{console.warn('Check APNs environment and signing key.')}
};
