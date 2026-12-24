'use strict';
// Browser QA uses synthetic family/account, an in-memory server, fake provider,
// and local-only browser routing. No real identity or child data.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const makeServer=require('../server');
(async()=>{
 const receipt=randomUUID(),challengeId=randomUUID();
 const provider={start:async()=>({challengeId,url:'https://family.k-id.com/synthetic-test'}),check:async()=>({status:'approved',receipt}),current:async()=>true,erase:async()=>({})};
 const now=Date.parse('2026-12-24T14:00:00Z');
 const privacy='Test notice for a synthetic family with no real data. Parent permission is required. A plain-text literal <script>globalThis.badNotice=1</script> must never execute.';
 const terms='Test terms for a fictional synthetic family. No real child data or provider request is involved. This text is not a production legal document.';
 const server=makeServer({dbFile:':memory:',refreshData:false,releaseMode:true,policyNotice:privacy,termsNotice:terms,kidProvider:provider,time:()=>now});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.DONEFIRST_TEST_BROWSER,args:['--disable-background-networking','--no-first-run']});
 try{
  const parent=await browser.newContext(),child=await browser.newContext({viewport:{width:400,height:800}});
  for(const c of [parent,child])await c.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  const api=async(c,op,data={})=>{const r=await c.request.post(base+'/api/'+op,{data});const j=await r.json();assert.equal(r.status(),200,op+' '+JSON.stringify(j));return j;};
  const credentials={email:'guardian@example.invalid',password:'synth-legal-QA-password',guardian:'yes',zone:'UTC'};
  const flow=await api(parent,'consent-start',{email:credentials.email,age:8,jurisdiction:'US-NY',purpose:'signup',guardian:true});
  const {code}=await api(parent,'consent-status',{ticket:flow.ticket});
  assert.ok(code);await api(parent,'signup',{...credentials,consentCode:code,device:'Synthetic parent'});
  const st=await api(parent,'state'),kid=st.family.kids[0].id,date=st.t.date;
  const act=(op,data)=>api(parent,'act',{op,kid,date,...data});
  const app=(await act('addApp',{name:'Test app',pkg:'net.example.test'})).app;
  const {rid}=await act('save',{rule:{name:'Quiz and photo chore',targets:[app],days:[0,1,2,3,4,5,6],time:'00:00',minutes:0,chores:['Tidy desk'],chorePhotos:[true],quiz:{subjects:['Math'],level:'Easy',count:3,pass:80}}});
  await act('chorePlan',{rev:'',plan:{items:[{title:'Wash dishes',day:24,kids:[kid],count:1,photoRequired:true,cutoff:'23:00'}]}});
  await api(child,'login',{...credentials,kid,device:'Synthetic child'});
  const page=await child.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/');await page.locator('[data-do="go:home"]').first().waitFor();
  const link=(where='main')=>page.locator(where+' a[href="/privacy"]').first();
  assert.ok(await link().isVisible(),'Privacy link on child landing');
  await link().click();await page.waitForURL(base+'/privacy');assert.equal(await page.locator('h1').innerText(),'Privacy notice');
  assert.ok((await page.locator('.notice').innerText()).includes('<script>globalThis.badNotice=1</script>'));
  assert.equal(await page.evaluate(()=>globalThis.badNotice),undefined);assert.equal(await page.locator('script').count(),0);
  await page.locator('nav a[href="/terms"]').click();await page.waitForURL(base+'/terms');assert.equal(await page.locator('h1').innerText(),'Terms of use');
  await page.goto(base+'/');await page.locator('[data-do="go:home"]').first().click();
  assert.ok(await link().isVisible(),'Privacy link in app access');
  await page.locator('[data-do^="task:'+rid+':-1:"]').first().click();
  assert.ok(await link('#sheet').isVisible(),'Privacy link in quiz start');
  await page.locator('[data-do^="start:'+rid+':"]').click();
  await page.locator('#sheet .answers').waitFor();
  assert.ok(await link('#sheet').isVisible(),'Privacy link on actual quiz question');
  await page.locator('#sheet [data-do="close"]').click();
  await page.locator('[data-do^="task:'+rid+':0:"]').first().click();
  await page.locator('#sheet #upload').waitFor({state:'attached'});
  assert.ok(await link('#sheet').isVisible(),'Privacy link near app-access photo chooser');
  await page.locator('#sheet [data-do="close"]').click();
  await page.locator('main [data-do="go:menu"]').click();
  await page.locator('[data-do="go:chores"]').first().click();
  assert.ok(await link().isVisible(),'Privacy link on standalone chores page');
  await page.locator('[data-do^="choreTask:"]').first().click();
  await page.locator('#sheet #upload').waitFor({state:'attached'});
  assert.ok(await link('#sheet').isVisible(),'Privacy link near household chore photo chooser');
  assert.deepEqual(errors,[]);
  console.log('Privacy and terms pages, child landing, quiz start/question, app-access proof and household proof verified in real browser with synthetic account.');
 }finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});}
})().catch(e=>{console.error(e);process.exitCode=1});
