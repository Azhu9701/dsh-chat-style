import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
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
  plugin.apply({inject(_services,attach) { ready = attach(scope); }});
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
  assert.match(text(),/表达偏好/); assert.equal(section.text({session:other}),'');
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
}, async () => {
  const load = createRequire(join(process.env.DSH_INSTALL_DIR,'package.json'));
  const { Context } = load('@deepseek-ai/cordis');
  const { SessionDataService, ArraySessionData } = load('@deepseek-ai/dsh-session-data');
  const ctx = new Context();
  for (const entry of [SessionDataService,load('@deepseek-ai/dsh-session-projection').default,
    load('@deepseek-ai/dsh-commands').default,load('@deepseek-ai/dsh-system-prompt').default,plugin]) {
    await ctx.plugin(entry);
  }
  await new Promise(resolve => setImmediate(resolve));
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
  assert.match(JSON.stringify(await check(true,true)),/表达偏好/);
  assert.equal((await check(true,true)).length,0);
  const remove = ctx.systemPrompt.section({name:'plain-talk',order:55,text:'independent plugin'});
  await check(true,false); remove(); await check(true,true);
  await run('off'); assert.match(JSON.stringify(await check(false,false)),/no longer apply/);
});
