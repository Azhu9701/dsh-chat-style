import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../client.suite.js',import.meta.url),'utf8');
function system(){
  let api;
  const window={__ModuleLoader__:{load:module=>{api=module.factory(()=>({}));}}};
  const current={plain:false,context:true,switcher:true,rtk:{compress:true,rewrite:true},probe:'ok',health:'ok',writes:[],reads:[],bundles:[],plugins:[],outcome:'applied'};
  const fetch=async(url,init)=>{
    assert.equal(init.mode,'same-origin');assert.equal(init.credentials,'same-origin');
    if(url==='/api/rtk-workbench/status')return Response.json({ok:true,probe:{state:current.probe},pipeline:{health:current.health},switches:current.rtk});
    if(url==='/api/dsh-chat-style/context'){
      if(init.method==='POST'){current.writes.push('context');current.context=JSON.parse(init.body).enabled;}
      return Response.json({enabled:current.context,external:!!current.external});
    }
    assert.equal(url,'/api/dsh-chat-style/defaults');
    if(init.method==='POST'){
      current.writes.push('default');if(!current.refuse)current.plain=JSON.parse(init.body).plain;
    }
    return Response.json({plain:current.plain});
  };
  runInNewContext(source,{window,fetch,AbortSignal,crypto,queueMicrotask});
  const ok=value=>({ok:true,value});
  function add(name,enabled=true){
    const entryId='include:'+name;
    current.bundles=current.bundles.filter(x=>x.name!==name);
    current.plugins=current.plugins.filter(x=>x.moduleName!==name);
    current.bundles.push({name,enabled,installed:true,availability:'profile',rows:[{entryId,moduleName:name}]});
    if(enabled)current.plugins.push({entryId,moduleName:name,enabled:true,fiberPhase:'active'});
  }
  const pm={
    async listBundles(options){assert.deepEqual(Object.keys(options),[]);current.reads.push('bundles');return ok(current.bundles);},
    async listPlugins(){current.reads.push('rows');return ok(current.plugins);},
    async setBundleEnabled(name,enabled){current.writes.push(name);if(current.outcome==='applied')add(name,enabled);return ok({application:current.outcome});},
    async inspect(spec){current.checked=spec;const index=spec.lastIndexOf('@');return ok(current.inspect??{status:'accepted',kind:'registry',bundle:true,name:spec.slice(0,index),version:spec.slice(index+1),registry:null});},
    async installBundle(spec,options){
      current.install=options;const {name,version}=options.expected;
      const result=await pm.setBundleEnabled(name,options.enabled);
      if(current.outcome==='applied')current.bundles.at(-1).version=version;
      return ok({...result.value,bundle:name,version});
    },
  };
  const revokes=new Map(),events=new Map();
  const ctx={inject:(_,attach)=>attach(ctx),remote:{pluginManager:pm,$on:(key,fn)=>{events.set(key,fn);return ()=>events.delete(key);}},
    remoteAccess:{whenAccess(name,fn){const release=fn();if(!revokes.has(name))revokes.set(name,release);}},effect(){},on(){}};
  const suite=api.create(ctx,{active:()=>current.switcher,external:()=>!!current.externalSwitcher,ready:()=>current.switcher&&!current.mountError,subscribe:()=>()=>{},
    set:value=>{current.writes.push('switcher');current.switcher=value;return true;}});suite.mount();
  const chat={sessionId:'test',execute:async(id,line)=>{assert.equal(id,'test');current.writes.push(line);current.rtk[line.split(' ').at(-1)]=true;return ok({result:{kind:'success'}});}};
  return {suite,current,add,pm,chat,revokes,events,catalog:api.catalog};
}
test('uses the actual DSH client argument shape and reuses installed modules',async()=>{
  const {suite,current,add,catalog,chat}=system();
  for(const d of catalog)add(d.name,d.auto);
  const [first,second]=await Promise.all([suite.refresh(),suite.refresh()]);
  assert.equal(first.known,true);assert.equal(second.items.length,9);assert.equal(current.reads.length,2);
  assert.equal(suite.complete(first),false);
  assert.deepEqual([...await suite.enableAll(chat)],[]);
  assert.deepEqual(current.writes,['default']);assert.equal(suite.complete(suite.get()),true);
  await suite.enableAll(chat);assert.deepEqual(current.writes,['default']);
});
test('one click starts only missing execution owners, repairs disabled RTK switches and verifies state',async()=>{
  const {suite,current,add,catalog,chat}=system();
  current.context=false;
  for(const x of catalog)add(x.name,x.key==='switcher');
  current.rtk.compress=false;
  assert.deepEqual([...await suite.enableAll(chat)],[]);
  assert.deepEqual(current.writes,['default','aiman-context-manager','dsh-rtk-workbench','/rtk on compress','@changfenhuang/dsh-genui','dsh-stack-compass']);
  assert.equal(suite.complete(suite.get()),true);
  assert.equal(await suite.setDefault(false),true);assert.equal(suite.complete(suite.get()),false);
});
const genui='@changfenhuang/dsh-genui';
test('GenUI has one entry, respects a manual stop, and is only started once by enable all',async()=>{
  const {suite,current,add,chat}=system();current.plain=true;add(genui);
  current.bundles[0].source='link:/local/genui';current.bundles[0].version='0.23.0';
  current.plugins[0].entryId=current.bundles[0].rows[0].entryId='include:genui';
  const state=await suite.refresh(),item=state.items.find(x=>x.key==='genui');
  assert.equal(item.auto,true);assert.equal(item.status,'running');assert.equal(item.version,'0.23.0');
  assert.equal(state.others.length,0);await suite.enableAll(chat);assert.deepEqual(current.writes,[]);
  assert.equal(await suite.setItem(item,false,chat),true);assert.equal(suite.complete(await suite.refresh()),false);
  assert.deepEqual(current.writes,[genui]);await suite.enableAll(chat);await suite.enableAll(chat);
  assert.deepEqual(current.writes,[genui,genui]);assert.equal(suite.complete(suite.get()),true);
  current.plugins.push({...current.plugins[0],entryId:'duplicate'});
  assert.deepEqual([...await suite.enableAll(chat)],['genui']);assert.equal(current.writes.length,2);
});
test('GenUI installation only accepts the verified registry package after explicit selection',async()=>{
  const {suite,current,chat}=system();current.plain=true;await suite.enableAll(chat);
  const item=suite.get().items.find(x=>x.key==='genui');
  assert.equal(item.status,'missing');assert.equal(current.checked,undefined);
  current.inspect={status:'accepted',kind:'registry',bundle:true,name:'dsh-genui',version:'0.22.0'};
  assert.equal(await suite.setItem(item,true,chat),false);assert.equal(current.install,undefined);
  assert.equal(current.checked,genui+'@0.22.0');current.inspect.name=genui;
  assert.equal(await suite.setItem(item,true,chat),true);assert.equal(current.install.saveExact,true);
  assert.deepEqual({...current.install.expected},{name:genui,version:'0.22.0'});
  assert.deepEqual(current.writes,[genui]);
});
test('unavailable status or a refused write never claims success',async()=>{
  const {suite,current,add,pm,chat}=system();
  add('dsh-rtk-workbench');current.health='unknown';current.refuse=true;
  assert.deepEqual([...await suite.enableAll(chat)],['defaultPlain','rtk']);
  assert.equal(suite.complete(suite.get()),false);
  current.health='ok';current.refuse=false;pm.listPlugins=async()=>({ok:false});
  assert.deepEqual([...await suite.enableAll(chat)],['plugins']);assert.equal(suite.complete(suite.get()),false);
});
test('blocked, duplicate or legacy rows never cause a second registration',async()=>{
  const {suite,current,add,chat}=system();current.plain=true;
  current.context=false;
  add('dsh-rtk-workbench',false);add('dsh-plugin-save-token');add('dsh-stack-compass');add('aiman-context-manager',false);
  current.bundles.at(-1).readOnlyReason='managed';current.plugins.push({...current.plugins.at(-1),entryId:'other'});
  assert.deepEqual([...await suite.enableAll(chat)],['context','rtk','compass']);assert.deepEqual(current.writes,[]);
});
test('restart is distinct from failure and is never blindly retried',async()=>{
  const {suite,current,add,chat}=system();add('dsh-stack-compass',false);current.outcome='restart-required';
  assert.deepEqual([...await suite.enableAll(chat)],['compass']);assert.equal(suite.get().notice,'restart');
  assert.equal(suite.get().items.find(x=>x.key==='compass').status,'restart');
  await suite.enableAll(chat);assert.deepEqual(current.writes,['default','dsh-stack-compass']);
});
test('a clean profile can enable the core without a path, a registry query or any standalone plugin',async()=>{
  const {suite,current,chat}=system();current.context=current.switcher=false;
  assert.deepEqual([...await suite.enableAll(chat)],[]);assert.equal(current.checked,undefined);
  const s=suite.get();assert.deepEqual(current.writes,['default','context','switcher']);
  assert.equal(suite.complete(s),true);assert.deepEqual([...s.items.filter(x=>x.builtIn).map(x=>x.key)],['context','switcher']);
  assert.equal(s.items.find(x=>x.key==='rtk').status,'incompatible');
  assert.deepEqual([...suite.offers(s).map(x=>x.key)],['genui','nearby','caileme','compass']);
  await suite.enableAll(chat);assert.equal(current.writes.length,3);
  const item=s.items.find(x=>x.key==='context');assert.equal(await suite.setItem(item,false,chat),true);
  assert.equal(current.context,false);assert.equal(current.install,undefined);
});
test('batch uses only confirmed public packages and verifies each active instance',async()=>{
  const {suite,current,chat}=system();await suite.enableAll(chat);
  const selected=suite.offers(suite.get()).filter(x=>x.optional);
  const result=await suite.installSelected([...selected,...selected]);
  assert.deepEqual({...result},{nearby:'running',caileme:'running'});
  assert.deepEqual(current.writes,['default','dsh-nearby','dsh-caileme']);
  assert.equal(current.install.approvedBuilds,undefined);assert.equal(current.install.saveExact,true);
  assert.equal(await suite.installSelected(selected),false);
  await suite.enableAll(chat);assert.equal(current.writes.length,3);
});
test('batch isolates incompatibility, blocked builds, restart and unverified results',async()=>{
  const {suite,current,pm}=system();const selected=suite.offers(await suite.refresh());
  pm.installBundle=async(_,opts)=>{
    const {name:bundle,version}=opts.expected;current.writes.push(bundle);
    if(bundle===genui)return {ok:true,value:{application:'failed',error:{code:'incompatible-version'}}};
    if(bundle==='dsh-nearby')return {ok:true,value:{application:'failed',pendingBuilds:['example']}};
    return {ok:true,value:{bundle,version,application:bundle==='dsh-caileme'?'restart-required':'applied'}};
  };
  assert.deepEqual({...await suite.installSelected(selected)},{genui:'incompatible',nearby:'blocked',caileme:'restart',compass:'failed'});
  assert.equal(current.writes.length,4);assert.equal(suite.get().busy,false);
});
test('an enable request cannot turn into a later download and a duplicate click cannot start a second batch',async()=>{
  const {suite,add,current,chat}=system();add('dsh-nearby',false);await suite.enableAll(chat);
  const selected=suite.offers(suite.get()).filter(x=>x.optional);current.bundles=[];
  const result=suite.installSelected(selected);assert.equal(await suite.installSelected(selected),false);
  assert.deepEqual({...await result},{nearby:'changed',caileme:'running'});assert.deepEqual(current.writes,['default','dsh-caileme']);
});
test('an unavailable builtin is not reported as running and active external ownership is preserved',async()=>{
  const {suite,current,chat}=system();current.mountError=true;current.external=true;current.context=false;
  assert.deepEqual([...await suite.enableAll(chat)],['switcher']);assert.deepEqual(current.writes,['default']);
  assert.equal(suite.complete(suite.get()),false);
});
test('incompatible standalone packages give way to verified internal capabilities',async()=>{
  const {suite,current,add,chat}=system();current.switcher=current.context=false;
  for(const name of ['@local/dsh-session-switcher','aiman-context-manager']){
    add(name,false);current.bundles.at(-1).error={code:'incompatible-version'};
  }
  assert.equal(suite.complete(await suite.refresh()),false);
  assert.deepEqual([...await suite.enableAll(chat)],[]);
  assert.deepEqual(current.writes,['default','context','switcher']);assert.equal(suite.complete(suite.get()),true);
  current.bundles[0].error=undefined;const row=(await suite.refresh()).items.find(x=>x.key==='switcher');
  assert.equal(row.status,'running');assert.equal(row.builtIn,true);
});
test('an unchanged refresh preserves confirmation, failed compatibility stays skipped and results survive reopening',async()=>{
  const {suite,pm}=system();const choices=suite.offers(await suite.refresh()).filter(x=>x.key==='nearby');
  await suite.refresh();let calls=0;pm.installBundle=async()=>{calls++;return {ok:true,value:{error:{code:'incompatible-version'}}};};
  assert.deepEqual({...await suite.installSelected(choices)},{nearby:'incompatible'});
  const reopened=await suite.refresh();assert.equal(reopened.batch,true);assert.equal(reopened.results.nearby,'incompatible');
  assert.ok(!suite.offers(reopened).some(x=>x.key==='nearby'));assert.equal(await suite.installSelected(choices),false);assert.equal(calls,1);
});
test('permission loss clears old plugin data and prevents writes',async()=>{
  const {suite,current,add,revokes,chat}=system();add('aiman-context-manager',false);current.plain=true;
  await suite.refresh();revokes.get('pluginManager/listPlugins')();
  assert.equal(suite.get().items.length,0);assert.deepEqual([...await suite.enableAll(chat)],['plugins']);assert.deepEqual(current.writes,[]);
});
test('an explicitly disabled entry in a selected bundle reuses that entry only',async()=>{
  const {suite,current,add,pm,chat}=system();add('dsh-stack-compass');current.plain=true;
  const row=current.plugins[0];row.enabled=false;row.fiberPhase=null;
  pm.setPluginEnabled=async(id,enabled)=>{assert.equal(id,row.entryId);row.enabled=enabled;row.fiberPhase='active';current.writes.push(id);return {ok:true,value:{application:'applied'}};};
  assert.deepEqual([...await suite.enableAll(chat)],[]);assert.deepEqual(current.writes,[row.entryId]);
});
test('menu action enables a new-chat default even if this chat already has plain language',async()=>{
  const {suite,current,chat,add}=system();add('dsh-stack-compass',false);
  let panel;
  const window={__ModuleLoader__:{load:m=>panel=m.factory(()=>({}))}};
  runInNewContext(readFileSync(new URL('../client.panel.js',import.meta.url),'utf8'),{window,setTimeout,clearTimeout});
  const store={get:()=>({id:'custom',c:{size:17}}),apply:async(id,c,compact)=>id==='custom'&&c.size===17&&compact};
  chat.enabled=true;const enable=()=>panel.enableAll(store,chat,{saved:()=>true},{enable:()=>true},suite);
  assert.deepEqual([...await enable()],[]);assert.equal(current.plain,true);
  assert.deepEqual([...await enable()],[]);assert.deepEqual(current.writes,['default','dsh-stack-compass']);
});
