import test from 'node:test';
import assert from 'node:assert/strict';
import {installArchive} from '../reading-archive.js';

const root='https://api.github.com/repos/bonfy/github-trending/git/';
const tree=root+'trees/master?recursive=1',path='/chat-style/archive';
const sha=n=>n.toString(16).padStart(40,'0');
const blob=n=>root+'blobs/'+sha(n);
const file=(date,n)=>({path:date+'.md',type:'blob',sha:sha(n),url:'https://other.example/ignored'});
const entries=[file('2015/2015-08-18',1),file('2019/2019-01-01',2),file('2020-02-29',3),file('2024-01-01',4)];
const dateOf=file=>file.path.slice(-13,-3);
const markdown=date=>`## ${date}\n#### python\n* [example / repo](https://github.com/example/repo):Test a CLI`;
function publicData(url) {
  if (url===tree) return Response.json({tree:entries});
  const entry=entries.find(f=>url===root+'blobs/'+f.sha);
  return new Response(markdown(dateOf(entry)));
}
function host(t,upstream=publicData) {
  const calls=[];
  let route,stop;
  const scope={
    webServer:{register(r){route=r;return ()=>{route=null;};}},
    effect(fn){stop=fn();},
  };
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    calls.push({url,options});
    return upstream(url,options);
  });
  installArchive({inject(services,fn){assert.deepEqual(services,['webServer']);fn(scope);}});
  assert.equal(calls.length,0);assert.equal(route.auth,'required');
  assert.equal(route.kind,'exact');assert.equal(route.path,path);
  function dispose(){if(route)stop();assert.equal(route,null);}
  t.after(dispose);
  async function request(query='',overrides={},kind='owner') {
    let status,payload;
    const req={url:path+query,method:'GET',headers:{'sec-fetch-site':'same-origin',cookie:'private-cookie',
      authorization:'private-authorization',referer:'private-chat'},...overrides};
    await route.handler(req,{
      writeHead(code,headers){status=code;assert.equal(headers['Cache-Control'],'no-store');},
      end(text){payload=JSON.parse(text);},
    },kind?{principal:{kind}}:undefined);
    return {status,...payload};
  }
  return {calls,request,dispose};
}

test('exact owner-only route refuses cross-site, invalid dates and extra parameters before networking',async t=>{
  const {calls,request}=host(t);
  for(const kind of [null,'guest','viewer'])assert.equal((await request('',{},kind)).status,403);
  for(const site of ['same-site','cross-site'])assert.equal((await request('',{headers:{'sec-fetch-site':site}})).status,403);
  assert.equal((await request('',{method:'POST'})).status,405);
  for(const invalid of ['?date=2019-02-29','?date=2020-02-30','?date=9999-01-01','?date=2014-01-01',
    '?date=2019-01-01&force=1','?title=private','?date=2019-01-01&date=2019-01-02&date=2019-01-03',
    '?date=2019-01-01/../..','?date=2019-01-01%26other','?url=https://bad.example','?']) {
    assert.equal((await request(invalid)).status,400,invalid);
  }
  assert.equal(calls.length,0);
});

test('concurrent reads share the full tree and distinct historical draws, with no forwarded credentials or URLs',async t=>{
  t.mock.method(Math,'random',()=>0);
  const {calls,request}=host(t);
  const [a,b]=await Promise.all([request(),request()]);
  assert.equal(a.status,200);assert.deepEqual(a,b);assert.deepEqual(await request(),a);
  assert.deepEqual(a.issues.map(x=>x.date),['2024-01-01','2015-08-18','2019-01-01']);
  assert.deepEqual(calls.map(x=>x.url),[tree,blob(4),blob(1),blob(2)]);
  for (const {url,options} of calls) {
    assert.ok(url.startsWith(root));assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
    assert.equal(options.referrerPolicy,'no-referrer');assert.equal(options.body,undefined);
    assert.ok(options.signal instanceof AbortSignal);assert.deepEqual(Object.keys(options.headers).sort(),['accept','user-agent']);
    assert.doesNotMatch(JSON.stringify({url,options}),/private|other\.example/);
  }
});

