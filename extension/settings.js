'use strict';
const $=s=>document.querySelector(s),send=m=>browser.runtime.sendMessage(m);
let draft=[],selected,hasPassword=false,dirty=false;
const info=(msg,error=false)=>{
 $('#status').textContent=msg;
 $('#status').classList.toggle('error',error);
};
function change(){dirty=true;info('Unsaved changes')}
function button(container,label,onclick){
 const b=document.createElement('button');
 b.type='button';b.textContent=label;b.onclick=onclick;
 $(container).append(b);return b;
}
function render(){
 $('#count').textContent=draft.length;
 $('#list').replaceChildren();
 for(const r of draft){
  const b=button('#list',r.host,()=>{selected=r;render()});
  b.setAttribute('aria-pressed',String(selected===r));
  const note=document.createElement('small');
  note.textContent=r.template+' · '+(r.password?'Password':'Gesture only')+(r.limit?' · '+r.limit+' min':'');
  b.append(note);
 }
 $('.chips').replaceChildren();
 for(const [title,host] of [['WhatsApp','web.whatsapp.com'],['Telegram','web.telegram.org'],['Instagram','instagram.com']]){
  if(!draft.some(r=>r.host===host))button('.chips',title,()=>add(host));
 }
 $('#suggestions').hidden=!$('.chips').childElementCount;
 $('#empty').hidden=!!selected;$('#editor').hidden=!selected;
 if(selected){
  $('#selected').textContent=selected.host;
  for(const b of $('.previews').children)b.setAttribute('aria-pressed',String(b.value===selected.template));
  $('#gesture').value=selected.gesture;
  $('#access').value=selected.password?'password':'free';
  $('#limit').value=selected.limit;
  $('#hint').textContent=gestures[selected.gesture]+' beside the timestamp'+({triple:' within 1.4 seconds',five:' within 2.2 seconds',shift:' within 0.9 seconds',alt:''}[selected.gesture])+'. '+(selected.password?'Then enter your Mirage password.':'Anyone who knows this gesture can open the site.');
 }
 const required=draft.some(r=>r.password);
 if(required)$('#removePassword').checked=false;
 $('#clear').hidden=!hasPassword||required;
 $('#current').hidden=!hasPassword;
 $('#password').required=hasPassword;
 $('#newfields').hidden=$('#removePassword').checked;
 $('#next').disabled=$('#repeat').disabled=$('#newfields').hidden;
 $('#next').required=required&&!hasPassword;
 $('#authnote').textContent=hasPassword?'Your password protects settings. Leave both new fields blank to keep it.':required?'Create one Mirage password for settings and all password-protected sites.':'Optional: set a password to prevent changes to these settings.';
}
function add(raw){
 try{
  const host=domain(raw);
  if(draft.some(r=>r.host===host))throw Error('That website is already in the list.');
  selected=sample(host);draft.push(selected);
  $('#domain').value='';change();render();
 }catch(err){info(err.message,true)}
}
for(const [key,label] of Object.entries(templates)){
 const b=button('.previews',label,()=>{selected.template=key;change();render()});
 const strong=document.createElement('strong');strong.textContent=key;b.prepend(strong);b.value=key;
}
for(const [key,label] of Object.entries(gestures))$('#gesture').add(new Option(label,key));
$('#add').onsubmit=e=>{e.preventDefault();add($('#domain').value)};
$('#remove').onclick=()=>{draft=draft.filter(r=>r!==selected);selected=draft[0];change();render()};
$('#editor').onchange=()=>{
 selected.gesture=$('#gesture').value;selected.password=$('#access').value==='password';
 selected.limit=Number($('#limit').value);change();render();
};
$('#security').oninput=change;
$('#removePassword').onchange=render;
$('#preview').onclick=()=>browser.tabs.create({url:browser.runtime.getURL(selected.template+'.html')+'?preview='+selected.gesture+'#'+selected.host});
$('#lock').onclick=async()=>{await send({action:'lock'});info('Locked all saved sites.'+(dirty?' You still have unsaved changes.':''))};
async function init(){
 const data=await send({action:'info'});
 $('#warning').hidden=!data.missing?.length;
 if(data.missing?.length)$('#warning').textContent='Access missing for '+data.missing.join(', ')+'. Save and grant access to restore protection.';
 $('#security').reset();$('#domain').value='';
 draft=data.rules;selected=draft.find(r=>r.host===selected?.host)||draft[0];
 hasPassword=data.hasPassword;
 const minutes=$('#minutes');
 if(!Array.from(minutes.options).some(o=>Number(o.value)===data.minutes))minutes.add(new Option(data.minutes+' minutes',String(data.minutes)));
 minutes.value=data.minutes;
 dirty=false;render();$('#save').disabled=false;
}
$('#undo').onclick=async()=>{await init();info('Changes discarded.')};
$('#security').onsubmit=async e=>{
 e.preventDefault();
 const remove=$('#removePassword').checked,next=remove?'':$('#next').value;
 if($('#domain').value.trim())return info('Click Add or clear the website field.',true);
 if(!remove&&next!==$('#repeat').value)return info('New passwords do not match.',true);
 const m={action:'save',password:$('#password').value,remove,next,rules:normalize(draft),minutes:Number($('#minutes').value)};
 $('#save').disabled=true;
 try{
  const origins=m.rules.map(r=>originFor(r.host));
  if(origins.length&&!await browser.permissions.request({origins}))throw Error('Site access declined. Nothing saved.');
  const result=await send(m);
  if(result!==true)throw Error(result||'Could not save.');
  await init();info('Saved and locked. Reopen removed sites in a new tab.');
 }catch(err){info(err.message,true)}
 finally{$('#password').value='';$('#save').disabled=false}
};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
init().catch(e=>info(e.message,true));
