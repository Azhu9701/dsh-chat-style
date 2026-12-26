// Anonymous reads from one public repository. Older entries live under YYYY/;
// use the indexed blob, never an upstream URL, repository link or caller path.
const root='https://api.github.com/repos/bonfy/github-trending/git/';
const route='/chat-style/archive';
const minute=60_000;

function validDate(date) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || date<'2015-08-18') return false;
  const time=Date.parse(date);
  return time<=Date.now() && new Date(time).toISOString().slice(0,10)===date;
}

async function read(url,limit,markdown,signal) {
  const response=await fetch(url,{
    credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',
    headers:{accept:markdown?'application/vnd.github.raw+json':'application/vnd.github+json',
      'user-agent':'dsh-chat-style'},
    signal:AbortSignal.any([signal,AbortSignal.timeout(9000)]),
  });
  const type=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (response.status!==200 || type!==(markdown?'text/plain':'application/json') ||
      Number(response.headers.get('content-length'))>limit) {
    await response.body?.cancel();
    throw Error('Invalid archive response');
  }
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let text='',size=0;
  for await (const chunk of response.body) {
    size+=chunk.byteLength;
    if (size>limit) throw Error('Large archive response');
    text+=decoder.decode(chunk,{stream:true});
  }
  return text+decoder.decode();
}

function directory(data) {
  const dates=new Map();
  if (data?.truncated || !Array.isArray(data?.tree) || data.tree.length>12000) return dates;
  for (const file of data.tree) {
    if (file?.type!=='blob' || typeof file.path!=='string' || typeof file.sha!=='string' ||
        !/^[0-9a-f]{40}$/.test(file.sha) || file.size>96*1024) continue;
    const match=/^(?:(\d{4})\/)?(\d{4}-\d\d-\d\d)\.md$/.exec(file.path);
    if (!match || (match[1] && !match[2].startsWith(match[1])) || !validDate(match[2])) continue;
    dates.set(match[2],file.sha);
  }
  return dates;
}

function parseIssue(text,date) {
  if (/^#{1,3}\s*(\d{4}-\d\d-\d\d)\s*$/m.exec(text)?.[1]!==date) return null;
  const items=[],seen=new Set();
  // Early issues have avatar tags. Some descriptions start on the next line.
  const row=/^\*\s*(?:<img\s+[^>]*>\s*)?\[[^\]]+\]\(https:\/\/github\.com\/(\w[\w-]{0,38}\/[\w-][\w.-]{0,99})\/?\):?\s*(.*)$/;
  const lines=text.split('\n');
  for (let i=0;i<lines.length && items.length<250;i++) {
    const entry=row.exec(lines[i].trim());
    if (!entry || seen.has(entry[1].toLowerCase())) continue;
    const repo=entry[1],next=lines[i+1]?.trim();
    let description=entry[2];
    if (next && !/^[*#-]/.test(next)) description+=' '+next;
    description=description.slice(0,500).replace(/<[^>]*>/g,' ').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,300);
    if (!description) continue;
    seen.add(repo.toLowerCase());
    items.push({repo,description});
  }
  return items.length?{date,items}:null;
}

function sample(dates) {
  const candidates=[...dates.keys()].sort(),selected=[candidates.pop()];
  while (selected.length<3 && candidates.length) {
    const i=Math.floor(Math.random()*candidates.length);
    selected.push(candidates.splice(i,1)[0]);
  }
  return selected;
}

// Scope both in-flight work and caches to this installation. A failed read
// backs off for a minute. The client cannot force refreshes or supply a URL.
function service(signal) {
  let index,batch;
  const cache=new Map();
  function memo(ttl,load) {
    const entry={until:Infinity};
    entry.result=load().catch(()=>null).then(value=>{
      entry.until=Date.now()+(value?ttl:minute);
      return value;
    });
    return entry;
  }
  async function loadIndex() {
    const data=JSON.parse(await read(root+'trees/master?recursive=1',2*1024*1024,false,signal));
    const dates=directory(data);
    return dates.size?dates:null;
  }
  function issue(date,sha) {
    const id=date+':'+sha;
    for (const [key,entry] of cache) if (entry.until<=Date.now()) cache.delete(key);
    if (!cache.has(id)) {
      // Bound memory, concurrency and anonymous GitHub quota even if a client
      // repeatedly supplies different valid dates.
      if (cache.size>=10) return null;
      cache.set(id,memo(30*minute,async()=>parseIssue(await read(root+'blobs/'+sha,96*1024,true,signal),date)));
    }
    return cache.get(id).result;
  }
  return async wanted=>{
    if (!index || index.until<=Date.now()) index=memo(360*minute,loadIndex);
    const dates=await index.result;
    if (!dates || signal.aborted) return [];
    if (!wanted.length) {
      if (!batch || batch.until<=Date.now()) batch={dates:sample(dates),until:Date.now()+30*minute};
      wanted=batch.dates;
    }
    const list=await Promise.all(wanted.filter(d=>dates.has(d)).map(d=>issue(d,dates.get(d))));
    return list.filter(Boolean);
  };
}

function requestedDates(url) {
  if (url===route) return [];
  if (typeof url!=='string' || !url.startsWith(route+'?') || url.length>80) return null;
  const fields=url.slice(route.length+1).split('&');
  if (fields.length>2 || fields.some(f=>!f.startsWith('date=') || !validDate(f.slice(5)))) return null;
  return [...new Set(fields.map(f=>f.slice(5)))];
}

export function installArchive(ctx) {
  ctx.inject(['webServer'],scope=>{
    if (!scope.webServer) return;
    scope.effect(()=>{
      const controller=new AbortController(),load=service(controller.signal);
      const unregister=scope.webServer.register({kind:'exact',path:route,auth:'required',
        async handler(req,res,peer) {
          function reply(status,issues=[]) {
            if (res.destroyed || res.writableEnded) return;
            res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
            res.end(JSON.stringify({issues}));
          }
          if (peer?.principal?.kind!=='owner' || (req.headers?.['sec-fetch-site'] &&
              req.headers['sec-fetch-site']!=='same-origin')) return reply(403);
          if (req.method!=='GET') return reply(405);
          const dates=requestedDates(req.url);
          if (!dates) return reply(400);
          const issues=await load(dates);
          return reply(issues.length?200:503,issues);
        },
      });
      return ()=>{controller.abort();unregister();};
    });
  });
}
