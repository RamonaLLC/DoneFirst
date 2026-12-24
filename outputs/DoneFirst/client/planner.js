function dayPicker(item){
 const today=Number(t.date.slice(-2));
 const days=Array.from({length:31},(_,i)=>{
   const day=i+1,date=Chores.dueDate(currentMonth(),day);
   return [day,Number(date.slice(-2))!==day?'Day '+day+' · '+shortDate(date)+' this month':date===t.date?'Today · '+shortDate(date):shortDate(date)];
 });
 return select('day','Due day',days,item.day||today);
}
function choreItem(item={}){
 const kids=item.kids||[k.id];
 return `<section class="inset gap planItem" data-slot="${item.id||''}">
 <div class="spread"><b class="ordinal">Chore</b>${ib('choreRemove','Remove this chore','Trash2','danger')}</div>
 ${input('Chore','title','e.g. Dishes',80,item.title||'','required')}
 ${photoSwitch(item.photoRequired)}
 <div class="tight"><div class="spread"><b class="small">Assign to</b><button type="button" data-do="choreAll" class="link">All children</button></div>
 <div class="choices">${family.kids.map(p=>choice('recipient',p.id,esc(p.name),kids.includes(p.id))).join('')}</div></div>
 ${dayPicker(item)}
 <div class="tight"><b class="small">Chore cutoff</b><div class="pair cutoffPick">
 <label><input data-cut type="checkbox" name="endMidnight" ${item.cutoff?'':'checked'}> Midnight</label>
 <label><input data-cut type="checkbox" name="endCustom" ${item.cutoff?'checked':''}> Set time</label></div>
 <div class="endTime">${input('Cutoff time','cutoff','',5,item.cutoff||'18:00','type="time" min="00:01" step="60" required')}</div></div>
 ${input('Times per child on this day','count','1',2,item.count||1,'type="number" min="1" max="31" required')}
 </section>`;
}
function chorePlanner(){
 const plan=family.chores?.plan;
 sheet('planner',plan?'Edit chore plan':'Create chore plan',form('choreForm',`
 <input type="hidden" name="rev" value="${plan?.rev||''}">
 <p class="sub">Chores open on their due day in ${esc(family.zone.replaceAll('_',' '))}. Keep Require photo on to review each picture. Turn it off to let your child mark the chore done without approval.</p>
 <div id="planItems" class="gap">${(plan?.items||[{}]).map(choreItem).join('')}</div>
 ${btn('choreAdd','Add another chore','Plus','secondary')}
 ${switchRow('recurring','Repeat this plan monthly',plan?.recurring||false)}
 <small>For shorter months, dates beyond the last day use that last day. Past dates in a repeating plan start next month.</small>
 ${plan?'<small>Edits update open assignments. Submitted, completed, missed and canceled chores keep their records. Add a new row to assign one again.</small>':''}
 <div id="planCount" class="hint" aria-live="polite"></div>
 ${submit('Save plan','Check')}`));
 updatePlan();
}
function readPlan(){
 const fd=new FormData($('#choreForm'));
 const items=$$('.planItem').map(row=>{
  const get=name=>row.querySelector('[name="'+name+'"]').value;
  return {id:row.dataset.slot,title:get('title'),photoRequired:row.querySelector('[name=photoRequired]').checked,cutoff:row.querySelector('[name=endCustom]').checked?get('cutoff'):'',count:+get('count'),day:+get('day'),kids:[...row.querySelectorAll('[name=recipient]:checked')].map(e=>e.value)};
 });
 return {items,recurring:fd.has('recurring')};
}
function updatePlan(){
 const plan=readPlan();
 $$('.planItem').forEach((el,i)=>{
   const custom=el.querySelector('[name=endCustom]').checked;
   el.querySelector('.endTime').hidden=!custom;
   el.querySelector('[name=cutoff]').disabled=!custom;
   el.querySelector('.ordinal').textContent='Chore '+(i+1);
   el.querySelector('[data-do=choreRemove]').hidden=plan.items.length===1;
   for(const pick of el.querySelectorAll('[name=recipient]'))pick.closest('label').classList.toggle('on',pick.checked);
 });
 try{
   const {total}=Chores.normalize(plan.items,family.kids);
   const photos=plan.items.reduce((sum,x)=>sum+(x.photoRequired?x.count*x.kids.length:0),0);
   $('#planCount').textContent=units(total,'assignment')+(plan.recurring?' per month':' this month')+' · '+units(photos,'photo')+' required';
 }catch(e){$('#planCount').textContent=e.message}
}
function choreTask(id){
 const x=allChores().find(row=>row.id===id);
 if(!x)throw Error('Chore not found.');
 photoData='';
 const p=kidFor(x.kid);
 if(isParent()&&x.state==='done'&&x.completionId)return reviewCompletion(p,x.completionId);
 let action='';
 if(Chores.closed(x))action=empty('LockKeyhole',x.state==='cancelled'?'Chore canceled':'Deadline passed','This assignment is closed.');
 else if(x.state==='done')action=empty('CircleCheck',x.photoRequired===false?'Chore completed':'Chore approved',x.completed?(x.photoRequired===false?'Marked done on ':'Approved on ')+esc(x.completed):'All done.');
 else if(x.due>t.date)action=`<div class="hint">This chore opens on ${shortDate(x.due)} and closes at ${endText(x.cutoff)}.</div>`;
 else if(x.state==='pending'){
   const late=Chores.expired(x,t);
   action=isParent()?`<div class="hint">Submitted ${esc(x.sent)}${late?'. The photo arrived on time. If you decline it now, the chore will close.':''}</div>
   ${photo(x.photo)}${input('Note if sending back','choreNote','Optional instructions',120)}
   <div class="pair">${btn('choreReject:'+id+':'+x.proof,late?'Decline and close':'Send back','RotateCcw','secondary')}${btn('choreApprove:'+id+':'+x.proof,'Approve','Check')}</div>`:empty('Clock','Waiting for review','Your parent will check your photo.');
 }else if(isParent())action=`<p class="sub">Waiting for ${esc(p.name)} to ${x.photoRequired===false?'mark this chore done. No photo needed.':'send a photo.'}</p>${demo?btn('choreTry:'+x.kid,'Try as '+esc(p.name),'Smartphone','secondary'):''}`;
 else if(x.photoRequired===false)action=`<p class="sub">${x.state==='retry'?'Your parent sent this chore back. ':''}No photo needed. Finish before ${endText(x.cutoff)}, then mark this chore done.</p>${btn('choreComplete:'+id,'Mark done','Check')}`;
 else action=`<p class="sub">Send a photo before ${endText(x.cutoff)}. Keep people and private details out of the photo.</p>
  <div id="uploadPreview"></div><label class="btn secondary">${icon('Camera',19)} Take or choose a photo<input id="upload" type="file" accept="image/*" hidden></label>
  <button class="btn" data-do="choreSubmit:${id}" id="sendPhoto" disabled>${icon('Send',18)} Send to parent</button>`;
 sheet('choreTask:'+id+':'+x.state+':'+(x.proof||'')+':'+(x.photoRequired!==false),esc(x.title),`<div class="gap"><div class="row"><div class="profile">${avatar(p)}</div><div><b>${esc(p.name)}</b><small>${shortDate(x.due)} · ${endText(x.cutoff)} · ${x.n} of ${x.count}</small></div></div>${x.note?`<div class="hint warn">${esc(x.note)}</div>`:''}${childPrivacyLink()}${action}</div>`);
}
let cancelSelection=null;
function removalList(){
 const plan=family.chores?.plan,rows=activeChores();
 sheet('removeChore','Remove chore',`<div class="gap">
 ${rows.length?`<h3>Cancel one assignment</h3><p class="sub">The rest of the plan stays unchanged.</p>
 <div>${rows.map(x=>`<button class="line" data-do="choreCancelRow:${x.id}">${tile('Trash2','yellow')}<div class="text"><b>${taskTitle(x)}</b><small>${esc(kidFor(x.kid).name)} · ${shortDate(x.due)} · ${endText(x.cutoff)}</small></div></button>`).join('')}</div>`:''}
 ${plan?`<h3>Remove from plan</h3><p class="sub">Stop future repetitions. Existing assignments stay on the list.</p>
 <div>${plan.items.map(x=>`<button class="line" data-do="choreDrop:${x.id}:${plan.rev}">${tile('CalendarDays','mint')}<div class="text"><b>${esc(x.title)}</b><small>Day ${x.day} · ${x.kids.map(id=>esc(kidFor(id).name)).join(', ')}</small></div></button>`).join('')}</div>`:''}
 ${!rows.length&&!plan?'<p>No removable chores.</p>':''}</div>`);
}
async function choreAction(op,id,arg,button){
 switch(op){
   case 'choreHistory':return choreHistory();
   case 'choreRemoveList':return removalList();
   case 'choreCancelRow':{
      const x=activeChores().find(row=>row.id===id);
      if(!x)return removalList();
      cancelSelection={item:id,kid:x.kid,state:x.state,proof:x.proof};
      return confirmAction('Cancel this assignment?',`Cancel <b>${taskTitle(x)}</b> for ${esc(kidFor(x.kid).name)} on ${shortDate(x.due)}? ${x.state==='pending'?'This also removes the submitted photo.':''} Other assignments will stay on the list.`,'choreCancelYes:'+id,'Cancel chore');
   }
   case 'choreCancelYes':{
      if(cancelSelection?.item!==id)return removalList();
      await act({op:'choreCancel',...cancelSelection},cancelSelection.kid);
      cancelSelection=null;closeSheet();return notify('Chore canceled.');
   }
   case 'choreDrop':{
      const x=family.chores?.plan?.items.find(i=>i.id===id);
      if(!x)return removalList();
      return confirmAction('Remove from plan?',`Remove <b>${esc(x.title)}</b> from the plan for all assigned children? Current assignments stay on the list.`,'choreDropYes:'+id+':'+arg,'Remove chore');
   }
   case 'choreDropYes':await act({op:'choreRemovePlan',slot:id,rev:arg});closeSheet();return notify('Chore removed from plan.');
   case 'chorePlan':return chorePlanner();
  case 'choreAll':for(const pick of button.closest('.planItem').querySelectorAll('[name=recipient]'))pick.checked=true;return updatePlan();
  case 'choreAdd':$('#planItems').insertAdjacentHTML('beforeend',choreItem());updatePlan();return $('.planItem:last-child input[name=title]').focus();
  case 'choreRemove':button.closest('.planItem').remove();return updatePlan();
  case 'choreTask':return choreTask(id);
  case 'choreTry':if(demo){demoStore.id=id;demoStore.role='child';closeSheet();syncDemo()}return;
  case 'choreComplete':await act({op:'choreComplete',item:id});closeSheet();return notify('Chore marked done.');
   case 'choreApprove':case 'choreReject':case 'choreSubmit':{
    const row=allChores().find(x=>x.id===id);
    if(!row)throw Error('Reopen the chore list.');
    const send=op==='choreSubmit',approve=op==='choreApprove';
    await act(send?{op:'choreSubmit',item:id,photo:photoData}:{op:'choreReview',item:id,approve,proof:arg,note:$('[name=choreNote]').value},row.kid);
    photoData='';closeSheet();return notify(send?'Photo sent for review.':approve?'Chore approved.':Chores.expired(row,t)?'Chore closed.':'Another photo requested.');
   }
 }
}
