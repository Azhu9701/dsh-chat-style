import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../client.composer.js',import.meta.url),'utf8');
function load(extra={}) {
  let chunk;
  const window={__ModuleLoader__:{load(c){chunk=c;}},...extra};
  runInNewContext(source,{window});
  assert.equal(chunk.id,'dsh-chat-style');
  assert.equal(chunk.chunk,'client.composer.js');
  return chunk.factory(name=>{assert.equal(name,'react');return {};});
}
const storage=data=>({getItem:key=>data[key]??null});
const prompt=(text,kind='user')=>({type:'event',event:{type:'user/message',data:{source:{kind},content:[{type:'text',text}]}}});
const stream=(...entries)=>{const snapshot={entries};return {getSnapshot:()=>snapshot};};

test('loading and installing does not require storage or send anything, cleanup is synchronous and idempotent',()=>{
  const active=new Set();
  const {install,Settings}=load({
    addEventListener(event){active.add(event);},removeEventListener(event){active.delete(event);},
  });
  assert.equal(typeof Settings,'function');
  const off=install({
    locale:{register(name,copy){assert.ok(copy.zh && copy.en);active.add(name);return ()=>active.delete(name);}},
    slots:{inject(name,fn){assert.ok(['conversation.input.dock','conversation.input.overlay'].includes(name));return fn();},
      register({name},view){assert.equal(typeof view,'function');active.add(name);return ()=>active.delete(name);}},
  });
  assert.equal(active.size,4);
  off();off();assert.equal(active.size,0);
  assert.doesNotMatch(source,/XMLHttpRequest|\.submit\(|\.innerHTML\b|\.appendChild\(|dsh\.conversation\.contentWidth/);
  assert.doesNotMatch(source,/\bfetch\(/);
});
test('fresh install, previous AI selection, local-only and disabled preferences migrate independently',()=>{
  const {readSettings}=load();
  const old={'codex-ui.composer.prediction':'continue','codex-ui.composer.history-scope':'workspace'};
  assert.deepEqual({...readSettings(storage({}))},{mode:'all',scope:'session'});
  assert.deepEqual({...readSettings(storage(old))},{mode:'continue',scope:'workspace'});
  for(const store of [storage({'dsh-chat-style:composer':'{'}),{getItem(){throw Error('denied');}},
    storage({'codex-ui.composer.prediction':'false','codex-ui.composer.history-scope':'global'})]) {
    assert.deepEqual({...readSettings(store)},{mode:'off',scope:'session'});
  }
  for(const [mode,version,expected] of [['all',2,'off'],['continue',2,'off'],['ai',2,'continue'],['off',3,'off'],['all',3,'all'],['continue',3,'continue']]){
    assert.equal(readSettings(storage({...old,'dsh-chat-style:composer':JSON.stringify({mode,version})})).mode,expected);
  }
});
test('Codex UI 2.4.26 history is read by exact scope, newest first and bounded',()=>{
  const {legacy}=load();
  const from=data=>storage({'michengai.codex-ui.input-history.v1':data});
  const saved=from(JSON.stringify({alpha:['old','',null,3,'ok','x'.repeat(8001)],'/repo':['shared'],other:['private']}));
  assert.deepEqual([...legacy(saved,'alpha')],['ok','old']);
  assert.deepEqual([...legacy(saved,'/repo')],['shared']);
  assert.equal(legacy(saved,'toString').length,0);
  for (const raw of ['[]','null','{','x'.repeat(1000001)]) assert.equal(legacy(from(raw),'alpha').length,0);
  assert.equal(legacy(from(JSON.stringify({s:Array(300).fill('a')})),'s').length,200);
});
test('only committed plain user prompts are eligible, excluding injected text, tool calls and attachments',()=>{
  const {prompts}=load();
  const media=prompt('photo');media.event.data.content.push({type:'image'});
  const multi=prompt('one');multi.event.data.content.push({type:'text',text:' two'});
  assert.deepEqual([...prompts([prompt('first'),media,prompt('hidden','system'),multi,prompt(' '),
    {type:'event',event:{type:'assistant/message'}},{...prompt('pending'),type:'transient'}])],['one two','first']);
  assert.equal(prompts(Array(300).fill(prompt('ok'))).length,200);
});
test('only a collapsed, up-to-date end caret can accept, and native menus take priority',()=>{
  const {atEnd}=load(),input={phase:'plain',draft:'ABC',draftRev:7},span={start:3,end:3,draftRev:7};
  const check=(state,selection,open=false)=>atEnd({...input,...state},{captureInsertion:()=>({...span,...selection})},{getSnapshot:()=>({open})});
  assert.deepEqual({...check()},span);
  for(const state of [{attachmentIds:['file']},{occurrences:[{}]},{phase:'sending'},{phase:'claimed'},{draft:'@ab'},{draft:'/ab'}]) assert.equal(check(state),undefined);
  for(const selection of [{start:1},{start:2,end:2},{draftRev:8}]) assert.equal(check({},selection),undefined);
  assert.equal(check({},{},true),undefined);
});
test('native session arrows win, fallback restores the empty draft and refuses to overwrite edits',()=>{
  const {createHistory,browse}=load();
  const session=createHistory(['older','oldest'],'',new Map());
  assert.equal(session.recall(stream(prompt('native'))),undefined);
  const list=session.recall(stream()), move=browse();
  assert.equal(move(-1,'draft',list),undefined);
  assert.equal(move(1,'',list),undefined);
  assert.equal(move(-1,'',list),'older');
  assert.equal(move(-1,'older',list),'oldest');
  assert.equal(move(1,'oldest',list),'older');
  assert.equal(move(1,'older',list),'');
  assert.equal(move(-1,'',list),'older');
  assert.equal(move(-1,'edited',list),undefined);
});
test('workspace suggestions are held in memory, never leaking to another directory or session mode',()=>{
  const {createHistory}=load(), workspaces=new Map(),directory='/a';
  const previous=createHistory([],directory,workspaces),live=stream(prompt('visible here'));
  assert.equal(previous.recall(live),undefined);
  previous.remember(live);
  const next=createHistory([],directory,workspaces);
  assert.deepEqual([...next.recall(stream(prompt('latest')))],['latest','visible here']);
  for(const scope of ['/b','']) assert.equal(createHistory([],scope,workspaces).list(stream()).length,0);
  for(let i=0;i<12;i++) createHistory([],`/${i}`,workspaces).remember(live);
  assert.equal(workspaces.size,10);
});
