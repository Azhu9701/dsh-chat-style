import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {Readable} from 'node:stream';
import test from 'node:test';
import {installContext} from '../reading-context.js';

const owner = {principal:{kind:'owner'}};
const headers = {host:'localhost:3000', origin:'http://localhost:3000', 'content-type':'application/json'};
const def = name => ({name, description:name, parameters:{type:'object', properties:{}},
  output:{schema:{type:'string'}, render:() => []}, execute:async () => ''});
function request(route, body, {method = body === undefined ? 'GET' : 'POST', peer = owner, extra = {}, socket} = {}) {
  const req = Object.assign(Readable.from(body === undefined ? [] : [typeof body === 'string' ? body : JSON.stringify(body)]),
    {method, headers:{...headers,...extra}, socket});
  let status;
  return new Promise((resolve,reject) => {
    const res = {writeHead(code,h) { status = code; assert.equal(h['Cache-Control'],'no-store'); },
      end(text) { resolve({status,data:JSON.parse(text)}); }};
    route.handler(req,res,peer).catch(reject);
  });
}

async function host(store = {}, webServer) {
  const events = {}, effects = [], registry = new Map(), sources = new Set();
  const emit = (event,...args) => events[event]?.(...args);
  const change = () => emit('tools/change');
  let route;
  function view(agent) {
    const map = new Map(registry);
    for (const source of sources) for (const t of source.getAll(agent)) {
      assert(!map.has(t.name), 'duplicate tool ' + t.name);
      map.set(t.name, t);
    }
    for (const mask of agent?.masks ?? []) for (const name of mask) map.delete(name);
    return map;
  }
  function add(name) {
    assert(!view().has(name), 'global tool already exists');
    registry.set(name, def(name)); change();
    return () => { registry.delete(name); change(); };
  }
  const ctx = {
    inject:(_,install) => install(ctx), effect:create => effects.push(create()),
    on:(event,fn) => { events[event] = fn; },
    tools:{
      include(source) { sources.add(source); change(); effects.push(() => sources.delete(source)); },
      getAll:agent => agent?.ptc ? [def('run_code')] : [...view(agent).values()],
      getRegistration:(name,agent) => view(agent).get(name),
    },
    storageDomain:{async open(spec) {
      assert.equal(spec.global.initial,false);
      assert.throws(() => spec.global.schema.parse('false'));
      const get = () => spec.global.schema.parse(store.value ?? spec.global.initial);
      return {global:{get, async set(v) {
        if (store.fail) throw Error('read only');
        if (!store.silent) store.value = spec.global.schema.parse(v);
      }}, close:() => { store.closed = true; }};
    }},
    webServer:{protocol:'http:', port:3000, ...webServer, register(r) { route = r; return () => { route = undefined; }; }},
  };
  installContext(ctx);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(route.path,'/api/dsh-chat-style/context');
  assert.equal(route.auth,'required');
  function create(ptc = false, blocked = []) {
    const masks = new Set(), events = new Map();
    function restrict({deny}) {
      assert(deny.length);
      masks.add(deny); change();
      return () => { if (masks.delete(deny)) change(); };
    }
    if (blocked.length) restrict({deny:blocked});
    const agent = {masks, ptc, ctx:{tools:{restrict}}, session:{
      surface:{nodes:events.keys()}, eventAt:seq => events.get(seq),
      append(type,data,options) {
        const seq = options?.surfaceOp.startSeq ?? events.size + 1;
        events.set(seq,{type,data});
        this.surface.nodes = [...events.keys()];
      },
    }};
    emit('agent/created',{agent});
    return agent;
  }
  async function call(agent,name,args) {
    const value = await view(agent).get(name).execute(args,{agent});
    return name === 'context_inspect' ? value : JSON.parse(value);
  }
  const step = (agent,messages) => emit('agent/pre-step',{agent},async () => ({kind:'enter',startsRequestSeries:true,messages}));
  const assemble = (agent,sections) => emit('system-prompt/assemble',{}, {toolStep:{agent}},async () => ({sections}));
  return {create, view, emit, add, call, step, assemble, route, request:(...args) => request(route,...args),
    close:() => effects.reverse().forEach(dispose => dispose())};
}

