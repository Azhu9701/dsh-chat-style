window.__ModuleLoader__.load({
  id:'dsh-chat-style', chunk:'client.sidebar.js',
  factory(require) {
    const {createElement:h,useState,useEffect,useMemo,useRef,useSyncExternalStore} = require('react');
    const {createPortal} = require('react-dom');
    const prefix='dsh-chat-style:sidebar:';
    function read(name,fallback) {
      try {return JSON.parse(localStorage.getItem(prefix+name) ?? 'null') ?? fallback;} catch {return fallback;}
    }
    function write(name,value) {
      try {localStorage.setItem(prefix+name,JSON.stringify(value));return true;} catch {return false;}
    }
    function sectionsOf(doc) {
      if (doc?.version!==1 || !Array.isArray(doc.sections) || doc.sections.length>100) return null;
      const seen=new Set(), groups=new Set(), sections=[];
      for (const s of doc.sections) {
        if (!s || typeof s.id!=='string'||!s.id || groups.has(s.id) || typeof s.name!=='string'||!s.name.trim() || !Array.isArray(s.ids)) return null;
        const ids=[];
        for (const id of s.ids) {
          if (typeof id!=='string' || !id || seen.has(id)) continue;
          ids.push(id); seen.add(id);
        }
        sections.push({id:s.id,name:s.name.trim(),ids});groups.add(s.id);
      }
      return sections;
    }
    // One-time, same-origin read while the previous bundle is still present.
    async function migrate(signal) {
      const cached=sectionsOf(read('groups',null));
      if (cached) return cached;
      try {
        const res=await fetch('/api/michengai/dsh-codex-ui/sections',{signal,mode:'same-origin',credentials:'same-origin',redirect:'error'});
        if (!res.ok) return [];
        const groups=sectionsOf(await res.json());
        const existing=sectionsOf(read('groups',null));
        if (existing) return existing;
        if (groups && !signal.aborted) write('groups',{version:1,sections:groups});
        return groups || [];
      } catch { return []; }
    }
    function assign(groups,id,target) {
      return groups.map(g=>({...g,ids:g.id===target?[...new Set([...g.ids,id])]:g.ids.filter(x=>x!==id)}));
    }
    function move(list,from,to) {
      if (from<0 || to<0 || from>=list.length || to>=list.length || from===to) return list;
      const copy=list.slice();copy.splice(to,0,...copy.splice(from,1));return copy;
    }
    function panelOrder(panels,stored) {
      const ids=new Set(panels.map(p=>p.id));
      const pins=Array.isArray(stored?.pinned)?stored.pinned:[];
      const more=Array.isArray(stored?.more)?stored.more:[];
      return [...new Set(['plugins','dsh-claude-style.search',...pins,...more,...ids])].filter(id=>ids.has(id));
    }
    function previousPanels() {
      const saved=read('panels',null);
      if (saved) return saved;
      try{return JSON.parse(localStorage.getItem('michengai.codex-ui.sidebar-layout.v1'));}catch{return null;}
    }
    // Reuse the native More menu and pin buttons. The DSH store itself is
    // memory-only. Seed once, and remember later changes without moving DOM.
    function Navigation({ctx,zh,manage}) {
      const [model,setModel]=useState(null);
      useEffect(()=>{
        const entry=ctx.slots.entriesOfSlot('sidebar')[0];
        const native=entry?.inject?.(),{entryPins,panels,entryActions}=native?.hooks||{};
        if (!entryPins || !panels || !entryActions?.getSnapshot() || !native.setPinned) return;
        const known=new Set(),initial=entryPins.getSnapshot().slice();
        let ordered=[],saved=previousPanels(),busy=false;
        function sync() {
          if (busy) return;
          const all=panels.getSnapshot();
          busy=true;
          try {
            const fixed=['plugins','dsh-claude-style.search'];
            const pins=new Set([...fixed,...(Array.isArray(saved?.pinned)?saved.pinned:[])]);
            for (const {id} of all) if (!known.has(id)) {
              known.add(id);native.setPinned(id,pins.has(id));
            }
            const unpinned=new Set(entryPins.getSnapshot());
            ordered=panelOrder(all,saved);
            const pinned=ordered.filter(id=>!unpinned.has(id));
            saved={pinned,more:ordered.filter(id=>unpinned.has(id))};
            const visible=pinned.map(id=>all.find(p=>p.id===id));
            setModel({visible,shift(i,step){
              saved={...saved,pinned:move(pinned,i,i+step)};write('panels',saved);sync();
            }});
          } finally {busy=false;}
        }
        sync();
        const offPins=entryPins.subscribe(()=>{if(!busy){sync();write('panels',saved);}}),offPanels=panels.subscribe(sync);
        return ()=>{offPins();offPanels();for(const id of known) native.setPinned(id,!initial.includes(id));};
      },[ctx]);
      if(!model)return null;
      return h('div',{hidden:!manage},
        h('style',null,model.visible.map(({label},i)=>`[data-sidebar-scrollport]:has(> .dcs-side)>nav>div:has(>button[aria-label="${CSS.escape(label)}"]){order:${i-model.visible.length}}`).join('\n')),
        manage && model.visible.length>1 && h('div',{className:'ds-manage'},
          h('div',{className:'ds-small'},zh?'常用入口顺序 · 在「更多」中固定':'Pinned tools · pin in More'),
          model.visible.map(({id,label},i)=>h('div',{key:id,className:'ds-line'},h('span',{className:'ds-name'},label),
            h('button',{type:'button',disabled:i<2,'aria-label':(zh?'上移 ':'Move up ')+label,onClick:()=>model.shift(i,-1)},'↑'),
            h('button',{type:'button',disabled:i===0||i===model.visible.length-1,'aria-label':(zh?'下移 ':'Move down ')+label,onClick:()=>model.shift(i,1)},'↓')))));
    }
    function groupFilter(group) {
      if (!group) return '';
      const shown=group.ids.map(id=>`[data-row-key="${CSS.escape('workspace:'+id)}"]`);
      const guard=shown.length?`:not(:has(${shown.join(',')}))`:'';
      return `[data-sidebar-scrollport]:has(> .dcs-side) [data-sidebar-list-area] [style*="--dsh-workspace-indent"]:has([data-row-key^="workspace:"])${guard}{display:none}`;
    }
    function recent(list,workspace,query='') {
      const archived=new Set(workspace.archivedSessionIds), owners=new Map();
      for (const ws of workspace.items) for (const id of ws.sessionIds || []) if (!owners.has(id)) owners.set(id,ws);
      let current=Object.values(list.byId).find(s=>s?.retainedBy?.mainView>0);
      const seen=new Set();
      while (current && ['subagent','side'].includes(current.origin) && !seen.has(current.id)) {
        seen.add(current.id);current=list.byId[current.parentId];
      }
      const needle=query.trim().toLowerCase(),rows=[];
      for (const id of list.ids) {
        const s=list.byId[id];
        if (!s || s.blank || s.removed || archived.has(id) || s.origin==='side' || s.origin==='subagent') continue;
        const owner=owners.get(id),project=owner?.title || owner?.path?.split(/[\\/]/).pop() || '';
        const title=s.title?.trim() || project || s.cwd?.split(/[\\/]/).pop() || id.slice(0,8);
        if (needle && !(title+' '+project).toLowerCase().includes(needle)) continue;
        rows.push({id,title,project,time:Number(s.updatedAt)||0,running:s.running,selected:id===current?.id});
      }
      return rows.sort((a,b)=>b.time-a.time || (a.id<b.id?-1:a.id>b.id?1:0));
    }
    function age(time,now,zh) {
      if (!time) return '';
      const min=Math.max(0,Math.floor((now-time)/60000));
      if (min<1) return zh?'刚刚':'now';
      if (min<60) return min+(zh?'分':'m');
      if (min<1440) return Math.floor(min/60)+(zh?'时':'h');
      if (min<10080) return Math.floor(min/1440)+(zh?'天':'d');
      const d=new Date(time);return `${d.getMonth()+1}/${d.getDate()}`;
    }
    const css=`
      [data-sidebar-scrollport]:has(> .dcs-side){grid-template-rows:8px max-content max-content max-content}
      [data-sidebar-scrollport]:has(> .dcs-side)::after{display:none}
      [data-sidebar-scrollport]:has(> .dcs-side)>nav{max-height:min(24dvh,220px);overflow-y:auto;scrollbar-width:thin}
      .dcs-side{grid-column:2;grid-row:3;min-width:0;align-self:start;margin:0 4px 6px 0;padding:4px 0 6px;border-bottom:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.4}
      .dcs-side *{box-sizing:border-box;min-width:0}.dcs-side button,.dcs-side input,.dcs-side select{font:inherit;color:inherit;background:transparent;border:0;border-radius:var(--dsw-radius-sm,6px);min-height:28px;padding:4px 7px}
      .dcs-side button,.dcs-side select{cursor:pointer}.dcs-side button:hover,.dcs-side select:hover,.dcs-side [aria-pressed=true]{background:var(--dsw-alias-interactive-bg-hover)}
      .dcs-side button:disabled{cursor:default;opacity:.45}.dcs-side :focus-visible{outline:2px solid var(--dsw-alias-link);outline-offset:-2px}
      .dcs-side .ds-line{display:flex;align-items:center;gap:4px}.dcs-side .ds-head{min-height:32px;color:var(--dsw-alias-label-secondary);font-size:12px}
      .dcs-side .ds-title{flex:1;display:flex;align-items:center;gap:6px;font-weight:600;text-align:left}
      .dcs-side .ds-icon{display:grid;place-items:center;flex:none;width:28px;padding:0}.dcs-side svg{display:block}
      .dcs-side .ds-list{overflow-y:auto;max-height:clamp(92px,24dvh,260px);scrollbar-width:thin;scroll-padding-block:3px}
      .dcs-side .ds-chat{width:100%;gap:7px;text-align:left;min-height:32px;padding:5px 9px;border-radius:var(--dsw-radius-md,9px)}
      .dcs-side .ds-chat[aria-current=page]{background:var(--dsw-alias-interactive-bg-hover);font-weight:600}
      .dcs-side .ds-name{flex:1;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
      .dcs-side .ds-age{font-size:11px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums;font-weight:400}
      .dcs-side .ds-dot{width:6px;height:6px;border-radius:50%;flex:none;background:transparent}
      .dcs-side [data-state=active]{background:var(--dsw-alias-link)}.dcs-side [data-state=unread]{background:currentColor}
      .dcs-side [data-state=waiting]{border:2px solid currentColor;width:8px;height:8px}.dcs-side [data-state=failed]{background:var(--dsw-alias-state-error-primary)}
      .dcs-side .ds-small{font-size:12px;color:var(--dsw-alias-label-secondary);padding:5px 8px}.dcs-side .ds-small:not(button){overflow-wrap:anywhere}
      .dcs-side input,.dcs-side select{width:100%;border:1px solid var(--dsw-alias-border-l2);font-size:12px}
      .dcs-side select option{background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary)}
      .dcs-side .ds-manage{padding:4px;max-height:36dvh;overflow:auto;scrollbar-width:thin}.dcs-side .ds-manage .ds-line{margin:3px 0}
      .dcs-side .ds-manage select{width:43%}.dcs-side .ds-tools{margin:6px 4px 0}.dcs-side .ds-tools button{flex:none}
    `;
    const paths={down:'m5 9 7 7 7-7',right:'m9 5 7 7-7 7',search:'M17 17l4 4M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',close:'m6 6 12 12M18 6 6 18',settings:'M3 6h5m4 0h9M3 12h10m4 0h4M3 18h4m4 0h10M8 4v4m9 2v4M7 16v4'};
    const icon=name=>h('svg',{width:15,height:15,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:paths[name]}));
    function Chat({row,ctx,zh,now,useSessionStatus,useContextMenu}) {
      const status=useSessionStatus(s=>s.get(row.id));
      const {getTriggerProps}=useContextMenu();
      const state=status?.pendingInteraction?'waiting':(status?.running??row.running)||status?.runningSubagentCount?'active':status?.completionFailed?'failed':status?.completionUnread?'unread':'';
      const text=({waiting:zh?'等你确认':'Waiting',active:zh?'进行中':'Running',failed:zh?'失败':'Failed',unread:zh?'未读':'Unread'})[state];
      const hint=[row.title,row.project,text].filter(Boolean).join(' · ');
      return h('button',{type:'button',className:'ds-line ds-chat',title:hint,'aria-label':hint,'aria-current':row.selected?'page':undefined,
        ...getTriggerProps({kind:'session',value:{sessionId:row.id,displayTitle:row.title}}),onClick:()=>ctx.uiWorkspace.openSession(row.id)},
        h('span',{className:'ds-dot','data-state':state,'aria-hidden':true}),h('span',{className:'ds-name'},row.title),
        h('span',{className:'ds-age'},state==='waiting'?text:age(row.time,now,zh)));
    }
    function Groups({groups,update,workspaces,zh,ready}) {
      const [name,setName]=useState('');
      const create=()=>{if (!name.trim()||groups.length>=100) return;update([...groups,{id:crypto.randomUUID(),name:name.trim(),ids:[]}]);setName('');};
      return h('div',{className:'ds-manage'},
        h('div',{className:'ds-line'},h('input',{placeholder:zh?'新分区名称':'New section',value:name,maxLength:40,onChange:e=>setName(e.target.value),onKeyDown:e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)create();}}),
          h('button',{type:'button',disabled:!name.trim()||groups.length>=100,onClick:create},zh?'新增':'Add')),
        groups.map((g,i)=>h('div',{className:'ds-line',key:g.id},
          h('input',{defaultValue:g.name,'aria-label':zh?'分区名称':'Section name',maxLength:40,onBlur:e=>{
            const value=e.target.value.trim();e.target.value=value||g.name;
            if(value && value!==g.name)update(groups.map(x=>x===g?{...g,name:value}:x));
          },onKeyDown:e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)e.target.blur();}}),
          h('button',{type:'button',disabled:!i,'aria-label':(zh?'上移 ':'Move up ')+g.name,onClick:()=>update(move(groups,i,i-1))},'↑'),
          h('button',{type:'button',disabled:!ready||workspaces.some(w=>g.ids.includes(w.workspaceId)),title:zh?'只能移除空分区':'Remove empty section','aria-label':(zh?'移除空分区 ':'Remove empty section ')+g.name,onClick:()=>update(groups.filter(x=>x!==g))},'×'))),
        h('div',{className:'ds-small'},zh?'工作区归类':'Workspace sections'),
        workspaces.map(ws=>h('label',{key:ws.workspaceId,className:'ds-line'},h('span',{className:'ds-name',title:ws.title||ws.path},ws.title||ws.path||(zh?'默认':'Default')),
          h('select',{value:groups.find(g=>g.ids.includes(ws.workspaceId))?.id||'',onChange:e=>update(assign(groups,ws.workspaceId,e.target.value))},
            h('option',{value:''},zh?'未分区':'None'),groups.map(g=>h('option',{key:g.id,value:g.id},g.name))))));
    }
    function AddToGroup({active,zh,renderFactorySlot,onPick}) {
      const anchorRef=useRef(null),[open,setOpen]=useState(false);
      const label=zh?`添加工作区到「${active.name}」`:`Add workspace to ${active.name}`;
      return h('span',null,h('button',{type:'button',ref:anchorRef,className:'ds-icon','aria-haspopup':'menu','aria-expanded':open,
        'aria-label':label,title:label,onClick:()=>setOpen(!open)},'+'),
        renderFactorySlot('workspace.picker',{open,anchorRef,onPick:id=>{setOpen(false);onPick(id);},onClose:()=>setOpen(false)}));
    }
    function Sidebar({ctx,port,useSessions,useWorkspaces,useSessionStatus,useContextMenu,renderFactorySlot}) {
      const zh=useSyncExternalStore(fn=>ctx.locale.subscribe(fn),()=>ctx.locale.getSnapshot().active)==='zh';
      const list=useSessions(s=>s),ws=useWorkspaces(s=>s);
      const [now,setNow]=useState(Date.now),[open,setOpen]=useState(()=>read('open',true)),[search,setSearch]=useState(false);
      const [query,setQuery]=useState(''),[limit,setLimit]=useState(6),[manage,setManage]=useState(false);
      const [groups,setGroups]=useState(()=>sectionsOf(read('groups',null))||[]),[group,setGroup]=useState(''),[warning,setWarning]=useState('');
      const rows=useMemo(()=>recent(list,ws,query),[list,ws,query]);
      useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),60000);return ()=>clearInterval(timer);},[]);
      useEffect(()=>{
        const abort=new AbortController();
        migrate(abort.signal).then(value=>{
          if (abort.signal.aborted) return;
          setGroups(value);
          if(value.length&&!sectionsOf(read('groups',null)))setWarning(zh?'分区仅临时加载，无法保存到本机。':'Sections could not be saved locally.');
        });
        const onChange=e=>{if(e.key===prefix+'groups')setGroups(sectionsOf(read('groups',null))||[]);};
        window.addEventListener('storage',onChange);
        return ()=>{abort.abort();window.removeEventListener('storage',onChange);};
      },[]);
      const update=next=>{
        if (write('groups',{version:1,sections:next})) {setGroups(next);setWarning('');}
        else setWarning(zh?'保存失败，请检查本机存储。':'Could not save sections.');
      };
      useEffect(()=>{
        const entry=ctx.slots.entriesOfSlot('sidebar.workspaces')[0];
        const header=port.querySelector('[data-sidebar-workspace-header]');
        if (!read('split',false) && header && entry?.locale) {
          if(header.firstElementChild?.textContent===ctx.locale.bind(entry.locale)('section.sessions')) entry.store?.create?.()?.actions?.setGroupBy?.('workspace');
          write('split',true);
        }
      },[port]);
      const available=useMemo(()=>{
        const ids=new Set(ws.items.map(w=>w.workspaceId));
        return groups.map(g=>({...g,ids:g.ids.filter(id=>ids.has(id))}));
      },[groups,ws.items]);
      const active=available.find(g=>g.id===group);
      const filter=useMemo(()=>groupFilter(active),[active]);
      useEffect(()=>{
        if (!active) return;
        const header=port.querySelector('[data-sidebar-workspace-header]'),area=port.querySelector('[data-sidebar-list-area]');
        if (!header||!area) return;
        const check=()=>{
          if (header.querySelector('input[tabindex="0"]') || area.querySelector('[role=tree]') && !area.querySelector('[data-row-key^="workspace:"]')) setGroup('');
        };
        const observer=new MutationObserver(check);
        observer.observe(header,{subtree:true,attributes:true,attributeFilter:['tabindex']});
        observer.observe(area,{childList:true,subtree:true});
        check();return ()=>observer.disconnect();
      },[port,active]);
      function choose(id) {
        if (id) ctx.slots.entriesOfSlot('sidebar.workspaces')[0]?.store?.create?.()?.actions?.setGroupBy?.('workspace');
        setGroup(id);
      }
      const button=(label,action,glyph,extra={})=>h('button',{type:'button',className:'ds-icon','aria-label':label,title:label,onClick:action,...extra},icon(glyph));
      const toggleSearch=()=>{setManage(false);setSearch(!search);setQuery('');setLimit(6);setOpen(true);};
      return h('div',{className:'dcs-side'},h('style',null,css+filter),
        h('div',{className:'ds-line ds-head'},h('button',{type:'button',className:'ds-title','aria-expanded':open&&!manage,onClick:()=>{const next=manage||!open;setManage(false);setOpen(next);write('open',next);}},icon(open&&!manage?'down':'right'),zh?'最近会话':'Recent chats'),
          button(search?(zh?'结束筛选':'Close filter'):(zh?'筛选最近会话':'Filter recent chats'),toggleSearch,search?'close':'search')),
        open && !manage && search && h('input',{type:'search',placeholder:zh?'按标题或工作区筛选':'Title or workspace',autoFocus:true,value:query,onChange:e=>{setQuery(e.target.value);setLimit(6);},onKeyDown:e=>{if(e.key==='Escape'){e.stopPropagation();toggleSearch();}}}),
        open && !manage && h('div',{className:'ds-list'},rows.slice(0,limit).map(row=>h(Chat,{key:row.id,row,ctx,zh,now,useSessionStatus,useContextMenu})),
          !rows.length && h('div',{className:'ds-small'},zh?(query?'没有匹配的会话':'暂无最近会话'):'No recent chats'),
          rows.length>limit && h('button',{type:'button',className:'ds-small',onClick:()=>setLimit(n=>n+30)},zh?'查看更多':'Show more')),
        h('div',{className:'ds-line ds-tools'},h('select',{'aria-label':zh?'工作区分区':'Workspace section',title:available.map(g=>`${g.name} · ${g.ids.length}`).join(' / '),value:active?.id||'',onChange:e=>choose(e.target.value)},
          h('option',{value:''},zh?'全部工作区':'All workspaces'),available.map(g=>h('option',{key:g.id,value:g.id},`${g.name} · ${g.ids.length}`))),
          active && renderFactorySlot && h(AddToGroup,{key:active.id,active,zh,renderFactorySlot,onPick:id=>update(assign(groups,id,active.id))}),
          button(zh?'管理分区':'Manage sections',()=>setManage(!manage),'settings',{'aria-expanded':manage})),
        warning && h('div',{role:'status',className:'ds-small'},warning),
        active && !active.ids.length && h('button',{type:'button',className:'ds-small',onClick:()=>choose('')},zh?'分区为空 · 显示全部':'Empty section · Show all'),
        h(Navigation,{ctx,zh,manage}),
        manage && h(Groups,{groups,update,workspaces:ws.items,zh,ready:ws.phase==='ready'}));
    }
    function install(ctx) {
      return ctx.slots.inject('sidebar.footer.action',()=>ctx.slots.register({name:'sidebar.footer.action',id:'dcs-sessions',order:10},function Entry(props) {
        const anchor=useRef(null),[port,setPort]=useState(null);
        useEffect(()=>{
          if (!props.wide) {setPort(null);return;}
          let root=anchor.current?.parentElement;
          while(root && !root.querySelector('[data-sidebar-scrollport]')) root=root.parentElement;
          setPort(root?.querySelector('[data-sidebar-scrollport]')||null);
        },[props.wide]);
        return h('span',{ref:anchor,hidden:true},props.wide && port && createPortal(h(Sidebar,{...props,ctx,port}),port));
      }));
    }
    return {install,recent,sectionsOf,assign,move,migrate,age,panelOrder,groupFilter,AddToGroup,Navigation};
  },
});
