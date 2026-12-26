import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {EventEmitter} from 'node:events';
import {Readable} from 'node:stream';
import {registerPrediction} from '../prediction.js';
import {resolveOptions,predict} from '../prediction-engine.js';
import {buildPromptContext,normalizeCandidates,PREDICTION_CUES} from '../prediction-context.js';

const source=name=>readFileSync(new URL('../client.'+name+'.js',import.meta.url),'utf8');
function load(name,storage) {
  let chunk;
  runInNewContext(source(name),{window:{localStorage:storage,__ModuleLoader__:{load:c=>{chunk=c;}}},TextDecoder});
  assert.equal(chunk.chunk,`client.${name}.js`);
  return chunk.factory(()=>({}));
}
const caret=load('caret');
const owner={principal:{kind:'owner'}};
const msg=(role,text,kind=role)=>({role,source:{kind},content:[{type:'text',text}]});
const sample=[msg('user','会议纪要按负责人分组'),msg('user','内部信息','system'),
  {role:'assistant',content:[{type:'tool-call',name:'summarize',id:'task',arguments:'sample'}]},
  {role:'tool',content:[{type:'tool-result',toolCallId:'task',content:[{type:'text',text:'已分组'}]}]},
  msg('assistant','需要加上截止日期和优先级吗？')];
