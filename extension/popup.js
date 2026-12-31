document.querySelector('#options').onclick=()=>{browser.runtime.openOptionsPage();window.close()};
document.querySelector('#lock').onclick=async e=>{
 const b=e.target;b.disabled=true;
 await browser.runtime.sendMessage({action:'lock'});
 b.textContent='Sites locked';
};
