import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../client.switcher.js',import.meta.url),'utf8');
const overlay='shell.overlay',footer='sidebar.footer.action';
function key(key,props={}){
  return {key,preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;},...props};
}
function system(saved=new Map()){
  const events=new Map(),listeners=new Map(),entries=new Set(),dirty=new Set(),opened=[];
  const host={};
  let mod;
  const window={__ModuleLoader__:{load:m=>{mod=m;}},navigator:{platform:'MacIntel'},
    addEventListener(type,fn){if(!events.has(type))events.set(type,new Set());events.get(type).add(fn);},
    removeEventListener(type,fn){events.get(type)?.delete(fn);}};
  function emit(type,e={}){for(const fn of events.get(type)||[])fn(e);return e;}
  const storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
  runInNewContext(source,{window,localStorage:storage});
  assert.equal(mod.id,'dsh-chat-style');assert.equal(mod.chunk,'client.switcher.js');
  // Read the slot's callback props only. No browser, native session or profile is touched.
  const api=mod.factory(name=>{
    assert.equal(name,'react');
    return {createElement:(_,props)=>props,useSyncExternalStore:(_,read)=>read()};
  });
  const slots={
    subscribe(name,fn){listeners.set(name,fn);return ()=>listeners.delete(name);},
    inject(name,fn){return fn();},
    register(options,component){
      const {name,id,priority=0}=options;
      if(host.reject===name)throw Error('registration failed');
      for(const e of entries)if(e.name===name&&e.options.id===id&&(e.options.priority??0)===priority)throw Error('duplicate');
      const entry={options,component,name,module:options.module};
      entries.add(entry);dirty.add(name);
      return ()=>{entries.delete(entry);dirty.add(name);};
    },
    entriesOfSlot(name){
      const sorted=[...entries].filter(e=>e.name===name).sort((a,b)=>(a.options.priority??0)-(b.options.priority??0));
      return [...new Set(sorted.map(e=>e.options.id))].map(id=>sorted.find(e=>e.options.id===id));
    },
  };
  function flush(){
    for(let i=0;dirty.size;i++){
      assert.ok(i<5,'slot notifications must settle');
      const pending=[...dirty];dirty.clear();
      for(const name of pending)listeners.get(name)?.();
    }
  }
  const ctx={slots,locale:{register(){host.locale=true;return ()=>{host.locale=false;};},
    getSnapshot:()=>({active:'zh'}),bind:()=>k=>k},
    uiWorkspace:{openSession:id=>opened.push(id)},
    inject(deps,fn){
      host.deps=[...deps];host.start=()=>fn(ctx);host.start();
      return {dispose(){host.stopped=true;host.stop?.();}};
    },effect(fn){host.stop=fn();}};
  const control=api.create(ctx);
  const hotkey=(props={})=>emit('keydown',key('k',{metaKey:true,...props}));
  const props=name=>slots.entriesOfSlot(name)[0].component({});
  const external=(name,id='session-switcher')=>slots.register({name,id,module:'@local/dsh-session-switcher'},()=>{});
  return {api,ctx,control,hotkey,props,external,entries,slots,host,events,emit,listeners,flush,opened,storage,saved};
}

test('default off, synchronous persistence with readback, cross-window changes and cleanup',()=>{
  const {control:c,events,saved,host,emit,entries,listeners,storage}=system();
  assert.equal(c.active(),false);const stop=c.mount();c.mount();
  assert.equal(c.ready(),false);assert.equal(saved.size,0);assert.equal(entries.size,0);
  assert.deepEqual(host.deps,['sessions','workspaces','uiWorkspace']);
  assert.equal(listeners.size,2);
  const states=[];const unsub=c.subscribe(()=>states.push([c.active(),c.external(),c.ready()]));
  assert.equal(c.set(1),false);assert.equal(c.set(true),true);assert.equal(c.set(true),true);
  assert.equal(events.get('keydown').size,1);assert.equal(entries.size,2);
  const reloaded=system(saved);reloaded.control.mount();assert.equal(reloaded.control.ready(),true);reloaded.control.dispose();
  const [k]=saved.keys();saved.set(k,'false');emit('storage',{key:k});
  assert.equal(c.active(),false);assert.equal(entries.size,0);assert.equal(events.get('keydown').size,0);
  assert.deepEqual(states,[[true,false,true],[false,false,false]]);unsub();
  saved.set(k,'true');emit('storage',{key:k});assert.equal(c.ready(),true);assert.equal(states.length,2);
  storage.setItem=()=>{};assert.equal(c.set(false),false);assert.equal(c.active(),true);
  storage.setItem=()=>{throw Error('quota');};assert.equal(c.set(false),false);assert.equal(c.ready(),true);
  saved.clear();emit('storage',{key:null});assert.equal(c.active(),false);
  stop();c.dispose();assert.equal(host.stopped,true);assert.equal(host.locale,false);
  assert.equal(listeners.size,0);assert.ok([...events.values()].every(set=>!set.size));assert.equal(c.set(true),false);
});