test('owner-only same-origin route, input boundaries, persistence and failed writes', async () => {
  const store = {}, h = await host(store);
  assert.deepEqual(await h.request(),{status:200,data:{enabled:false,external:false}});
  for (const body of [undefined,{enabled:true}]) {
    for (const peer of [null,{principal:{kind:'member'}}]) assert.equal((await h.request(body,{peer})).status,403);
    for (const extra of [{origin:'null'}, {origin:'http://other:3000'}, {origin:'https://localhost:3000'},
      {'sec-fetch-site':'cross-site'}, {'sec-fetch-site':'same-site'}]) {
      assert.equal((await h.request(body,{extra})).status,403);
    }
  }
  assert.equal((await h.request({}, {method:'DELETE'})).status,405);
  assert.equal((await h.request({}, {extra:{'content-type':'text/plain'}})).status,415);
  assert.equal((await h.request(' '.repeat(129))).status,413);
  for (const b of ['{',null,[],true,{}, {enabled:1}, {enabled:'true'}, {enabled:true,external:false}]) {
    assert.equal((await h.request(b)).status,400);
  }
  assert.deepEqual(store,{});
  store.fail = true;
  assert.equal((await h.request({enabled:true})).status,503);
  store.fail = false; store.silent = true;
  assert.equal((await h.request({enabled:true})).status,503);
  store.silent = false;
  assert.deepEqual(await h.request({enabled:true}), {status:200,data:{enabled:true,external:false}});
  h.close(); assert(store.closed);
  const restored = await host(store);
  assert.equal((await restored.request()).data.enabled,true);
  await Promise.all([false,true,false].map(enabled => restored.request({enabled})));
  assert.equal(store.value,false);
});

test('Desktop local forwarding without browser metadata stays bound to the authenticated host', async () => {
  const h = await host();
  const extra = {origin:undefined, host:'127.0.0.1:3000'};
  const socket = {remoteAddress:'127.0.0.1'};
  for (const options of [{peer:null}, {socket:{remoteAddress:'192.0.2.1'}}, {extra:{...extra,host:'127.0.0.1:4000'}},
    {extra:{...extra,origin:'http://other:3000'}}, {extra:{...extra,'sec-fetch-site':'cross-site'}}]) {
    assert.equal((await h.request({enabled:true},{extra,socket,...options})).status,403);
  }
  assert.equal((await h.request({enabled:true},{extra,socket})).status,200);
});

test('loopback HTTP POST with the Desktop forwarder’s header shape', async t => {
  let route;
  const server = createServer((req,res) => route.handler(req,res,owner));
  await new Promise((resolve,reject) => server.once('error',reject).listen(0,'127.0.0.1',resolve));
  t.after(() => server.close());
  const {port} = server.address();
  const h = await host({}, {port});
  route = h.route;
  const url = `http://127.0.0.1:${port}${route.path}`;
  const result = await fetch(url,{method:'POST', headers:{'content-type':'application/json'}, body:'{"enabled":true}'});
  assert.equal(result.status,200);
  assert.deepEqual(await result.json(),{enabled:true,external:false});
  const cross = await fetch(url,{method:'POST',headers:{'content-type':'application/json',origin:'http://localhost'},body:'{"enabled":false}'});
  assert.equal(cross.status,403);
  assert.equal((await h.request()).data.enabled,true);
});

const message = (text,kind = 'user') => ({role:'user',source:{kind},content:[{type:'text',text}]});
test('new Agents only, bounded native activation, hints, permission changes, cleanup', async () => {
  const h = await host();
  const names = Array.from({length:9}, (_,i) => 'item_' + i);
  for (const name of ['read','weather','weather_delete','blocked',...names]) h.add(name);
  const old = h.create();
  await h.request({enabled:true});
  assert(h.view(old).has('weather')); assert(!h.view(old).has('context_search'));
  const a = h.create(false,['blocked']), b = h.create();
  assert.deepEqual([...h.view(a).keys()],['read','context_search','context_activate']);
  const search = query => h.call(a,'context_search',{query});
  assert.equal((await search('天气')).items[0].name,'weather');
  assert.equal((await search('blocked')).total,0);
  assert.equal((await search('')).next,8);
  const user = message('查询天气');
  const first = await h.step(a,[user]);
  assert.equal(first.messages[0],user); assert.equal(first.startsRequestSeries,true);
  assert.match(first.messages[1].content[0].text,/weather/);
  assert.doesNotMatch(first.messages[1].content[0].text,/delete/);
  assert.equal((await h.step(a,[user])).messages.length,1);
  for (const item of first.messages) a.session.append('user/message',item);
  const result = await h.call(a,'context_activate',{names:['blocked','read','weather','weather',...names]});
  assert.equal(result.activated.length,6); assert.deepEqual(result.unknown,['blocked']);
  assert.deepEqual(result.alreadyActive,['read']); assert(h.view(a).has('weather')); assert(!h.view(b).has('weather'));
  const unblock = a.ctx.tools.restrict({deny:['weather']});
  assert.equal((await search('weather')).items.some(t => t.name === 'weather'),false);
  unblock(); assert(!h.view(a).has('weather'));
  h.emit('agent/turn-stopping',{agent:a});
  assert.equal(a.session.eventAt(1).data,user);
  assert.match(a.session.eventAt(2).data.content[0].text,/released/);
  assert(!h.view(a).has('item_0'));
  await h.request({enabled:false});
  assert(h.view(h.create()).has('weather')); assert(!h.view(a).has('weather'));
  h.emit('agent/disposed',{agent:a}); assert.equal(a.masks.size,1); assert(!h.view(a).has('blocked'));
  h.close(); assert.equal(b.masks.size,0); assert(h.view(b).has('weather'));
});

