const assert=require('node:assert/strict');
const {test}=require('node:test');
const Core=require('../core');
test('late evening once-only assignment and next-day relock across DST',()=>{
  for(const [when,midnight] of [['2026-03-09T03:59:59Z','2026-03-09T04:00:00Z'],['2026-11-02T04:59:59Z','2026-11-02T05:00:00Z']]){
    const k=Core.kid('Sam'),f={zone:'America/New_York',kids:[k]};
    const a=Core.clock(f.zone,Date.parse(when)),b=Core.clock(f.zone,Date.parse(midnight));
    Core.roll(f,a);k.apps=[{name:'Example',id:'a'}];
    const r=Core.rule(k,{name:'Daily',targets:['*'],minutes:0,days:Core.allDays,time:'00:00',chores:['Help']},a);
    k.rules.push(r);k.daily.work[r.id]={proofs:{0:{state:'done'}}};
    assert.equal(Core.view(k,a).locked,0);
    k.rules.push(Core.rule(k,{...r,once:true},a));
    assert.equal(Core.view(k,a).locked,1);
    Core.roll(f,b);
    assert.equal(k.rules.length,1);
    assert.equal(Core.view(k,b).locked,1);
    assert.equal(Core.view(k,b).done,0);
  }
});
test('a newly assigned test has its own attempt even for the same app',()=>{
  const t=Core.clock('UTC'),k=Core.kid('Sam'),f={kids:[k]};Core.roll(f,t);
  k.apps=[{id:'test',name:'Player'}];
  const config={name:'Study',targets:['test'],chores:[],days:Core.allDays,time:'00:00',minutes:0,quiz:{count:3,subjects:['Math'],level:'Easy',pass:80}};
  const first=Core.rule(k,config,t);k.rules.push(first);k.daily.work[first.id]={proofs:{},passed:true};
  assert.equal(Core.view(k,t).locked,0);
  k.rules.push(Core.rule(k,config,t));
  assert.equal(Core.view(k,t).locked,1);
  assert.throws(()=>Core.rule(k,{...config,quiz:{...config.quiz,subjects:Core.subjects}},t));
});
