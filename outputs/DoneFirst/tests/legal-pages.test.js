'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const makeServer=require('../server');
const {legalPage}=require('../legal-page');
test('legal pages are non-editable HTML, accessible without an account, and escape text',async ctx=>{
  const policy='Synthetic private notice <script>globalThis.untrusted=1</script> & <img src=x onerror="bad()">. This is a long fictional document for testing only, not approved legal text.';
  const terms='Synthetic terms for this HTTP test. This is long fictitious text that contains a dangerous tag <iframe src="example.invalid"></iframe> & text.';
  const app=makeServer({dbFile:':memory:',refreshData:false,releaseMode:true,policyNotice:policy,termsNotice:terms});
  await new Promise(r=>app.listen(0,'127.0.0.1',r));
  ctx.after(()=>new Promise(r=>{app.close(r);app.closeAllConnections()}));
  const base='http://127.0.0.1:'+app.address().port;
  for(const [route,title] of [['/privacy','Privacy notice'],['/terms','Terms of use']]){
    const res=await fetch(base+route);
    assert.equal(res.status,200);assert.match(res.headers.get('content-type'),/^text\/html/);
    assert.match(res.headers.get('content-security-policy'),/default-src 'none'/);
    assert.equal(res.headers.get('cache-control'),'no-store');
    const body=await res.text();assert.match(body,/<html lang="en">/);assert.ok(body.includes('<h1>'+title+'</h1>'));
    assert.match(body,/href="\/privacy"/);assert.match(body,/href="\/terms"/);
    assert.match(body,/&lt;(script|iframe)/);assert.doesNotMatch(body,/<(?:script|img|iframe)\b|contenteditable|<form\b/i);
    assert.match(body,/&amp;/);
  }
  assert.doesNotMatch(legalPage('<x>','<y>'),/<x>|<y>/);
});
test('unreviewed policy and terms are still unavailable in private test mode',async ctx=>{
  const app=makeServer({dbFile:':memory:',refreshData:false,releaseMode:false});
  await new Promise(r=>app.listen(0,'127.0.0.1',r));
  ctx.after(()=>new Promise(r=>{app.close(r);app.closeAllConnections()}));
  const base='http://127.0.0.1:'+app.address().port;
  for(const path of ['/privacy','/terms']){
    const r=await fetch(base+path);
    assert.equal(r.status,503);assert.match(r.headers.get('content-type'),/^text\/html/);
    assert.match(await r.text(),/have not been approved|has not been approved/);
  }
});
