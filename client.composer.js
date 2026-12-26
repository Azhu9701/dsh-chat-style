// Adapted from @michengai/dsh-codex-ui 2.4.26 by MichengAI (Apache-2.0).
// Includes dsh-composer-predictions (MIT). See licenses/codex-ui/.
// Original prediction labels and modes integrated with the existing reading menu and history.
window.__ModuleLoader__.load({
  id:'dsh-chat-style', chunk:'client.composer.js',
  factory(require) {
    const {createElement:h,useLayoutEffect,useMemo,useRef,useSyncExternalStore} = require('react');
    const namespace='chat-style-composer', preference='dsh-chat-style:composer';
    const oldMode='codex-ui.composer.prediction', oldScope='codex-ui.composer.history-scope';
    const oldHistory='michengai.codex-ui.input-history.v1';
    const copy={
      zh:{
        "input.prediction.tab": "Tab 采纳",
        "input.prediction.more": "Alt+↓ 切换",
        "input.prediction.dismiss": "Esc 忽略",
        "composer.modeOff": "关闭",
        "composer.modeContinue": "仅续写",
        "composer.modeAll": "推测+续写",
        "composer.predictionModel": "预测调用模型",
        "composer.predictionModelHint": "默认跟随当前会话；可指定专属轻量小模型以降低延迟与 Token 费用。",
        "composer.modelFollowSession": "跟随当前会话 (默认)",
        "composer.effortAuto": "自动最低档 (推荐)",
        "composer.historyScope": "历史召回范围",
        "composer.historyScopeHint": "仅在当前会话内召回，或与同一工作区的所有会话共享。",
        "composer.historyScopeSession": "当前会话",
        "composer.historyScopeWorkspace": "当前工作区",
        title:'输入辅助',ai:'AI 智能补全',mode:'智能输入预测',
        hint:'Tab 采纳，Alt + ↑↓ 切换，Esc 忽略。↑↓ 翻历史。',
        touchHint:'点建议插入草稿，点 ↻ 换一条，点 × 忽略。不会自动发送。',accept:'采纳',cycle:'换一条',dismiss:'忽略',
        notice:'预测会把草稿、本会话近期对话和工具摘要交给所选模型，可能消耗额度。',
        volatile:'本次有效，无法保存到本机。',
      },
      en:{
        "input.prediction.tab": "Tab accept",
        "input.prediction.more": "Alt+↓ cycle",
        "input.prediction.dismiss": "Esc dismiss",
        "composer.modeOff": "Off",
        "composer.modeContinue": "Continuation only",
        "composer.modeAll": "Prediction & continuation",
        "composer.predictionModel": "Prediction model",
        "composer.predictionModelHint": "Follows the active session by default; or specify a fast model to reduce latency and token usage.",
        "composer.modelFollowSession": "Follow current session (default)",
        "composer.effortAuto": "Auto lowest effort (recommended)",
        "composer.historyScope": "History scope",
        "composer.historyScopeHint": "Recall prompts from this conversation only, or share them across every conversation in the workspace.",
        "composer.historyScopeSession": "This conversation",
        "composer.historyScopeWorkspace": "Workspace",
        title:'Composer',ai:'AI completion',mode:'Inline prediction',
        hint:'Tab accepts, Alt + ↑↓ cycles, Esc dismisses. ↑↓ recalls history.',
        touchHint:'Tap to insert, ↻ to cycle, or × to dismiss. Nothing is sent automatically.',accept:'Insert',cycle:'Next suggestion',dismiss:'Dismiss',
        notice:'The selected model receives your draft, recent chat and tool summaries. Usage may incur charges.',
        volatile:'Cannot save this preference on this device.',
      },
    };
    function readSettings(storage) {
      const off={mode:'off',scope:'session'};
      try {
        const previous=JSON.parse(storage.getItem(preference)??'null');
        const prior=storage.getItem(oldMode);
        let mode=previous?.mode ?? prior ?? 'all';
        // In v2 those two choices explicitly meant local-only. Preserve that privacy choice.
        if (previous?.version===2 && ['all','continue'].includes(mode)) mode='off';
        if (mode==='ai') mode=prior==='continue'?'continue':'all';
        const scope=previous?.scope??storage.getItem(oldScope);
        return {mode:['continue','all'].includes(mode)?mode:'off',scope:scope==='workspace'?'workspace':'session'};
      } catch { return off; }
    }
    const listeners=new Set();
    let options={mode:'off',scope:'session'};
    function publish(next) {options=next;listeners.forEach(fn=>fn());}
    function subscribe(fn) {listeners.add(fn);return ()=>listeners.delete(fn);}
    function useSettings() {return useSyncExternalStore(subscribe,()=>options);}
    const modeLabel={subscribe,get:()=>options.mode!=='off',text:locale=>locale.bind(namespace)('ai')};
    let mounted=0;
    const prediction={subscribe,active:()=>mounted>0 && options.mode==='all' && !options.volatile,
      enable(){if(!mounted)return false;if(!this.active())change('mode','all');return this.active();}};
    function change(name,value) {
      const next={mode:options.mode,scope:options.scope,version:3,[name]:value};
      try {localStorage.setItem(preference,JSON.stringify(next));}catch{next.volatile=true;}
      publish(next);
    }
    const labels={off:'composer.modeOff',continue:'composer.modeContinue',all:'composer.modeAll',
      session:'composer.historyScopeSession',workspace:'composer.historyScopeWorkspace'};
    function Settings({locale,model,inline=false,mobile=false}) {
      const settings=useSettings(),t=locale.bind(namespace);
      const choices=(name,title,items)=>h('div',{className:'row',role:'group','aria-label':t(title)},
        h('span',{style:{marginInlineEnd:'auto'}},t(title)),...items.map(id=>h('button',{
          key:id,type:'button','aria-pressed':settings[name]===id,onClick:()=>change(name,id),
          style:settings[name]===id?{borderColor:'currentColor',fontWeight:600}:undefined,
        },t(labels[id]))));
      return h(inline?'div':'details',null,!inline && h('summary',null,t('title'),' · ',t(labels[settings.mode]),' · ',t(labels[settings.scope])),
        h('div',{style:{display:'grid',gap:9,marginBlock:8}},
          choices('mode','mode',['off','continue','all']),
          h('div',{className:'row'},h('span',{style:{marginInlineEnd:'auto'}},t('composer.predictionModel')),
            h(model.PredictionModelPicker,{t,disabled:settings.mode==='off'})),
          choices('scope','composer.historyScope',['session','workspace']),
          h('small',null,t(mobile?'touchHint':'hint'),' ',t('notice')),
          settings.volatile && h('div',{role:'status'},t('volatile'))));
    }
    // Match only Codex UI's local data format. The source remains read-only.
    const valid=text=>typeof text==='string' && text.length<=8000 && !!text.trim();
    function legacy(storage,scope) {
      try {
        const raw=storage.getItem(oldHistory);
        if (!raw || raw.length>1e6 || !scope) return [];
        const data=JSON.parse(raw);
        if (!data || Array.isArray(data) || !Object.hasOwn(data,scope) || !Array.isArray(data[scope])) return [];
        return data[scope].slice(-200).filter(valid).reverse();
      } catch { return []; }
    }
    function prompts(entries) {
      const recent=[];
      for (let i=entries.length-1;i>=Math.max(0,entries.length-1500) && recent.length<200;i--) {
        const {type,event}=entries[i];
        if (type!=='event' || event?.type!=='user/message' || event.data?.source?.kind!=='user') continue;
        const blocks=event.data.content;
        if (!Array.isArray(blocks) || blocks.some(b=>b?.type!=='text' || typeof b.text!=='string')) continue;
        const text=blocks.map(b=>b.text).join('');
        if (valid(text)) recent.push(text);
      }
      return recent;
    }
    function atEnd(input,actions,menu) {
      if (!input || input.phase!=='plain' || input.attachmentIds?.length || input.occurrences?.length ||
          input.claim || menu?.getSnapshot().open || /(?:^|\s)[/@][^\s]*$/.test(input.draft)) return;
      const span=actions.captureInsertion();
      if (span && span.draftRev===input.draftRev && span.start===span.end && span.end===input.draft.length) return span;
    }
    // Default arrows are owned by DSH. Only an explicitly shared workspace,
    // or an empty session with legacy data, needs separate browsing.
    function browse() {
      let list=[], index=-1;
      return (step,draft,items)=>{
        if (index>=0 && draft!==list[index]) index=-1;
        if (index<0) {
          if (step>0 || draft!=='' || !items.length) return;
          list=[...new Set(items)];
        }
        index=Math.min(list.length-1,index-step);
        return list[index] ?? '';
      };
    }
    function createHistory(stored,shared,workspaces) {
      let last,loaded=[];
      function current(source) {
        const snapshot=source.getSnapshot();
        if (snapshot!==last) {
          last=snapshot;
          loaded=prompts(snapshot.entries);
        }
        return loaded;
      }
      const list=source=>[...current(source),...(workspaces.get(shared)||[]),...stored];
      return {
        list,
        recall(source) {
          if (!shared && (!stored.length || current(source).length)) return;
          if (shared && !stored.length && !workspaces.has(shared)) return;
          return list(source);
        },
        remember(source) {
          if (!shared || !current(source).length) return;
          const previous=workspaces.get(shared)||[];
          workspaces.delete(shared);
          workspaces.set(shared,[...new Set([...loaded,...previous])].slice(0,200));
          if (workspaces.size>10) workspaces.delete(workspaces.keys().next().value);
        },
      };
    }
    function History({ctx,binding,actions,input,shared,workspaces,stored}) {
      const anchor=useRef(null),state=useRef(input);
      const history=useMemo(()=>createHistory(stored,shared,workspaces),[stored,shared,workspaces]);
      useLayoutEffect(()=>{state.current=input;},[input]);
      useLayoutEffect(()=>{
        const editor=anchor.current?.closest('[data-composer-seat]')?.querySelector('[data-composer-card] [data-composer-input]');
        if (!editor || editor.closest('[data-composer-card]').dataset.composerSession!==binding.sessionId) return;
        const menu=ctx.inputTriggers.sessionOf(binding.ctx).menu,move=browse();
        const keydown=e=>{
          if(e.defaultPrevented||e.altKey||e.shiftKey||e.metaKey||e.ctrlKey||e.isComposing||e.keyCode===229||
            !['ArrowDown','ArrowUp'].includes(e.key)||editor.hasAttribute('data-composer-composing')||!atEnd(state.current,actions,menu))return;
          const items=history.recall(binding.eventSource);
          if(!items)return;
          const text=move(e.key==='ArrowUp'?-1:1,state.current.draft,items);
          if(text===undefined)return;
          e.preventDefault();e.stopPropagation();actions.setDraft(text);
        };
        editor.addEventListener('keydown',keydown,true);
        return ()=>{editor.removeEventListener('keydown',keydown,true);history.remember(binding.eventSource);};
      },[ctx,binding,actions,history]);
      return h('span',{ref:anchor,hidden:true});
    }
    const desktop={get:()=>false,subscribe:()=>()=>{}};
    function install(ctx,Overlay,model,device=desktop) {
      const workspaces=new Map(),stops=[];
      const reload=()=>{try{publish(readSettings(localStorage));}catch{publish({mode:'off',scope:'session'});}};
      const storage=e=>{if(e.key===null||[preference,oldMode,oldScope].includes(e.key))reload();};
      function HistorySlot({sessionId,inputActions,input}) {
        const {scope}=useSettings(),binding=ctx.sessions?.binding(sessionId);
        const shared=scope==='workspace' && ctx.sessions?.list.getSnapshot().byId[sessionId]?.cwd || '';
        const stored=useMemo(()=>{try{return legacy(localStorage,shared||sessionId);}catch{return [];}},[sessionId,shared]);
        if(!binding||!inputActions||(!shared&&!stored.length))return null;
        return h(History,{key:JSON.stringify([sessionId,shared]),ctx,binding,actions:inputActions,input,shared,workspaces,stored});
      }
      function PredictionSlot(props) {
        const {mode}=useSettings();
        const route=useSyncExternalStore(model.subscribePredictionRoute,model.getPredictionRoute);
        const {sessionId,inputActions,useInput,useSession}=props;
        const binding=ctx.sessions.binding(sessionId);
        if(mode==='off'||!binding||!inputActions||!useSession||!useInput)return null;
        const menu=ctx.inputTriggers.sessionOf(binding.ctx).menu;
        return h(GuardedOverlay,{...props,mode,menu,key:JSON.stringify([sessionId,mode,route])});
      }
      function GuardedOverlay(props) {
        const mobile=useSyncExternalStore(device.subscribe,device.get);
        const open=useSyncExternalStore(props.menu.subscribe,props.menu.getSnapshot).open;
        const blocked=props.useInput(state=>!state||state.phase!=='plain'||!!state.attachmentIds?.length||
          !!state.occurrences?.length||!!state.claim);
        const draftRev=props.useInput(state=>state?.draftRev);
        if(open||blocked)return null;
        return h(Overlay,{...props,draftRev,mobile,t:ctx.locale.bind(namespace)});
      }
      const dispose=()=>{for(const stop of stops.splice(0).reverse())if(typeof stop==='function')stop();workspaces.clear();};
      const mount=(name,id,order,view)=>ctx.slots.inject(name,()=>ctx.slots.register({name,id,order},view));
      try {
        reload();stops.push(ctx.locale.register(namespace,copy));
        stops.push(mount('conversation.input.dock','chat-style-composer',10,HistorySlot));
        stops.push(mount('conversation.input.overlay','chat-style-prediction',50,PredictionSlot));
        mounted++;stops.push(()=>{mounted--;listeners.forEach(fn=>fn());});listeners.forEach(fn=>fn());
        window.addEventListener('storage',storage);stops.push(()=>window.removeEventListener('storage',storage));
        return dispose;
      } catch(error){dispose();throw error;}
    }
    return {install,Settings,modeLabel,prediction,readSettings,legacy,prompts,atEnd,browse,createHistory};
  },
});
