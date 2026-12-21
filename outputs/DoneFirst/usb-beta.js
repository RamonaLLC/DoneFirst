'use strict';
const fs=require('node:fs'),path=require('node:path'),https=require('node:https'),http=require('node:http');
const {randomBytes,createHmac}=require('node:crypto'),assert=require('node:assert/strict');
const makeServer=require('./server');
const work=path.resolve(__dirname,'../../work'),folder=path.join(work,'usb-private');
const test=process.argv.includes('--check');
const passphrase=process.env.DF_USB_TEST;
delete process.env.DF_USB_TEST;
if(!passphrase)throw Error('Run Start Android Beta on this PC.');
for(const name of ['STRIPE_TEST_SECRET','STRIPE_WEBHOOK_SECRET','ORIGIN','DAYKEY_DB','DONEFIRST_DATA_KEY'])delete process.env[name];
const dataKey=createHmac('sha256',passphrase).update('DoneFirst local USB family data v1').digest('hex');
process.env.DONEFIRST_INVITE=randomBytes(6).toString('hex');
const parent=makeServer({origin:'',dbFile:test?':memory:':path.join(folder,'usb.sqlite'),dataKey,refreshData:false,usbBeta:true});
const mobile=https.createServer({pfx:fs.readFileSync(path.join(folder,'device.p12')),passphrase,minVersion:'TLSv1.2'},(req,res)=>parent.emit('request',req,res));
const listen=(server,port)=>new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve));
async function check(){
 const ca=fs.readFileSync(path.join(work,'usb-build/res/raw/usb_test.pem'));
 function client(phone){
   let cookie='';
   const origin=phone?'https://127.0.0.1:4322':'http://127.0.0.1:4321';
   return (route,body={},agent='')=>new Promise((resolve,reject)=>{
     const headers={Origin:origin,'Content-Type':'application/json',Cookie:cookie};
     if(agent){delete headers.Cookie;headers.Authorization='Bearer '+agent}
     const req=(phone?https:http).request(origin+'/api/'+route,{ca,method:'POST',headers},res=>{
       const value=res.headers['set-cookie']?.[0];
       if(value){cookie=value.split(';')[0];assert.equal(value.includes('; Secure'),phone)}
       let response='';res.on('data',s=>response+=s);
       res.on('end',()=>{if(res.statusCode!==200)return reject(Error(route+' returned '+res.statusCode));resolve(JSON.parse(response))});
     });req.on('error',reject);req.end(JSON.stringify(body));
   });
 }
 const p=client(false),c=client(true),creds={email:'sam@example.invalid',password:randomBytes(16).toString('hex')};
 await p('signup',{...creds,name:'Sam',zone:'America/New_York',invite:process.env.DONEFIRST_INVITE});
 const kid=(await c('children',creds)).kids[0].id;
 await c('login',{...creds,kid,device:'USB Android'});
 const secret=(await c('agent')).secret;
 await c('policy',{status:'Testing'},secret);
 const state=await p('state'),date=state.t.date;
 await p('act',{op:'settings',kid,date,age:9,grade:null,numbers:[],payout:{rev:'',period:'daily',destination:'card'}});
 await p('act',{op:'payPlan',rev:'',kid,date,plan:{mode:'fixed',amount:500,source:'bank',items:[{title:'Sweep',kids:[kid],count:1}]}});
 await p('act',{op:'payFund',kid,date,rev:(await p('state')).family.paid.plan.rev,total:500});
 const row=(await c('state')).family.paid.cycles[0].items[0];
 const meta={item:row.id,date,kid,month:date.slice(0,7)};
 await c('act',{...meta,op:'paySubmit',photo:'data:image/jpeg;base64,/9j/AAAA'});
 const proof=(await p('state')).family.paid.cycles[0].items[0].proof;
 await p('act',{...meta,op:'payReview',proof,approve:true});
 const current=(await c('state')).family;
 assert.equal(current.paid.cycles[0].items[0].state,'paid');assert.equal(current.kids[0].payout.period,'daily');assert(!current.kids[0].payout.destination);
 console.log('USB host self-test passed. Local parent, Android HTTPS, device policy, schedule, photo and credit verified.');
}
function stop(){mobile.close();parent.close();mobile.closeAllConnections();parent.closeAllConnections()}
(async()=>{
 await listen(parent,4321);await listen(mobile,4322);
 if(test){try{await check()}finally{stop()}return}
 console.log('\nDoneFirst USB beta is running.\nOpen http://127.0.0.1:4321 on this PC for the parent dashboard.');
 console.log('For a new family, enter this testing invitation on the PC only:',process.env.DONEFIRST_INVITE);
 console.log('Open DoneFirst USB on the connected phone. Choose Child device. Leave this window open. Press Ctrl+C to stop.');
 process.once('SIGINT',stop);
})().catch(e=>{console.error('USB startup failed.',e.code||e.message);stop();process.exitCode=1});
