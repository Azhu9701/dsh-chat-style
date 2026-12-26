import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

function load(name='mobile',react={},extra={}){
  let api;
  const window={__ModuleLoader__:{load:m=>{api=m.factory(()=>react);}}};
  runInNewContext(readFileSync(new URL(`../client.${name}.js`,import.meta.url),'utf8'),{window,...extra});
  return api;
}
function events(data={}){
  const handlers=new Map();
  return {...data,handlers,addEventListener:(name,fn)=>{assert.ok(!handlers.has(name));handlers.set(name,fn);},
    removeEventListener:(name,fn)=>{assert.equal(handlers.get(name),fn);handlers.delete(name);},
    fire:(name,event)=>handlers.get(name)?.(event)};
}
test('narrow mouse windows stay on desktop, optional App service can arrive and leave without duplicate listeners',()=>{
  const {create}=load(),media=events({matches:false}),win=events({matchMedia:()=>media,innerWidth:360,innerHeight:660});
  let attach,detach;
  const mode=create({inject:(_,fn)=>{attach=fn;}},win),history=[];
  mode.subscribe(()=>history.push(mode.get()));const stop=mode.mount();assert.equal(mode.get(),false);
  attach({effect:fn=>{detach=fn();},mobileChatEmbed:{isEmbedded:()=>true}});detach();
  media.matches=true;media.fire('change');win.innerWidth=844;win.innerHeight=390;win.fire('resize');
  win.innerWidth=1920;win.innerHeight=900;win.fire('resize');
  assert.deepEqual(history,[true,false,true,false]);stop();assert.equal(media.handlers.size+win.handlers.size,0);
  for(const userAgent of ['Mobile Safari','Android','iPhone'])assert.ok(create({},{navigator:{userAgent}}).get());
});
test('sheet tracks keyboard and offset, only scrolls the active field, preserves IME Escape, releases listeners',()=>{
  const visualViewport=events({offsetLeft:0,offsetTop:96,width:390,height:404});
  const win=events({innerWidth:390,innerHeight:844,visualViewport});
  let revealed=0,closed=0;
  const doc=events({defaultView:win,activeElement:{matches:()=>true,scrollIntoView:()=>revealed++}});
  const node={ownerDocument:doc,style:{},querySelector:()=>null,contains:x=>x===doc.activeElement};
  const stop=load().watch(node,()=>closed++);assert.equal(node.style.bottom,'344px');
  Object.assign(win,{innerHeight:390,innerWidth:844});Object.assign(visualViewport,{width:844,height:195,offsetTop:20});
  visualViewport.fire('resize');assert.equal(node.style.left,'152px');assert.equal(node.style.bottom,'175px');
  assert.equal(node.style.maxHeight,'183px');assert.equal(revealed,2);
  doc.fire('keydown',{key:'Escape',isComposing:true});assert.equal(closed,0);
  doc.fire('keydown',{key:'Escape',preventDefault(){},stopPropagation(){}});assert.equal(closed,1);
  stop();assert.equal(doc.handlers.size+win.handlers.size+visualViewport.handlers.size,0);
});
test('only a deliberate header drag closes the drawer, cancellation and drag on a button are harmless',()=>{
  const closed=[],node={setAttribute(){},removeAttribute(){},style:{setProperty(){},removeProperty(){}}};
  const drag=load().drag(node,v=>closed.push(v));
  function gesture(y,cancel=false,button=false){
    drag.onPointerDown({isPrimary:true,button:0,target:{closest:()=>button},currentTarget:{setPointerCapture(){}},pointerId:1,clientY:0});
    drag.onPointerMove({pointerId:1,clientY:y});
    drag.onPointerUp({pointerId:1,clientY:y,type:cancel?'pointercancel':'pointerup'});
  }
  gesture(55);gesture(90,true);gesture(90,false,true);assert.equal(closed.length,0);gesture(90);assert.deepEqual(closed,[false]);
});
test('the four tap targets apply the right size and keep an arbitrary custom value unselected',()=>{
  const {Sizes}=load('mobile',{createElement:(type,props,children)=>({type,props,children})});
  const selected=[],group=Sizes({size:16,t:x=>x,set:n=>selected.push(n)});
  for(const button of group.children){assert.equal(button.props['aria-pressed'],false);button.props.onClick();}
  assert.deepEqual(selected,[15,17,19,22]);
});
test('visibility and delayed next prompt share one request; foreign IME and quiet reading never start a request',()=>{
  const doc=events(),editor={contains:n=>n===editor},seat=events({querySelector:()=>quiet}),anchor={closest:()=>seat};
  const effects=[],timers=[],calls=[];let quiet=false,refs=0;
  const react={createElement(){},useLayoutEffect(){},useEffect:fn=>effects.push(fn),useCallback:fn=>fn,
    useState:x=>[x,()=>{}],useRef:x=>({current:refs++===0?anchor:x})};
  const {create}=load('overlay',react,{document:doc,AbortController,clearTimeout(){},setTimeout:fn=>timers.push(fn),
    fetch:(_,opts)=>{calls.push(opts.signal);return new Promise(()=>{});}});
  const Overlay=create({NO_GHOST:{mode:'next',items:[],stream:''},composerElementsNear:()=>({editor}),streamingCandidate:()=>''},()=>null);
  Overlay({sessionId:'test',mobile:true});const cleanup=effects.map(fn=>fn());
  doc.fire('visibilitychange');timers[0]();assert.equal(calls.length,1);
  doc.fire('compositionstart',{target:{}});assert.equal(calls[0].aborted,false);
  quiet=true;seat.fire('dcs-quiet');assert.equal(calls[0].aborted,true);doc.fire('visibilitychange');assert.equal(calls.length,1);
  quiet=false;doc.fire('compositionstart',{target:editor});doc.fire('visibilitychange');assert.equal(calls.length,1);
  for(const fn of cleanup)fn?.();assert.equal(doc.handlers.size+seat.handlers.size,0);
});
