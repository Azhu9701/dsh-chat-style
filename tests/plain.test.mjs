import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join,resolve,dirname } from 'node:path';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { openDefaults,registerDefaults } from '../defaults.js';
import * as plugin from '../index.js';

async function fixture() {
  let definition, section, command, assemble, ready;
  const states = new Map();
  const scope = {
    sessionProjections: { register(unit) {
      definition = unit;
      return { stateOf: session => states.get(session) ?? unit.init() };
    } },
    commands:{ register(c) { command = c; } },
    systemPrompt:{ section(s) { section = s; } },
    on(type,handler) { assert.equal(type,'system-prompt/assemble'); assemble = handler; },
  };
  plugin.apply({inject(services,attach) { if(services.includes('commands'))ready = attach(scope); }});
  await ready;
  const send = (session,type,data) => {
    const state = states.get(session) ?? definition.init();
    const result = definition.apply(state,{type,data});
    states.set(session,result);
    return result;
  };
  return { definition, section, command, assemble, send };
}

test('only successful plain language commands affect their session', async () => {
  const { definition, section, command, send } = await fixture();
  const session = {}, other = {};
  const text = () => section.text({session});
  assert.equal(text(),''); assert.equal(section.text({}), '');
  assert.equal(command.handler({rawInput:' evil'}).kind,'error');
  const run = (id,args) => send(session,'command/run',{commandId:id,name:command.name,args});
  const finish = (id,kind) => send(session,'command/done',{commandId:id,kind});
  run('a',' on'); finish('a','error'); assert.equal(text(),'');
  const unchanged = run('b',' 开');
  assert.equal(finish('other','success'),unchanged);
  assert.equal(send(session,'assistant/message',{}),unchanged);
  assert.equal(text(),''); const state = finish('b','success');
  assert.match(text(),/表达偏好[\s\S]*通俗易懂/); assert.equal(section.text({session:other}),'');
  assert.equal(definition.wire.view(definition.stateSchema.parse(JSON.parse(JSON.stringify(state)))),true);
  assert.throws(()=>definition.stateSchema.parse({enabled:'true',pending:[]}));
  assert.throws(()=>definition.wire.viewSchema.parse('true'));
  assert.equal(command.handler({agent:{session},rawInput:' status'}).kind,'success');
  run('c',' off'); finish('c','success'); assert.equal(text(),'');
});

test('standalone rules take precedence without touching vocabulary or other sections', async () => {
  const { section, send, command, assemble } = await fixture();
  const session = {};
  send(session,'command/run',{name:command.name,commandId:'a',args:'on'});
  send(session,'command/done',{commandId:'a',kind:'success'});
  const own = {name:section.name,text:section.text({session})};
  const legacy = {name:'plain-talk',text:'original'};
  const vocab = {name:'plain-talk:vocab',text:'terms'};
  for (const entry of [legacy, {...legacy,text:' '}, {...legacy,retire:true}]) {
    const input = {sections:[own,entry,vocab],contexts:[],variables:{}};
    const result = await assemble(input,{},async()=>input);
    assert.equal(result.sections[0].text,entry === legacy ? '' : own.text);
    assert.equal(result.sections[1],entry); assert.equal(result.sections[2],vocab);
    assert.equal(result.contexts,input.contexts); assert.ok(own.text);
  }
});