test('standalone first, either slot suppresses both built-ins even without opening the menu',()=>{
  const {control:c,entries,external,events,flush,saved}=system();
  const stopOverlay=external(overlay),stopFooter=external(footer);
  c.mount();assert.equal(c.external(),true);assert.equal(c.active(),false);
  assert.equal(c.set(true),true);assert.equal(c.ready(),false);assert.equal(entries.size,2);
  stopOverlay();flush();assert.equal(c.external(),true);assert.equal(entries.size,1);
  assert.equal(events.get('keydown')?.size??0,0);
  stopFooter();flush();assert.equal(c.external(),false);assert.equal(c.ready(),true);assert.equal(entries.size,2);
  const stop=external(footer,'renamed');flush();assert.equal(entries.size,1);assert.equal(c.external(),true);
  c.set(false);stop();flush();assert.equal(entries.size,0);assert.equal(c.external(),false);
  assert.deepEqual([...saved.values()],['false']);c.dispose();
});

test('standalone loads late, priority and synchronous event guard cover the microtask gap',()=>{
  const {control:c,slots,entries,events,external,hotkey,props,flush,opened}=system();
  c.mount();c.set(true);flush();hotkey();const stale=props(overlay);
  const closeOverlay=external(overlay),closeFooter=external(footer);
  for(const name of [overlay,footer]){
    assert.equal(slots.entriesOfSlot(name).length,1);
    assert.equal(slots.entriesOfSlot(name)[0].module,'@local/dsh-session-switcher');
  }
  assert.ok(!hotkey().prevented);assert.equal(stale.choose('old'),false);assert.deepEqual(opened,[]);
  flush();assert.equal(events.get('keydown').size,0);assert.equal(entries.size,2);
  assert.equal(c.external(),true);assert.equal(c.active(),true);assert.equal(c.ready(),false);
  closeFooter();closeOverlay();flush();assert.equal(c.ready(),true);assert.equal(props(overlay),null);
  assert.equal(events.get('keydown').size,1);c.dispose();flush();assert.equal(entries.size,0);
  assert.equal(events.get('keydown').size,0);assert.equal(c.active(),true);
});

test('native opener, footer toggle, escape, IME and repeat guards, service unload and reactivation',()=>{
  const {control:c,props,hotkey,emit,opened,host,events,ctx}=system();c.mount();c.set(true);
  for(const opt of [{shiftKey:true},{altKey:true},{keyCode:229},{isComposing:true},{defaultPrevented:true}]){
    assert.ok(!hotkey(opt).prevented);assert.equal(props(overlay),null);
  }
  emit('compositionstart');assert.ok(!hotkey().prevented);emit('compositionend');
  assert.ok(hotkey({metaKey:false,ctrlKey:true}).prevented);hotkey({repeat:true});
  assert.ok(props(overlay));assert.ok(!emit('keydown',key('Escape',{isComposing:true})).prevented);
  assert.ok(props(overlay));emit('keydown',key('Escape'));assert.equal(props(overlay),null);
  assert.ok(!emit('keydown',key('Escape')).prevented);
  props(footer).onClick();assert.equal(props(overlay).choose('native-id'),true);
  assert.deepEqual(opened,['native-id']);assert.equal(props(overlay),null);
  hotkey();hotkey();assert.equal(props(overlay),null);
  ctx.uiWorkspace.openSession=()=>{throw Error('unavailable');};hotkey();
  assert.equal(props(overlay).choose('x'),false);assert.ok(props(overlay));
  host.stop();assert.equal(c.ready(),false);assert.equal(events.get('keydown').size,0);
  host.start();assert.equal(c.ready(),true);assert.equal(props(overlay),null);c.dispose();
});

test('a delayed overlay declaration, collapse and return retain exactly one active shortcut',()=>{
  const {control:c,slots,events,entries,props,hotkey,flush}=system();
  let declare,collapse;
  slots.inject=(name,fn)=>{
    if(name!==overlay)return fn();
    declare=()=>{collapse=fn();};
    return ()=>{collapse?.();declare=undefined;};
  };
  c.mount();c.set(true);assert.equal(c.ready(),false);assert.equal(entries.size,0);
  declare();flush();assert.equal(c.ready(),true);assert.equal(entries.size,2);hotkey();assert.ok(props(overlay));
  collapse();flush();assert.equal(c.ready(),false);assert.equal(entries.size,0);assert.equal(events.get('keydown').size,0);
  declare();flush();assert.equal(props(overlay),null);assert.equal(events.get('keydown').size,1);
  c.dispose();flush();assert.equal(declare,undefined);assert.equal(entries.size,0);assert.equal(events.get('keydown').size,0);
});

