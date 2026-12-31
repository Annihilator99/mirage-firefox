const cancel=()=>browser.runtime.sendMessage({action:'cancel'});
document.querySelector('.soft').onclick=cancel;
document.onkeydown=e=>{if(e.key==='Escape')cancel()};
document.querySelector('form').onsubmit=async e=>{
 e.preventDefault();
 const input=document.querySelector('input'),btn=document.querySelector('button');
 btn.disabled=true;
 try{
  const result=await browser.runtime.sendMessage({action:'unlock',password:input.value});
  if(result!==true)document.querySelector('[role=alert]').textContent=result||'Reopen the website.';
 }finally{input.value='';input.focus();btn.disabled=false}
};