// Run with the desktop Electron binary in Node mode. No live user data or model calls.
test('DSH command, projection and prompt services agree on state and withdrawal', {
  skip: !process.versions.electron || !process.env.DSH_INSTALL_DIR,
}, async t => {
  const load = createRequire(join(process.env.DSH_INSTALL_DIR,'package.json'));
  const { Context } = load('@deepseek-ai/cordis');
  const { SessionDataService, ArraySessionData } = load('@deepseek-ai/dsh-session-data');
  const ctx = new Context();
  const root=mkdtempSync(join(tmpdir(),'dsh-reading-'));
  t.after(async()=>{
    await ctx.storageDomain.get('chat_style_defaults')?.close();
    assert.equal(dirname(resolve(root)),resolve(tmpdir()));
    assert.match(root.split('/').pop(),/^dsh-reading-\w+$/);
    rmSync(root,{recursive:true});
  });
  await ctx.plugin(load('@deepseek-ai/dsh-storage').default);
  await ctx.plugin(load('@deepseek-ai/dsh-storage-json'),{root});
  await ctx.plugin(load('@deepseek-ai/dsh-storage-domain'),{backend:'json'});
  const prefs=await openDefaults(ctx);
  assert.equal(prefs.active(),false);
  await Promise.all([prefs.set(true),prefs.set(true)]);
  assert.equal(ctx.storageDomain.get('chat_style_defaults').global.get().length,1);
  await prefs.close();
  for (const entry of [SessionDataService,load('@deepseek-ai/dsh-session-projection').default,
    load('@deepseek-ai/dsh-commands').default,load('@deepseek-ai/dsh-system-prompt').default,plugin]) {
    await ctx.plugin(entry);
  }
  for(let i=0;i<100&&!ctx.storageDomain.get('chat_style_defaults');i++)await new Promise(resolve=>setTimeout(resolve,5));
  await new Promise(resolve => setImmediate(resolve));
  const first=async header=>{
    const fresh=new ArraySessionData({header,events:[],inheritedEventCount:0},ctx.sessionData);
    const session={id:header.id,surface:{nodes:[]},readonlyView:()=>fresh.readonlyView()};
    const assembled=await ctx.systemPrompt.assemble({session});
    const enabled=ctx.sessionProjections.getProjections(session).values.chatStylePlain;
    assert.equal(assembled.sections.filter(s=>s.name==='chat-style:plain'&&s.text).length,Number(enabled));
    return enabled;
  };
  const createdAt=Date.now();
  assert.equal(await first({id:'old',createdAt:0}),false);
  assert.equal(await first({id:'new',createdAt}),true);
  assert.equal(await first({id:'child',origin:'subagent',createdAt}),false);
  const data = new ArraySessionData({header:{id:'test'},events:[],inheritedEventCount:0},ctx.sessionData);
  const session = {id:'test',surface:{nodes:[]},readonlyView:()=>data.readonlyView(),append(type,payload) {
    if (type === 'system/message') this.surface.nodes.push(payload.message);
    const event = {type,data:payload,seq:data.seq}; data.append([event]); return event;
  }};
  const run = async arg => {
    const executed = await ctx.commands.execute({id:'test',session},`/chat-plain ${arg}`,[],new AbortController().signal);
    assert.equal(executed.result.kind,'success');
  };
  const check = async (enabled, present) => {
    const result = await ctx.systemPrompt.assemble({session});
    const own = result.sections.find(s=>s.name === 'chat-style:plain');
    assert.equal(Boolean(own.text),present);
    assert.equal(ctx.sessionProjections.getProjections(session).values.chatStylePlain,enabled);
    const messages = result.systemUpdates(false);
    for (const update of messages) session.append('system/message',update);
    return messages;
  };
  await check(false,false); await run('on');
  const injection = JSON.stringify(await check(true,true));
  assert.match(injection,/表达偏好[\s\S]*通俗易懂/);
  assert.match(injection,/`86ms`、`42 ms`/);
  assert.equal((await check(true,true)).length,0);
  const remove = ctx.systemPrompt.section({name:'plain-talk',order:55,text:'independent plugin'});
  await check(true,false); remove(); await check(true,true);
  await run('off'); assert.match(JSON.stringify(await check(false,false)),/no longer apply/);
});

test('default changes are owner-only, validated, durable and apply as of chat creation',async t=>{
  let route,stored=[],fail=false;
  t.mock.timers.enable({apis:['Date'],now:1000});
  const scope={storageDomain:{open:async spec=>({global:{get:()=>spec.global.schema.parse(stored),
    set:async v=>{if(fail)throw Error('disk');stored=v;}}})},webServer:{register:r=>{route=r;}}};
  const prefs=await openDefaults(scope);registerDefaults(scope,prefs);assert.equal(route.auth,'required');
  async function call(method,body,kind='owner',type='application/json',site='same-origin'){
    const request=Object.assign([body],{method,headers:{'content-type':type,'sec-fetch-site':site}});
    const result={};await route.handler(request,{writeHead:code=>result.code=code,end:text=>result.data=JSON.parse(text)},{principal:{kind}});return result;
  }
  const on='{"plain":true}';
  assert.equal((await call('GET',null,'guest')).code,403);
  assert.equal((await call('POST',on,'guest')).code,403);
  assert.equal((await call('POST',on,'owner','application/json','cross-site')).code,403);
  assert.equal((await call('POST',on,'owner','text/plain')).code,415);
  assert.equal((await call('POST','x'.repeat(129))).code,413);
  for(const value of ['null','{}','{','{"plain":1}','{"plain":true,"extra":1}'])assert.equal((await call('POST',value)).code,400);
  assert.deepEqual(stored,[]);fail=true;assert.equal((await call('POST',on)).code,503);fail=false;
  assert.deepEqual((await call('POST',on)).data,{plain:true});
  t.mock.timers.tick(100);await prefs.set(false);t.mock.timers.tick(100);await prefs.set(true);
  const reopened=await openDefaults(scope);
  assert.deepEqual([0,999,1000,1099,1100,1199,1200].map(createdAt=>reopened.forSession({createdAt})),[false,false,true,true,false,false,true]);
  assert.deepEqual((await call('GET')).data,{plain:true});
});
