'use strict';
const page=name=>browser.runtime.getURL(name+'.html');
const covers=Object.keys(templates).map(page);
const grants=new Map(),targets=new Map();
let config={rules:[],minutes:5},retry=0,failures=0,busy=false;
const ready=browser.storage.local.get('config').then(({config:old})=>{
 if(old){
  const legacy=old.sites??['web.whatsapp.com','web.telegram.org','instagram.com'];
  config={...old,rules:normalize(old.rules??legacy.map(host=>({...sample(host),password:!!old.hash})))};
 }
 browser.idle.setDetectionInterval(config.minutes*60);
});
const rule=url=>ruleFor(config.rules,url);
function revoke(id){
 clearTimeout(grants.get(id)?.timer);
 grants.delete(id);
}
function cover(id,url,r){
 revoke(id);
 const dest=page(r.template)+'#'+r.host;
 targets.set(id,{url,dest});
 return dest;
}
async function intercept({tabId:id,url}){
 await ready;
 const r=rule(url);
 if(id<0)return;
 if(!r){revoke(id);return}
 if(grants.get(id)?.host!==r.host)return {redirectUrl:cover(id,url,r)};
}
browser.webRequest.onBeforeRequest.addListener(intercept,{urls:['*://*/*'],types:['main_frame']},['blocking']);
async function go(id,url){
 try{await browser.tabs.update(id,{url,loadReplace:true});return true}
 catch{revoke(id);return 'Reopen this website to continue.'}
}
async function check(t){
 await ready;
 const r=rule(t.url);
 if(r && grants.get(t.id)?.host!==r.host)return go(t.id,cover(t.id,t.url,r));
 if(!r && t.status==='complete'){
  revoke(t.id);
  if(t.url && !covers.includes(t.url.split('#')[0])&&t.url!==page('unlock'))targets.delete(t.id);
 }
}
browser.tabs.onUpdated.addListener((id,change,t)=>{
 if(change.url||change.status==='complete')check(t);
});
browser.tabs.onRemoved.addListener(id=>{revoke(id);targets.delete(id)});
async function lock(){
 await ready;
 for(const id of grants.keys())revoke(id);
 const tabs=await browser.tabs.query({});
 await Promise.all(tabs.filter(t=>rule(t.url)).map(check));
}
browser.idle.onStateChanged.addListener(state=>{if(state!=='active'&&grants.size)lock()});
browser.runtime.onInstalled.addListener(({reason})=>{
 if(['install','update'].includes(reason))browser.runtime.openOptionsPage();
});
lock();
async function derive(password,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 return Array.from(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:new Uint8Array(salt)},key,256)));
}
async function verify(password){
 if(!config.hash)return true;
 if(Date.now()<retry)throw Error('Please wait a few seconds and try again.');
 const hash=await derive(password,config.salt);
 if(!hash.every((v,i)=>v===config.hash[i])){
  retry=Date.now()+Math.min(30000,500*2**(++failures));
  throw Error('Incorrect Mirage password.');
 }
 failures=retry=0;
 return true;
}
async function save(m){
 await verify(m.password);
 const rules=normalize(m.rules);
 if(!Number.isInteger(m.minutes)||m.minutes<1||m.minutes>120)throw Error('Choose 1 to 120 minutes.');
 const next={rules,minutes:m.minutes};
 if(m.next){
  if(m.next.length<10)throw Error('Use at least 10 characters.');
  next.salt=Array.from(crypto.getRandomValues(new Uint8Array(16)));
  next.hash=await derive(m.next,next.salt);
 }else if(config.hash&&!m.remove){
  next.hash=config.hash;next.salt=config.salt;
 }
 if(rules.some(r=>r.password)&&!next.hash)throw Error('Set a Mirage password or select gesture only for every site.');
 for(const r of rules)if(!await browser.permissions.contains({origins:[originFor(r.host)]}))throw Error('Grant Firefox access to '+r.host+' and save again.');
 await browser.storage.local.set({config:next});
 config=next;
 browser.idle.setDetectionInterval(next.minutes*60);
 await lock();
 const {origins=[]}=await browser.permissions.getAll();
 for(const pattern of origins){
  if(!rules.some(r=>originFor(r.host)===pattern)){
   // A parent permission can cover a narrower rule. Keep it until the narrower grant exists independently.
   const parent=pattern.match(/^\*:\/\/\*\.([^/]+)\/\*$/)?.[1];
   if(parent&&rules.some(r=>r.host.endsWith('.'+parent)))continue;
   await browser.permissions.remove({origins:[pattern]}).catch(()=>{});
  }
 }
 return true;
}
async function openTab(id,target,r){
 revoke(id);
 const grant={host:r.host};
 if(r.limit)grant.timer=setTimeout(async()=>{
  if(grants.get(id)!==grant)return;
  revoke(id);
  try{await check(await browser.tabs.get(id))}catch{/* tab closed */}
 },r.limit*60000);
 grants.set(id,grant);
 return go(id,target.url);
}
async function handle(m,sender){
 await ready;
 const source=sender.url?.split('#')[0],id=sender.tab?.id;
 const settings=source===page('settings');
 if(settings&&m.action==='info'){
  const missing=[];
  for(const r of config.rules){
   if(!await browser.permissions.contains({origins:[originFor(r.host)]}))missing.push(r.host);
  }
  return {rules:config.rules,hasPassword:!!config.hash,minutes:config.minutes,missing};
 }
 if((settings||source===page('popup'))&&m.action==='lock'){await lock();return true}
 if(covers.includes(source)&&m.action==='gesture'&&(sender.frameId??0)===0){
  const r=config.rules.find(r=>r.host===m.host);
  return r?{gesture:r.gesture}:null;
 }
 if(busy)return 'Please retry in a moment.';
 busy=true;
 try{
  if(settings&&m.action==='save')return await save(m);
  if(id==null||(sender.frameId??0)!==0)return;
  const screen=covers.includes(source);
  if(!screen&&source!==page('unlock'))return;
  let target=targets.get(id);
  if(screen){
   const host=sender.url.split('#')[1]||sender.tab.url?.split('#')[1]||m.host;
   if(!config.rules.some(r=>r.host===host))return 'Reopen the website to apply your current settings.';
   if(!target||rule(target.url)?.host!==host){
    target={url:'https://'+host+'/',dest:source+'#'+host};
    targets.set(id,target);
   }
  }
  const r=rule(target?.url);
  if(!r)return 'Reopen the website to continue.';
  if(screen&&m.action==='reveal'){
   if(r.password)return await go(id,page('unlock'));
  }else if(!screen&&m.action==='cancel')return await go(id,cover(id,target.url,r));
  else if(!screen&&m.action==='unlock'){
   await verify(m.password);
   if(targets.get(id)!==target)return 'Reopen this website.';
  }else return;
  return await openTab(id,target,r);
 }catch(err){return err.message}
 finally{busy=false}
}
browser.runtime.onMessage.addListener(handle);
