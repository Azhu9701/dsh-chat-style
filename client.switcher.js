// Built-in variant of @local/dsh-session-switcher. Only the native workspace opens sessions.
window.__ModuleLoader__.load({
  id:'dsh-chat-style',chunk:'client.switcher.js',
  factory(require){
    const {createElement:h,useState,useRef,useLayoutEffect,useSyncExternalStore,useMemo,useId}=require('react');
    const overlay='shell.overlay',footer='sidebar.footer.action',slotId='session-switcher';
    const preference='dsh-chat-style:switcher:enabled',namespace='chat-style-switcher';
    const copy={
      zh:{name:'快速切换会话',action:'会话',search:'搜索会话标题、项目或路径',recent:'最近使用',
        ungrouped:'未分组',results:'搜索结果',loading:'正在读取会话…',empty:'没有匹配的会话',running:'运行中',
        close:'关闭',hint:'↑ ↓ 选择　回车打开　Esc 关闭',failed:'无法打开会话，请重试。'},
      en:{name:'Switch sessions',action:'Sessions',search:'Search by session title, project or path',recent:'Recent',
        ungrouped:'Ungrouped',results:'Search results',loading:'Loading sessions…',empty:'No matching sessions',running:'Running',
        close:'Close',hint:'↑ ↓ Select　Enter Open　Esc Close',failed:'Could not open session. Try again.'},
    };
    const text=value=>typeof value==='string'?value.trim():'';
    const base=path=>path.replace(/[\\/]+$/,'').split(/[\\/]/).pop() || path;
    function collect(list,workspaces,ungrouped){
      if(!Array.isArray(list?.ids)||!list.byId||!Array.isArray(workspaces?.items))return [];
      const owners=new Map(),archived=new Set(workspaces.archivedSessionIds||[]),rows=[];
      for(const ws of workspaces.items){
        for(const id of ws.sessionIds||[])if(!owners.has(id))owners.set(id,ws);
      }
      for(const id of new Set(list.ids)){
        const s=list.byId[id];
        if(!text(id)||!s||s.blank||s.removed||archived.has(id)||s.origin==='subagent'||s.origin==='side')continue;
        const ws=owners.get(id),cwd=text(s.cwd),path=text(ws?.path)||cwd;
        const project=text(ws?.title)||base(path)||ungrouped;
        const title=text(s.title)||base(path)||id.slice(0,10);
        rows.push({id,title,path,project,running:!!s.running,time:Number(s.updatedAt)||0,
          search:[title,project,path,cwd].join('\n').toLowerCase()});
      }
      return rows.sort((a,b)=>b.time-a.time);
    }
    function visibleRows(rows,query,t){
      const needle=query.trim().toLowerCase(),out=[];
      function append(kind,label,items){
        items.forEach((row,index)=>out.push({row,key:kind+':'+row.id,heading:index===0?label:null}));
      }
      if(needle){
        // The recent and project caps limit browsing only. Search the full visible list first.
        append('search',t('results'),rows.filter(row=>row.search.includes(needle)).slice(0,40));
      }else{
        append('recent',t('recent'),rows.slice(0,24));
        const groups=new Map();
        for(const row of rows){
          const key=row.path||row.project;
          if(!groups.has(key))groups.set(key,[]);
          const group=groups.get(key);
          if(group.length<12)group.push(row);
        }
        for(const key of [...groups.keys()].sort((a,b)=>a.localeCompare(b))){
          const group=groups.get(key);
          append('project',group[0].project,group);
        }
      }
      return out;
    }
    function timeLabel(time){
      const date=new Date(time);
      if(!time||!Number.isFinite(+date))return '';
      const hm=[date.getHours(),date.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
      return date.toDateString()===new Date().toDateString()?hm:`${date.getMonth()+1}/${date.getDate()} ${hm}`;
    }
    function composing(e){
      return e.isComposing||e.nativeEvent?.isComposing||e.keyCode===229||e.nativeEvent?.keyCode===229;
    }
    function inputAction(e,items,index,select,open){
      if(composing(e)||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
      if(!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      if(!items.length)return;
      if(e.key==='Enter'){
        if(!e.repeat)open(items[index].row.id);
      }else select(items[Math.max(0,Math.min(items.length-1,index+(e.key==='ArrowDown'?1:-1)))].key);
    }
    const css=`
      dialog.dcs-switch{box-sizing:border-box;width:min(620px,94vw);max-height:75dvh;margin:10dvh auto auto;padding:0;overflow:hidden;
        background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l1);
        border-radius:12px;box-shadow:var(--dsw-elevation-prominent);font:inherit;-webkit-app-region:no-drag}
      dialog.dcs-switch[open]{display:flex;flex-direction:column}
      .dcs-switch header,.dcs-switch [role=option]{display:flex;align-items:center;gap:10px;padding:8px 14px;font-size:13px}
      .dcs-switch header{border-bottom:1px solid var(--dsw-alias-border-l1)}
      .dcs-switch input{min-width:0;flex:1;background:transparent;border:0;color:inherit;outline:0;font:inherit;font-size:15px;padding:5px 0}
      .dcs-switch button,.dcs-switch-trigger{border:0;border-radius:7px;background:transparent;color:inherit;cursor:pointer;padding:4px 7px;font-size:13px;min-height:28px}
      .dcs-switch button:hover,.dcs-switch-trigger:hover,.dcs-switch [aria-selected=true]{background:color-mix(in srgb,currentColor 9%,transparent)}
      .dcs-switch [role=listbox]{overflow:auto;overscroll-behavior:contain;padding:6px 0}
      .dcs-switch [role=option]{cursor:pointer}
      .dcs-switch [role=option] span,.dcs-switch .project{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
      .dcs-switch [role=option] span{flex:1}
      .dcs-switch small{color:var(--dsw-alias-label-secondary);font-size:12px;white-space:nowrap}
      .dcs-switch .project{max-width:32%}
      .dcs-switch strong,.dcs-switch footer,.dcs-switch p{display:block;font-size:12px;color:var(--dsw-alias-label-secondary);padding:7px 14px;overflow-wrap:anywhere}
      .dcs-switch footer{border-top:1px solid var(--dsw-alias-border-l1)}
      .dcs-switch [role=alert]{color:var(--dsw-alias-state-error-primary)}
      .dcs-switch i{color:var(--dsw-alias-link);font-style:normal}`;
    function useText(locale){
      useSyncExternalStore(fn=>locale.subscribe(fn),()=>locale.getSnapshot().active);
      return locale.bind(namespace);
    }
    function Dialog({locale,useSessions,useWorkspaces,close,choose,inComposition}){
      const t=useText(locale),dialog=useRef(null),listId=useId();
      const [query,search]=useState(''),[selected,select]=useState(null),[failed,fail]=useState(false);
      const list=useSessions(s=>s),ws=useWorkspaces(s=>s),ungrouped=t('ungrouped');
      const rows=useMemo(()=>collect(list,ws,ungrouped),[list,ws,ungrouped]);
      const items=visibleRows(rows,query,t);
      const index=Math.max(0,items.findIndex(item=>item.key===selected));
      const open=id=>{if(!choose(id))fail(true);};
      useLayoutEffect(()=>{
        const node=dialog.current;
        node.showModal();
        return ()=>node.close();
      },[]);
      useLayoutEffect(()=>{
        dialog.current.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest'});
      },[index,query,items[index]?.key]);
      const loading=[list,ws].some(s=>s?.phase&&s.phase!=='ready');
      return h('dialog',{ref:dialog,className:'dcs-switch','aria-label':t('name'),
        onCancel:e=>{e.preventDefault();if(!inComposition()&&!composing(e))close();},onClick:e=>{if(e.target===e.currentTarget)close();}},
        h('style',null,css),
        h('header',null,h('input',{role:'combobox','aria-label':t('search'),placeholder:t('search'),value:query,
          'aria-expanded':true,'aria-controls':listId,'aria-activedescendant':items.length?`${listId}-${index}`:undefined,
          onChange:e=>{search(e.target.value);select(null);fail(false);},
          onKeyDown:e=>{if(!inComposition())inputAction(e,items,index,select,open);}}),
          h('button',{type:'button','aria-label':t('close'),onClick:close},'×')),
        h('div',{id:listId,role:'listbox','aria-label':t('name')},
          !items.length&&h('p',{role:'status'},t(loading?'loading':'empty')),
          items.map(({key,heading,row},i)=>h('div',{key,role:'presentation'},
            heading&&h('strong',{role:'presentation'},heading),
            h('div',{role:'option',id:`${listId}-${i}`,'aria-selected':i===index,title:[row.title,row.path].join('\n'),
              onMouseMove:()=>select(key),onClick:()=>open(row.id)},
              row.running&&h('i',{'aria-label':t('running'),title:t('running')},'●'),
              h('span',null,row.title),h('small',{className:'project'},row.project),h('small',null,timeLabel(row.time)))))),
        h('footer',failed?{role:'alert'}:null,t(failed?'failed':'hint')));
    }
    function mobileRows(rows,query){
      const term=query.trim().toLowerCase();
      return term?rows.filter(row=>row.search.includes(term)).slice(0,40):rows.slice(0,24);
    }
    function useList(store){return useSyncExternalStore(fn=>store.subscribe(fn),()=>store.getSnapshot());}
    function SearchList({host,locale,close}){
      const t=useText(locale),[query,search]=useState(''),[failed,fail]=useState(false);
      const list=useList(host.sessions.list),ws=useList(host.workspaces.list),ungrouped=t('ungrouped');
      const all=useMemo(()=>collect(list,ws,ungrouped),[list,ws,ungrouped]);
      const rows=mobileRows(all,query),loading=[list,ws].some(s=>s?.phase&&s.phase!=='ready');
      function open(id){
        if(!id||loading)return;
        try{host.uiWorkspace.openSession(id);close(false);}catch{fail(true);}
      }
      return h('div',{className:'dcs-search'},h('style',null,`
        .dcs-search input{box-sizing:border-box;width:100%;min-height:44px;padding:8px 12px;border:1px solid var(--line);border-radius:12px;background:var(--paper);color:var(--ink)}
        .dcs-search .entry-button span{flex:1;display:grid}.dcs-search .entry-button :is(b,small){white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:400}
        .dcs-search .entry-button{border-bottom:1px solid var(--line)}.dcs-search .entry-button time{color:var(--muted);font-size:12px}`),
        h('input',{type:'search',enterKeyHint:'search',autoComplete:'off',placeholder:t('search'),'aria-label':t('search'),value:query,
          onChange:e=>{search(e.target.value);fail(false);},onKeyDown:e=>{
            if(e.key==='Enter'&&!composing(e)&&!e.repeat){e.preventDefault();e.stopPropagation();open(rows[0]?.id);}
          }}),h('small',{role:failed?'alert':'status'},t(failed?'failed':loading?'loading':!rows.length?'empty':query.trim()?'results':'recent')),
        !loading&&rows.map(row=>h('button',{type:'button',className:'entry-button',key:row.id,onClick:()=>open(row.id)},
          h('span',null,h('b',null,row.title),h('small',null,row.project)),h('time',null,row.running?t('running'):timeLabel(row.time)))));
    }
    function create(ctx){
      const listeners=new Set(),views=new Set(),stops=[];
      let mounted=false,disposed=false,scope,release,shown=false,keyboard=false,ime=false;
      let enabled=read(),outside=false,last='',installing=false,failed=false;
      const active=()=>enabled,external=()=>outside,ready=()=>keyboard&&!outside&&enabled;
      function read(){try{return localStorage.getItem(preference)==='true';}catch{return false;}}
      function subscribe(fn){if(!disposed)listeners.add(fn);return ()=>listeners.delete(fn);}
      function notify(){
        const next=[active(),external(),ready(),!!scope].join();
        if(next===last)return;
        last=next;for(const fn of listeners)fn();
      }
      function display(value){
        if(shown===value)return;
        shown=value;for(const fn of views)fn();
      }
      const close=()=>display(false);
      function inspect(){
        try{
          return [overlay,footer].some(name=>ctx.slots.entriesOfSlot(name).some(entry=>
            entry.module==='@local/dsh-session-switcher'||(entry.options?.id===slotId&&
              entry.component!==Overlay&&entry.component!==Footer)));
        }catch{return null;}
      }
      // Notifications are microtask-batched. Check the current winner before handling an event too.
      function owns(){return mounted&&ready()&&inspect()===false;}
      function toggle(){if(owns())display(!shown);}
      function choose(id){
        if(!shown||!owns())return false;
        try{scope.uiWorkspace.openSession(id);}catch{return false;}
        close();return true;
      }
      function Overlay(props){
        const open=useSyncExternalStore(fn=>{views.add(fn);return ()=>views.delete(fn);},()=>shown);
        return open&&scope?h(Dialog,{...props,locale:ctx.locale,close,choose,inComposition:()=>ime}):null;
      }
      function Footer({wide=true}){
        const t=useText(ctx.locale);
        const key=/Mac|iPhone|iPad/.test(window.navigator?.platform)?'⌘K':'Ctrl+K';
        return h('button',{type:'button',className:'dcs-switch-trigger','aria-label':t('name'),'aria-haspopup':'dialog',
          title:`${t('name')} (${key})`,onClick:toggle,style:{background:'transparent',border:0,color:'inherit',cursor:'pointer',
            minHeight:28,fontSize:12,borderRadius:7,padding:wide?'0 8px':0}},wide?`${key} ${t('action')}`:key);
      }
      function keydown(e){
        if(ime||composing(e)||e.defaultPrevented)return;
        const command=(e.metaKey||e.ctrlKey)&&!e.shiftKey&&!e.altKey&&(e.key==='k'||e.key==='K');
        if(!(command||shown&&e.key==='Escape')||!owns())return;
        e.preventDefault();e.stopPropagation();
        if(!e.repeat)display(command&&!shown);
      }
      function install(){
        const start=()=>{ime=true;},end=()=>{ime=false;};
        const events=[['keydown',keydown],['compositionstart',start],['compositionend',end],['blur',end]];
        // A shared cell with a lower precedence lets the standalone plugin register first or last.
        const register=(name,component)=>ctx.slots.register({name,id:slotId,priority:100,order:50},component);
        return ctx.slots.inject(overlay,()=>{
          const remove=register(overlay,Overlay);
          let removeFooter;
          try{removeFooter=ctx.slots.inject(footer,()=>register(footer,Footer));}
          catch(error){remove();throw error;}
          for(const [name,fn] of events)window.addEventListener(name,fn,true);
          keyboard=true;notify();
          return ()=>{
            keyboard=false;ime=false;close();
            for(const [name,fn] of events)window.removeEventListener(name,fn,true);
            removeFooter();remove();notify();
          };
        });
      }
      function reconcile(){
        const detected=mounted?inspect():null;
        outside=detected===true;
        if(enabled&&scope&&detected===false){
          // A partial registration rollback also emits slot changes. Don't retry it in a loop.
          if(!release&&!installing&&!failed){
            installing=true;
            try{release=install();}catch{keyboard=false;failed=true;}
            finally{installing=false;}
          }
        }else{
          failed=false;
          if(release){const stop=release;release=undefined;stop();}
        }
        notify();
      }
      function set(value){
        if(disposed||typeof value!=='boolean')return false;
        try{localStorage.setItem(preference,String(value));if(localStorage.getItem(preference)!==String(value))return false;}
        catch{return false;}
        enabled=value;failed=false;reconcile();return true;
      }
      function storage(event){
        if(event.key!==preference&&event.key!==null)return;
        enabled=read();reconcile();
      }
      function mount(){
        if(mounted||disposed||typeof window==='undefined'||typeof window.addEventListener!=='function')return dispose;
        mounted=true;enabled=read();
        window.addEventListener('storage',storage);
        stops.push(()=>window.removeEventListener('storage',storage));
        try{
          for(const key of [overlay,footer])stops.push(ctx.slots.subscribe(key,reconcile));
          stops.push(ctx.locale.register(namespace,copy));
          const fiber=ctx.inject(['sessions','workspaces','uiWorkspace'],current=>{
            current.effect(()=>{
              if(!mounted||!current.uiWorkspace?.openSession)return ()=>{};
              scope=current;reconcile();
              return ()=>{if(scope===current){scope=undefined;reconcile();}};
            });
          });
          stops.push(()=>fiber?.dispose?.());
          reconcile();
        }catch{scope=undefined;reconcile();}
        return dispose;
      }
      function dispose(){
        if(disposed)return;
        disposed=true;mounted=false;scope=undefined;
        reconcile();listeners.clear();views.clear();
        for(const stop of stops.reverse())if(typeof stop==='function')stop();
      }
      function MobileSearch({close}){
        const host=useSyncExternalStore(subscribe,()=>scope),t=useText(ctx.locale);
        return host?.sessions?.list&&host?.workspaces?.list?h(SearchList,{host,locale:ctx.locale,close}):h('p',{role:'status'},t('loading'));
      }
      return {mount,dispose,set,active,external,ready,subscribe,MobileSearch};
    }
    return {create,collect,visibleRows,mobileRows,inputAction};
  },
});
