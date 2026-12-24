function clearSession(){
 delete window.daykeyPendingNotice;
 ++seq;who=null;bridgeReady=false;page='menu';revision=0;email='';kidId='';devices=[];
 family=null;k=null;v=null;t=null;pending=[];session=null;photoData='';lastAlert='';shown.clear();raisedNotes.clear();
 closeSheet();$('.toast')?.remove();$('#offline').hidden=true;offline=false;
 if(native())nativeCall('signout');
 login();
}
function accountSheet(op,childId=''){
 const erase=op==='erase'||op==='eraseChild',child=op==='eraseChild';
 sheet('account',child?'Delete child profile':erase?'Delete family account':'Recovery code',form('accountForm',`
 <input type="hidden" name="manage" value="${op}"><input type="hidden" name="childId" value="${esc(childId)}">
 <div class="hint ${erase?'warn':''}">${child?'This removes the chosen child’s account profile, device sessions, photos, notes, rules, chores and consent record. Other children and the parent account stay intact. Unlink their managed devices online first.':erase?'This permanently removes the parent account, all children, photos, notes, sessions, access rules and chores from this service. Unlink managed devices while online before deleting.':'Keep your code in a safe place. It works once and replaces any earlier code. A reset signs out all parent sessions and keeps child devices linked.'}</div>
 ${input('Parent password','password','Your current password',160,'','type="password" required autocomplete="current-password"')}
 ${erase?input('Type DELETE to confirm','confirm','DELETE',6,'','required pattern="DELETE"'):''}
 ${submit(child?'Delete child profile':erase?'Delete family permanently':'Generate recovery code',erase?'Trash2':'ShieldCheck',erase?'danger':'')}`));
}
function recoverForm(){
 sheet('recovery','Reset parent password',form('recoverForm',`
 <p class="sub">Use the code you previously saved from Family settings. This signs out all parent sessions.</p>
 ${input('Parent email','email','you@example.com',200,'','required type="email" autocomplete="username"')}
 ${input('Recovery code','code','One-time code',64,'','required type="password" autocomplete="off"')}
 ${input('New password','password','At least 10 characters',160,'','required minlength="10" type="password" autocomplete="new-password"')}
 ${submit('Reset password','Check')}`));
}
async function accountSubmit(data){
 const result=await api('verify',{...data,email});
 if(result.deleted){clearSession();notify(result.providerDeletionQueued?'Family data deleted from DoneFirst; provider erasure requested.':'The family account was deleted.');return}
 if(result.childDeleted){closeSheet();kidId='';page='menu';await refresh(true);notify(result.providerDeletionQueued?'Child profile removed; provider erasure requested.':'The child profile and associated data were deleted.');return}
 sheet('recoveryCode','Save this recovery code',`<div class="gap"><p>This code is shown once. Store it privately. Do not share it with anyone.</p><code class="break inset">${esc(result.code)}</code>${btn('close','Done','Check')}</div>`);
}
