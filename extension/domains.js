'use strict';
const templates = {'502':'Bad gateway','503':'Service unavailable','504':'Gateway timeout'};
const gestures = {triple:'Triple-click UTC',five:'Click UTC five times',shift:'Shift + double-click UTC',alt:'Alt + click UTC'};
const sample = host=>({host,template:'502',gesture:'triple',password:true,limit:0});
const originFor = host=>'*://*.'+host+'/*';
function domain(input){
 const raw=input.trim();
 if(!raw||/[\s*\\@]/.test(raw))throw Error('Enter a hostname or website URL.');
 const u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);
 const h=u.hostname.replace(/\.$/,'');
 if(!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*$/.test(h)||h.length>253||u.port)throw Error('Use a domain like example.com without a port.');
 return h;
}
function normalize(rules){
 if(!Array.isArray(rules))throw Error('Invalid site list.');
 const seen=new Set();
 return rules.map(r=>{
  const host=domain(r.host);
  if(seen.has(host))throw Error('Duplicate domain: '+host);
  seen.add(host);
  if(!Object.hasOwn(templates,r.template)||!Object.hasOwn(gestures,r.gesture)||typeof r.password!=='boolean'||![0,5,15,30,60].includes(r.limit))throw Error('Invalid site options.');
  return {host,template:r.template,gesture:r.gesture,password:r.password,limit:r.limit};
 });
}
function ruleFor(rules,url){
 if(!/^https?:/.test(url||''))return;
 const host=new URL(url).hostname.replace(/\.$/,'');
 let match;
 for(const r of rules)if((host===r.host||host.endsWith('.'+r.host))&&(!match||r.host.length>match.host.length))match=r;
 return match;
}
function matchesGesture(kind,clicks,e){
 if(!e.isTrusted||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey!==(kind==='shift')||e.altKey!==(kind==='alt')){
  clicks.length=0;return false;
 }
 const [count,interval]={triple:[3,1400],five:[5,2200],shift:[2,900],alt:[1,0]}[kind];
 while(clicks.length && e.timeStamp-clicks[0]>interval)clicks.shift();
 clicks.push(e.timeStamp);
 if(clicks.length<count)return false;
 clicks.length=0;return true;
}