test('partial registration rolls back without retry loops, missing host APIs fail closed',()=>{
  const {control:c,entries,host,flush}=system();host.reject=footer;c.mount();c.set(true);flush();
  assert.equal(c.ready(),false);assert.equal(entries.size,0);
  host.reject=null;c.set(true);flush();assert.equal(c.ready(),true);c.dispose();
  const p=system();delete p.slots.subscribe;p.control.mount();p.control.set(true);
  assert.equal(p.control.ready(),false);assert.equal(p.entries.size,0);p.control.dispose();
  let mod;const sandbox={window:{__ModuleLoader__:{load:m=>{mod=m;}}}};
  runInNewContext(source,sandbox);delete sandbox.window;
  const noWindow=mod.factory(()=>({})).create({});noWindow.mount();
  assert.equal(noWindow.active(),false);assert.equal(noWindow.set(true),false);noWindow.dispose();
});

test('full-list search precedes caps, uses native membership and excludes hidden sessions',()=>{
  const {collect,visibleRows}=system().api;
  const byId=Object.fromEntries(Array.from({length:65},(_,i)=>['s'+i,{updatedAt:i+1,title:'会话 '+i,cwd:'/old'}]));
  Object.assign(byId,{blank:{blank:true},removed:{removed:true},archived:{},child:{origin:'subagent'},side:{origin:'side'},
    loose:{cwd:'C:\\Work\\Beta\\',running:true},none:{}});
  const ws={items:[{title:'工程甲',path:'/Work/Alpha',sessionIds:Object.keys(byId).slice(0,65)}],archivedSessionIds:['archived']};
  const rows=collect({ids:[...Object.keys(byId),'missing','s0'],byId},ws,'未分组');
  assert.equal(rows.length,67);assert.equal(rows[0].id,'s64');assert.equal(rows[0].project,'工程甲');
  assert.equal(rows.at(-2).title,'Beta');assert.equal(rows.at(-2).running,true);assert.equal(rows.at(-1).project,'未分组');
  const view=q=>visibleRows(rows,q,k=>k);
  const initial=view('');assert.equal(initial.length,24+12+2);assert.equal(initial[0].heading,'recent');
  assert.equal(new Set(initial.map(i=>i.key)).size,initial.length);assert.equal(view(' 会话 0 ')[0].row.id,'s0');
  for(const q of ['alpha','工程甲','/OLD'])assert.equal(view(q).length,40);
  assert.equal(view('会话')[0].row.id,'s64');assert.equal(view('unmatched').length,0);
});

test('first row opens immediately and IME confirmation never submits or changes selection',()=>{
  const {inputAction}=system().api;
  const items=['a','b'].map(id=>({key:'recent:'+id,row:{id}}));
  const selected=[],opened=[];
  function press(name,options={},index=0,rows=items){
    const event=key(name,options);inputAction(event,rows,index,v=>selected.push(v),id=>opened.push(id));return event;
  }
  for(const name of ['Enter','ArrowUp','ArrowDown']){
    for(const opt of [{nativeEvent:{isComposing:true}},{keyCode:229},{nativeEvent:{keyCode:229}},{isComposing:true}]){
      assert.ok(!press(name,opt).prevented);
    }
  }
  assert.ok(press('Enter').prevented);press('Enter',{repeat:true});press('Enter',{},0,[]);
  press('ArrowDown');press('ArrowDown',{},1);press('ArrowUp',{},1);
  assert.deepEqual(selected,['recent:b','recent:b','recent:a']);assert.deepEqual(opened,['a']);
});
test('mobile recent rows are unique and full-list search works while the standalone owns the shortcut',()=>{
  const {api,ctx,control,external,events,entries}=system();
  const rows=Array.from({length:70},(_,i)=>({search:`project ${i}`,id:i}));
  assert.equal(api.mobileRows(rows,'').length,24);assert.equal(api.mobileRows(rows,'PROJECT 69')[0].id,69);
  ctx.sessions={list:{}};ctx.workspaces={list:{}};external(overlay);control.mount();control.set(true);
  assert.equal(control.MobileSearch({close(){}}).host,ctx);assert.equal(entries.size,1);
  assert.equal(events.get('keydown')?.size||0,0);control.dispose();
});
