'use strict';
// Manual start only. Keep the parent dashboard on loopback. The phone endpoint
// accepts only a linked installation and still requires a DoneFirst account.
const fs=require('node:fs'),https=require('node:https'),path=require('node:path'),net=require('node:net');
const {randomInt,randomBytes,createHmac,timingSafeEqual}=require('node:crypto');
const makeServer=require('./server');
const host=process.env.DF_WIFI_HOST,secret=process.env.DF_WIFI_SECRET,pfx=process.env.DF_WIFI_TLS;
for(const name of ['DF_WIFI_HOST','DF_WIFI_SECRET','DF_WIFI_TLS','STRIPE_TEST_SECRET','STRIPE_WEBHOOK_SECRET','ORIGIN','DAYKEY_DB','DONEFIRST_DATA_KEY'])delete process.env[name];
if(!secret||!pfx||!net.isIPv4(host)||!/^(10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.)/.test(host))throw Error('Use Start DoneFirst Wi-Fi on the original Windows PC.');
const origin='https://'+host+':4324';
const derive=purpose=>createHmac('sha256',secret).update('DoneFirst Wi-Fi v1 '+purpose).digest();
const mac=data=>createHmac('sha256',derive('pairing')).update(data).digest('hex');
process.env.DONEFIRST_INVITE=randomBytes(6).toString('hex');
const parent=makeServer({origin,wifiBeta:true,dbFile:path.resolve(__dirname,'../../work/wifi-private/family.sqlite'),dataKey:derive('records').toString('hex'),refreshData:false,notify:()=>{}});
const links=new Map();
let code,validUntil;
function displayCode(){
 code=String(randomInt(10000000,100000000));validUntil=Date.now()+10*60000;
 console.log('Phone link code (10 minutes, one use): '+code);
}
function valid(token){
 if(!/^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token))return false;
 const [expires,id,tag]=token.split('.');
 return Number(expires)>Date.now()&&timingSafeEqual(Buffer.from(tag,'hex'),Buffer.from(mac(expires+'.'+id),'hex'));
}
const mobile=https.createServer({pfx:Buffer.from(pfx,'base64'),passphrase:secret,minVersion:'TLSv1.2',requestTimeout:18000,headersTimeout:12000},async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 function fail(status){res.writeHead(status,{'Content-Type':'text/plain'});res.end('Open DoneFirst and link this phone to your computer.')}
 if(req.headers.host!==host+':4324'||req.headers.origin&&req.headers.origin!==origin)return fail(403);
 if(req.url==='/pair'&&req.method==='POST'){
   const now=Date.now(),address=req.socket.remoteAddress;
   for(const [key,a] of links)if(a.until<=now)links.delete(key);
   const rate=links.get(address)||{n:0,until:now+60000};
   links.set(address,rate);
   if(++rate.n>6||links.size>100)return fail(429);
   if(req.headers['content-type']!=='application/json'||req.headers['content-length']!=='8')return fail(400);
   try{
     let supplied='';for await(const part of req){supplied+=part.toString();if(supplied.length>8)return fail(400)}
     if(!/^\d{8}$/.test(supplied)||Date.now()>=validUntil||!timingSafeEqual(Buffer.from(code),Buffer.from(supplied)))return fail(403);
     const id=(Date.now()+14*86400000)+'.'+randomBytes(16).toString('hex');
     const ticket=id+'.'+mac(id);links.delete(address);displayCode();
     res.writeHead(200,{'Content-Type':'text/plain'});return res.end(ticket);
   }catch{return fail(400)}
 }
 const session=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-dfw='));
 const token=req.headers['x-donefirst-link']||session?.slice('__Host-dfw='.length)||'';
 if(!valid(token))return fail(403);
 if(req.url==='/api/stripe/webhook')return fail(404);
 parent.emit('request',req,res);
});
function listen(server,port,ip){return new Promise((resolve,reject)=>server.once('error',reject).listen(port,ip,resolve))}
function stop(){mobile.close();parent.close();mobile.closeAllConnections();parent.closeAllConnections()}
(async()=>{
 await listen(parent,4325,'127.0.0.1');await listen(mobile,4324,host);
 console.log('\nDoneFirst Wi-Fi · Private Android beta');
 console.log('Parent on this PC: http://127.0.0.1:4325');
 console.log('Testing invitation for creating a family: '+process.env.DONEFIRST_INVITE);
 console.log('\nComputer address for the phone: '+host);
 displayCode();
 console.log('Enter the address and link code only in DoneFirst Wi-Fi. Keep these codes private.');
 console.log('Press Enter for a new phone code. Press Ctrl+C to close both connections.');
 process.stdin.setEncoding('utf8');process.stdin.on('data',displayCode);
 process.once('SIGINT',()=>{process.stdin.pause();stop()});
})().catch(e=>{console.error('Wi-Fi startup stopped. Check your private network and ports 4324 and 4325.',e.code||'');stop();process.exitCode=1});
