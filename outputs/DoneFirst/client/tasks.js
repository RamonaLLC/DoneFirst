let session,photoData='';
function task(rid,i,round){
  const r=k.rules.find(r=>r.id===rid),x=v.tasks.find(x=>x.rid===rid&&x.i===i&&x.round===round);
  if(!x)throw Error('Task no longer active.');
  if(x.state==='pending'&&isParent())return review(x.id);
  if(isParent()&&x.state==='done'&&x.completionId)return reviewCompletion(k,x.completionId);
  const quiz=i===-1;
  photoData='';
  sheet('task',esc(x.title),`<div class="gap">
  <div class="hint">${x.early?'Finish early to keep access to':'Unlocks'} ${esc(appNames(r))} when all required tasks are done.</div>
  ${childPrivacyLink()}
  ${quiz?`<div class="row">${tile('GraduationCap','violet')}<div><b>Level ${Core.levelOf(r.quiz)}/10 · ${r.quiz.count} questions</b><small>Get at least ${Math.ceil(r.quiz.count*r.quiz.pass/100)} correct to pass (${r.quiz.pass}%).</small></div></div>`:''}
  ${x.state==='done'?empty('CircleCheck','Completed',quiz?'Score '+x.score+' out of '+r.quiz.count:x.photoRequired?'A parent approved this chore.':'Marked done without a photo.'):x.state==='pending'?empty('Clock3','Sent for review','The linked apps stay blocked until your parent approves the photo.'):`
  ${x.state==='retry'&&!isParent()&&!x.photoRequired?'<p class="hint warn">Your parent sent this chore back. Finish it before marking it done again.</p>':''}
  ${x.note?`<p class="hint warn">Note from parent · ${esc(x.note)}</p>`:''}
  ${isParent()?`<p>${quiz?'Waiting for a passing score.':x.photoRequired?'Waiting for a photo from '+esc(k.name)+'.':esc(k.name)+' can mark this chore done without a photo.'}</p>${btn('edit:'+rid,'Edit rule','Pencil','secondary')}${demo?btn('switch','Try child view','Smartphone'):''}`:
    quiz?btn('start:'+rid+':'+x.round,'Start test','ArrowRight'):!x.photoRequired?`<p>No photo needed. Mark this chore done when you finish.</p>${btn('complete:'+rid+':'+i+':'+x.round,'Mark done','Check')}`:`<p>Finish the chore, then send a photo without people or personal details. The linked apps stay blocked until your parent approves it.</p>
    <div id="uploadPreview"></div><label class="btn secondary">${icon('Camera',19)} Take or choose a photo<input id="upload" type="file" accept="image/*" hidden></label>
    <button class="btn" data-do="submit:${rid}:${i}:${x.round}" id="sendPhoto" disabled>${icon('Send',18)} Send to parent</button>`}`}</div>`);
}
function reviewCompletion(person,id){
  const found=isParent()&&Core.findCompletion(family,person,id);
  if(!found)return notify('This completion has changed or the day has ended.');
  const {item,rule,i,proof}=found;
  const late=!!item&&Chores.expired(item,t);
  const title=item?taskTitle(item):esc(rule.chores[i]);
  const stamp=item?shortDate(item.due)+' · '+formatTime(item.completed.slice(-5)):'Today · '+formatTime(proof.at);
  const impact=item
    ?late?'The deadline has passed. Marking this chore missed removes it from completed chores.':'Sending it back reopens this chore until '+endText(item.cutoff)+'. It has no linked apps.'
    :rule.paused?'The rule is paused. The chore will be due when you resume the rule today.'
    :person.daily.skip?'A day pass is active. End the pass to restore app limits today.'
    :'Sending it back blocks '+esc(appNames(rule,person))+' again until the required tasks are done.';
  sheet('completion:'+person.id+':'+id+':'+late,'Review chore',`<div class="gap">
    <div class="row">${avatar(person)}<div class="break"><h2>${title}</h2><small>${esc(person.name)} · ${stamp}</small></div></div>
    <div class="tight"><div>${pill('Done without a photo','CircleCheck','green')}</div>
      <small>${item?'Chores':'App Access · '+esc(rule.name)}</small></div>
    <p class="hint warn break">${impact}</p>
    ${form('returnForm',`<input type="hidden" name="person" value="${person.id}"><input type="hidden" name="completionId" value="${id}">
      ${late?'<input type="hidden" name="late" value="yes">':input('Note for '+esc(person.name)+' (optional)','note','What still needs to be done?',120)}
      <div class="pair">${btn('close','Keep done','','secondary')}${submit(late?'Mark missed':'Send back','RotateCcw',late?'danger':'')}</div>`)}
    </div>`);
}
async function loadPhoto(file){
  if(!file)return;
  $('#sendPhoto').disabled=true;photoData='';
  const image=new Image(),url=URL.createObjectURL(file);
  try{
    image.src=url;await image.decode();
    let scale=Math.min(1,900/Math.max(image.naturalWidth,image.naturalHeight)),data;
    do{
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      data=canvas.toDataURL('image/jpeg',.77);scale*=.8;
    }while(data.length>=490000);
    if($('#upload')?.files[0]!==file)return;
    photoData=data;$('#uploadPreview').innerHTML=photo(data);$('#sendPhoto').disabled=false;
  }catch{notify('Could not open that photo. Try a JPEG or PNG.')}finally{URL.revokeObjectURL(url)}
}
function question(){
 const {questions,index,answers}=session,q=questions[index];
 sheet('quiz',esc(q.subject)+' test',`<div class="gap">
 <div class="spread"><span class="sub">Question ${index+1} of ${questions.length}</span>${pill('Pass at '+session.pass+'%','Target','green')}</div>
 <h2 class="question">${esc(q.prompt)}</h2>
 ${q.tip?`<div class="hint tip"><b>${icon('Lightbulb',17)} Tip</b> ${esc(q.tip)}</div>`:''}
 ${childPrivacyLink()}
 <div class="answers">${q.options.map((opt,i)=>`<button class="choice ${answers[index]===i?'on':''}" data-do="answer:${i}"><strong>${'ABCD'[i]}</strong>${esc(opt)}</button>`).join('')}</div>
 <div class="spread">${index?btn('prev','Back','ChevronLeft','secondary'):'<span></span>'}<button class="btn" data-do="next" ${answers[index]===undefined?'disabled':''}>${index===questions.length-1?'Check score':'Next'}${icon('ArrowRight',17)}</button></div></div>`);
}
async function nextQuestion(){
 if(session.index<session.questions.length-1){session.index++;return question()}
 const {passed,score,total}=await act({op:'grade',attempt:session.id,rid:session.rid,round:session.round,answers:session.answers});
 sheet('score','Test result',empty(passed?'Trophy':'BookOpen',passed?'You passed!':'Give it another try',`${score} of ${total} correct. ${passed?'This test is complete.':'You need '+Math.ceil(session.pass*total/100)+' correct to pass.'}`,passed?btn('close','See my day','Check'):btn('start:'+session.rid+':'+session.round,'Try again','RotateCcw')));
}
