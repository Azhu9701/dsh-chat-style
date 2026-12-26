import {resolveOptions,serveJson,serveStream} from './prediction-engine.js';
import {collectModelCatalog} from './prediction-catalog.js';

const base='/api/dsh-chat-style/composer';
function json(res,code,data={}) {
  if(res.destroyed || res.writableEnded) return;
  res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}

// Only the authenticated owner may request session context or query available models.
export function registerPrediction(ctx) {
  const options=resolveOptions({}),cache=new Map(),inflight=new Set(),routes=[];
  let disposed=false;
  const add=(path,method,run)=>{
    routes.push(ctx.webServer.register({kind:'exact',path:base+path,auth:'required',
      handler(req,res,peer) {
        if(peer?.principal?.kind!=='owner')return json(res,403);
        if(req.method!==method)return json(res,405);
        if(disposed)return json(res,503);
        return run(req,res);
      },
    }));
  };
  function dispose() {
    if(disposed)return;
    disposed=true;
    for(const stop of routes.reverse())stop();
    for(const request of inflight)request.abort();
    inflight.clear();cache.clear();
  }
  try {
    add('/models','GET',async (_,res)=>{
      try {json(res,200,{ok:true,providers:await collectModelCatalog(ctx)});}
      catch {json(res,503,{ok:false,providers:[]});}
    });
    for(const [path,serve] of [['/prediction',serveJson],['/prediction/stream',serveStream]]){
      add(path,'POST',(req,res)=>serve(ctx,options,cache,inflight,req,res));
    }
  } catch(error) {dispose();throw error;}
  return dispose;
}

export function installPrediction(ctx) {
  ctx.inject(['webServer','llm','sessions'],scope=>{
    scope.effect(()=>registerPrediction(scope));
  });
}