test('random sample and directory expire independently and failed requests back off',async t=>{
  let clock=Date.now(),seed=0.999,offline=true;
  t.mock.method(Date,'now',()=>clock);t.mock.method(Math,'random',()=>seed);
  const {calls,request}=host(t,url=>{if(offline)throw Error('network');return publicData(url);});
  assert.equal((await request()).status,503);offline=false;clock+=59999;
  assert.equal((await request()).status,503);assert.equal(calls.length,1);clock++;
  const dates=async()=>(await request()).issues.map(x=>x.date);
  assert.deepEqual(await dates(),['2024-01-01','2020-02-29','2019-01-01']);
  seed=0;clock+=30*60_000;
  assert.deepEqual(await dates(),['2024-01-01','2015-08-18','2019-01-01']);
  assert.equal(calls.filter(x=>x.url===tree).length,2);
  clock+=6*60*60_000;await request();assert.equal(calls.filter(x=>x.url===tree).length,3);
});

test('only the requested indexed blobs are read, including early avatars and multiline descriptions',async t=>{
  const {calls,request}=host(t,url=>url===blob(1)?new Response(`###2015-08-18
####python
* <img src='https://bad.example'>[x / demo](https://github.com/x/demo): 🔎
Find things with <b>search</b>
* [X / DEMO](https://github.com/X/DEMO): Duplicate
* [other](https://bad.example/x/wrong): No
* [other](https://github.com/a/../bad): No
* [other](https://github.com/x/other?token=private): No
`):publicData(url));
  const query='?date=2015-08-18&date=2015-08-18';
  const {issues}=await request(query);
  assert.equal(issues.length,1);assert.equal(issues[0].date,'2015-08-18');
  assert.equal(issues[0].items.length,1);assert.equal(issues[0].items[0].repo,'x/demo');
  assert.match(issues[0].items[0].description,/🔎 Find things with +search/);
  assert.doesNotMatch(JSON.stringify(issues),/private|example|<|duplicate/i);
  assert.equal((await request('?date=2019-01-02')).status,503);
  assert.deepEqual(calls.map(x=>x.url),[tree,blob(1)]);
});

test('malformed tree entries, mismatched issue dates and oversized streams never produce candidates',async t=>{
  const invalid=[file('other/2020-02-29',5),file('2019/2020-02-29',6),file('2020-02-30',7),
    file('9999-01-01',8),{...file('2024-05-04',9),sha:'../../bad'},
    {...file('2024-05-03',10),type:'tree'},{...file('2024-05-02',11),size:200000}];
  const {calls,request}=host(t,url=>{
    if(url===tree)return Response.json({tree:[...invalid,...entries.slice(0,3)]});
    if(url===blob(1))return new Response(markdown('2019-01-01'));
    if(url===blob(2))return new Response(markdown('2019-01-01')+'x'.repeat(100000));
    return new Response(markdown('2020-02-29'),{headers:{'content-length':'1000000'}});
  });
  assert.deepEqual(await request(),{status:503,issues:[]});
  assert.deepEqual(calls.map(x=>x.url).sort(),[tree,blob(1),blob(2),blob(3)].sort());
});

test('partial success is usable and unloading the plugin aborts pending fetches',async t=>{
  let started;
  const pending=new Promise(resolve=>{started=resolve;});
  const {request,dispose}=host(t,(url,opts)=>{
    if(url===blob(2))return new Response('not found',{status:404});
    if(url===blob(3))return new Promise((_,reject)=>{
      opts.signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true});started();
    });
    return publicData(url);
  });
  const partial=await request('?date=2015-08-18&date=2019-01-01');
  assert.equal(partial.status,200);assert.deepEqual(partial.issues.map(i=>i.date),['2015-08-18']);
  const result=request('?date=2020-02-29');await pending;dispose();assert.equal((await result).status,503);
});

test('distinct caller-selected valid dates cannot trigger unbounded cache growth or request volume',async t=>{
  const files=Array.from({length:19},(_,i)=>file('2020-01-'+String(i+1).padStart(2,'0'),i+1));
  const {calls,request}=host(t,url=>url===tree?Response.json({tree:files}):new Response(markdown(dateOf(files.find(f=>url.endsWith(f.sha))))));
  const results=await Promise.all(files.map(f=>request('?date='+dateOf(f))));
  assert.equal(results.filter(r=>r.status===200).length,10);assert.equal(calls.length,11);
});
