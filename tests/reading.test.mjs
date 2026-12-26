import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
// Exercise the production functions inside the loader closure, without mounting UI.
function load(storage = new Map()) {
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
  return runInNewContext(source.slice(start,end) + '\n({zh,latin,presets,copy,tones,surface,normalize,restore,faces,loadBytes,layout,syncSettings,createStore,COMPACT})',
    { localStorage, require:modules, atob, Uint8Array });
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
  assert.equal(Object.keys(zh).length,8);
  assert.equal(Object.keys(latin).length,11);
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
  assert.equal(Object.keys(presets).length,13);
  for (const [id,c] of Object.entries(presets)) {
    assert.ok(copy.zh[id] && copy.en[id]);
    assert.deepEqual(normalize(c),c);
    assert.equal(faces(c.zh).length+faces(c.latin).length,3);
    const css = layout(c);
    assert.ok(css.includes(`line-height:${c.lh};`));
    assert.ok(css.includes(`"DCS-${c.latin}","DCS-${c.zh}"`));
    assert.match(css,/data-chat-flow-kind="assistant-step"/);
    assert.doesNotMatch(css,/:root|font-size:|--dsh-content-font-delta|\[data-turn-process\]/);
    assert.match(css,/letter-spacing:normal/);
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
test('overlapping apply requests do not race and storage failures are reported', async () => {
  const data = new Map(); data.set = () => { throw Error('quota'); };
  const {createStore,presets} = load(data); const h = host(); const store = createStore(h);
  await Promise.all([store.apply('clear',presets.clear,false),store.apply('essay',presets.essay,false)]);
  assert.equal(store.get().id,'clear'); assert.equal(store.get().message,'volatile');
  assert.deepEqual(h.calls,['describe','ui-theme','describe']);
});
