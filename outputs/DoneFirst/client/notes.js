const unseen=person=>(person?.notes||[]).filter(n=>!n.read);
const raisedNotes=new Set();
function notesButton(){
 const count=isParent()?0:unseen(k).length;
 return `<button type="button" class="notesShortcut" data-do="notes" aria-label="Notes">${icon('Pencil',15)}Notes${count?`<span>${count}</span>`:''}</button>`;
}
function noteCards(notes,parent){
 return notes.map(n=>`<article class="messageCard ${n.read?'seen':''}" data-message="${n.id}">
 <div class="spread"><small>${n.date===t.date?'Today':esc(n.date)} · ${formatTime(n.time)}</small>${parent?pill(n.read?'Read':'Sent',n.read?'Check':'Clock',n.read?'green':''):n.read?'':pill('New','','gold')}</div>
 <p>${esc(n.text)}</p></article>`).join('')||empty('Pencil','No notes yet',parent?'Notes you send will appear here.':'Your parent’s notes will appear here.');
}
function notesPage(person=k.id){
 if(!isParent()){
   const notes=k.notes||[];
   return sheet('notes','Notes',`<div class="gap"><div class="row">${avatar(k)}<h3>Notes for ${esc(k.name)}</h3></div>
   ${unseen(k).length?btn('gotNotes','Mark as read','Check'):''}${noteCards(notes,false)}</div>`);
 }
 const dest=kidFor(person)||k;
 sheet('notes','Notes',`<div class="gap">${form('noteForm',`
 ${select('recipient','To',family.kids.map(child=>[child.id,esc(child.name)]),dest.id)}
 <label>Write a note<textarea required maxlength="750" name="message" rows="4" placeholder="What would you like them to know?"></textarea></label>
 <p class="sub">Your note will pop up when your child opens DoneFirst. They can find it again under Notes.</p>
 ${submit('Send note','Send')}`)}
 <h3>Sent notes</h3><div class="gap" id="noteHistory">${noteCards(dest.notes||[],true)}</div></div>`);
}
function popNotes(){
 if(document.hidden||!who||isParent()||!k||modal.open||!root.querySelector('.notesShortcut'))return;
 const notes=unseen(k).filter(n=>!raisedNotes.has(n.id));
 if(!notes.length)return;
 notes.forEach(n=>raisedNotes.add(n.id));
 sheet('newNotes',notes.length===1?'A note from your parent':'New notes from your parent',`<div class="gap">
 <div class="row">${avatar(k)}<h3>For ${esc(k.name)}</h3></div>
 ${noteCards(notes,false)}${btn('gotNotes','Got it','Check')}<p class="sub">You can read your notes again anytime.</p></div>`);
}
async function acknowledgeNotes(){
 const ids=$$('#sheet [data-message]').map(el=>el.dataset.message);
 await act({op:'readNotes',ids});
 closeSheet();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)raisedNotes.clear()});
modal.addEventListener('close',()=>{if(!modal.open)popNotes()});
function portraitControls(p){
 return `<section class="portraitEditor" id="portraitEditor"><div class="portraitImage">${avatar(p)}</div>
 <div class="tight flex"><h3>${esc(p.name)}</h3><small>${demo?'Sample family':esc(email)}</small>
 <div class="row wrapline"><label class="link uploadLabel" tabindex="0" role="button">${icon('Camera',17)}${p.portrait?'Change photo':'Add photo'}<input id="portraitFile" type="file" accept="image/*" hidden></label>
 ${p.portrait?link('removePortrait','Remove photo','Trash2'):''}</div></div></section>`;
}
function updatePortrait(){
 const area=$('#portraitEditor');
 if(area)area.outerHTML=portraitControls(k);
}
document.addEventListener('keydown',e=>{
 if(e.target.matches?.('.uploadLabel')&&['Enter',' '].includes(e.key)){e.preventDefault();$('#portraitFile')?.click()}
});
async function savePortrait(input){
 const file=input.files[0],person=k.id;
 if(!file||!isParent())return;
 const img=new Image(),src=URL.createObjectURL(file);
 try{
   img.src=src;await img.decode();
   const size=Math.min(img.naturalWidth,img.naturalHeight);
   Core.need(size>0,'This image could not be opened.');
   const canvas=document.createElement('canvas');
   canvas.width=canvas.height=Math.min(256,size);
   const g=canvas.getContext('2d');
   g.fillStyle='#e1f2eb';g.fillRect(0,0,canvas.width,canvas.height);
   g.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,canvas.width,canvas.height);
   if(!input.isConnected||k.id!==person)return;
   await act({op:'portrait',photo:canvas.toDataURL('image/jpeg',.8)},person);
   updatePortrait();notify('Profile photo saved.');
 }catch(err){notify(err.name==='EncodingError'?'Try a JPEG or PNG image.':err.message)}
 finally{URL.revokeObjectURL(src);input.value=''}
}
