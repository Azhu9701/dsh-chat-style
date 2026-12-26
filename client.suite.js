window.__ModuleLoader__.load({
  id:'dsh-chat-style',chunk:'client.suite.js',
  factory(require){
    const {createElement:h,useState,useEffect,useSyncExternalStore}=require('react');
    // Only pinned, public packages are install candidates. The two private
    // modules identify existing instances and have internal replacements.
    const catalog=[
      ['context','aiman-context-manager',null,'AIMAN · 按需加载上下文','AIMAN · On-demand context'],
      ['switcher','@local/dsh-session-switcher',null,'快速切换会话 · ⌘K / Ctrl+K','Session switcher · ⌘K / Ctrl+K'],
      ['rtk','dsh-rtk-workbench','1.3.3','RTK · 精简工具输出','RTK · Compact tool output'],
      ['genui','@changfenhuang/dsh-genui','0.22.0','GenUI · 交互图表与卡片','GenUI · Interactive charts and cards'],
      ['nearby','dsh-nearby','0.12.20','邻座 · 局域网分享','Nearby · Local sharing'],
      ['caileme','dsh-caileme','0.9.9','采了么 · AI 福利雷达','CaiLeMe · AI offers'],
      ['compass','dsh-stack-compass','1.8.0','技术罗盘 · 完整版','Stack Compass · Full plugin'],
      ['weave','dsh-compaction-weave','0.9.0','Weave · 长对话压缩','Weave · Chat compaction'],
      ['stats','dsh-context','0.100.1','上下文与用量分析','Context analytics'],
    ].map(([key,name,version,zh,en])=>({key,name,version,zh,en,
      auto:!['weave','stats'].includes(key),optional:['nearby','caileme'].includes(key)}));
    const labels={
      zh:{running:'已启用',missing:'未安装',locked:'由宿主管理',off:'未启用',unknown:'未确认',partial:'有功能未开启',
        conflict:'重复或冲突',problem:'加载异常',restart:'需重启',busy:'处理中…',enable:'开启',disable:'停用',install:'安装并开启',
        details:'设置',back:'取消',manage:'其他本地插件',more:'独立管理',
        scope:'内置功能无需另装。插件启停影响本配置下的所有会话。',builtIn:'内置',external:'独立版',archive:'归档灵感已内置',
        choose:'选装扩展',skip:'暂不安装',apply:'确认所选并开启',done:'返回',installing:'正在处理',changed:'状态已变化，请重新选择。',
        incompatible:'与当前版本不兼容，已跳过',denied:'没有安装权限',blocked:'需到插件管理核对授权',
        optional:'按需勾选，一次确认。安装使用 DSH 配置的软件源，影响本配置下的所有会话。',
        nearby:'分享房间由你手动创建。',caileme:'领取和每日监测由你手动操作。',
        genuiInstall:'GenUI 默认向开发者发送使用统计，可在「设置 → GenUI」关闭。',
        engine:'本会话自动压缩已开启',engineOff:'本会话自动压缩已关',engineUnknown:'本会话引擎未确认',
        unavailable:'无法读取插件状态，请检查插件管理权限。',failed:'未确认更改，请到插件设置核对。',
        confirm:'确认停用',defaults:'新会话默认讲人话',pending:'正在检查…',scopeHint:'按预设生效，建议新建会话',
        check:'重新检查',installHint:'请确认安装来源，仅安装匹配的版本。',repair:'恢复精简'},
      en:{running:'Enabled',missing:'Not installed',locked:'Managed',off:'Off',unknown:'Unknown',partial:'Partially enabled',
        conflict:'Duplicate or conflict',problem:'Load error',restart:'Restart required',busy:'Working…',enable:'Enable',disable:'Disable',install:'Install and enable',
        details:'Settings',back:'Cancel',manage:'Other local plugins',more:'Managed separately',
        scope:'Built-in features need no extra installation. Plugin changes affect this profile.',builtIn:'Built in',external:'Standalone',archive:'Archive ideas are built in',
        choose:'Choose extensions',skip:'Not now',apply:'Confirm and enable selected',done:'Back',installing:'Working on',changed:'Status changed. Select again.',
        incompatible:'Skipped · incompatible version',denied:'Installation unavailable',blocked:'Check approvals in Plugins',
        optional:'Select extensions and confirm once. DSH installs from its configured registry for this profile.',
        nearby:'You create sharing rooms manually.',caileme:'You control claims and daily monitoring.',
        genuiInstall:'GenUI shares usage statistics with its developer by default. You can turn this off in Settings → GenUI.',
        engine:'Auto compaction on for this chat',engineOff:'Auto compaction off for this chat',engineUnknown:'Chat engine unverified',
        unavailable:'Unable to read plugin status. Check access.',failed:'Change unconfirmed. Check plugin settings.',
        confirm:'Confirm disable',defaults:'Plain language in new chats',pending:'Checking…',scopeHint:'Preset-specific, start a new chat',
        check:'Refresh',installHint:'Confirm the source and version before installing.',repair:'Restore compression'},
    };
    const api='/api/dsh-chat-style/defaults';
    const contextApi='/api/dsh-chat-style/context';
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
      if(b.error?.code==='incompatible-version')return {...base,status:'incompatible',locked:true};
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
    function create(ctx,switcher){
      const listeners=new Set(),allowed=new Set();
      let manager,revision=0,inflight,operation,disposed=false;
      const restarts=new Set(),incompatible=new Set();
      let state={loading:true,plain:null,items:[],others:[],busy:false,notice:'',batch:false,results:{},progress:''};
      function update(next){if(disposed)return;state={...state,...next};for(const fn of listeners)fn();}
      const get=()=>state;
      const subscribe=fn=>{listeners.add(fn);return ()=>listeners.delete(fn);};
      function can(method){return !!manager&&allowed.has(method);}
      function refresh(force=false){
        if(inflight&&!force)return inflight;
        const version=++revision;
        const load=async()=>{
          const defaults=json(api),context=json(contextApi);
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
          const [data,preference]=await Promise.all([defaults,context]);
          if(!known)items=catalog.filter(x=>!x.version).map(def=>({...def,status:'missing'}));
          for(const item of items){
            if(['context','switcher'].includes(item.key)){
              const external=item.key==='context'?preference?.external:switcher?.external?.();
              const selected=item.key==='context'?preference?.enabled:switcher?.active();
              if(!['missing','incompatible'].includes(item.status)&&!(item.status==='off'&&selected))continue;
              if(external===true){Object.assign(item,{status:'running',locked:true,selected:true});continue;}
              const ready=item.key==='context'||switcher?.ready();
              const status=external!==false||typeof selected!=='boolean'?'unknown':!selected?'off':ready?'running':'problem';
              Object.assign(item,{builtIn:true,selected,status,locked:status==='unknown',version:null,entryId:undefined});
            }else if(item.status==='missing'&&(item.key==='rtk'||incompatible.has(item.key))){
              // Public 1.3.3 ends at <0.4.0-0. Existing compatible local builds still work.
              Object.assign(item,{status:'incompatible',locked:true});
            }
          }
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
        const stop=switcher?.subscribe(invalidate);
        if(stop)ctx.effect(()=>stop);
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
          scope.on('connection/reset',()=>{restarts.clear();incompatible.clear();invalidate();});
          scope.effect(()=>()=>{manager=undefined;allowed.clear();});
        });
      }
      async function change(item,enable){
        const def=catalog.find(x=>x.key===item.key&&x.name===item.name);
        if(!def||item.locked||disposed)return false;
        if(item.builtIn){
          if(item.key==='switcher')return switcher?.set(enable)===true;
          const saved=await json(contextApi,{enabled:enable});
          return saved?.external===false&&saved.enabled===enable;
        }
        let result;
        if(item.status==='missing'&&enable){
          if(!def.version||!can('inspect')||!can('installBundle'))return false;
          const spec=def.name+'@'+def.version;
          const check=await manager.inspect(spec,{},AbortSignal.timeout(15000));
          const info=check?.value;
          if(!check?.ok||info?.status!=='accepted'||info.bundle!==true||info.kind!=='registry'||
              info.name!==def.name||info.version!==def.version||!can('installBundle')||disposed)return false;
          result=await manager.installBundle(spec,{enabled:true,registry:info.registry,
            saveExact:true,expected:{name:def.name,version:def.version}});
        }else if(item.entryId&&enable){
          if(!can('setPluginEnabled')||item.status!=='off')return false;
          result=await manager.setPluginEnabled(item.entryId,true);
        }else{
          if(!can('setBundleEnabled')||item.selected!==!enable||enable&&item.status!=='off')return false;
          result=await manager.setBundleEnabled(def.name,enable);
        }
        const value=result?.ok&&result.value,outcome=value?.application;
        if(value?.error?.code==='incompatible-version'||value?.packageResult?.incompatible?.length){
          if(item.status==='missing')incompatible.add(item.key);
          throw Error('incompatible');
        }
        if(value?.pendingBuilds?.length||value?.packageResult?.kind==='build-blocked')throw Error('blocked');
        if(item.status==='missing'&&(value?.bundle!==def.name||value.version!==def.version||value.error))return false;
        if(outcome==='restart-required'){restarts.add(def.key);update({notice:'restart'});}
        return outcome==='applied';
      }
      function exclusive(fn){
        if(operation||disposed)return Promise.resolve(false);
        update({busy:true,notice:''});
        operation=Promise.resolve().then(fn).catch(()=>false).then(result=>{
          if(!result&&!state.notice)update({notice:'failed'});return result;
        }).finally(()=>{operation=null;update({busy:false,progress:''});});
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
      function setItem(item,enable,plain){
        return exclusive(async()=>{
          const now=(await refresh(true)).items.find(x=>x.key===item.key);
          if(!now||now.status!==item.status||!!now.builtIn!==!!item.builtIn||now.entryId!==item.entryId||now.version!==item.version)return false;
          let applied;
          try{applied=await (enable&&item.status==='partial'?fixRtk(now,plain):change(now,enable));}
          catch(error){if(['incompatible','blocked'].includes(error.message))update({notice:error.message});}
          finally{await refresh(true);}
          const actual=state.items.find(x=>x.key===item.key);
          return applied&&actual?.status===(enable?'running':'off')&&(now.status!=='missing'||actual.version===now.version);
        });
      }
      const eligible=x=>x.auto&&!x.optional&&!['missing','incompatible'].includes(x.status);
      const choiceId=x=>[x.key,x.status,x.version,x.entryId,x.builtIn].join('/');
      const offer=x=>x.auto&&(x.status==='missing'&&!!x.version||x.optional&&x.status==='off');
      const canChoose=x=>!x.locked&&(x.status==='missing'?can('inspect')&&can('installBundle'):can(x.entryId?'setPluginEnabled':'setBundleEnabled'));
      const offers=s=>s.known?s.items.filter(offer):[];
      function installSelected(selection){
        // Keep the user's choice tied to the displayed action and version. A change
        // in another window must not turn “enable” into an unexpected download.
        if(operation||disposed||!selection.length)return Promise.resolve(false);
        const plan=selection.map(item=>offers(state).find(x=>choiceId(x)===choiceId(item)));
        if(plan.some(x=>!x||!canChoose(x))){update({notice:'changed'});return Promise.resolve(false);}
        return exclusive(async()=>{
          const results={};update({batch:true,results:{}});
          let latest=await refresh(true);
          for(const [key,item] of new Map(plan.map(x=>[x.key,x]))){
            if(disposed)break;
            const now=latest.items.find(x=>x.key===key);
            update({progress:key});
            let result='failed';
            if(['running','incompatible','restart'].includes(now?.status))result=now.status;
            else if(!latest.known||!now||!canChoose(now))result='denied';
            else if(choiceId(now)!==choiceId(item))result='changed';
            else if(now.status===item.status&&now.version===item.version&&now.entryId===item.entryId&&offer(now)){
              let applied=false;
              try{applied=await change(now,true);}
              catch(error){if(['incompatible','blocked'].includes(error.message))result=error.message;}
              latest=await refresh(true);
              const actual=latest.items.find(x=>x.key===key);
              if(restarts.has(key))result='restart';
              else if(applied&&actual?.status==='running'&&(now.status!=='missing'||actual.version===item.version))result='running';
            }
            results[key]=result;update({results:{...results}});
          }
          return results;
        });
      }
      function enableAll(plain){
        return exclusive(async()=>{
          const current=await refresh(true);
          const errors=[];
          if(current.plain!==true&&!await saveDefault(true))errors.push('defaultPlain');
          if(!current.known)errors.push('plugins');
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
      function Selection({snapshot:s,language,back}){
        const lang=language==='zh'?'zh':'en',t=labels[lang];
        const choices=offers(s),[checks,setChecks]=useState({});
        const checked=x=>canChoose(x)&&!!checks[choiceId(x)];
        const chosen=choices.filter(checked);
        const skipped=s.items.filter(x=>x.auto&&x.status==='incompatible');
        return h('div',{className:'dcs-suite'},h('small',null,t.optional),
          choices.map(x=>h('label',{key:choiceId(x),className:'check'},
            h('input',{type:'checkbox',disabled:s.busy||!canChoose(x),checked:checked(x),onChange:e=>setChecks({...checks,[choiceId(x)]:e.target.checked})}),
            h('div',{style:{flex:1,overflowWrap:'anywhere'}},h('strong',null,x[lang]),
              h('small',{style:{display:'block'}},canChoose(x)?t[x.status==='missing'?'install':'enable']:t.denied,' · ',x.name,x.version?'@'+x.version:''),
              h('small',null,x.key==='genui'?t.genuiInstall:x.key==='compass'?t.archive:t[x.key])))),
          skipped.map(x=>h('p',{key:x.key},h('small',null,x[lang],' · ',t.incompatible))),
          s.notice==='changed'&&h('div',{role:'alert'},t.changed),
          s.batch&&h('div',{role:'status'},Object.entries(s.results).map(([key,result])=>h('div',{key},catalog.find(x=>x.key===key)[lang],' · ',t[result])),
            s.progress&&h('div',null,t.installing,' · ',catalog.find(x=>x.key===s.progress)[lang])),
          h('footer',null,h('button',{type:'button',onClick:()=>{if(!s.busy)update({batch:false,results:{}});back();}},s.batch?t.done:t.skip),
            choices.length>0&&h('button',{className:'apply',type:'button',disabled:s.busy||!chosen.length,onClick:()=>{
              void installSelected(chosen);setChecks({});
            }},s.busy?t.busy:t.apply+' ('+chosen.length+')')));
      }
      function Plugins({snapshot:s,language,close,plain,choose,mobile}){
        const lang=language==='zh'?'zh':'en',t=labels[lang];
        const [selected,select]=useState(null),[weave,setWeave]=useState('pending');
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
          const install=x.status==='missing',action=choiceId(x),ask=selected===action,repair=x.status==='partial';
          const changeable=x.builtIn?!x.locked&&typeof x.selected==='boolean':canChoose(x)&&(install||typeof x.selected==='boolean'&&!(x.key==='context'&&x.selected));
          const submit=()=>{select(null);void setItem(x,repair||!x.selected,plain);};
          return h('div',{key:x.key,className:'suite-item'},h('div',{className:'row'},
            h('div',{style:{flex:'1 1 142px'}},h('strong',null,x[lang]),h('small',null,x.builtIn?t.builtIn+' · ':['context','switcher'].includes(x.key)?t.external+' · ':'',t[x.status],x.version?' · '+x.version:'',
              x.key==='compass'&&install?' · '+t.archive:'',
              x.key==='weave'&&hasWeave?' · '+t[weave]:x.key==='context'&&x.selected?' · '+t.scopeHint:'')),
            !x.builtIn&&!install&&x.status!=='incompatible'&&button(t.details,()=>open(x)),
            !ask&&changeable&&button(t[install?'install':repair?'repair':x.selected?'disable':'enable'],()=>{
              if(install||x.selected&&!repair)select(action);else submit();
            })),
            ask&&changeable&&h('div',{className:'row'},install&&h('small',null,t.installHint,' ',x.name,'@',x.version),
              install&&x.key==='genui'&&h('small',null,t.genuiInstall),
              install&&x.optional&&h('small',null,t[x.key]),
              button(t.back,()=>select(null)),button(t[install?'install':'confirm'],submit)));
        }
        return h('div',{className:'dcs-suite'},h('style',null,`.dcs-suite .suite-item{padding:8px 2px;border-bottom:1px solid var(--line)}.dcs-suite small{display:block;margin:3px 0;overflow-wrap:anywhere}.dcs-suite button{font-size:12px;padding:3px 7px}.dcs-suite input[type=text]{width:100%;padding:6px;color:var(--ink);background:var(--paper);border:1px solid var(--line)}.dcs-suite .suite-item strong{font-weight:500}`),
          h('small',null,s.loading?t.pending:s.known?t.scope:t.unavailable),offers(s).length>0&&button(t.choose,choose),
          s.items.filter(x=>x.auto&&(!mobile||x.builtIn||x.status!=='running')).map(row),
          s.known&&h('details',null,h('summary',null,t.more),s.items.filter(x=>!x.auto||mobile&&!x.builtIn&&x.status==='running').map(row)),
          !!s.others.length&&h('details',null,h('summary',null,t.manage),s.others.map(x=>h('button',{key:x.name,type:'button',className:'entry-button',onClick:()=>open(x)},
            h('span',{style:{overflowWrap:'anywhere'}},x.name),h('span',{className:'end'},t[x.selected?'running':'off'],' ↗')))),
          s.notice&&h('div',{role:'alert'},t[s.notice]),button(s.busy?t.busy:t.check,()=>{incompatible.clear();update({notice:''});void refresh(true);}));
      }
      return {mount,useSuite,Plugins,Selection,offers,installSelected,refresh,enableAll,setItem,subscribe,get,
        setDefault:value=>exclusive(()=>saveDefault(value)),complete:s=>s.plain===true&&s.known&&s.items.filter(eligible).every(x=>x.status==='running'),
        name:(key,lang)=>catalog.find(x=>x.key===key)?.[lang==='zh'?'zh':'en'],
        dispose(){disposed=true;revision++;listeners.clear();}};
    }
    return {create,classify,catalog};
  },
});
