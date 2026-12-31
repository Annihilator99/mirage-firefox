const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'../extension',f),'utf8');
function fixture(old){
 const handlers={},tabs=new Map(),allowed=new Set(),timers=new Map();
 let saved=old,now=10000;
 const page=n=>'moz-extension://fixture/'+n+'.html';
 const event=name=>({addListener(fn){handlers[name]=fn}});
 const browser={
  runtime:{getURL:name=>'moz-extension://fixture/'+name,onInstalled:event('install'),onMessage:event('message')},
  idle:{setDetectionInterval(){},onStateChanged:event('idle')},
  webRequest:{onBeforeRequest:event('request')},
  tabs:{onUpdated:event('updated'),onRemoved:event('removed'),query:async()=>[...tabs.values()],
   get:async id=>tabs.get(id),update:async(id,opts)=>Object.assign(tabs.get(id),opts)},
  permissions:{contains:async o=>allowed.has(o.origins[0]),getAll:async()=>({origins:[...allowed]}),remove:async o=>allowed.delete(o.origins[0])},
  storage:{local:{get:async()=>({config:saved}),set:async o=>{saved=o.config}}}
 };
 const ctx=vm.createContext({browser,crypto:globalThis.crypto,TextEncoder,URL,Date:{now:()=>now},
  setTimeout:(fn,ms)=>{timers.set(fn,ms);return fn},clearTimeout:fn=>timers.delete(fn)});
 vm.runInContext(src('domains.js')+'\n'+src('background.js'),ctx);
 const settings=m=>handlers.message(m,{url:page('settings')});
 const save=(rules,opts={})=>settings({action:'save',rules,minutes:5,...opts});
 async function visit(id,url){
  const result=await handlers.request({tabId:id,url});
  tabs.set(id,{id,url:result?.redirectUrl||url,status:'complete'});
  return tabs.get(id).url;
 }
 const msg=(id,action,extra={})=>handlers.message({action,...extra},{url:tabs.get(id).url,tab:tabs.get(id),frameId:0});
 return {handlers,tabs,allowed,timers,page,settings,save,visit,msg,ctx,stored:()=>saved,tick:()=>{now+=35000}};
}
const host='example.com',url='https://news.example.com/a?b=1';
const rule={host,template:'502',gesture:'triple',limit:0,password:false};
const password='A temporary test passphrase';
const allow=f=>f.allowed.add('*://*.example.com/*');
test('No blanket site or tabs access. All packaged scripts parse',()=>{
 const m=JSON.parse(src('manifest.json'));
 assert(!m.permissions.some(p=>p==='tabs'||p.includes('://')));
 for(const name of fs.readdirSync(path.join(__dirname,'../extension'))){
  if(name.endsWith('.js'))new vm.Script(src(name));
  if(name.endsWith('.html'))for(const [,file] of src(name).matchAll(/(?:src|href)="([^"]+)"/g))assert(src(file));
 }
});
test('No activation before save or without host permission',async()=>{
 const f=fixture();assert.equal(await f.visit(1,url),url);
 assert.match(await f.save([rule]),/Grant/);
 allow(f);assert.equal(await f.save([rule]),true);
 assert.equal(f.tabs.get(1).url,f.page('502')+'#example.com');
 assert.equal(await f.visit(2,'https://fakeexample.com/'),'https://fakeexample.com/');
 assert.match(await f.save([rule,rule]),/Duplicate/);
 assert.equal(await f.save([]),true);assert.equal(f.allowed.size,0);
});
test('Gesture-only restores the path in one tab and respects expiry',async()=>{
 const f=fixture();allow(f);await f.save([{...rule,limit:15}]);
 await f.visit(1,url);await f.msg(1,'reveal');assert.equal(f.tabs.get(1).url,url);
 assert.equal(await f.visit(1,url),url);assert.notEqual(await f.visit(2,url),url);
 const [[expire,delay]]=f.timers;assert.equal(delay,900000);await expire();
 assert.notEqual(f.tabs.get(1).url,url);
 await f.msg(1,'reveal');f.handlers.removed(1);assert.notEqual(await f.visit(1,url),url);
});
test('Specific host wins. Settings and password unlock verify the same local password',async()=>{
 const f=fixture();allow(f);f.allowed.add('*://*.news.example.com/*');
 const rules=[rule,{...rule,host:'news.example.com',password:true,template:'504'}];
 assert.match(await f.save(rules),/password/);
 assert.equal(await f.save(rules,{next:password}),true);
 assert(!JSON.stringify(f.stored()).includes(password));
 assert.equal(await f.visit(1,url),f.page('504')+'#news.example.com');
 await f.msg(1,'reveal');assert.equal(f.tabs.get(1).url,f.page('unlock'));
 assert.match(await f.msg(1,'unlock',{password:'wrong'}),/Incorrect/);
 assert.match(await f.msg(1,'unlock',{password}),/wait/);f.tick();
 assert.equal(await f.msg(1,'unlock',{password}),true);assert.equal(f.tabs.get(1).url,url);
 f.handlers.idle('idle');await new Promise(r=>setImmediate(r));assert.notEqual(f.tabs.get(1).url,url);
 assert.match(await f.save([],{password:'wrong'}),/Incorrect/);f.tick();
 assert.equal(await f.save([rule],{password,remove:true}),true);assert(!f.stored().hash);
});
test('Migrates old rules and flags missing host grants',async()=>{
 const f=fixture({minutes:5,sites:[host]});
 const data=await f.settings({action:'info'});
 assert.equal(data.rules[0].host,host);assert.equal(data.missing[0],host);
});
test('All gestures reject untrusted or slow input',()=>{
 const {matchesGesture}=fixture().ctx;
 for(const [kind,count] of Object.entries({triple:3,five:5,shift:2,alt:1})){
  const taps=[],e={button:0,shiftKey:kind==='shift',altKey:kind==='alt',timeStamp:0};
  assert(!matchesGesture(kind,taps,e));e.isTrusted=true;
  for(let i=0;i<count-1;i++)assert(!matchesGesture(kind,taps,e));
  e.timeStamp=4000;
  for(let i=0;i<count;i++)assert.equal(matchesGesture(kind,taps,e),i===count-1);
 }
});
