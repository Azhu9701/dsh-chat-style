import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
// Exercise the production functions inside the loader closure, without mounting UI.
function load(storage = new Map(), ui = {}) {
  const start = source.indexOf('    const prefix =');
  const end = source.indexOf('    function Preview(');
  assert.ok(start > 0 && end > start);
  const localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v) };
  const modules = { async: async spec => {
    assert.match(spec,/^\.\/client\.font-[a-z0-9-]+\.js$/);
    const script = readFileSync(new URL('../'+spec,import.meta.url),'utf8');
    let registration;
    runInNewContext(script,{window:{__ModuleLoader__:{load:x=>{registration=x;}}}});
    assert.equal(registration.id,'dsh-chat-style');
    assert.equal(registration.chunk,spec.slice(2));
    return registration.factory();
  } };
  return runInNewContext(source.slice(start,end) + '\n({zh,latin,presets,copy,tones,surface,normalize,restore,faces,loadBytes,retainFont,layout,syncSettings,createStore,COMPACT,toHsl,fromHsl,palette,ColorEditor})',
    { localStorage, require:modules, atob, Uint8Array, ...ui });
}
function host() {
  const calls = [];
  const namespaces = [
    { ns:'ui-theme', revision:5, value:{ fontSize:17 } },
    { ns:'ui-chat', revision:8, value:{ transcriptView:'standard', performanceUsage:'compact' } },
  ];
  return {
    calls, namespaces,
    async describe() { calls.push('describe'); return { ok:true, value:{ namespaces:structuredClone(namespaces) } }; },
    async mutate(name, ops, revision) {
      const ns = namespaces.find(n => n.ns === name);
      assert.equal(ns.revision, revision);
      ns.revision++;
      calls.push(name);
      for (const {op, path:[key], value} of ops) {
        assert.equal(op,'set'); assert.notEqual(ns.value[key],value);
        ns.value[key] = value;
      }
      return { ok:true };
    },
  };
}
test('all lazy modules return real WOFF2 bytes with matching revisions and OFL notices', async () => {
  const { zh,latin,faces,loadBytes } = load();
  assert.equal(Object.keys(zh).length,10);
  assert.equal(Object.keys(latin).length,11);
  assert.equal(faces('noto-sans')[0].weight,'100 900');
  assert.equal(faces('noto-serif')[0].weight,'200 900');
  assert.equal(faces('kai')[0].weight,'400');
  assert.equal(faces('source-sans')[1].weight,'600');
  assert.ok(Buffer.byteLength(source) < 40000);
  assert.doesNotMatch(source,/base64,|cdn\.jsdelivr|@import|plugins\/dsh-chat-style\/assets/);
  for (const [id,[,slug]] of Object.entries({...zh,...latin})) {
    assert.equal(faces(id).length,zh[id] ? 1 : 2);
    for (const {spec,hash} of faces(id)) {
      const bytes = Buffer.from(await loadBytes(spec));
      assert.equal(bytes.subarray(0,4).toString(),'wOF2');
      assert.equal(createHash('sha1').update(bytes).digest('hex').slice(0,12),hash);
    }
    assert.match(readFileSync(new URL(`../licenses/${slug}.txt`, import.meta.url),'utf8'),/SIL OPEN FONT LICENSE/i);
  }
});
test('presets preserve stable ids, independent line height and body scope', () => {
  const { presets,copy,faces,layout,normalize } = load();
  assert.equal(Object.keys(presets).length,15);
  for (const [id,c] of Object.entries(presets)) {
    assert.ok(copy.zh[id] && copy.en[id]);
    assert.deepEqual(normalize(c),c);
    assert.equal(faces(c.zh).length+faces(c.latin).length,3);
    const css = layout(c);
    assert.ok(css.includes(`line-height:${c.lh};`));
    const order = ['hanSans','hanSerif'].includes(c.zh) ? [c.zh,c.latin] : [c.latin,c.zh];
    assert.ok(css.includes(order.map(font=>`"DCS-${font}"`).join(',')));
    assert.match(css,/data-chat-flow-kind="assistant-step"/);
    assert.doesNotMatch(css,/:root|--dsh-content-font-delta|\[data-turn-process\]|--dsh-content-font-size:/);
    for (const rule of css.matchAll(/([^{}]+)\{([^{}]+)\}/g)) {
      const [,selector,body] = rule;
      if (!body.includes('font-size:')) continue;
      assert.ok(selector.trim().startsWith('[data-chat-flow]'));
      assert.match(selector,/button\[data-process-activity\]|\[data-disclosure-row\]| > h[1-6]$/);
      assert.doesNotMatch(selector,/\b(?:pre|code|kbd|samp|td|th|p|li)\b/);
    }
    assert.match(css,/letter-spacing:normal/);
  }
});
test('Source Han keeps Chinese punctuation, shares its face and releases the final reference', async () => {
  const fonts = new Set(), loaded = [];
  class FontFace {
    constructor(name,bytes,options) { this.name=name; this.options=options; loaded.push(name); assert.ok(bytes.length>0); }
    async load() { return this; }
  }
  const {presets,faces,retainFont,layout} = load(new Map(),{FontFace,document:{fonts}});
  assert.deepEqual(loaded,[]);
  for (const id of ['hanSans','hanSerif']) {
    const face = faces(id)[0];
    assert.equal(face.weight,'250 900');
    const primary=retainFont(face), preview=retainFont(face);
    await Promise.all([primary.ready,preview.ready]);
    assert.equal(fonts.size,1);
    const ranges=[...fonts][0].options.unicodeRange.split(',').map(r=>r.slice(2).split('-').map(v=>parseInt(v,16)));
    const matches = char => ranges.some(([a,b=a])=>char.codePointAt(0)>=a && char.codePointAt(0)<=b);
    for(const ch of '“中文”《排版》……铼，。') assert.ok(matches(ch));
    for(const ch of 'DSH v1.2 don’t') assert.ok(!matches(ch));
    const css = layout(presets[id]);
    assert.match(css,/line-break:strict;text-autospace:ideograph-alpha ideograph-numeric/);
    assert.match(css,/code,kbd,samp,pre\)\{letter-spacing:normal;text-autospace:no-autospace/);
    primary.release();assert.equal(fonts.size,1);preview.release();assert.equal(fonts.size,0);
  }
  assert.deepEqual(loaded,['DCS-hanSans','DCS-hanSerif']);
});
test('Source Han presets keep saved typography, colors and original Noto selections available',async()=>{
  const data = new Map(), {presets,restore,createStore}=load(data), store=createStore(host());
  const custom={...presets.essay,zh:'hanSans',latin:'lora',bg:[0,0,100],ink:[230,80,30]};
  await store.apply('custom',custom,false);
  assert.equal(restore().c.zh,'hanSans');assert.equal(restore().c.latin,'lora');
  for (const id of ['hanSans','hanSerif','technical','essay']) {
    await store.apply(id,presets[id],false);
    assert.equal(restore().id,id);assert.equal(restore().custom.zh,'hanSans');
    assert.deepEqual([...restore().custom.ink],custom.ink);assert.deepEqual([...restore().custom.bg],custom.bg);
  }
  assert.equal(presets.technical.zh,'noto-sans');assert.equal(presets.essay.zh,'noto-serif');
});
test('process labels follow host size without shrinking the disclosure targets', () => {
  const { presets, layout } = load();
  const css = layout(presets.technical);
  const size = 'min(var(--dsh-content-font-size,14px) - 1px,max(12px,var(--dsh-content-font-size,14px) * .8125))';
  const header = css.split('\n').find(line => line.includes('button[data-process-activity]'));
  assert.ok(header.includes(`font-size:${size};font-weight:400`));
  assert.doesNotMatch(header,/height:|padding:|margin:|pointer-events:|display:/);
  assert.ok(css.includes(`[data-chat-flow-kind="context"] [data-disclosure-row]{--dsh-content-font-size-secondary:${size}}`));
  assert.doesNotMatch(css,/\[data-chat-flow\] \[data-disclosure-row\]|\[data-step-process-content\] *\{/);
});
test('body, emphasis and heading hierarchy stay distinct across reading styles', () => {
  const { presets, layout, restore } = load(new Map([
    ['dsh-focus-chat:preset','custom'],
    ['dsh-focus-chat:custom',JSON.stringify({zh:'kai',latin:'inter',lh:1.65})],
  ]));
  assert.equal(presets.technical.lh,1.95);
  assert.equal(restore().c.lh,1.65);
  for (const c of Object.values(presets)) {
    assert.ok(c.lh >= 1.8 && c.lh <= 2);
    const css = layout(c);
    assert.ok(css.includes(`line-height:${c.lh};font-weight:400;`));
    assert.match(css,/strong,b\):not\(pre \*,code \*,kbd \*,samp \*\)\{font-weight:600\}/);
    assert.match(css,/text-wrap:balance;line-height:1\.45;font-weight:700/);
    const sizes = Array.from(css.matchAll(/ > h(\d)\{font-size:([.\d]+)em\}/g), m=>[Number(m[1]),Number(m[2])*16]);
    assert.deepEqual(sizes,[[1,27],[2,24],[3,21],[4,19],[5,18],[6,17]]);
  }
});
test('legacy custom combinations migrate and malformed state cannot inject CSS', () => {
  const data = new Map([['dsh-focus-chat:preset','custom'],['dsh-focus-chat:custom',JSON.stringify({zh:'kai',latin:'inter',width:720,track:.025,lh:1.65,size:18,accent:'#112233'})]]);
  const { restore, normalize, layout } = load(data);
  assert.equal(restore().c.gap,16);
  assert.equal(restore().c.track,.025);
  assert.equal(restore().c.accent,'#112233');
  const c = normalize({zh:'kai',latin:'lora',width:9999,size:-2,accent:'red}body{display:none',tone:'constructor'});
  assert.equal(c.width,860); assert.equal(c.size,10); assert.doesNotMatch(layout(c),/display:none/);
  data.set('dsh-focus-chat:custom','{!'); assert.equal(restore().id,'bookshelf');
  data.set('dsh-focus-chat:preset','__proto__'); assert.equal(restore().id,'bookshelf');
});
test('no writes on open, pause, or reapplying identical settings', async () => {
  const { createStore,presets } = load(); const h = host(); const store = createStore(h);
  store.pause(); assert.ok(store.get().paused); store.pause();
  assert.deepEqual(h.calls,[]);
  await store.apply('bookshelf',presets.bookshelf,false);
  assert.deepEqual(h.calls,['describe']); assert.equal(store.get().message,'saved');
});
test('explicit compact option writes only changed fields with fresh revisions', async () => {
  const { syncSettings,COMPACT } = load(); const h = host();
  await syncSettings(h,16,true);
  assert.deepEqual(h.calls,['describe','ui-theme','ui-chat','describe']);
  assert.deepEqual(h.namespaces[1].value,{...COMPACT});
  await syncSettings(h,18,true);
  assert.deepEqual(h.calls.slice(4),['describe','ui-theme','describe']);
});
test('two consecutive custom changes produce distinct snapshots and survive reopening', async () => {
  const data = new Map(); const { createStore,presets,restore } = load(data); const h = host(); const store = createStore(h);
  const events = []; const unsubscribe = store.subscribe(()=>events.push(store.get()));
  await store.apply('bookshelf',{...presets.bookshelf,latin:'lora'},false);
  const before = store.get();
  await store.apply('custom',{...before.c,zh:'noto-serif',width:740,tone:'sage'},false);
  assert.notEqual(store.get(),before); assert.equal(restore().c.width,740); assert.equal(restore().c.zh,'noto-serif');
  assert.equal(restore().c.tone,'sage'); assert.equal(restore().c.latin,'lora');
  assert.deepEqual(h.calls,['describe','describe']);
  unsubscribe(); store.pause(); assert.equal(events.length,4);
});
test('failed, stale or unconfirmed writes do not commit the draft', async () => {
  for (const reason of ['revision','write','readback']) {
    const data = new Map(); const { createStore,presets } = load(data); const h = host();
    if (reason==='revision') delete h.namespaces[0].revision;
    else h.mutate = async () => ({ok:reason==='readback'});
    const store = createStore(h);
    await store.apply('technical',{...presets.technical,width:720},false);
    assert.equal(store.get().id,'bookshelf'); assert.equal(store.get().message,'retry'); assert.equal(data.size,0);
    assert.equal(store.get().busy,false);
  }
});
test('paper tints preserve primary text contrast against both DSH theme surfaces', () => {
  const {tones,surface} = load();
  const luminance = rgb => rgb.reduce((sum,v,i) => {
    const x = v/255;
    return sum + [0.2126,0.7152,0.0722][i] * (x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
  },0);
  for (const [bg,fg] of [[[255,255,255],[15,17,21]],[[35,35,36],[249,250,251]]]) {
    for (const [tone,color] of Object.entries(tones)) {
      const opacity = color ? Number(surface({tone}).match(/(\d+)%/)[1])/100 : 0;
      const tint = color ? color.slice(1).match(/../g).map(v=>parseInt(v,16)) : bg;
      const background = luminance(bg.map((v,i) => v*(1-opacity)+tint[i]*opacity));
      const text = luminance(fg);
      assert.ok((Math.max(text,background)+.05)/(Math.min(text,background)+.05) >= 7, tone);
    }
  }
});
test('headline, emphasis, text, quote and status contrast follow the actual surface', () => {
  const {presets,palette,layout,toHsl} = load();
  function contrast(bg,ink) {
    const lum = hex=>[.2126,.7152,.0722].reduce((sum,v,i)=>{
      const channel=parseInt(hex.slice(1+2*i,3+2*i),16)/255;
      return sum+v*(channel<=.04045 ? channel/12.92 : ((channel+.055)/1.055)**2.4);
    },.05);
    return Math.max(lum(bg)/lum(ink),lum(ink)/lum(bg));
  }
  for (const c of Object.values(presets)) for (const theme of [true,false,'#232324']) {
    const {base,paper:p}=palette(c,theme), css=layout(c,theme);
    const ranks=[p.heading,p.strong,p.ink,p.quiet].map(v=>contrast(p.bg,v)).concat(contrast(base.bg,base.hint));
    assert.ok(ranks.every((v,i)=>v>=4.5 && (!i || v<ranks[i-1])),String(ranks));
    for (const ink of [p.heading,p.strong,p.ink,p.quiet,base.hint]) assert.ok(css.includes(`{color:${ink}}`));
    assert.ok(css.includes(`[data-chat-running]{color:${base.hint}}`));
  }
  for (let l=0;l<=100;l+=2) for (const ink of [undefined,toHsl('#235b64'),[280,55,80],[0,0,0],[0,0,100]]) {
    const c={...presets.technical,bg:[210,8,l],ink};
    const {base,paper:p}=palette(c);
    const ranks=[p.heading,p.strong,p.ink,p.quiet].map(x=>contrast(p.bg,x));
    assert.ok(ranks.every((v,i)=>v>=4.5 && (!i || v<=ranks[i-1]+1e-6)),String(ranks));
    assert.ok(contrast(base.bg,base.hint)>=4.5);
  }
  assert.match(layout({...presets.technical,bg:toHsl('#666666')}),/\[data-chat-flow\] \[data-step-process-body\] \[data-chat-flow-kind="context"\] \[data-disclosure-row\]\{color:var\(--dsw-alias-label-primary/);
});
test('color picker round-trips exact RGB and retains hue through neutral colors', () => {
  const { toHsl, fromHsl, normalize, presets } = load();
  for (const [angle,hex] of [[0,'#ff0000'],[60,'#ffff00'],[120,'#00ff00'],[180,'#00ffff'],[240,'#0000ff'],[300,'#ff00ff'],[360,'#ff0000']]) {
    assert.equal(fromHsl([angle,100,50]),hex);
  }
  for (let n=0; n<=0xffffff; n+=4093) {
    const hex = '#'+n.toString(16).padStart(6,'0');
    const c = normalize({...presets.technical,bg:toHsl(hex)});
    assert.equal(fromHsl(c.bg),hex);
  }
  assert.equal(toHsl('#888888',[235,60,30])[0],235);
  assert.deepEqual([...toHsl('#ffffff',[235,60,30])],[235,60,100]);
  for (const v of ['#11111','#00000000','#gg8271','#001122;']) assert.equal(toHsl(v),null);
});
test('chat background and tinted paper independently keep at least 4.5:1 text contrast', () => {
  const { palette, tones, toHsl, layout, presets } = load();
  const lum = hex => hex.slice(1).match(/../g).reduce((y,channel,i)=>{
    const v = parseInt(channel,16)/255;
    return y+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  },0);
  for (const tone of Object.keys(tones)) for (const hex of ['#000000','#ffffff','#777777','#757575','#0011ef','#09ff0a','#be2244','#f8f2e6']) {
    const c = {...presets.technical,tone,bg:toHsl(hex)}, {base,paper} = palette(c);
    assert.equal(base.bg,hex);
    for (const {bg,ink,ratio} of [base,paper]) {
      const a=lum(bg)+.05,b=lum(ink)+.05;
      assert.ok(Math.max(a/b,b/a)>=4.5);
      assert.ok(Math.abs(ratio-Math.max(a/b,b/a))<1e-6);
    }
    const css = layout(c);
    assert.ok(css.includes(`:has(> [data-chat-flow]){background-color:${hex}}`));
    assert.ok(css.includes(`{color:${paper.ink}}`));
    assert.doesNotMatch(css,/data-composer-seat|data-conversation-scroll|:root|--dsw-alias-bg-base:/);
  }
});
test('background only persists after successful apply and resets without losing other axes', async () => {
  const data = new Map(), { presets, createStore, restore, normalize, layout } = load(data);
  const h = host(), store = createStore(h), draft = {...presets.bookshelf, bg:[360,70,40],tone:'sage'};
  assert.equal(restore().c.bg,undefined);
  await store.apply('bookshelf',draft,false);
  assert.equal(restore().id,'custom'); assert.deepEqual([...restore().c.bg],draft.bg);
  assert.deepEqual(h.calls,['describe']);
  await store.apply('custom',{...draft,bg:undefined},false);
  assert.equal(restore().c.bg,undefined); assert.equal(restore().c.tone,'sage');
  assert.equal(restore().c.latin,draft.latin);
  for (const bg of [[10,0],[10,50,120],[361,0,50],[0,-1,0],[NaN,2,0],'blue', [0,'0;display:none',1]]) {
    const c = normalize({...draft,bg});
    assert.equal(c.bg,undefined); assert.doesNotMatch(layout(c),/display:none|data-conversation-overscroll/);
  }
});
test('ink preserves chosen color when readable, corrects only lightness, and reacts to theme changes', () => {
  const { presets, tones, palette, toHsl, layout } = load();
  const c = {...presets.library,ink:toHsl('#26456f')};
  assert.equal(palette(c,false).paper.ink,'#26456f');
  assert.ok(palette(c,true).paper.adjusted);
  assert.doesNotMatch(layout(c,true),/data-conversation-overscroll/);
  assert.ok(layout(c,true).includes(`{color:${palette(c,true).paper.ink}}`));
  assert.ok(layout(c,false).includes('{color:#26456f}'));
  const nearWhite = palette({...c,bg:toHsl('#767676'),ink:toHsl('#eeeeee')}).paper;
  assert.equal(nearWhite.ink,'#ffffff');
  for (const tone of Object.keys(tones)) for (const hex of ['#ffffff','#000000','#777777','#00ff00','#f8f2e6']) {
    for (const ink of [toHsl(hex),[30,100,50],[230,80,80],[180,35,15]]) {
      const {paper} = palette({...c,tone,ink,bg:toHsl(hex)});
      assert.ok(paper.ratio>=4.5 && paper.ink !== paper.bg);
    }
  }
});
test('both color editors render and each picker, HEX field, HSL input and reset targets its own color', () => {
  const h = (type,props,...children)=>({type,props,children:children.flat()});
  const {ColorEditor,copy,fromHsl,presets} = load(new Map(),{h});
  const c = {...presets.essay,bg:[220,20,90],ink:[35,40,20]};
  for (const field of ['ink','bg']) {
    let value;
    const node = ColorEditor({field,c,t:k=>copy.zh[k],setRaw:()=>{},set:v=>{value=v;}});
    const [,picker,hex,reset] = node.children[0].children;
    assert.equal(picker.props.value,fromHsl(c[field]));
    assert.equal(hex.props.value,picker.props.value);
    picker.props.onChange({target:{value:'#224488'}}); assert.equal(fromHsl(value),'#224488');
    hex.props.onChange({target:{value:'336699'}}); assert.equal(fromHsl(value),'#336699');
    hex.props.onChange({target:{value:'bad'}}); assert.equal(fromHsl(value),'#336699');
    for (const [i,channel] of node.children.slice(1,4).entries()) {
      for (const control of channel.children.slice(1,3)) {
        control.props.onChange({target:{valueAsNumber:67}});
        assert.deepEqual([...value],c[field].map((v,j)=>i===j?67:v));
      }
    }
    reset.props.onClick();assert.equal(value,undefined);
  }
});
test('ink and background survive independently and inline frames leave code blocks and links alone',async()=>{
  const {presets,createStore,restore,layout,normalize} = load();
  const store=createStore(host()), draft={...presets.bookshelf,ink:[120,80,60],bg:[225,25,10]};
  await store.apply('bookshelf',draft,false);
  assert.deepEqual([...restore().c.ink],draft.ink);
  await store.apply('custom',{...draft,ink:undefined},false);
  assert.equal(restore().c.ink,undefined);assert.deepEqual([...restore().c.bg],draft.bg);
  assert.equal(normalize({...draft,ink:[0,'0;opacity:0',80]}).ink,undefined);
  assert.match(layout(draft),/code:not\(pre \*,a \*,[^}]+\{border:1px solid color-mix/);
});
test('reading connects only to its own footer, regardless of mount order or footer replacement',()=>{
  const start=source.indexOf('    const seats='),end=source.indexOf('    function ReadingMeter(');
  let cleanup;
  const useSeat=runInNewContext(source.slice(start,end)+'\nuseSeat',{React:{useLayoutEffect:fn=>{cleanup=fn();}}});
  const bind=(...args)=>{useSeat(...args);return cleanup;};
  const seatA={},seatB={},historyA=[],historyB=[];
  const ref=seat=>({current:{closest:selector=>{assert.equal(selector,'[data-composer-seat]');return seat;}}});
  const first=ref(seatA),second=ref(seatB),replacement=ref(seatA);
  const stopA=bind(ref(seatA),'connect',target=>historyA.push(target));
  const removeB=bind(second,'target');
  const stopB=bind(ref(seatB),'connect',target=>historyB.push(target));
  const removeA=bind(first,'target');removeA();
  const removeNew=bind(replacement,'target');
  stopA();removeNew();stopB();removeB();
  assert.deepEqual(historyA,[undefined,first.current,undefined,replacement.current]);
  assert.deepEqual(historyB,[second.current]);
  const menu=menuFixture(),css=menu.panelCss('','');menu.dispose();
  assert.match(css,/\.dcs\.dcs-meter\{order:1;[^}]*flex:none/);
  assert.match(css,/\.dcs-closed\{display:contents\}/);
  assert.match(source,/target \? createPortal\(button,target\) : button/);
});
test('overlapping apply requests do not race and storage failures are reported', async () => {
  const data = new Map(); data.set = () => { throw Error('quota'); };
  const {createStore,presets} = load(data); const h = host(); const store = createStore(h);
  await Promise.all([store.apply('clear',presets.clear,false),store.apply('essay',presets.essay,false)]);
  assert.equal(store.get().id,'clear'); assert.equal(store.get().message,'volatile');
  assert.deepEqual(h.calls,['describe','ui-theme','describe']);
});
test('phone typography and pause never change the desktop pairing or shared host size',async()=>{
  const data=new Map(),h=host(),{createStore,presets}=load(data),pc=createStore(h),phone=createStore(h,true);
  await pc.apply('custom',{...presets.essay,lh:1.8,bg:[90,14,94],size:16},false);
  pc.pause();const savedDesktop=pc.get();h.calls.length=0;
  assert.equal(phone.get().paused,false);assert.equal(phone.get().id,'bookshelf');
  await phone.apply('custom',{...presets.technical,lh:2.05,size:22,bg:[224,12,12]},false);
  assert.deepEqual(h.calls,[]);assert.equal(h.namespaces[0].value.fontSize,16);
  phone.pause();assert.equal(createStore(h,true).get().paused,true);
  const before=phone.get().c;await phone.apply('custom',before,true);
  assert.equal(await phone.optimized(),true);assert.deepEqual(h.calls.filter(x=>x!=='describe'),['ui-chat']);
  assert.deepEqual(createStore(h,true).get().c,before);assert.deepEqual(createStore(h).get().c,savedDesktop.c);
  assert.equal(createStore(h).get().paused,true);assert.equal(createStore(h,true).get().paused,false);
});

function menuFixture(data=new Map()) {
  const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  function chunk(name){
    let api;
    const window={__ModuleLoader__:{load:m=>{api=m.factory(()=>({}));}},addEventListener(){},removeEventListener(){}};
    runInNewContext(readFileSync(new URL(`../client.${name}.js`,import.meta.url),'utf8'),{window,localStorage,setTimeout,clearTimeout});
    return api;
  }
  const {ideas}=chunk('hints'),composer=chunk('composer'),panel=chunk('panel');
  const dispose=composer.install({slots:{inject:(_,fn)=>fn(),register:()=>()=>{}},locale:{register:()=>()=>{}}});
  return {...panel,ideas,prediction:composer.prediction,dispose};
}
test('one click resumes the actual custom pairing, compacts chat and turns on all helpers without changing history scope',async()=>{
  const pref='dsh-focus-chat:',input='dsh-chat-style:composer',idea='dsh-chat-style:ideas';
  const data=new Map([[pref+'preset','custom'],[pref+'paused','1'],[idea,'off'],[input,'{"version":3,"mode":"off","scope":"workspace"}'],
    [pref+'custom',JSON.stringify({zh:'hanSans',latin:'inter',bg:[91,30,40],ink:[0,0,100],size:19})]]);
  const {enableAll,ideas,prediction,dispose}=menuFixture(data);
  const {createStore,COMPACT}=load(data),h=host(),store=createStore(h),before=store.get().c;
  const commands=[],plain={sessionId:'here',enabled:false,execute:async(...args)=>{commands.push(args);return {ok:true,value:{result:{kind:'success'}}};}};
  assert.equal(await store.optimized(),false);assert.equal(ideas.active(),false);assert.equal(prediction.active(),false);
  assert.deepEqual([...(await enableAll(store,plain,ideas,prediction))],[]);
  assert.deepEqual(commands,[['here','/chat-plain on']]);assert.equal(await store.optimized(),true);
  assert.equal(store.get().paused,false);assert.deepEqual(store.get().c,before);assert.deepEqual(h.namespaces[1].value,{...COMPACT});
  assert.deepEqual(JSON.parse(data.get(input)),{version:3,mode:'all',scope:'workspace'});assert.equal(data.get(idea),'on');
  assert.equal(ideas.saved(),true);assert.equal(prediction.active(),true);
  await enableAll(store,{...plain,enabled:true},ideas,prediction);
  assert.equal(commands.length,1);assert.deepEqual(h.calls.filter(v=>v!=='describe'),['ui-theme','ui-chat']);
  dispose();assert.equal(prediction.enable(),false);
});
test('unconfirmed or unavailable optimizations stay retryable, and missing session state never starts a write',async()=>{
  const data=new Map([['dsh-chat-style:ideas','off'],['dsh-chat-style:composer','{"mode":"off"}']]);
  const {enableAll,ideas,prediction,dispose}=menuFixture(data),h=host(),store=load(data).createStore(h);
  assert.deepEqual([...await enableAll(store,{},ideas,prediction)],['sync']);assert.deepEqual(h.calls,[]);
  const save=data.set;data.set=()=>{throw Error('quota');};
  const plain={sessionId:'here',enabled:false,execute:async()=>({ok:false})};
  assert.deepEqual([...await enableAll(store,plain,ideas,prediction)],['styleHost','ideas','prediction','plain']);
  assert.equal(ideas.saved(),false);assert.equal(prediction.active(),false);
  data.set=save;assert.deepEqual([...await enableAll(store,{...plain,enabled:true},ideas,prediction)],[]);
  assert.equal(ideas.saved(),true);assert.equal(prediction.active(),true);dispose();
});
test('the floating menu keeps an eight-pixel gap, clamps to the window and uses available height',()=>{
  const {placement,dispose}=menuFixture();
  for(const width of [300,360,760,1200])for(const left of [0,width/2,width-56]){
    const menuWidth=Math.min(442,width-24),p=placement({left,width:56,top:390,bottom:413},menuWidth,{width,height:440},36);
    assert.equal(p.bottom,58);assert.equal(p.top,null);assert.ok(p.left>=12&&p.left+menuWidth<=width-12);assert.equal(p.maxHeight,346);
  }
  assert.equal(placement({left:50,width:56,top:12,bottom:35},280,{width:400,height:600}).top,43);dispose();
});
test('outside clicks dismiss without stealing focus, Escape returns focus and nested model actions stay open',async()=>{
  const {watchPopup,dispose}=menuFixture(),events=new Map(),closed=[],inside=new WeakSet();let disconnects=0,submenu=false;
  const target={addEventListener:(k,fn)=>events.set(k,fn),removeEventListener:(k,fn)=>{assert.equal(events.get(k),fn);events.delete(k);}};
  const win={...target,setTimeout,clearTimeout,innerHeight:720,getComputedStyle:()=>({getPropertyValue:()=>''}),
    ResizeObserver:class {observe(){}disconnect(){disconnects++;}}};
  const btn={ownerDocument:{...target,defaultView:win,documentElement:{clientWidth:720}},getBoundingClientRect:()=>({top:620,left:312,bottom:642,width:56}),contains:n=>n===btn};
  const node={contains:n=>n===node,style:{},offsetWidth:300,querySelector:()=>submenu};
  const stop=watchPopup(node,btn,x=>closed.push(x),inside);assert.equal(node.style.bottom,'108px');
  const down=events.get('pointerdown'),key=events.get('keydown'),nested={target:{}};
  down({target:node});down({target:btn});down(nested);inside.add(nested);await new Promise(r=>setTimeout(r,5));assert.deepEqual(closed,[]);
  key({key:'Escape',isComposing:true});submenu=true;key({key:'Escape'});submenu=false;
  down({target:{}});await new Promise(r=>setTimeout(r,5));key({key:'Escape',stopPropagation(){},preventDefault(){}});
  assert.deepEqual(closed,[false,true]);stop();assert.equal(events.size,0);assert.equal(disconnects,1);dispose();
});
