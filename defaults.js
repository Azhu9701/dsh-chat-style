// Keep only the times when the new-chat preference changed. Replaying a chat
// after a restart must use the setting at creation, not today's setting.
const schema={parse(value){
  if(!Array.isArray(value)||value.some((t,i)=>!Number.isSafeInteger(t)||t<0||(i>0&&value[i-1]>t)))
    throw TypeError('Invalid reading defaults');
  return value.slice();
}};
const spec={name:'chat_style_defaults',version:1,tables:{},global:{schema,initial:[]}};
export async function openDefaults(ctx){
  const domain=await ctx.storageDomain.open(spec);
  const changes=domain.global;
  let tail=Promise.resolve();
  function active(){return changes.get().length%2===1;}
  return {
    active,
    forSession(header){
      if(!Number.isSafeInteger(header?.createdAt)||header.origin==='subagent'||header.delegationDepth>0)return false;
      const dates=changes.get();
      let i=dates.length;
      while(i&&dates[i-1]>header.createdAt)i--;
      return i%2===1;
    },
    set(enabled){
      const result=tail.then(async()=>{
        if(typeof enabled!=='boolean')throw TypeError('Expected boolean');
        if(active()!==enabled){
          const dates=changes.get();
          await changes.set([...dates,Math.max(Date.now(),dates.at(-1)??0)]);
        }
        if(active()!==enabled)throw Error('Default not saved');
        return active();
      });
      tail=result.catch(()=>{});
      return result;
    },
    close:()=>domain.close(),
  };
}

export function registerDefaults(ctx,defaults){
  return ctx.webServer.register({kind:'exact',path:'/api/dsh-chat-style/defaults',auth:'required',
    async handler(req,res,peer){
      function reply(code,data={}){
        if(res.destroyed||res.writableEnded)return;
        res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
        res.end(JSON.stringify(data));
      }
      if(peer?.principal?.kind!=='owner')return reply(403);
      if(req.method!=='GET'&&req.method!=='POST')return reply(405);
      try{
        if(req.method==='POST'){
          if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return reply(415);
          if(req.headers['sec-fetch-site']==='cross-site')return reply(403);
          let body='';
          for await(const chunk of req){body+=chunk;if(body.length>128)return reply(413);}
          let value;
          try{value=JSON.parse(body);}catch{return reply(400);}
          if(typeof value?.plain!=='boolean'||Object.keys(value).length!==1)return reply(400);
          await defaults.set(value.plain);
        }
        reply(200,{plain:defaults.active()});
      }catch{reply(503);}
    },
  });
}