function fixture(messages=sample) {
  const routes=new Map(),calls=[],session={id:'one',seq:1,deriveMessages:()=>messages,
    requestHeader:()=>({config:{provider:'example',model:'fast',irrelevant:true}})};
  const ctx={webServer:{register(route){assert.equal(route.auth,'required');routes.set(route.path,route);return ()=>routes.delete(route.path);}},
    sessions:{get:id=>id==='one'?session:null},llm:{
      async resolveModelInfo(){return {reasoning:{efforts:[{id:'off'},{id:'low'},{id:'high'}]}};},
      async prepareCall(config){return {config,async *stream(options){calls.push(options);
        yield {type:'reasoning-delta',text:'private'};
        yield {type:'text-delta',text:'截止日期'};yield {type:'text-delta',text:'和优先级。\n负责人\n负责人'};
        yield {type:'finish',reason:{kind:'stop'}};
      }};},
    }};
  const close=registerPrediction(ctx);
  function post(body,peer=owner,route='/prediction/stream',method='POST',type='application/json') {
    const req=Readable.from([Buffer.from(JSON.stringify(body))]);req.method=method;req.headers={'content-type':type};
    const res=new EventEmitter();res.raw='';res.writeHead=(code,headers)=>{res.code=code;res.headers=headers;};
    res.write=s=>{res.raw+=s;};res.end=s=>{if(s)res.raw+=s;res.writableEnded=true;};
    const done=routes.get('/api/dsh-chat-style/composer'+route).handler(req,res,peer);
    return {res,done:Promise.resolve(done).then(()=>res)};
  }
  return {ctx,session,post,close,routes,calls};
}
const draft={sessionId:'one',mode:'continue',draft:'帮我加上'};
test('model and prediction routes require the owner, a live session and valid bounded input',async()=>{
  const f=fixture();
  for(const [body,peer,path,method,type,expected] of [
    [draft,{},'/models','GET',undefined,403],[draft,{principal:{kind:'guest'}},undefined,undefined,undefined,403],
    [draft,owner,undefined,'GET',undefined,405],[draft,owner,undefined,'POST','text/plain',415],
    [{...draft,draft:'a'.repeat(65537)},owner,undefined,undefined,undefined,400],
    [{...draft,mode:'other'},owner,undefined,undefined,undefined,400],
    [{...draft,draft:'密码：示例'},owner,undefined,undefined,undefined,400]]){
    assert.equal((await f.post(body,peer,path,method,type).done).code,expected);
  }
  assert.equal(JSON.parse((await f.post({...draft,sessionId:'expired'}).done).raw).reason,'session-not-live');
  assert.equal(f.calls.length,0);f.close();f.close();assert.equal(f.routes.size,0);
});
test('original continuation budget, separated transcript, tool results and incremental Chinese output',async()=>{
  const f=fixture();const res=await f.post(draft).done;
  assert.equal(res.code,200);assert.match(res.headers['content-type'],/event-stream/);assert.match(res.headers['cache-control'],/no-store/);
  const events=caret.parseSseText(res.raw);assert.deepEqual(Array.from(events,e=>e.type),['meta','delta','delta','done']);
  assert.deepEqual([...events.at(-1).items],['截止日期和优先级。','负责人']);
  const [call]=f.calls;assert.equal(call.maxTokens,1024);assert.equal(call.model,'fast');assert.equal(call.reasoningEffort,'off');
  assert.equal(call.purpose,'composer-prediction');assert.equal(call.tools,undefined);assert.equal(call.irrelevant,undefined);
  const prompt=call.messages[0].content[0].text;
  for(const part of ['会议纪要','需要加上','summarize','已分组','帮我加上',PREDICTION_CUES.continue])assert.ok(prompt.includes(part),part);
  assert.doesNotMatch(prompt,/内部信息/);assert.doesNotMatch(res.raw,/private/);f.close();
});
test('next suggestion only follows a completed assistant message, not an internal message',async()=>{
  for(const msgs of [[],[msg('user','请整理')],[msg('user','内部','runtime-context')]]){
    assert.equal(buildPromptContext({deriveMessages:()=>msgs},resolveOptions(),'next',''),null);
  }
  const f=fixture();await f.post({sessionId:'one',mode:'next'}).done;
  assert.match(f.calls[0].system,/follow-up suggestion/);assert.ok(f.calls[0].messages[0].content[0].text.endsWith(PREDICTION_CUES.next));f.close();
});
test('cache is keyed by session revision, draft, requested model and effort',async()=>{
  const f=fixture();await f.post(draft).done;
  const cached=JSON.parse((await f.post(draft,owner,'/prediction').done).raw);assert.equal(cached.cached,true);assert.equal(f.calls.length,1);
  f.session.seq++;await f.post(draft).done;assert.equal(f.calls.length,2);
  const route={provider:'other',model:'small',reasoningEffort:'high'};
  await f.post({...draft,route}).done;assert.equal(f.calls[2].model,'small');assert.equal(f.calls[2].reasoningEffort,'high');
  await f.post({...draft,route,draft:'请另列'}).done;assert.equal(f.calls.length,4);f.close();
});
test('disconnect and unloading each cancel an outstanding stream',async()=>{
  for(const action of ['disconnect','dispose']){
    const f=fixture();let ready;const began=new Promise(r=>{ready=r;});
    f.ctx.llm.prepareCall=async config=>({config,async *stream({signal}){
      ready(signal);await new Promise(r=>signal.addEventListener('abort',r,{once:true}));signal.throwIfAborted();
    }});
    const task=f.post(draft),signal=await began;
    if(action==='disconnect')task.res.emit('close');else f.close();
    assert.ok(signal.aborted);await task.done;assert.doesNotMatch(task.res.raw,/"done"/);f.close();
  }
});
test('the same route never publishes provider error text as a suggestion',async()=>{
  const f=fixture();f.ctx.llm.prepareCall=async()=>({async *stream(){yield {type:'finish',reason:{kind:'error',failure:{message:'provider details'}}};}});
  const result=await predict(f.ctx,resolveOptions(),f.session,f.session.id,'continue','帮我加上',new AbortController().signal);
  assert.deepEqual(result,{items:[],reason:'error'});f.close();
});
test('limits and original filtering for repeats, prompt echoes, NONE and truncated text',()=>{
  const opts=resolveOptions();assert.deepEqual([opts.maxMessages,opts.maxChars,opts.maxToolNotes,opts.timeoutMs,opts.maxSuggestions],[10,8000,6,20000,3]);
  const msgs=Array.from({length:16},(_,i)=>msg(i%2?'assistant':'user',`消息${i}行`));
  const prompt=buildPromptContext({deriveMessages:()=>msgs},opts,'continue','输入').prompt;
  assert.doesNotMatch(prompt,/消息5行/);assert.match(prompt,/消息6行/);
  const echo='重复句子'.repeat(14);
  assert.deepEqual(normalizeCandidates(`${echo}\n${PREDICTION_CUES.next}\n1. 润色\n2. 润色\nNONE\n不要`,3,'',PREDICTION_CUES.next,false,echo),['润色']);
  assert.deepEqual(normalizeCandidates('帮我写周报\nuser: 总结',3,'帮我写'),['周报','总结']);
  assert.equal(normalizeCandidates('字'.repeat(400),3,'')[0].length,240);
});
test('segmented UTF-8 stream matches buffered client fallback, including abort',async()=>{
  const encoded=Buffer.from('data: {"type":"delta","text":"你好"}\n\ndata: {"type":"done","items":["你好"]}\n\n');
  const stream=()=>Readable.toWeb(Readable.from([...encoded].map(byte=>Buffer.from([byte]))));
  const out=[];assert.ok(await caret.consumeStream(stream(),new AbortController().signal,e=>out.push(e)));
  assert.equal(JSON.stringify(out),JSON.stringify(caret.parseSseText(encoded.toString())));
  assert.equal(await caret.consumeStream(stream(),AbortSignal.abort(),()=>assert.fail()),false);
});
test('continuation has original CJK spacing, trigger exclusion and three-character streaming threshold',()=>{
  for(const [left,right,expected] of [['帮我','整理','整理'],['Review','tests',' tests'],['file ',' name','name'],['path/','name','name'],['note',',',',']])assert.equal(caret.joinContinuation(left,right),expected);
  for(const token of ['/help','打开 @abc','看看 /run'])assert.ok(caret.isTriggerToken(token));
  assert.equal(caret.isTriggerToken('打开 /docs 里的说明'),false);
  assert.equal(caret.streamingCandidate('一二','continue'),'');assert.equal(caret.streamingCandidate('一二三','continue'),'一二三');
  assert.equal(caret.streamingCandidate('NONE','next'),'');
});
test('Tab commits exactly once only when the original revision and collapsed end caret still match',()=>{
  const {insertCandidate}=load('overlay');const calls=[];
  const insert=(changes={},ok=true)=>insertCandidate({captureInsertion:()=>({draftRev:1,start:3,end:3,...changes}),insertText:(text,span)=>{calls.push({text,span});return ok;}},'帮我写',1,'周报');
  for(const change of [{start:2},{start:2,end:2},{draftRev:2}])assert.equal(insert(change),false);
  assert.equal(calls.length,0);assert.ok(insert());assert.equal(calls.length,1);assert.equal(calls[0].text,'周报');assert.equal(insert({},false),false);
});
test('the original model choice, including reasoning effort, round-trips without touching chat settings',()=>{
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const api=load('model',storage);assert.equal(api.getPredictionRoute(),null);
  const route={provider:'demo',model:'quick',reasoningEffort:'low'};api.setPredictionRoute(route);
  assert.deepEqual({...load('model',storage).getPredictionRoute()},route);assert.equal(data.size,1);
  api.setPredictionRoute(null);assert.equal(data.size,0);
});
