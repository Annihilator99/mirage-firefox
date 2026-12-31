'use strict';
(async()=>{
 if(window!==top)return;
 const host=location.hash.slice(1);
 if(/^[a-z0-9.-]{1,253}$/i.test(host))document.querySelector('#host').textContent=host;
 const stamp=document.querySelector('time');
 stamp.dateTime=new Date().toISOString();
 stamp.textContent=stamp.dateTime.slice(0,19).replace('T',' ');
 document.querySelector('code').textContent=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('');
 document.querySelector('a').onclick=e=>{e.preventDefault();location.reload()};
 const demo=new URLSearchParams(location.search).get('preview');
 const preview=Object.hasOwn(gestures,demo);
 function notice(text){
  let n=document.querySelector('#notice');
  if(!n){n=document.createElement('div');n.id='notice';n.setAttribute('role','status');document.body.prepend(n)}
  n.textContent=text;
 }
 if(preview)notice('Mirage preview · '+gestures[demo]+' to test');
 const response=preview?{gesture:demo}:await browser.runtime.sendMessage({action:'gesture',host});
 if(!response?.gesture){notice('Reopen the website to use your current settings.');return}
 const clicks=[];
 document.addEventListener('click',async e=>{
  if(e.target!==document.querySelector('#footer')){clicks.length=0;return}
  if(matchesGesture(response.gesture,clicks,e)){
   if(preview){notice('Gesture recognised. Close this preview to return to settings.');return}
   const result=await browser.runtime.sendMessage({action:'reveal',host});
   if(typeof result==='string')notice(result);
  }
 });
})();
