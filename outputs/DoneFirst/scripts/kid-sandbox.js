'use strict';
// Local-only browser exercise of the REAL k-ID test endpoints. Never deploy.
const {randomBytes}=require('node:crypto');
const makeServer=require('../server');
const {makeProvider}=require('../kid-consent');
const notice='SANDBOX ONLY. This local service is for fictional DoneFirst families and testing consent. Do not enter real child information or real identity documents. This is not a production privacy policy or legal agreement.';
function createSandbox({port=55347,apiKey=process.env.DONEFIRST_KID_TEST_API_KEY,permission=process.env.DONEFIRST_KID_PERMISSION||'family-controls',request=fetch}={}){
  if(process.env.NODE_ENV==='production')throw Error('The k-ID sandbox may not run in production.');
  if(!Number.isInteger(port)||port<0||port>65535)throw Error('Choose a valid local sandbox port.');
  // The test host comes exclusively from the adapter. There is no live key,
  // host override, environment fallback or production database input here.
  const kidProvider=makeProvider({apiKey,mode:'test',permission,request});
  return makeServer({dbFile:':memory:',origin:port?'http://127.0.0.1:'+port:'',dataKey:randomBytes(32).toString('hex'),notify:()=>{},refreshData:false,releaseMode:true,policyNotice:notice,termsNotice:notice,kidProvider});
}
if(require.main===module){
  const port=Number(process.env.DONEFIRST_KID_TEST_PORT||55347);
  const server=createSandbox({port});
  server.listen(port,'127.0.0.1',()=>{
    console.log('SANDBOX ONLY: http://127.0.0.1:'+server.address().port+'/parent-consent');
    console.log('Use a separate browser profile, fictional child data and an authorized test email.');
    console.log('Delete synthetic profiles and confirm provider cleanup before exiting. Local data is ephemeral.');
  });
}
module.exports={createSandbox};
