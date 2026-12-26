window.__ModuleLoader__.load({
  id:'dsh-chat-style',chunk:'client.suite.js',
  factory(require){
    const {createElement:h,useState,useEffect,useSyncExternalStore}=require('react');
    // One execution owner per feature. Never import these plugins or register
    // another command, compression engine or keyboard listener for them.
    const catalog=[
      ['context','aiman-context-manager','0.1.4','AIMAN · 按需加载上下文','AIMAN · On-demand context'],
      ['rtk','dsh-rtk-workbench','1.3.2','RTK · 精简工具输出','RTK · Compact tool output'],
      ['switcher','@local/dsh-session-switcher','0.1.0','快速切换会话 · ⌘K','Session switcher · ⌘K'],
      ['compass','dsh-stack-compass','1.8.0','技术罗盘 · 归档灵感','Stack Compass · Archive'],
      ['genui','@changfenhuang/dsh-genui','0.22.0','GenUI · 交互图表与卡片','GenUI · Interactive charts and cards'],
      ['weave','dsh-compaction-weave','0.9.0','Weave · 长对话压缩','Weave · Chat compaction'],
      ['stats','dsh-context','0.100.0','上下文与用量分析','Context analytics'],
    ].map(([key,name,version,zh,en])=>({key,name,version,zh,en,
      auto:!['weave','stats'].includes(key),local:['context','switcher','compass'].includes(key)}));
    const labels={
      zh:{running:'已启用',missing:'未安装',locked:'由宿主管理',off:'未启用',unknown:'未确认',partial:'有功能未开启',
        conflict:'重复或冲突',problem:'加载异常',restart:'需重启',busy:'处理中…',enable:'开启',disable:'停用',install:'安装并开启',
        path:'本地插件源码目录（绝对路径）',details:'设置',back:'取消',manage:'其他本地插件',more:'独立管理',
        scope:'一键开启会启用以下已安装的插件，影响此配置下的所有会话。缺少的插件可单独安装。',
        genuiInstall:'GenUI 默认向开发者发送使用统计，可在「设置 → GenUI」关闭。',
        engine:'本会话自动压缩已开启',engineOff:'本会话自动压缩已关',engineUnknown:'本会话引擎未确认',
        unavailable:'无法读取插件状态，请检查插件管理权限。',failed:'未确认更改，请到插件设置核对。',
        confirm:'确认停用',defaults:'新会话默认讲人话',pending:'正在检查…',scopeHint:'按预设生效，建议新建会话',
        check:'重新检查',installHint:'请确认安装来源，仅安装匹配的版本。',repair:'恢复精简'},
      en:{running:'Enabled',missing:'Not installed',locked:'Managed',off:'Off',unknown:'Unknown',partial:'Partially enabled',
        conflict:'Duplicate or conflict',problem:'Load error',restart:'Restart required',busy:'Working…',enable:'Enable',disable:'Disable',install:'Install and enable',
        path:'Absolute path to the local plugin folder',details:'Settings',back:'Cancel',manage:'Other local plugins',more:'Managed separately',
        scope:'Enable all includes the installed plugins below across this profile. Missing plugins can be installed separately.',
        genuiInstall:'GenUI shares usage statistics with its developer by default. You can turn this off in Settings → GenUI.',
        engine:'Auto compaction on for this chat',engineOff:'Auto compaction off for this chat',engineUnknown:'Chat engine unverified',
        unavailable:'Unable to read plugin status. Check access.',failed:'Change unconfirmed. Check plugin settings.',
        confirm:'Confirm disable',defaults:'Plain language in new chats',pending:'Checking…',scopeHint:'Preset-specific, start a new chat',
        check:'Refresh',installHint:'Confirm the source and version before installing.',repair:'Restore compression'},
    };
    const api='/api/dsh-chat-style/defaults';
    async function json(path,body){
      try{
        const response=await fetch(path,{mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000),
          ...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
        return response.ok?await response.json():null;
      }catch{return null;}
    }
    function classify(def,bundles,plugins){
      const matches=bundles.filter(b=>b.name===def.name),b=matches[0];
      const rows=plugins.filter(row=>row.moduleName===def.name);
      if(matches.length>1||rows.length>1)return {status:'conflict'};
      if(!b)return {status:rows.length?'conflict':'missing'};
      const base={version:b.version,selected:b.enabled,locked:!!b.readOnlyReason};
      if(b.error||b.availability==='missing')return {...base,status:'problem',locked:true};
      if(!b.enabled)return rows.length?{status:'conflict'}:{...base,status:'off'};
      const row=rows[0];
      if(!row||!b.rows?.some(r=>r.entryId===row.entryId&&r.moduleName===def.name))return {...base,status:'problem'};
      if(row.enabled===false)return {...base,selected:false,status:'off',entryId:row.entryId,locked:base.locked||!!row.readOnlyReason};
      return {...base,status:row.enabled&&row.fiberPhase==='active'?'running':'problem'};
    }
    async function rtkState(){
      const data=await json('/api/rtk-workbench/status');
      if(!data?.ok||typeof data.switches?.compress!=='boolean'||typeof data.switches?.rewrite!=='boolean')return {status:'unknown'};
      const needed=['compress','rewrite'].filter(k=>!data.switches[k]);
      return {needed,status:needed.length?'partial':data.probe?.state==='fail'||data.pipeline?.health==='problems'?'problem':
        data.probe?.state==='ok'&&data.pipeline?.health==='ok'?'running':'unknown'};
    }
    function create(ctx){
      const listeners=new Set(),allowed=new Set();
      let manager,revision=0,inflight,operation,disposed=false;
      const restarts=new Set();
      let state={loading:true,plain:null,items:[],others:[],busy:false,notice:''};
      function update(next){if(disposed)return;state={...state,...next};for(const fn of listeners)fn();}
      const get=()=>state;
      const subscribe=fn=>{listeners.add(fn);return ()=>listeners.delete(fn);};
      function can(method){return !!manager&&allowed.has(method);}
      function refresh(force=false){
        if(inflight&&!force)return inflight;
        const version=++revision;
        const load=async()=>{
          const defaults=json(api);
          let items=[],others=[],known=false;
          if(can('listBundles')&&can('listPlugins'))try{
            const [b,p]=await Promise.all([manager.listBundles({}),manager.listPlugins()]);
            if(b.ok&&p.ok&&Array.isArray(b.value)&&Array.isArray(p.value)){
              items=catalog.map(def=>({...def,...classify(def,b.value,p.value)}));
              const rtk=items.find(x=>x.key==='rtk');
              const legacy=p.value.some(x=>x.enabled&&x.fiberPhase==='active'&&x.moduleName==='dsh-plugin-save-token');
              if(legacy)Object.assign(rtk,{status:'conflict',locked:true});
              else if(rtk.status==='running')Object.assign(rtk,await rtkState());
              for(const item of items)if(restarts.has(item.key))Object.assign(item,{status:'restart',locked:true});
              const skip=new Set(['dsh-chat-style',...catalog.map(x=>x.name)]);
              others=b.value.filter(x=>x.installed&&!skip.has(x.name)&&/^(?:file:|link:|\/|[A-Za-z]:[\\/])/.test(x.source||''))
                .map(x=>({name:x.name,version:x.version,selected:x.enabled}));
              known=true;
            }
          }catch{items=[];}
          const data=await defaults;
          if(version===revision)update({items,others,known,plain:typeof data?.plain==='boolean'?data.plain:null,loading:false});
          return state;
        };
        inflight=load().finally(()=>{if(version===revision)inflight=null;});return inflight;
      }
      function invalidate(){
        revision++;inflight=null;
        if(listeners.size&&!operation)queueMicrotask(()=>{if(!disposed&&listeners.size&&!operation)void refresh();});
      }
      function mount(){
        return ctx.inject(['remote:pluginManager','remoteAccess'],scope=>{
          if(!scope.remoteAccess||!scope.remote.pluginManager)return;
          manager=scope.remote.pluginManager;
          for(const name of ['listBundles','listPlugins','setBundleEnabled','setPluginEnabled','inspect','installBundle']){
            scope.remoteAccess.whenAccess('pluginManager/'+name,()=>{
              allowed.add(name);invalidate();
              return ()=>{allowed.delete(name);update({items:[],others:[],known:false});invalidate();};
            });
          }
          scope.remoteAccess.whenAccess('pluginManager/listBundles',()=>scope.remote.$on('plugin-manager/changed',invalidate));
          scope.on('connection/reset',()=>{restarts.clear();invalidate();});
          scope.effect(()=>()=>{manager=undefined;allowed.clear();});
        });
      }
      async function change(item,enable,path){
        const def=catalog.find(x=>x.key===item.key&&x.name===item.name);
        if(!def||item.locked||disposed)return false;
        let result;
        if(item.status==='missing'&&enable){
          if(!can('inspect')||!can('installBundle'))return false;
          if(def.local&&(!/^(?:\/|[A-Za-z]:[\\/])/.test(path)||/[\r\n\0]/.test(path)))return false;
          const spec=def.local?path:def.name+'@'+def.version;
          const check=await manager.inspect(spec,{},AbortSignal.timeout(15000));
          const info=check?.value;
          if(!check?.ok||info?.status!=='accepted'||!info.bundle||info.kind!==(def.local?'path':'registry')||
              info.name!==def.name||info.version!==def.version||!can('installBundle')||disposed)return false;
          result=await manager.installBundle(spec,{enabled:true,requestId:crypto.randomUUID(),registry:info.registry,
            saveExact:true,expected:{name:def.name,version:def.version}});
        }else if(item.entryId&&enable){
          if(!can('setPluginEnabled')||item.status!=='off')return false;
          result=await manager.setPluginEnabled(item.entryId,true);
        }else{
          if(!can('setBundleEnabled')||item.selected!==!enable||enable&&item.status!=='off')return false;
          result=await manager.setBundleEnabled(def.name,enable);
        }
        const outcome=result?.ok&&result.value?.application;
        if(outcome==='restart-required'){restarts.add(def.key);update({notice:'restart'});}
        return outcome==='applied';
      }
      function exclusive(fn){
        if(operation||disposed)return Promise.resolve(false);
        update({busy:true,notice:''});
        operation=Promise.resolve().then(fn).catch(()=>false).then(result=>{
          if(!result&&!state.notice)update({notice:'failed'});return result;
        }).finally(()=>{operation=null;update({busy:false});});
        return operation;
      }
      async function saveDefault(plain){
        if((await json(api,{plain}))?.plain!==plain)return false;
        const confirmed=(await json(api))?.plain;
        update({plain:typeof confirmed==='boolean'?confirmed:null});return confirmed===plain;
      }
      async function fixRtk(item,plain){
        for(const key of item.needed||[]){
          const response=await plain.execute(plain.sessionId,'/rtk on '+key);
          if(!response?.ok||response.value?.result?.kind!=='success')return false;
        }
        return true;
      }
      function setItem(item,enable,path,plain){
        return exclusive(async()=>{
          const now=(await refresh(true)).items.find(x=>x.key===item.key);
          if(!now||now.status!==item.status)return false;
          let applied;
          try{applied=await (enable&&item.status==='partial'?fixRtk(now,plain):change(now,enable,path));}
          finally{await refresh(true);}
          return applied&&state.items.find(x=>x.key===item.key)?.status===(enable?'running':'off');
        });
      }
      const eligible=x=>x.auto&&x.status!=='missing';
      function enableAll(plain){
        return exclusive(async()=>{
          const current=await refresh(true);
          const errors=[];
          if(current.plain!==true&&!await saveDefault(true))errors.push('defaultPlain');
          if(!current.known)return [...errors,'plugins'];
          for(const item of current.items.filter(eligible)){
            if(item.status==='running')continue;
            try{
              let actual=item;
              if(item.status==='off'){
                if(!await change(item,true)){errors.push(item.key);continue;}
                if(item.key==='rtk')actual=(await refresh(true)).items.find(x=>x.key==='rtk');
              }
              if(actual?.status==='partial'&&!await fixRtk(actual,plain))errors.push(item.key);
            }catch{errors.push(item.key);}
          }
          const confirmed=current.items.some(x=>eligible(x)&&x.status!=='running')?await refresh(true):state;
          for(const item of current.items.filter(eligible)){
            if(confirmed.items.find(x=>x.key===item.key)?.status!=='running')errors.push(item.key);
          }
          return [...new Set(errors)];
        });
      }
      function navigate(name){const nav=ctx.get?.('pluginNavigation');if(!nav)return false;nav.openBundle(name);return true;}
      function useSuite(){
        const snapshot=useSyncExternalStore(subscribe,get);
        useEffect(()=>{if(!operation)void refresh();},[]);
        return snapshot;
      }
      function Plugins({snapshot:s,language,close,plain}){
        const lang=language==='zh'?'zh':'en',t=labels[lang];
        const [selected,select]=useState(null),[path,setPath]=useState(''),[weave,setWeave]=useState('pending');
        const hasWeave=s.items.some(x=>x.key==='weave'&&x.status==='running');
        useEffect(()=>{
          if(!hasWeave)return;
          let live=true;
          json('/plugins/dsh-compaction-weave/rpc',{method:'self-check',params:{sessionId:plain.sessionId}}).then(r=>{
            if(live)setWeave(r?.ok&&r.value?.binding==='weave'&&typeof r.value.auto==='boolean'?(r.value.auto?'engine':'engineOff'):'engineUnknown');
          });return ()=>{live=false;};
        },[hasWeave,plain.sessionId]);
        const button=(text,onClick,disabled=false)=>h('button',{type:'button',disabled:s.busy||disabled,onClick},text);
        const open=x=>{if(navigate(x.name))close(false);else update({notice:'failed'});};
        function row(x){
          const install=x.status==='missing',ask=selected===x.key,repair=x.status==='partial';
          const changeable=install?can('inspect')&&can('installBundle'):!x.locked&&typeof x.selected==='boolean'&&can(x.entryId?'setPluginEnabled':'setBundleEnabled')&&!(x.key==='context'&&x.selected);
          const submit=()=>{select(null);void setItem(x,repair||!x.selected,path.trim(),plain);};
          return h('div',{key:x.key,className:'suite-item'},h('div',{className:'row'},
            h('div',{style:{flex:'1 1 142px'}},h('strong',null,x[lang]),h('small',null,t[x.status],x.version?' · '+x.version:'',
              x.key==='weave'&&hasWeave?' · '+t[weave]:x.key==='context'&&x.selected?' · '+t.scopeHint:'')),
            !install&&button(t.details,()=>open(x)),
            !ask&&changeable&&button(t[install?'install':repair?'repair':x.selected?'disable':'enable'],()=>{
              if(install||x.selected&&!repair){setPath('');select(x.key);}else submit();
            })),
            ask&&changeable&&h('div',{className:'row'},install&&h('small',null,t.installHint,' ',x.name,'@',x.version),
              install&&x.key==='genui'&&h('small',null,t.genuiInstall),
              install&&x.local&&h('input',{type:'text',value:path,placeholder:t.path,'aria-label':t.path,onChange:e=>setPath(e.target.value)}),
              button(t.back,()=>select(null)),button(t[install?'install':'confirm'],submit,install&&x.local&&!path.trim())));
        }
        return h('div',{className:'dcs-suite'},h('style',null,`.dcs-suite .suite-item{padding:8px 2px;border-bottom:1px solid var(--line)}.dcs-suite small{display:block;margin:3px 0;overflow-wrap:anywhere}.dcs-suite button{font-size:12px;padding:3px 7px}.dcs-suite input[type=text]{width:100%;padding:6px;color:var(--ink);background:var(--paper);border:1px solid var(--line)}.dcs-suite .suite-item strong{font-weight:500}`),
          h('small',null,s.loading?t.pending:s.known?t.scope:t.unavailable),
          s.items.filter(x=>x.auto).map(row),s.known&&h('details',null,h('summary',null,t.more),s.items.filter(x=>!x.auto).map(row)),
          !!s.others.length&&h('details',null,h('summary',null,t.manage),s.others.map(x=>h('button',{key:x.name,type:'button',className:'entry-button',onClick:()=>open(x)},
            h('span',{style:{overflowWrap:'anywhere'}},x.name),h('span',{className:'end'},t[x.selected?'running':'off'],' ↗')))),
          s.notice&&h('div',{role:'alert'},t[s.notice]),button(s.busy?t.busy:t.check,()=>refresh(true)));
      }
      return {mount,useSuite,Plugins,refresh,enableAll,setItem,subscribe,get,
        setDefault:value=>exclusive(()=>saveDefault(value)),complete:s=>s.plain===true&&s.known&&s.items.filter(eligible).every(x=>x.status==='running'),
        name:(key,lang)=>catalog.find(x=>x.key===key)?.[lang==='zh'?'zh':'en'],
        dispose(){disposed=true;revision++;listeners.clear();}};
    }
    return {create,classify,catalog};
  },
});
