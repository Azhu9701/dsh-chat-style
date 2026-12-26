import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

function load(options={}) {
  const script=readFileSync(new URL('../client.hints.js',import.meta.url),'utf8');
  let registration;
  const window={__ModuleLoader__:{load:r=>{registration=r;}},matchMedia:()=>({matches:!!options.reduce}),...options.events};
  runInNewContext(script,{window,AbortSignal,TextDecoder,...options});
  assert.equal(registration.id,'dsh-chat-style');
  assert.equal(registration.chunk,'client.hints.js');
  return registration.factory(name=>name==='react-dom'?{createPortal:(child,target)=>({child,target})}:options.React||{});
}
test('Chinese labels cover the three wait states and preserve interpolation and other dictionary entries',()=>{
  const {install,words}=load();
  const original=Object.fromEntries(Object.keys(words).map(k=>[k,'old'+k]));
  const zh={...original,other:'未变'},en={'chat.deepDiving':'Deep diving'};
  let change;
  const locales=new Map([['zh',zh],['en',en]]);
  const drop=install({dicts:new Map([['chat',locales]]),subscribe(fn){change=fn;return ()=>{change=null;};}});
  assert.equal(zh['message.stepProcess.done.context'],'资料');
  assert.equal(zh['message.stepProcess.prepare.edit'],'准备');
  assert.equal(zh['message.stepProcess.edit'],'修改');
  assert.equal(zh['chat.deepDivingFor'].replace('{duration}','1分30秒'),'思考 01:30');
  assert.equal(zh['message.stepProcess.thinkingNext'],'思考');
  for (const [name,value] of Object.entries(words)) {
    if (!/\.(joinTwo|sharedPrefix|comma|more|deepDivingFor)$/.test(name)) assert.match(value,/^\p{Script=Han}{2}$/u,name);
  }
  assert.equal(zh.other,'未变');assert.equal(en['chat.deepDiving'],'Deep diving');
  assert.doesNotMatch(Object.values(words).join(''),/深度求索|注入上下文|子智能体/);
  const fresh={...original};locales.set('zh',fresh);change();
  assert.equal(zh['chat.deepDiving'],original['chat.deepDiving']);
  fresh['chat.deepDiving']='其他词表';drop();
  assert.equal(change,null);assert.equal(fresh['chat.deepDiving'],'其他词表');
  assert.equal(fresh['chat.deepDivingFor'],original['chat.deepDivingFor']);
});
test('only the Chinese live timer pads seconds, minutes and hours, without resetting long runs',()=>{
  const {words}=load();
  const label=duration=>words['chat.deepDivingFor'].replace(/\{(\w+)\}/g,(match,name)=>name==='duration'?duration:match);
  for (const [input,output] of [['0秒','00:00'],['9秒','00:09'],['59秒','00:59'],['1分0秒','01:00'],
    ['1分30秒','01:30'],['59分59秒','59:59'],['1小时0分0秒','01:00:00'],['2小时3分4秒','02:03:04'],
    ['100小时5分9秒','100:05:09'],['01:30','01:30']]) assert.equal(label(input),'思考 '+output);
  assert.equal(words['chat.deepDiving'],'思考');
  assert.ok(!Object.keys(words).some(k=>k.startsWith('duration.')));
});
const issue={date:'2026-12-26',items:[
  {repo:'a/phone',descriptionZh:'手机上的阅读器'},
  {repo:'b/cad',description:'CAD drawing',url:'https://bad.example/'},
  {repo:'b/cad',description:'CAD drawing'},
  {repo:'../evil',description:'CAD'}, {repo:'x/a?token=bad',descriptionZh:'界面'},null,
]};
test('local ranking is topic-based, accepts only GitHub repository names, and never dates a built-in idea',()=>{
  const {suggestions}=load();
  const items=suggestions(issue,'三维图纸');
  assert.equal(items[0].repo,'b/cad');assert.equal(items[0].date,issue.date);
  assert.equal(items[0].url,undefined);assert.equal(new Set(items.map(x=>x.repo)).size,items.length);
  assert.equal(items.filter(x=>x.date).length,2);
  assert.ok(suggestions(null,'机器人')[0].repo.includes('mujoco'));
  assert.ok(suggestions(null,'阅读')[0].repo.includes('source-han'));
  assert.ok(suggestions({items:issue.items},'').every(x=>!x.date));
});
const archive='/project-ops/trending?period=archive';
const random=value=>Object.assign(Object.create(Math),{random:()=>value});
test('one shared archive request plus a bounded random sample from the Compass date index',async()=>{
  const history=[issue.date,'2024-02-29','2024-02-29','2023-02-29','2019-08-07','2018-06-05','x&force=1']
    .map(date=>({date,count:null}));
  for (const seed of [0,0.99]) {
    let clock=0;
    const calls=[];
    const {report}=load({Math:random(seed),Date:class extends Date {static now(){return clock;}},fetch:async(url,opts)=>{
      calls.push({url,opts});
      const date=url.split('&date=')[1];
      return Response.json({period:'archive',today:date ? {...issue,date} : issue,history});
    }});
    const [a,b]=await Promise.all([report(),report()]);
    assert.equal(a,b);assert.equal(a.date,issue.date);
    assert.equal(await report(),a);
    const sample=seed===0?['2019-08-07','2018-06-05']:['2024-02-29','2019-08-07'];
    assert.deepEqual(calls.map(x=>x.url),[archive,...sample.map(d=>archive+'&date='+d)]);
    for (const {opts} of calls) {
      assert.equal(opts.mode,'same-origin');assert.equal(opts.redirect,'error');
      assert.equal(opts.credentials,'same-origin');assert.equal(opts.referrerPolicy,'no-referrer');
      assert.equal(opts.body,undefined);assert.equal(opts.headers,undefined);
    }
    clock+=30*60*1000;await report();assert.equal(calls.length,6);
  }
});
test('missing, unauthorized, non-JSON or damaged archive responses back off without blocking hints',async()=>{
  for (const fail of [()=>new Response('',{status:401}),()=>new Response('not json'),()=>{throw Error('offline');},
    ()=>new Response('{',{headers:{'content-type':'application/json'}}),()=>Response.json({today:{items:[]}})]) {
    let requests=0;
    const {report}=load({fetch:async()=>{requests++;return fail();}});
    assert.equal(await report(),null);assert.equal(await report(),null);assert.equal(requests,1);
  }
});
test('random selection includes older issues and projects outside fixed topics, with case and copy deduplication',()=>{
  const old={date:'2021-01-01',items:[...Array(31).fill(null),
    {repo:'B/CAD',descriptionZh:'图纸版本'}, {repo:'other/tool',descriptionZh:'压缩历史包'},
    {repo:'x/sample',descriptionZh:'压缩 历史包！'}, {repo:'c/demo',description:'mobile'},
  ]};
  const first=load({Math:random(0.99)}).suggestions([issue,old]);
  const second=load({Math:random(0)}).suggestions([issue,old]);
  assert.notEqual(first[0].repo,second[0].repo);
  for (const list of [first,second]) {
    assert.equal(list.filter(x=>x.date && x.text.includes('压缩')).length,1);
    assert.equal(list.filter(x=>x.repo.toLowerCase()==='b/cad').length,1);
    assert.equal(list.filter(x=>x.label==='手机操作').length,1);
    assert.ok(list.some(x=>x.date===old.date));
  }
});
const element=(type,props,...children)=>({type,props,children});
function browser() {
  const data=new Map(),events=new Map();
  const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const options={localStorage,events:{addEventListener:(k,fn)=>events.set(k,fn),removeEventListener:k=>events.delete(k)},
    React:{createElement:element,useSyncExternalStore:(_,get)=>get()}};
  return {data,events,options};
}
test('bookmarks survive a new session, deduplicate by project, and never trust an incoming URL',()=>{
  const {data,events,options}=browser(), first=load(options);
  const off=first.subscribe(()=>{});
  assert.equal(first.getSaved().items.length,0);
  const a={repo:'User/Demo',text:'一个实验',date:'2026-12-26',url:'javascript:bad',sessionId:'private',summary:'ignored'};
  first.save(a,true);first.save({...a,repo:'user/demo'},true);
  first.save({repo:'other/hello',text:'另一个实验'},true);
  assert.equal(first.getSaved().items.length,2);assert.equal(first.getSaved().items[0].repo,'other/hello');
  assert.doesNotMatch([...data.values()][0],/javascript|private|ignored/);
  off();assert.equal(events.size,0);
  const next=load(options),stop=next.subscribe(()=>{}), view=next.Saved();
  assert.match(view.children[0].children[0],/灵感收藏 · 2/);
  const entry=view.children[3][1];
  assert.equal(entry.children[0].props.href,'https://github.com/user/demo');
  assert.equal(entry.children[0].children[1].children[0],a.text);
  assert.match(entry.children[0].children[2].children[0],/2026-12-26/);
  entry.children[1].props.onClick();assert.equal(next.getSaved().items.length,1);
  data.clear();events.get('storage')({key:null});assert.equal(next.getSaved().items.length,0);stop();
});
test('failed saves do not invent a star or overwrite a damaged collection',()=>{
  const {data,options}=browser(),m=load(options),idea={repo:'user/demo',text:'内容'};
  m.save({...idea,repo:'../../bad'},true);assert.equal(data.size,0);
  m.save(idea,true);const k=[...data.keys()][0];data.set(k,'{');
  m.save(idea,false);assert.equal(data.get(k),'{');assert.match(m.getSaved().error,/未能取消/);
  data.clear();const fresh=load(options);options.localStorage.setItem=()=>{throw Error('quota');};
  fresh.save(idea,true);assert.equal(fresh.getSaved().items.length,0);assert.match(fresh.getSaved().error,/收藏失败/);
});
test('only the original running area in the current conversation hosts the controls',()=>{
  let observer,disconnected=false;const targets=[];
  class MutationObserver { constructor(fn){observer=fn;} observe(){} disconnect(){disconnected=true;} }
  const {watchStatus}=load({MutationObserver});
  let id='here',current=null;
  const root={getAttribute:()=>id,contains:x=>x===current,querySelectorAll:selector=>{
    assert.equal(selector,'[data-chat-running]:not([data-holding])');
    return [{closest:()=>({})},...current && !current.holding?[current]:[]];
  }};
  const anchor={closest:()=>root};
  assert.equal(watchStatus(anchor,'elsewhere',()=>assert.fail()),undefined);
  const stop=watchStatus(anchor,'here',v=>targets.push(v));assert.equal(targets.length,0);
  current={closest:()=>root,hasAttribute:()=>current.holding};observer();observer();
  assert.deepEqual(targets,[current]);current.holding=true;observer();assert.equal(targets.at(-1),null);
  current.holding=false;observer();assert.equal(targets.at(-1),current);
  id='another';observer();assert.equal(targets.at(-1),null);stop();assert.ok(disconnected);
});
test('a delayed digest never swaps out the item under the pointer',()=>{
  const {suggestions,mergeQueue}=load();const local=suggestions(null,'图纸');
  const previous=[...local.slice(3),...local.slice(0,3)];
  const merged=mergeQueue(previous,suggestions(issue,'图纸'));
  assert.equal(merged[0],previous[0]);assert.equal(merged[1].repo,'b/cad');
  assert.equal(new Set(merged.map(x=>x.repo)).size,merged.length);
});
test('the reading panel can reopen saved ideas after the turn ends or hints are disabled',()=>{
  const {options}=browser();
  const React={...options.React,useState:init=>[typeof init==='function'?init():init,()=>{}]};
  const m=load({...options,React}), locale={getSnapshot:()=>({active:'zh'})};
  const running=m.Hints({locale,session:{title:'阅读',running:true}});
  m.save({repo:'user/read',text:'阅读灵感'},true);
  running.props.close();
  const reopened=load({...options,React});
  assert.equal(reopened.Hints({locale,session:{running:true}}),null);
  const panel=reopened.Hints({locale,open:true,paused:true,session:{running:false}});
  assert.equal(panel.children[1].type,reopened.Saved);
  const unsubscribe=reopened.subscribe(()=>{});
  const list=panel.children[1].type();
  assert.equal(list.type,'details');
  assert.equal(list.children[3][0].children[0].props.href,'https://github.com/user/read');
  unsubscribe();
});
function carousel(options=browser().options,title='图纸') {
  const listeners=new Map(),timers=new Map(),state=[],effects=[];
  let cursor=0,hook=0;
  const React={...options.React,
    useEffect(fn,deps){const i=hook++,old=effects[i];
      if (old && deps.every((x,k)=>x===old.deps[k])) return;
      old?.stop?.(); effects[i]={deps,stop:fn()};},
    useState(init){const k=cursor++;if(!(k in state))state[k]=typeof init==='function'?init():init;
      return [state[k],v=>{state[k]=typeof v==='function'?v(state[k]):v;}];}};
  const document={hidden:false,addEventListener:(k,fn)=>listeners.set(k,fn),removeEventListener:k=>listeners.delete(k)};
  const api=load({fetch:async()=>new Response('',{status:404}),...options,React,document,
    setTimeout:(fn,ms)=>{timers.set(ms,fn);return ms;},clearTimeout:id=>timers.delete(id)});
  function render(){cursor=hook=0;return api.Carousel({title,close:()=>{},mobile:options.mobile});}
  function fire(ms){const fn=timers.get(ms);assert.ok(fn,`missing timer ${ms}`);timers.delete(ms);fn();return render();}
  function start(){assert.equal(render(),null);return fire(10000);}
  function advance(){render().children[4].props.onClick();return render();}
  function visible(flag){document.hidden=!flag;listeners.get('visibilitychange')();return render();}
  function stop(){effects.forEach(x=>x.stop?.());state.length=effects.length=0;
    assert.equal(listeners.size,0);assert.equal(timers.size,0);}
  return {...api,timers,start,render,fire,advance,visible,stop};
}
const href=view=>view.children[1].props.href;
test('phone idea opens inline without navigating, pauses and keeps a separate bookmark action',()=>{
  const ui=carousel({...browser().options,mobile:true}),first=ui.start();
  assert.equal(href(first),undefined);assert.equal(first.children[1].props['aria-expanded'],false);
  first.children[1].props.onClick();const expanded=ui.render();assert.equal(ui.timers.size,0);
  assert.equal(expanded.children[1].props['aria-expanded'],true);
  expanded.children[3].props.onClick();const saved=ui.getSaved().items[0];
  assert.equal(expanded.children[6].children.at(-1).props.href,'https://github.com/'+saved.repo);
  assert.equal(ui.advance().children[1].props['aria-expanded'],false);assert.ok(ui.timers.has(18000));ui.stop();
});
test('rotation starts only during a long wait, supports manual switching and cleans up timers',()=>{
  const {Hints,Inline,getSaved,timers,render,start,fire,visible,stop}=carousel();
  const locale={getSnapshot:()=>({active:'zh'})};
  assert.equal(Hints({locale,session:{running:false}}),null);
  assert.equal(Hints({locale,session:{running:true},paused:true}),null);
  assert.equal(Hints({locale:{getSnapshot:()=>({active:'en'})},session:{running:true}}),null);
  const banner=Hints({locale,session:{running:true,title:'图纸'}});
  assert.equal(banner.type,Inline);
  const first=start();assert.match(href(first),/github\.com\/FreeCAD\/FreeCAD$/);
  assert.equal(first.children[1].children[0].children[0].trim(),'FreeCAD');
  const refresh=first.children[4];
  assert.equal(refresh.props['aria-label'],'换一条');assert.equal(refresh.props.title,'换一条');
  assert.equal(refresh.children.length,1);assert.equal(refresh.children[0].type,'svg');
  assert.equal(refresh.children[0].props['aria-hidden'],true);
  assert.equal(first.props.className,'dcs-inline');assert.equal(first.children[3].props['aria-pressed'],false);
  first.children[3].props.onClick();assert.equal(render().children[3].props['aria-pressed'],true);
  assert.equal(getSaved().items[0].repo,'FreeCAD/FreeCAD');
  const second=fire(18000);assert.notEqual(href(first),href(second));
  second.props.onMouseEnter();render();assert.equal(timers.size,0);
  assert.equal(second.children[3].props['aria-pressed'],false);
  second.children[4].props.onClick();assert.notEqual(href(render()),href(second));
  second.props.onFocus();second.props.onMouseLeave();render();assert.equal(timers.size,0);
  second.props.onBlur({currentTarget:{contains:()=>false}});render();assert.ok(timers.has(18000));
  visible(false);assert.equal(timers.size,0);visible(true);assert.ok(timers.has(18000));stop();
  const reduced=carousel({...browser().options,reduce:true});
  const frozen=reduced.start();assert.equal(reduced.timers.size,0);
  assert.notEqual(href(reduced.advance()),href(frozen));reduced.stop();
});
test('a slow archive never interrupts reading, and subsequent draws use all successful issues across turns',async()=>{
  const {options,data}=browser(),calls=[];
  const old='2020-01-01',bad='2020-01-02';
  let resolve;
  const gate=new Promise(done=>{resolve=done;});
  const ui=carousel({...options,Math:random(0.99),fetch:async url=>{
    calls.push(url);
    if (url===archive) return Response.json({today:issue,history:[{date:old},{date:bad}]});
    if (url.endsWith(bad)) throw Error('missing issue');
    await gate;
    return Response.json({today:{date:old,items:[{repo:'z/example',descriptionZh:'压缩文件'}]}});
  }},'图纸 private-title');
  assert.equal(ui.render(),null);assert.equal(calls.length,0);assert.equal(data.size,0);
  const first=ui.fire(10000);first.props.onMouseEnter();ui.render();
  await new Promise(done=>setImmediate(done));
  assert.equal(href(ui.render()),href(first));assert.equal(ui.timers.size,0);
  assert.match(href(ui.advance()),/b\/cad$/);
  resolve();await ui.report();assert.match(href(ui.render()),/b\/cad$/);
  assert.equal(ui.timers.size,0);ui.stop();
  const other=ui.start();assert.match(href(other),/a\/phone$/);
  assert.equal(other.children[1].children[0].children[0].trim(),'phone');
  const last=ui.advance();assert.match(href(last),/z\/example$/);
  assert.equal(last.children[1].children[0].children[0].trim(),'example');
  assert.match(last.children[1].children[1],/压缩文件/);
  assert.match(last.children[1].props.title,/技术罗盘 · 2020-01-01/);
  last.children[3].props.onClick();assert.equal(ui.getSaved().items[0].date,old);
  assert.deepEqual(calls,[archive,archive+'&date='+old,archive+'&date='+bad]);
  assert.doesNotMatch([...data.values()].join(''),/private-title/);ui.stop();
});
test('a new session avoids both recently shown repositories and matching copy, leaving unseen candidates eligible',async()=>{
  const {options,data}=browser();
  const make=items=>carousel({...options,Math:random(0.99),fetch:async()=>Response.json({today:{date:issue.date,items}})});
  const first=make(issue.items);await first.report();assert.equal(data.size,0);
  assert.match(href(first.start()),/b\/cad$/);first.stop();
  const next=make([{repo:'B/CAD',description:'mobile'},{repo:'new/model',description:'CAD'},...issue.items]);
  await next.report();assert.match(href(next.start()),/a\/phone$/);next.stop();
  const seen=JSON.parse(data.get('dsh-chat-style:ideas:seen'));
  assert.deepEqual(seen.map(x=>x.repo),['a/phone','b/cad']);
  assert.deepEqual(Object.keys(seen[0]).sort(),['repo','text']);
});
test('offline rotation survives corrupt history and quota failure, exhausting the local pool before recycling',async()=>{
  const {options,data}=browser();data.set('dsh-chat-style:ideas:seen','{');
  options.localStorage.setItem=()=>{throw Error('quota');};
  const ui=carousel({...options,Math:random(0),fetch:async()=>{throw Error('offline');}});
  const size=ui.suggestions(null).length;
  const urls=[href(ui.start())];
  while (urls.length<size) urls.push(href(ui.advance()));
  assert.equal(new Set(urls).size,size);assert.equal(href(ui.advance()),urls[0]);ui.stop();
  assert.equal(href(ui.start()),urls[1]);ui.stop();assert.equal(await ui.report(),null);
});
test('a cancelled or background wait makes no requests and records no project',()=>{
  const {options,data}=browser();let count=0;
  const ui=carousel({...options,fetch:async()=>{count++;return Response.json({today:issue});}});
  ui.render();ui.visible(false);assert.equal(ui.timers.size,0);
  ui.visible(true);assert.ok(ui.timers.has(10000));ui.stop();
  assert.equal(data.size,0);assert.equal(count,0);
});
test('prefetch makes older issues available for the very first hint and retries a cold offline start',async()=>{
  let clock=0,calls=0;
  const {options,data}=browser();
  const ui=carousel({...options,Date:class extends Date{static now(){return clock;}},fetch:async url=>{
    if(++calls===1)throw Error('offline');
    if(url===archive)return Response.json({today:issue,history:[{date:'2023-02-01'}]});
    return Response.json({today:{date:'2023-02-01',items:[{repo:'x/robot',descriptionZh:'机器人'}]}});
  }},'机器人');
  assert.equal(await ui.report(),null);clock=30001;
  ui.render();ui.fire(6000);await ui.report();assert.equal(data.size,0);
  assert.match(href(ui.fire(10000)),/x\/robot$/);assert.equal(calls,3);ui.stop();
});
test('bad date responses do not leak into the pool and repeated language sections do not inflate project odds',async()=>{
  const date='2024-05-01',wrong='2024-04-30';
  const item={repo:'test/one',descriptionZh:'图纸'};
  const ui=carousel({...browser().options,Math:random(0),fetch:async url=>{
    if (url===archive) return Response.json({today:{date:issue.date,items:[item,...Array(200).fill({...item,repo:'TEST/ONE'})]},
      history:[{date},{date:wrong}]});
    return Response.json({today:{date,items:[{descriptionZh:'手机图纸',repo:url.endsWith(wrong)?'test/bad':'test/two'}]}});
  }});
  await ui.report();assert.match(href(ui.start()),/test\/two$/);
  assert.match(href(ui.advance()),/test\/one$/);
  assert.doesNotMatch(href(ui.advance()),/test\//);ui.stop();
});
test('bounded history drops the oldest project and leaves saved ideas and preferences intact',()=>{
  const {data,options}=browser(),key='dsh-chat-style:ideas';
  data.set(key,'on');data.set(key+':saved','[]');
  data.set(key+':seen',JSON.stringify(Array.from({length:256},(_,i)=>({repo:'test/item'+i,text:'demo'+i}))));
  const ui=carousel(options);ui.start();ui.stop();
  const history=JSON.parse(data.get(key+':seen'));
  assert.equal(history.length,256);assert.equal(history[0].repo,'freecad/freecad');
  assert.equal(history.at(-1).repo,'test/item254');
  assert.equal(data.get(key),'on');assert.equal(data.get(key+':saved'),'[]');
});

const embedded='/chat-style/archive';
const project=(date,repo='org/flow',description='Automate workflows across multiple services')=>
  ({date,items:[{repo,description}]});
test('a missing Compass route requests one built-in batch and presents only project and Chinese prompt inline',async()=>{
  const {data,options}=browser(),calls=[];
  const original=project('2018-01-01');
  const ui=carousel({...options,fetch:async(url,opts)=>{
    calls.push(url);
    assert.equal(opts.credentials,'same-origin');assert.equal(opts.referrerPolicy,'no-referrer');
    assert.equal(opts.body,undefined);assert.equal(opts.headers,undefined);
    return url===archive?new Response(null,{status:404}):Response.json({issues:[original]});
  }},'secret-title');
  await Promise.all([ui.report(),ui.report()]);
  const view=ui.start(),link=view.children[1];
  assert.equal(href(view),'https://github.com/org/flow');
  assert.equal(link.children[0].children[0].trim(),'flow');
  assert.match(link.children[1],/重试/);assert.doesNotMatch(JSON.stringify(link.children),/自动化|归档|2018|workflow|技术罗盘/);
  assert.match(link.props.title,/GitHub 归档 · 2018-01-01/);assert.match(link.props.title,/Automate workflows/);
  view.children[3].props.onClick();assert.equal(ui.getSaved().items[0].builtin,true);
  assert.deepEqual(calls,[archive,embedded]);assert.doesNotMatch([...data.values()].join(''),/secret-title/);ui.stop();
});
test('a dated empty issue, 404 or 502 supplements only that issue after standalone responses with exact date matching',async()=>{
  const old='2019-08-05',missing='2020-03-04';
  for (const status of [200,404,502]) {
    const calls=[];
    const ui=carousel({...browser().options,Math:random(0.99),fetch:async url=>{
      calls.push(url);
      if(url===archive)return Response.json({today:project(issue.date,'main/new','CLI'),history:[{date:old},{date:missing}]});
      if(url.startsWith(embedded))return Response.json({issues:[project(old,'invalid/wrong','robot'),project(missing,'ok/old','robot')]});
      if(url.endsWith(missing))return status===200?Response.json({today:{date:missing,items:[]}}):new Response(null,{status});
      return Response.json({today:project(old,'main/old','mobile')});
    }},'机器人');
    await ui.report();
    assert.deepEqual(calls,[archive,archive+'&date='+old,archive+'&date='+missing,embedded+'?date='+missing]);
    assert.match(href(ui.start()),/ok\/old$/);
    const urls=[href(ui.advance()),href(ui.advance())].sort();
    assert.deepEqual(urls,['https://github.com/main/new','https://github.com/main/old']);ui.stop();
  }
});
test('dated gaps are batched and any denial prevents a second provider request',async()=>{
  for(const code of [401,403,502]) {
    const calls=[];
    const {report}=load({Math:random(0.99),fetch:async url=>{
      calls.push(url);
      if(url===archive)return Response.json({today:issue,history:[{date:'2019-01-01'},{date:'2019-01-02'}]});
      if(url.startsWith(embedded))return Response.json({issues:[]});
      return new Response(null,{status:url.endsWith('01')?404:code});
    }});
    assert.equal((await report()).date,issue.date);
    assert.deepEqual(calls.slice(3),code===502?[embedded+'?date=2019-01-01&date=2019-01-02']:[]);
  }
});
test('Compass errors and oversized data do not trigger a second provider or bypass local fallback',async()=>{
  for (const make of [()=>new Response(null,{status:403}),()=>new Response(null,{status:502}),
    ()=>Response.json({today:issue},{headers:{'content-length':'99999999'}}),
    ()=>Response.json({today:issue,pad:'x'.repeat(2*1024*1024)})]) {
    const calls=[];
    const ui=carousel({...browser().options,fetch:async url=>{calls.push(url);return make();}});
    assert.equal(await ui.report(),null);assert.match(href(ui.start()),/FreeCAD$/);assert.deepEqual(calls,[archive]);ui.stop();
  }
});
test('short or English descriptions keep their detail in the tooltip and use a compact Chinese experiment',()=>{
  for(const [desc,re] of [['The Inter UI font family',/字体/],['CLI',/命令/],['A delightful utility for everyday tasks',/\p{Script=Han}/u]]) {
    const item=load().suggestions(project('2019-01-01','example/tool',desc))[0];
    assert.equal(item.summary,desc);assert.match(item.text,re);assert.ok(item.text.length<40);assert.ok(!item.text.includes(desc));
  }
});
