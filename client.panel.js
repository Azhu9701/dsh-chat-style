window.__ModuleLoader__.load({
  id:'dsh-chat-style',chunk:'client.panel.js',
  factory(require) {
    const {createElement:h,useState,useEffect,useRef,useLayoutEffect,useSyncExternalStore}=require('react');
    const {createPortal}=require('react-dom');
    const copy={
      zh:{enableAll:'一键开启全部优化',allOn:'全部优化已开启',features:'功能设置',savedIdeas:'灵感收藏',back:'返回',
        small:'小',normal:'标准',large:'大',largest:'特大',focus:'沉浸阅读',exitFocus:'退出沉浸阅读',sessions:'切换会话',
        phoneHelp:'手机排版单独保存。讲人话和过程精简沿用同一份 DSH 配置。',phoneDetails:'开启哪些功能？',phoneUsage:'补全会将草稿、近期对话和工具摘要发给模型，可能消耗额度。',
        included:'新会话沿用排版、精简过程和讲人话。开启灵感、AI 补全、上下文优化、快速切换及已装的 RTK、技术罗盘和 GenUI。',
        select:'选装扩展',coreOn:'核心优化已开启',available:'选装扩展',skipped:'不兼容，已跳过',progress:'查看安装进度',results:'查看安装结果',
        defaultOn:'新会话讲人话 · 开',defaultOff:'新会话讲人话 · 关',pluginHint:'GenUI · 邻座 · 采了么',restart:'重启 DSH 后生效',
        plugins:'本地插件',defaultPlain:'新会话默认讲人话',here:'当前会话',
        usage:'补全会把草稿、近期对话和工具摘要交给所选模型，可能消耗额度。',
        failed:'未能确认',again:'请重试',prediction:'AI 补全',ideas:'灵感提示',sync:'等待会话同步…',
        styleHost:'排版与过程精简',onlyHere:'仅本会话',checking:'正在检查…',pausedLabel:'已暂停',
      },
      en:{enableAll:'Enable all optimizations',allOn:'All optimizations enabled',features:'Features',savedIdeas:'Saved ideas',back:'Back',
        small:'Small',normal:'Default',large:'Large',largest:'XL',focus:'Focus mode',exitFocus:'Exit focus mode',sessions:'Switch chats',
        phoneHelp:'Typography stays on this device. Plain language and compact steps use the shared DSH profile.',phoneDetails:'What gets enabled?',phoneUsage:'The model receives drafts, recent chat and tool summaries. Charges may apply.',
        included:'Keep reading preferences in new chats. Enable ideas, AI completion, context tools, quick switching and installed RTK, Stack Compass and GenUI.',
        select:'Choose extensions',coreOn:'Core features enabled',available:'Choose extensions',skipped:'Skipped as incompatible',progress:'Installation progress',results:'Installation results',
        plugins:'Local plugins',defaultPlain:'Plain language in new chats',here:'Current chat',
        defaultOn:'New chats · Plain',defaultOff:'New chats · Standard',pluginHint:'GenUI · Nearby · CaiLeMe',restart:'Restart DSH to apply',
        usage:'The selected model receives your draft, recent chat and tool summaries. Usage may incur charges.',
        failed:'Could not confirm',again:'Try again',prediction:'AI completion',ideas:'Ideas',sync:'Waiting for chat sync…',
        styleHost:'Reading and compact steps',onlyHere:'This chat only',checking:'Checking…',pausedLabel:'Paused',
      },
    };
    const icons={
      focus:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M8 10h8M8 14h6',sessions:'M4 8h16l-4-4M20 16H4l4 4',
      plugins:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 17.5h7M17.5 14v7',
      enable:'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4L12 2Z',
      done:'M4 12l5 5L20 6',preset:'M3 5h5q4 0 4 3v12q0-3-4-3H3ZM21 5h-5q-4 0-4 3v12q0-3 4-3h5Z',
      features:'M3 7h5m4 0h9M3 17h9m4 0h5M8 5h4v4H8zM12 15h4v4h-4z',
      savedIdeas:'M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4Z',next:'M9 5l7 7-7 7',back:'M15 5l-7 7 7 7',
    };
    const icon=name=>h('svg',{width:16,height:16,viewBox:'0 0 24 24','aria-hidden':true,fill:'none',stroke:'currentColor',
      strokeLinecap:'round',strokeLinejoin:'round',strokeWidth:1.7},h('path',{d:icons[name]}));
    const panelCss = (chinese,frame) => `.dcs{--ink:var(--dsw-alias-label-primary,CanvasText);--muted:var(--dsw-alias-label-secondary,CanvasText);--paper:var(--dsw-alias-bg-layer-1,Canvas);--line:var(--dsw-alias-border-l2,GrayText);--hover:var(--dsw-alias-interactive-bg-hover,ButtonFace);display:flex;flex-direction:column;align-items:flex-end;gap:6px;width:100%;min-width:0;color:var(--ink);font-size:13px;line-height:1.5}
      .dcs *{box-sizing:border-box;min-width:0} .dcs button,.dcs select{font:inherit;color:var(--ink);background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:5px 10px;cursor:pointer;min-height:30px} .dcs option{color:var(--ink);background:var(--paper)} .dcs button:hover,.dcs button[aria-pressed=true]{background:var(--hover)}
      .dcs :focus-visible{outline:2px solid var(--dsw-alias-link,Highlight);outline-offset:2px} .dcs button:disabled{cursor:default;opacity:.65} .dcs .dsh-chat-style-trigger{border-radius:30px;display:flex;align-items:center;gap:7px} .dcs i{width:8px;height:8px;border-radius:50%;box-shadow:inset 0 0 0 1px var(--line)}
      .dcs-closed{display:contents}
      .dcs.dcs-meter{order:1;display:inline-flex;flex:none;width:auto;align-self:center}
      .dcs-meter .dsh-chat-style-trigger{min-height:0;white-space:nowrap;gap:6px;padding:1px 8px;border:0;border-radius:var(--dsw-radius-sm,6px);color:var(--dsw-alias-label-tertiary);background:transparent;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px))}
      .dcs-meter .dsh-chat-style-trigger:is(:hover,:focus-visible,[aria-expanded=true]){background:var(--hover);color:var(--muted)}
      .dcs footer,.dcs .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .dcs footer{position:sticky;background:var(--paper);z-index:1;padding:10px 0;bottom:0;border-top:1px solid var(--line)}
      .dcs .quick{gap:5px;margin-bottom:10px}.dcs .quick button{flex:1 1 auto;padding:4px 8px;font-size:12px} .dcs .quick [aria-pressed=true]{border-color:var(--ink);font-weight:600} .dcs .sample{padding:10px 14px;border-inline-start:3px solid;overflow-wrap:anywhere;border-radius:3px 9px 9px 3px;margin-inline:auto;max-width:100%;${chinese}}
      .dcs .sample .value{${frame};white-space:nowrap} .dcs .spec,.dcs label,.dcs [role=status]{font-size:12px;color:var(--muted);overflow-wrap:anywhere} .dcs .spec{margin:7px 0 10px;font-variant-numeric:tabular-nums} .dcs .measure{height:3px;border-radius:2px;margin-top:8px;background:var(--line)}
      .dcs .measure span{display:block;height:100%;margin:auto;border-radius:inherit} .dcs summary{cursor:pointer;font-weight:600;padding:7px 0} .dcs .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,146px),1fr));gap:9px;margin:6px 0 10px} .dcs .grid select{width:100%;display:block;text-overflow:ellipsis}
      .dcs .step{display:flex;align-items:center;justify-content:space-between;color:var(--ink);font-variant-numeric:tabular-nums} .dcs .step button{font-size:16px;padding:1px 9px} .dcs .dot{flex:none;width:24px;min-height:24px;padding:0;border-radius:50%;border:1px solid var(--line)}
      .dcs .dot[aria-pressed=true]{outline:2px solid var(--ink);outline-offset:2px} .dcs .check{display:flex;align-items:center;gap:6px;margin:10px 0} .dcs .colors{border:1px solid var(--line);border-radius:10px;padding:10px;display:grid;gap:8px;margin:10px 0} .dcs .colors .row{gap:6px}.dcs .colors strong{margin-right:auto}
      .dcs .colors input{color:var(--ink);background:var(--paper);font:inherit;border:1px solid var(--line);border-radius:6px;padding:4px;height:30px;font-variant-numeric:tabular-nums} .dcs .colors input[type=color]{width:42px;padding:2px;cursor:pointer} .dcs .colors input[type=text]{width:10ch;text-align:center;font-family:monospace}
      .dcs .colors input:invalid{outline:2px solid var(--dsw-alias-state-error-primary,Mark)} .dcs .channel{display:grid;grid-template-columns:6.5em minmax(40px,1fr) 54px 12px;gap:6px;align-items:center}
      .dcs .colors input[type=range]{width:100%;margin:0;padding:0;border:0;appearance:none;height:24px;cursor:pointer;background-size:100% 8px;background-repeat:no-repeat;background-position:center}
      .dcs .channel input::-webkit-slider-thumb{appearance:none;width:15px;height:15px;border:2px solid white;border-radius:50%;background:var(--swatch);box-shadow:0 0 0 1px #555} .dcs .contrast{border:1px solid var(--line);padding:7px 10px;border-radius:6px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px;font-size:12px}
      .dcs footer span{flex:1}.dcs footer .apply{background:var(--ink);color:var(--paper);font-weight:600}
      @media(max-height:480px){.dcs footer{position:static}}`;
    const css=`
      .dcs.dcs-popup{position:fixed;z-index:1100;width:min(330px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;align-items:stretch;display:block;box-sizing:border-box;padding:6px;border-radius:var(--dsw-radius-lg,12px);background:var(--dsw-specific-menu,var(--paper));backdrop-filter:var(--dsw-menu-backdrop-filter);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);box-shadow:var(--dsw-elevation-prominent,0 3px 18px var(--line));outline:0;scroll-padding-block:44px}
      .dcs-popup[data-page=preset]{width:min(442px,calc(100vw - 24px))}
      .dcs-popup[data-page=features],.dcs-popup[data-page=savedIdeas],.dcs-popup[data-page=plugins],.dcs-popup[data-page=select]{width:min(380px,calc(100vw - 24px))}
      .dcs-popup .entry-button{width:100%;display:flex;align-items:center;gap:10px;text-align:start;background:transparent;border:0;min-height:34px;border-radius:var(--dsw-radius-sm,6px);padding:7px 10px}
      .dcs-popup .entry-button svg{flex:none}.dcs-popup .entry-button .end{margin-inline-start:auto;display:inline-flex;align-items:center;gap:6px;color:var(--muted)}
      .dcs-popup .all{font-weight:600;min-height:38px;font-size:14px}.dcs-popup .all svg{color:var(--dsw-alias-link,currentColor)}
      .dcs-popup .all [role=status]{font:inherit;color:inherit}.dcs-popup .sample{max-width:100%}
      .dcs-popup .all:disabled{opacity:1}.dcs-popup .intro span{margin-top:3px}
      .dcs-popup .intro{margin:0 10px 8px;line-height:1.55;font-size:12px;color:var(--muted);overflow-wrap:anywhere}
      .dcs-popup .intro span{display:block}.dcs-popup .notice{color:var(--dsw-alias-state-error-primary,var(--ink));padding:2px 10px 8px}
      .dcs-popup .pages{border-top:1px solid var(--line);padding-top:5px}.dcs-popup .sub{padding:0 6px 4px}
      .dcs-popup .back{font-weight:600;position:sticky;top:-6px;z-index:2;background:var(--dsw-specific-menu,var(--paper));backdrop-filter:var(--dsw-menu-backdrop-filter)}
      .dcs-popup .check{align-items:center;flex-wrap:wrap;gap:8px;cursor:pointer}.dcs-popup .check span{color:var(--muted);font-size:12px}
      .dcs-popup .check input[role=switch]{appearance:none;margin:0;background:var(--dsw-alias-border-l3,var(--line));border-radius:20px;width:28px;height:17px;cursor:pointer;padding:2px;flex:none}
      .dcs-popup .check input[role=switch]:checked{background:var(--ink)}.dcs-popup .check input[role=switch]::before{content:'';display:block;height:13px;width:13px;border-radius:50%;background:var(--paper)}
      .dcs-popup .check input[role=switch]:checked::before{transform:translateX(11px)}
      .dcs-popup .style-select select{width:100%;margin-block:6px 10px}.dcs-popup footer{bottom:-6px;gap:5px}.dcs-popup footer span{flex:1 1 60px}
      .dcs-popup .dcs-saved{border-top:0}.dcs-popup .grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,122px),1fr))}
      .dcs-popup .dcu-prediction-model-picker-root{max-width:100%}.dcs-popup .dcu-prediction-model-trigger{max-width:100%}
      .dcs-popup fieldset{border:0;margin:0;padding:0;min-width:0}.dcs-popup small{color:var(--muted);line-height:1.55}
      @media(max-width:360px){.dcs-popup .channel{grid-template-columns:5em minmax(32px,1fr) 50px 10px;gap:4px}}
    `;
    // Fixed positioning is relative to the owning window, not the scrollable chat.
    function placement(box,width,viewport,topInset=12) {
      const edge=12,gap=8,above=box.top-gap-topInset,below=viewport.height-box.bottom-gap-edge;
      const left=Math.max(edge,Math.min(box.left+(box.width-width)/2,viewport.width-edge-width));
      const up=above>=180 || above>=below;
      return {left:Math.round(left),bottom:up?viewport.height-box.top+gap:null,
        top:up?null:box.bottom+gap,maxHeight:Math.max(0,Math.min(560,up?above:below))};
    }
    function watchPopup(node,button,close,inside) {
      const doc=button.ownerDocument,win=doc.defaultView;
      function place(){
        const inset=parseFloat(win.getComputedStyle(doc.body).getPropertyValue('--dsh-frame-overlay-top'))||0;
        const pos=placement(button.getBoundingClientRect(),node.offsetWidth,{width:doc.documentElement.clientWidth,height:win.innerHeight},Math.max(inset,12));
        for(const [key,value] of Object.entries(pos))node.style[key]=value===null?'':value+'px';
      }
      // Parent React capture also sees the prediction model's portaled submenu.
      let dismissal;
      const outside=e=>{
        if(node.contains(e.target)||button.contains(e.target))return;
        win.clearTimeout(dismissal);
        dismissal=win.setTimeout(()=>{if(!inside.has(e))close(false);},0);
      };
      const escape=e=>{
        if(e.key!=='Escape'||e.isComposing||e.defaultPrevented||node.querySelector('[aria-haspopup=menu][aria-expanded=true]'))return;
        e.stopPropagation();e.preventDefault();close(true);
      };
      const resize=new win.ResizeObserver(place);resize.observe(button);resize.observe(node);
      doc.addEventListener('pointerdown',outside,true);doc.addEventListener('keydown',escape,true);
      doc.addEventListener('scroll',place,true);win.addEventListener('resize',place);place();
      return ()=>{
        resize.disconnect();win.clearTimeout(dismissal);doc.removeEventListener('pointerdown',outside,true);
        doc.removeEventListener('keydown',escape,true);doc.removeEventListener('scroll',place,true);win.removeEventListener('resize',place);
      };
    }
    async function setPlain(plain,value) {
      if(typeof plain?.enabled!=='boolean'||!plain.sessionId)return false;
      if(plain.enabled===value)return true;
      let timeout;
      try {
        const response=await Promise.race([plain.execute(plain.sessionId,value?'/chat-plain on':'/chat-plain off'),
          new Promise(resolve=>{timeout=setTimeout(()=>resolve(null),6000);})]);
        return response?.ok===true && response.value?.result?.kind==='success';
      } catch{return false;}finally{clearTimeout(timeout);}
    }
    async function enableAll(store,plain,ideas,prediction,suite) {
      const {busy,id,c}=store.get();
      if(busy)return ['saving'];
      if(!plain?.sessionId||typeof plain.enabled!=='boolean')return ['sync'];
      const errors=[];
      if(!await store.apply(id,c,true))errors.push('styleHost');
      if(!ideas?.saved()&&!ideas?.set(true))errors.push('ideas');
      if(!prediction?.enable())errors.push('prediction');
      if(!await setPlain(plain,true))errors.push('plain');
      if(suite){
        const failed=await suite.enableAll(plain);
        errors.push(...(Array.isArray(failed)?failed:['plugins']));
      }
      return errors;
    }
    const unavailable={subscribe:()=>()=>{},active:()=>false};
    function create({presets,zh,latin,tones,bounds,accents,ColorEditor,Preview,ideas,prediction,suite,ui,switcher}) {
      function Style({t,store,active,dark,mobile}) {
        const [base, setBase] = useState(active.id), [draft, setDraft] = useState(active.c);
        const [compact, setCompact] = useState(false), [dirty, setDirty] = useState(false);
        const [raw,setRaw] = useState({}), invalid = key => raw[key] != null && !/^#?[0-9a-f]{6}$/i.test(raw[key]);
        const error = invalid('bg') || invalid('ink'), disabled = active.busy;
        const source = base === 'custom' ? active.custom : presets[base];
        const pick = id => { setRaw({}); setBase(id); setDraft(id === 'custom' ? active.custom : presets[id]); setDirty(true); };
        const change = (k, v) => { setDraft(old => ({ ...old, [k]: v })); setDirty(true); };
        const button = (text, onClick, props) => h('button', { type:'button', disabled, onClick, ...props }, text);
        const select = (key, list) => h('label', { key }, t(key), h('select', { disabled, value:draft[key], onChange:e=>change(key,e.target.value) },
          Object.entries(list).map(([id, data]) => h('option', { key:id, value:id }, key === 'tone' ? t(id) : data[0]))));
        return h('div',{className:'dcs-style'},
          h('div',{className:'row style-select'},
            h('select', { value:base, disabled, 'aria-label':t('preset'), onChange:e=>pick(e.target.value) },
              [...Object.keys(presets), ...(active.custom ? ['custom'] : [])].map(id => h('option', {key:id,value:id}, t(id)+(active.id === id && !active.paused ? ' · '+t('current') : '')))),
          ),
          h('div', {className:'row quick'}, ['bookshelf','hanSans','hanSerif','essay','technical','clear','feature'].map(id => button(t(id),()=>pick(id),{key:id,'aria-pressed':base === id}))),
          mobile&&h(ui.Sizes,{t,size:draft.size,disabled,set:n=>change('size',n)}),
          h(Preview, {c:draft,t,dark}),
          h('details', null, h('summary', null, t('tune')),
            h('div', {className:'grid'}, select('zh',zh),select('latin',latin),select('tone',tones)),
            ['bg','ink'].map(field=>h(ColorEditor,{key:field,field,c:draft,t,dark,disabled,raw:raw[field],invalid:invalid(field),
              setRaw:v=>setRaw(old=>({...old,[field]:v})),set:v=>change(field,v)})),
            h('div', {className:'grid'}, Object.entries(bounds).map(([k,[min,max,step,unit]]) => {
              const stepButton = dir => {
                const sign = dir < 0 ? '−' : '+';
                return button(sign,()=>change(k,+(draft[k]+dir*step).toFixed(3)),{'aria-label':t(k)+' '+sign,disabled:disabled || (dir < 0 ? draft[k] <= min : draft[k] >= max)});
              };
              return h('div', {key:k}, t(k), h('div',{className:'step'},stepButton(-1),draft[k]+unit,stepButton(1)));
            })),
            h('div', {className:'row'},t('accent'), accents.map(a=>button(null,()=>change('accent',a),{key:a,'aria-label':t('accent')+' '+a,'aria-pressed':draft.accent === a,className:'dot',style:{background:a}}))),
            h('label',{className:'check'}, h('input',{type:'checkbox',disabled,checked:compact,onChange:e=>{setCompact(e.target.checked);setDirty(true);}}),t('compact'))),
          h('footer', null,
            h('span', {role:'status'}, t(error ? 'hexError' : disabled ? 'saving' : dirty ? 'preview' : active.message || (active.paused ? 'paused' : 'current'))),
            button(t('reset'),()=>{ pick(base); setCompact(false); },{disabled:disabled || (draft === source && !compact && !error)}),
            button(t('apply'),()=>{setDirty(false);void store.apply(base,draft,compact);},{className:'apply',disabled:disabled || error})));
      }
      function Panel({t:baseText,store,active,dark,plain,trigger,close,locale,Hints,Settings,id,mobile,immerse}) {
        const menuText=locale.bind('chat-style-menu');
        const t=key=>Object.hasOwn(copy.zh,key)?menuText(key):baseText(key);
        const extensions=suite?.useSuite();
        const [page,setPage]=useState('home'),[busy,setBusy]=useState(false),[errors,setErrors]=useState([]);
        const [compact,setCompact]=useState(null),[pending,setPending]=useState(null);
        const root=useRef(null),inside=useRef(new WeakSet()),closing=useRef(close);
        closing.current=close;
        const language=useSyncExternalStore(fn=>locale.subscribe(fn),()=>locale.getSnapshot().active);
        const ai=prediction||unavailable,feed=ideas||unavailable;
        const aiOn=useSyncExternalStore(ai.subscribe,ai.active),ideasOn=useSyncExternalStore(feed.subscribe,feed.saved||feed.active);
        const restart=extensions?.items.filter(x=>x.auto&&x.status==='restart')||[];
        const skipped=extensions?.items.filter(x=>x.auto&&x.status==='incompatible')||[];
        const hasOffers=suite?.offers(extensions).length>0;
        const unresolved=errors.filter(key=>{
          if(key==='defaultPlain')return true;
          if(key==='plugins')return !extensions?.known;
          const item=extensions?.items.find(x=>x.key===key);
          return !item||!['running','restart'].includes(item.status);
        });
        const complete=compact && !active.paused && active.message!=='volatile' && plain?.enabled && aiOn && ideasOn && !unresolved.length && suite?.complete(extensions);
        const disabled=busy||active.busy||pending!==null||extensions?.busy;
        const checking=compact===null||extensions?.loading;
        const ready=typeof plain?.enabled==='boolean';
        useLayoutEffect(()=>{
          if(!root.current||!trigger.current)return;
          const dismiss=restore=>closing.current(restore);
          return mobile?ui.watch(root.current,dismiss):watchPopup(root.current,trigger.current,dismiss,inside.current);
        },[trigger,page,mobile]);
        useLayoutEffect(()=>{
          const node=root.current;if(!node)return;node.scrollTop=0;node.focus({preventScroll:true});
        },[page]);
        useEffect(()=>{
          let live=true;
          if(!disabled)store.optimized().then(ok=>{if(live)setCompact(ok);});
          return ()=>{live=false;};
        },[store,disabled,active.c,page]);
        useEffect(()=>{
          if(pending===null)return;
          if(plain?.enabled===pending){setPending(null);return;}
          const timer=setTimeout(()=>{setPending(null);setErrors(old=>[...old,'plain']);},6000);
          return ()=>clearTimeout(timer);
        },[pending,plain?.enabled]);
        async function run(all) {
          if(disabled||!ready)return;
          setBusy(true);setErrors([]);
          try {
            const failed=all?await enableAll(store,plain,ideas,prediction,suite):await setPlain(plain,!plain.enabled)?[]:['plain'];
            if(all&&!suite)failed.push('plugins');
            if(all)setCompact(!failed.includes('styleHost'));
            if(all&&suite?.offers(suite.get()).length)setPage('select');
            if(!failed.includes('plain')&&(!all||!plain.enabled))setPending(all||!plain.enabled);
            setErrors(failed);
          } catch {setErrors(['retry']);}finally{setBusy(false);}
        }
        const row=(name,label)=>h('button',{type:'button',className:'entry-button',onClick:()=>setPage(name),disabled},
          icon(name),t(name),h('span',{className:'end'},label,icon('next')));
        const home=h('div',null,
          mobile&&h(ui.Sizes,{t,disabled,size:active.paused?null:active.c.size,set:size=>store.apply(active.id,{...active.c,size},false)}),
          mobile&&['volatile','retry'].includes(active.message)&&h('div',{role:'alert',className:'notice'},t(active.message)),
          mobile&&h('div',{className:'mobile-actions'},
            immerse&&h('button',{type:'button',disabled,onClick:immerse},icon('focus'),t('focus')),
            switcher?.MobileSearch&&h('button',{type:'button',disabled,onClick:()=>setPage('sessions')},icon('sessions'),t('sessions'))),
          h('button',{type:'button',className:'entry-button all',disabled:disabled||!ready||complete||checking,onClick:()=>run(true),
            'aria-describedby':id+'-notice'},icon(complete?'done':'enable'),h('span',{role:'status'},t(disabled?'saving':!ready?'sync':checking?'checking':complete?(hasOffers||skipped.length?'coreOn':'allOn'):'enableAll'))),
          (extensions?.batch||complete&&hasOffers)&&h('button',{className:'entry-button',type:'button',onClick:()=>setPage('select')},icon('plugins'),t(extensions.batch?(extensions.busy?'progress':'results'):'available'),icon('next')),
          skipped.length>0&&h('div',{className:'intro'},skipped.map(x=>x[language==='zh'?'zh':'en']).join(' / '),' · ',t('skipped')),
          mobile?h('div',{className:'intro',id:id+'-notice'},t('phoneUsage'),h('details',null,h('summary',null,t('phoneDetails')),t('included'))):
            h('p',{className:'intro',id:id+'-notice'},t('included'),h('span',null,t('usage'))),
          h('div',{className:'pages'},row('preset',t(active.paused?'pausedLabel':active.id)),
            row('features',typeof extensions?.plain==='boolean'&&t(extensions.plain?'defaultOn':'defaultOff')),suite&&row('plugins',t('pluginHint')),language==='zh'&&row('savedIdeas')));
        const features=()=>h('fieldset',{disabled},
          mobile&&h('p',{className:'intro'},t('phoneHelp')),
          h('button',{className:'entry-button',type:'button',onClick:store.pause},t(active.paused?'resume':'pause')),
          h('label',{className:'check'},h('input',{type:'checkbox',role:'switch',checked:!!plain?.enabled,disabled:!ready,onChange:()=>run(false)}),
            h('strong',null,t('plain')),h('span',{role:'status'},t(!ready?'sync':busy||pending!==null?'saving':'here'))),
          suite&&h('label',{className:'check'},h('input',{type:'checkbox',role:'switch',checked:extensions.plain===true,disabled:extensions.loading,
            onChange:async e=>{const saved=await suite.setDefault(e.target.checked);setErrors(old=>old.filter(x=>x!=='defaultPlain').concat(saved?[]:['defaultPlain']));}}),
            h('strong',null,t('defaultPlain')),(extensions.busy||extensions.plain===null)&&h('span',null,t(extensions.busy?'saving':extensions.loading?'checking':'failed'))),
          Hints && h(Hints,{locale,open:true,view:'settings'}),
          Settings && h(Settings,{locale,inline:true,mobile}));
        const button=trigger.current;
        if(!button)return null;
        const sheet=h('section',{id,ref:root,role:'dialog','aria-modal':mobile||undefined,tabIndex:-1,className:'dcs dcs-popup'+(mobile?' dcs-sheet':''),'data-page':page,
          'aria-label':t(page==='home'?'title':page),onPointerDownCapture:e=>inside.current.add(e.nativeEvent)},
          h('style',null,css),
          mobile?h(ui.Header,{root,page,t,close,back:()=>setPage('home')}):page!=='home'&&h('button',{type:'button',className:'entry-button back','aria-label':t('back'),onClick:()=>setPage('home')},icon('back'),t(page)),
          restart.length>0&&h('div',{role:'status',className:'notice'},restart.map(x=>suite.name(x.key,language)).join(' / ')+' · '+t('restart')),
          unresolved.length>0&&h('div',{role:'alert',className:'notice'},t('failed')+' · '+unresolved.map(key=>suite?.name(key,language)||t(key)).join(' / ')+' · '+t('again')),
          page==='home'?home:h('div',{className:'sub'},page==='preset'?h(Style,{t,store,active,dark,mobile}):
            page==='sessions'?h(switcher.MobileSearch,{close}):
            page==='select'?h(suite.Selection,{snapshot:extensions,language,back:()=>setPage('home')}):
            page==='plugins'?h(suite.Plugins,{snapshot:extensions,language,close,plain,mobile,choose:()=>setPage('select')}):
            page==='features'?features():Hints&&h(Hints,{locale,open:true,view:'saved'})));
        return createPortal(mobile?h('div',{className:'dcs-layer'},h('div',{className:'dcs-scrim','aria-hidden':true,onClick:()=>close(false)}),sheet):sheet,button.ownerDocument.body);
      }
      return {Panel};
    }
    return {create,copy,panelCss,enableAll,placement,watchPopup};
  },
});