test('external can register in either order, no double contributions or preference overwrite', async () => {
  const h = await host({value:true}); h.add('weather');
  const a = h.create(), stale = h.view(a).get('context_search');
  const {messages} = await h.step(a,[message('天气')]);
  a.session.append('user/message',messages[1]);
  const independent = {...messages[1],source:{kind:'plugin:aiman-context-manager'}};
  a.session.append('user/message',independent);
  const remove = ['context_search','context_activate','context_read','context_inspect'].map(h.add);
  assert.deepEqual((await h.request({enabled:false})).data,{enabled:true,external:true});
  assert.equal(a.masks.size,0);
  h.emit('agent/turn-stopping',{agent:a});
  assert.match(a.session.eventAt(1).data.content[0].text,/released/);
  assert.equal(a.session.eventAt(2).data,independent);
  await assert.rejects(stale.execute({query:''},{agent:a}),/inactive/);
  for (const agent of [a,h.create()]) {
    assert.equal(h.view(agent).get('context_search'),h.view().get('context_search'));
    assert.equal((await h.step(agent,[message('天气')])).messages.length,1);
  }
  for (const stop of remove) stop();
  assert.deepEqual((await h.request()).data,{enabled:true,external:false});
  assert(!h.view(a).has('context_search'));
  assert(!h.view(h.create()).has('weather'));
  assert.equal(h.create(false,['context_activate']).masks.size,1);
});

function sdkFor(view) {
  return 'Keep these instructions.\n' + [...view.keys()].map(name =>
    'Available `run_code` tool `' + name + '`:\n\n' + name + '\n```ts\ntools.' + name + ': (args: {}) => Promise<string>\n```').join('\n\n');
}
test('PTC projection, searchable skills, authorized signatures, recall references and fallback', async () => {
  const h = await host({value:true});
  for (const name of ['skill','read','weather', 'mcp__lightpanda__tree','item_0','item_1','item_2','item_3']) h.add(name);
  const agent = h.create(true), b = h.create(true);
  const raw = sdkFor(h.view(agent)).replace('\n\nweather\n','\n\nweather' + '🌧'.repeat(7000) + '\n');
  const original = [{name:'tools:sdk',text:raw},{name:'mcp:lightpanda',text:'Credentials: keep\n\nReading pages (cheap → expensive)'}];
  const result = await h.assemble(agent,original);
  assert.match(result.sections[0].text,/Keep these instructions/);
  assert.doesNotMatch(result.sections[0].text,/tools\.weather/);
  assert.match(result.sections[1].text,/Credentials: keep/);
  const inspect = args => h.call(agent,'context_inspect',args);
  assert.match(await inspect({name:'mcp__lightpanda__tree',guide:true}),/Reading pages/);
  const ref = (await inspect({name:'weather'})).match(/ref:"(\w+)"/)[1];
  const page = await h.call(agent,'context_read',{ref});
  assert.equal([...page.text].length,4000); assert.equal(page.next,4000);
  await assert.rejects(h.call(b,'context_read',{ref}),/unavailable/);
  const catalog = {...message('skills'), source:{kind:'skill-catalog',entries:[{name:'forecast',description:'weather'}]}};
  const memory = message('<openviking-context><memory>weather</memory><memory>' + 'z'.repeat(4100) + '</memory></openviking-context>','plugin:openviking');
  const profile = message('<openviking-context source="session-start">profile</openviking-context>','plugin:openviking');
  const user = message(memory.content[0].text);
  const first = await h.step(agent,[user,catalog,memory,memory,profile]);
  assert.equal(first.messages[0],user); assert.equal(first.messages[1].source,catalog.source);
  assert.match(first.messages[1].content[0].text,/Skill index/); assert.equal(first.messages[3],profile);
  const recall = first.messages[2].content[0].text;
  assert.match(recall,/<memory>weather<\/memory>/); assert(recall.length < 3500);
  const key = recall.match(/ref (\w+)/)[1];
  assert.equal((await h.call(agent,'context_read',{ref:key})).text,memory.content[0].text.slice(0,4000));
  assert.equal((await h.call(agent,'context_search',{query:'天气',kind:'skill'})).items[0].name,'forecast');
  for (const m of first.messages) agent.session.append('user/message',m);
  assert.equal((await h.step(agent,[catalog,memory])).messages.length,0);
  agent.ctx.tools.restrict({deny:['weather']});
  await assert.rejects(h.call(agent,'context_read',{ref}),/unavailable/);
  await assert.rejects(inspect({name:'weather'}),/unavailable/);
  assert.equal((await h.assemble(agent,original)).sections,original);
  for (const row of [{text:'unknown'}, {text:raw,retire:true}, {text:raw,complete:true}]) {
    const sections = [{name:'tools:sdk',...row}];
    assert.equal((await h.assemble(b,sections)).sections,sections);
    assert.equal((await h.step(b,[catalog])).messages[0],catalog);
  }
});

