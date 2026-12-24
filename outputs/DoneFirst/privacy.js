'use strict';
// Retention applies to production family records. Existing test/preview data
// is not silently changed. An expired app-access proof returns to retry;
// deleting an expired image is never represented as approval.
const DAY=86400000;
function cutoff(date,days){return new Date(Date.parse(date+'T00:00:00Z')-days*DAY).toISOString().slice(0,10);}
function retain(fam,t){
  let changed=false;
  const beforePhoto=cutoff(t.date,30),beforeHistory=cutoff(t.date,90);
  const trim=(obj,key,keep)=>{if(!Array.isArray(obj[key]))return;const old=obj[key];obj[key]=old.filter(keep);if(obj[key].length!==old.length)changed=true;};
  for(const k of fam.kids){
    trim(k,'notes',n=>typeof n.date==='string'&&n.date>beforeHistory);
    for(const work of Object.values(k.daily?.work||{}))for(const proof of Object.values(work.proofs||{})){
      if(proof.state!=='pending'||!proof.photo)continue;
      if(!proof.sentOn){proof.sentOn=k.daily.date;changed=true;}
      if(proof.sentOn<=beforePhoto){
        delete proof.photo;delete proof.id;proof.state='retry';proof.note='Photo expired for privacy. Ask your parent to review a fresh proof.';changed=true;
      }
    }
  }
  trim(fam,'alerts',n=>typeof n.date==='string'&&n.date>beforePhoto);
  for(const row of fam.chores?.items||[]){
    if(row.state==='pending'&&String(row.sent||row.due).slice(0,10)<=beforePhoto){
      delete row.photo;delete row.proof;row.state='missed';row.note='Unreviewed photo expired for privacy.';changed=true;
    }
  }
  if(fam.chores)trim(fam.chores,'items',row=>!['done','missed','cancelled'].includes(row.state)||row.due>beforeHistory);
  return changed;
}
function removeChild(fam,id,makeId){
  fam.kids=fam.kids.filter(k=>k.id!==id);
  if(fam.alerts)fam.alerts=fam.alerts.filter(n=>n.kid!==id);
  if(fam.chores){
    fam.chores.items=fam.chores.items.filter(row=>row.kid!==id);
    if(fam.chores.plan){
      const plan=fam.chores.plan;
      plan.items=plan.items.map(row=>({...row,kids:row.kids.filter(kid=>kid!==id)})).filter(row=>row.kids.length);
      if(plan.items.length)plan.rev=makeId();else fam.chores.plan=null;
    }
  }
}
module.exports={retain,removeChild};
