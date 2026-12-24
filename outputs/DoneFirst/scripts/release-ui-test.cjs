'use strict';
const {chromium}=require('playwright'),a=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const makeServer=require('../server');
(async()=>{
 const sessionId=randomUUID(),challengeId=randomUUID();
 const provider={start:async()=>({challengeId,url:'https://family.k-id.com/synthetic-test'}),check:async()=>({status:'approved',receipt:sessionId}),current:async()=>true,erase:async()=>({})};
 const server=makeServer({dbFile:':memory:',refreshData:false,releaseMode:true,policyNotice:'Test notice for a synthetic family with no real data. The guardian must approve permission before the child profile is enrolled.',kidProvider:provider});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.DONEFIRST_TEST_BROWSER,args:['--disable-background-networking','--no-first-run']});
 try{
  const context=await browser.newContext({viewport:{width:400,height:800}});await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/parent-consent');
  await page.locator('[name=email]').fill('parent@example.invalid');await page.locator('[name=age]').fill('8');await page.locator('[name=jurisdiction]').selectOption('US-NY');await page.locator('[name=guardian]').check();await page.locator('#start button').click();
  await page.locator('#check').click();await page.waitForFunction(()=>document.querySelector('#out').textContent.includes('Your consent was verified.'));
  const code=(await page.locator('#out').innerText()).match(/[a-f0-9]{48}/)[0];a.ok(code);
  await page.goto(base+'/');await page.locator('[data-do=signup]').click();await page.locator('[name=email]').fill('parent@example.invalid');await page.locator('[name=password]').fill('synthetic-test-password');await page.locator('[name=consentCode]').fill(code);await page.locator('[name=guardian]').check();await page.locator('#login button[type=submit]').click();
  await page.waitForFunction(()=>family?.kids?.length===1&&family.kids[0].age===8);a.equal(await page.evaluate(()=>family.kids[0].name),'Child');
  await page.evaluate(()=>dispatch('settings'));await page.locator('[data-do^="eraseChild:"]').click();await page.locator('#accountForm [name=password]').fill('synthetic-test-password');await page.locator('#accountForm [name=confirm]').fill('DELETE');await page.locator('#accountForm button[type=submit]').click();
  await page.getByText('No child profiles',{exact:true}).waitFor();await page.locator('[data-do="account:erase"]').click();await page.locator('#accountForm [name=password]').fill('synthetic-test-password');await page.locator('#accountForm [name=confirm]').fill('DELETE');await page.locator('#accountForm button[type=submit]').click();await page.locator('#login').waitFor();
  a.deepEqual(errors,[]);console.log('Managed consent portal, parent signup, child removal and complete family deletion UI verified with synthetic provider.');
 }finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});}
})().catch(e=>{console.error(e);process.exitCode=1});