// Also runnable with DSH's Electron binary in Node mode. No profile or disk
// storage is opened. Use the shipped scoped registry and SDK renderer directly.
const load = process.versions.electron && process.env.DSH_INSTALL_DIR && createRequire(process.env.DSH_INSTALL_DIR + '/package.json');
test('installed PTC renderer produces a smaller SDK with retrievable exact bindings', {skip:!load}, async () => {
  const {renderToolsSdk} = load('@deepseek-ai/dsh-tool-registry-ptc');
  const h = await host({value:true});
  h.add('read');
  for (let i = 0; i < 30; i++) h.add('weather_' + i);
  const agent = h.create(true);
  const raw = renderToolsSdk([...h.view(agent).values()].map(t => ({...t,output:t.output.schema})));
  const result = await h.assemble(agent,[{name:'tools:sdk',text:raw}]);
  const text = result.sections[0].text;
  assert(text.length < raw.length);
  assert.match(text,/tools\.context_search/);
  assert.doesNotMatch(text,/tools\.weather_0/);
  const block = await h.call(agent,'context_inspect',{name:'weather_0'});
  assert(raw.includes(block));
});

test('installed DSH ToolsService permits hot takeover without a duplicate registration',
  {skip:!load}, async () => {
    const {Context} = load('@deepseek-ai/cordis');
    const {createScope} = load('@deepseek-ai/dsh-scope');
    const {ToolsService} = load('@deepseek-ai/dsh-tools');
    const {NativeToolRegistry} = load('@deepseek-ai/dsh-tools/pipeline');
    const ctx = new Context();
    ctx.provide('systemPrompt',{tools(){}});
    ctx.provide('agents',{});
    const {DomainFacility} = load('@deepseek-ai/dsh-storage-domain');
    let route, stored = null;
    const unit = {loadAll:async () => ({global:stored,tables:{}}), setGlobal:async value => { stored = value; }, close() {}};
    const storage = {backend:{get:() => ({kv:{open:async () => unit}})}};
    ctx.provide('storageDomain',new DomainFacility({storage,emit(){}},{backend:'memory'}));
    ctx.provide('webServer',{protocol:'http:',register(r) { route = r; return () => {}; }});
    const tools = ctx.plugin(ToolsService);
    let host;
    ctx.inject(['tools'],scope => { host = scope; });
    const plugin = ctx.plugin({apply:installContext});
    await new Promise(resolve => setImmediate(resolve));
    assert.equal((await request(route)).data.enabled,false);
    assert.equal((await request(route,{enabled:true})).status,200); assert.equal(stored,true);
    const agent = {}, scope = createScope(host,agent);
    agent.ctx = scope.ctx;
    host.tools.setRoot(new NativeToolRegistry('test'));
    for (const name of ['read','weather','blocked']) host.tools.register(def(name));
    agent.ctx.tools.restrict({deny:['blocked']});
    await host.serial('agent/created',{agent});
    const names = () => host.tools.getAll(agent).map(t => t.name);
    assert.deepEqual(names(),['read','context_search','context_activate']);
    const activate = host.tools.get('context_activate',agent);
    const result = JSON.parse(await activate.execute({names:['weather','blocked']},{agent}));
    assert.deepEqual(result.unknown,['blocked']); assert(names().includes('weather'));
    await host.serial('agent/turn-stopping',{agent}); assert(!names().includes('weather'));
    const stop = host.tools.register(def('context_search'));
    assert.deepEqual(names(),['read','weather','context_search']);
    stop(); assert.deepEqual(names(),['read','weather']);
    await plugin.dispose(); await scope.dispose(); await tools.dispose();
  });
