import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const file=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const snapshot=x=>JSON.parse(JSON.stringify(x));
const noop=()=>{};
const h=(type,props,...children)=>({type,props:props||{},children:children.flat()});
function moduleFrom(name,globals={},react={}) {
  let mod;
  const window={__ModuleLoader__:{load:m=>{mod=m;}},addEventListener:noop,removeEventListener:noop};
  runInNewContext(file(name),{window,AbortController,CSS:{escape:s=>s.replace(/[^a-z0-9-]/gi,c=>'\\'+c)},...globals});
  assert.equal(mod.id,'dsh-chat-style');
  if (name!=='client.js') assert.equal(mod.chunk,name);
  const require=id=>id==='react'?{createElement:h,...react}:{createPortal:child=>child};
  require.async=async spec=>moduleFrom(spec.slice(2),globals,react);
  return mod.factory(require);
}
const load=(...args)=>moduleFrom('client.sidebar.js',...args);
const groups={version:1,sections:[{id:'a',name:'研究',ids:['ws','ws']},{id:'b',name:'项目',ids:['ws','dev']}]};
const ws={items:[{workspaceId:'ws',sessionIds:['b'],title:'研究所'},{workspaceId:'dev',sessionIds:['a'],title:'开发'}],archivedSessionIds:['gone'],phase:'ready'};
const byId={
  b:{id:'b',updatedAt:1100,title:'第二'},a:{id:'a',updatedAt:1100,title:'第一'},c:{id:'c',updatedAt:2100,title:'新会话'},
  child:{id:'child',origin:'subagent',parentId:'b',retainedBy:{mainView:1}},side:{id:'side',origin:'side'},
  gone:{id:'gone',updatedAt:2200},blank:{id:'blank',blank:true},
};
const list={byId,ids:[...Object.keys(byId),'missing']};
test('recent rows use authoritative membership, time, visibility and main retention',()=>{
  const {recent,age}=load();const rows=snapshot(recent(list,ws));
  assert.deepEqual(rows.map(s=>s.id),['c','a','b']);
  assert.equal(rows[2].selected,true);assert.equal(rows[2].project,'研究所');
  assert.deepEqual(snapshot(recent(list,ws,' 开发 ')).map(s=>s.id),['a']);
  assert.equal(recent(list,ws,'第一').length,1);assert.equal(recent(list,ws,'没有').length,0);
  assert.equal(age(1000,61000,true),'1分');assert.equal(age(1000,10,true),'刚刚');
  const loop={...byId,child:{...byId.child,parentId:'side'},side:{...byId.side,parentId:'child'}};
  assert.equal(recent({...list,byId:loop},ws).length,3);
});
test('workspace group assignment, ordering and filtering leave the native descriptors intact',()=>{
  const {sectionsOf,move,assign,groupFilter,panelOrder}=load();
  const doc=sectionsOf(groups); assert.deepEqual(snapshot(doc.map(g=>g.ids)),[['ws'],['dev']]);
  const moved=assign(doc,'ws','b');assert.deepEqual(snapshot(moved[1].ids),['dev','ws']);
  assert.equal(move(moved,0,1)[0].name,'项目');assert.equal(doc[0].ids.length,1);
  assert.equal(sectionsOf({version:2,sections:[]}),null);assert.equal(sectionsOf({...groups,sections:[null]}),null);
  assert.equal(groupFilter(null),'');assert.match(groupFilter(doc[0]),/workspace\\:ws/);
  assert.doesNotMatch(groupFilter({ids:[]}),/:not\(:has/);
  assert.doesNotMatch(groupFilter({ids:['x"}body{color:red']}),/}body\{/);
  const order=panelOrder(['one','plugins','two','three'].map(id=>({id})),{pinned:['two','stale','two'],more:['three']});
  assert.deepEqual(snapshot(order),['plugins','two','three','one']);
});
test('section migration is local, idempotent and survives removal of the prior service',async()=>{
  const saved=new Map(),calls=[];
  const localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
  const {migrate}=load({localStorage,fetch:async(url,opts)=>{
    calls.push([url,opts.mode,opts.credentials,opts.method]);return {ok:true,json:async()=>groups};
  }});
  await migrate({aborted:true});assert.equal(saved.size,0);
  const a=await migrate({});assert.equal(a.length,2);assert.equal(saved.size,1);
  assert.deepEqual(calls[1],['/api/michengai/dsh-codex-ui/sections','same-origin','same-origin',undefined]);
  const b=await load({localStorage,fetch:()=>assert.fail()}).migrate({});assert.deepEqual(snapshot(a),snapshot(b));
  assert.equal(calls.length,2);
  const unavailable=load({localStorage:{getItem:()=>null},fetch:async()=>({ok:false,status:401})});
  assert.equal((await unavailable.migrate({})).length,0);
});
test('wide sidebar renders two regions and delegates opening and context menu to DSH',()=>{
  let Entry,opened,target,slot;
  const port={},react={useRef:()=>({current:null}),useState:v=>[v===null?port:typeof v==='function'?v():v,noop],
    useEffect:noop,useMemo:fn=>fn(),useSyncExternalStore:(_,get)=>get()};
  const {install}=load({},react);
  const ctx={locale:{getSnapshot:()=>({active:'zh'})},uiWorkspace:{openSession:id=>{opened=id;}},
    slots:{inject:(name,fn)=>fn(),register:(options,fn)=>{Entry=fn;slot=options.name;return noop;}}};
  const stop=install(ctx);assert.equal(slot,'sidebar.footer.action');
  const props={wide:true,useSessions:f=>f(list),useWorkspaces:f=>f(ws),useSessionStatus:f=>f(new Map()),
    useContextMenu:()=>({getTriggerProps:t=>{target=t;return {onContextMenu:noop};}})};
  assert.ok(!Entry({...props,wide:false}).children[0]);
  const portal=Entry(props).children[0],ui=portal.type(portal.props);
  const flat=n=>n?.children?[n,...n.children.flatMap(flat)]:[];
  const nodes=flat(ui);assert.ok(nodes.some(n=>n.children.includes('最近会话')));
  assert.ok(nodes.some(n=>n.children.includes('全部工作区')));
  const item=nodes.find(n=>n.props.row?.id==='a');const row=item.type(item.props);
  assert.equal(row.props.onContextMenu,noop);assert.equal(target.kind,'session');assert.equal(target.value.sessionId,'a');
  row.props.onClick();assert.equal(opened,'a');stop();
});
test('section plus uses the native picker and only assigns the workspace the user picked',()=>{
  const {AddToGroup}=load({},{useRef:()=>({current:null}),useState:v=>[v,noop]});
  const picks=[];
  const area=AddToGroup({active:{name:'A'},zh:true,renderFactorySlot:h,onPick:id=>picks.push(id)});
  const picker=area.children[1];assert.equal(picker.type,'workspace.picker');
  picker.props.onClose();assert.equal(picks.length,0);
  picker.props.onPick('existing');assert.deepEqual(picks,['existing']);
});
test('pin changes through native More persist, reload and clean up listeners',()=>{
  const saved=new Map(),disposes=[],localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
  const {Navigation}=load({localStorage},{useState:v=>[v,noop],useEffect:f=>disposes.push(f())});
  const pins=new Set(),listeners=new Set();
  const native={hooks:{entryActions:{getSnapshot:()=>true},entryPins:{getSnapshot:()=>[...pins],subscribe:f=>{listeners.add(f);return ()=>listeners.delete(f);}},
    panels:{getSnapshot:()=>['plugins','market','tools'].map(id=>({id,label:id})),subscribe:()=>noop}},
    setPinned(id,pinned){if(pinned)pins.delete(id);else pins.add(id);listeners.forEach(f=>f());}};
  const ctx={slots:{entriesOfSlot:()=>[{inject:()=>native}]}};
  Navigation({ctx});assert.deepEqual([...pins],['market','tools']);
  native.setPinned('market',true);disposes.pop()();assert.equal(listeners.size,0);assert.equal(pins.size,0);
  Navigation({ctx});assert.deepEqual([...pins],['tools']);disposes.pop()();
});
test('bundled entry mounts optional input and sidebar exactly once, including cleanup',async()=>{
  const active=new Map(),cleanup=[],locales=new Set();
  const ctx={locale:{bind:()=>k=>k,register:k=>{locales.add(k);return ()=>locales.delete(k);},subscribe:()=>noop},remote:{settings:{}},
    slots:{inject:(name,fn)=>fn(),register:({id},component)=>{assert.ok(!active.has(id));active.set(id,component);return ()=>active.delete(id);}},
    inject:(deps,fn)=>fn(ctx),effect:fn=>{const dispose=fn();if(typeof dispose==='function')cleanup.push(dispose);}};
  const app=moduleFrom('client.js',{console});app.apply(ctx);await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual([...active.keys()].sort(),['chat-style-bar','chat-style-composer','chat-style-meter','chat-style-prediction','dcs-sessions']);
  assert.ok(locales.has('chat-style-composer'));
  for(const dispose of cleanup.reverse())dispose();
  assert.equal(locales.size,0);assert.deepEqual([...active.keys()].sort(),['chat-style-bar','chat-style-meter']);
});
