let session,photoData='';
function task(rid,i){
  const r=k.rules.find(r=>r.id===rid),x=v.tasks.find(x=>x.rid===rid&&x.i===i);
  if(!x)throw Error('Task no longer active.');
  if(x.state==='pending'&&isParent())return review(x.id);
  const quiz=i===-1;
  photoData='';
  sheet('task',esc(x.title),`<div class="gap">
  <div class="hint">${x.early?'Finish early to keep access to':'Unlocks'} ${esc(appNames(r))} when all required tasks are done.</div>
  ${quiz?`<div class="row">${tile('GraduationCap','violet')}<div><b>Level ${Core.levelOf(r.quiz)}/10 · ${r.quiz.count} questions</b><small>Get at least ${Math.ceil(r.quiz.count*r.quiz.pass/100)} correct to pass (${r.quiz.pass}%).</small></div></div>`:''}
  ${x.state==='done'?empty('CircleCheck','Completed',quiz?'Score '+x.score+' out of '+r.quiz.count:x.photoRequired?'A parent approved this chore.':'Marked done without a photo.'):x.state==='pending'?empty('Clock3','Sent for review','Your parent will check your photo.'):`
  ${x.note?`<p class="hint warn">Note from parent · ${esc(x.note)}</p>`:''}
  ${isParent()?`<p>${quiz?'Waiting for a passing score.':x.photoRequired?'Waiting for a photo from '+esc(k.name)+'.':esc(k.name)+' can mark this chore done without a photo.'}</p>${btn('edit:'+rid,'Edit rule','Pencil','secondary')}${demo?btn('switch','Try child view','Smartphone'):''}`:
    quiz?btn('start:'+rid,'Start test','ArrowRight'):!x.photoRequired?`<p>No photo needed. Mark this chore done when you finish.</p>${btn('complete:'+rid+':'+i,'Mark done','Check')}`:`<p>Finish the chore, then add a photo of your work. Keep people and personal details out of the picture.</p>
    <div id="uploadPreview"></div><label class="btn secondary">${icon('Camera',19)} Take or choose a photo<input id="upload" type="file" accept="image/*" hidden></label>
    <button class="btn" data-do="submit:${rid}:${i}" id="sendPhoto" disabled>${icon('Send',18)} Send to parent</button>`}`}</div>`);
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
 <div class="answers">${q.options.map((opt,i)=>`<button class="choice ${answers[index]===i?'on':''}" data-do="answer:${i}"><strong>${'ABCD'[i]}</strong>${esc(opt)}</button>`).join('')}</div>
 <div class="spread">${index?btn('prev','Back','ChevronLeft','secondary'):'<span></span>'}<button class="btn" data-do="next" ${answers[index]===undefined?'disabled':''}>${index===questions.length-1?'Check score':'Next'}${icon('ArrowRight',17)}</button></div></div>`);
}
async function nextQuestion(){
 if(session.index<session.questions.length-1){session.index++;return question()}
 const {passed,score,total}=await act({op:'grade',attempt:session.id,rid:session.rid,answers:session.answers});
 sheet('score','Test result',empty(passed?'Trophy':'BookOpen',passed?'You passed!':'Give it another try',`${score} of ${total} correct. ${passed?'Your test is complete for today.':'You need '+Math.ceil(session.pass*total/100)+' correct to pass.'}`,passed?btn('close','See my day','Check'):btn('start:'+session.rid,'Try again','RotateCcw')));
}
