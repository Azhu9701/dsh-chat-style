window.__ModuleLoader__.load({
  id:'dsh-chat-style',chunk:'client.mobile.js',
  factory(require){
    const {createElement:h,useRef}=require('react');
    // Width alone would turn a narrow desktop split view into a phone and
    // unexpectedly replace its saved pairing. Keep portrait and landscape together.
    function create(ctx,win=window){
      const touch=win.matchMedia?.('(pointer: coarse)'),listeners=new Set();
      let bridge,active=false;
      const embedded=()=>{try{return bridge?.isEmbedded()===true;}catch{return false;}};
      const detect=()=>embedded()||win.navigator?.userAgentData?.mobile===true||
        /iPhone|iPad|iPod|Android|Mobile/i.test(win.navigator?.userAgent||'')||
        !!touch?.matches&&Math.min(win.innerWidth,win.innerHeight)<=1024&&Math.max(win.innerWidth,win.innerHeight)<=1366;
      let value=detect();
      function sync(){const next=detect();if(next!==value){value=next;for(const fn of listeners)fn();}}
      function mount(){
        if(active)return;
        active=true;
        win.addEventListener('resize',sync);win.addEventListener('pageshow',sync);
        touch?.addEventListener?.('change',sync);
        const fiber=ctx.inject(['mobileChatEmbed'],scope=>scope.effect(()=>{
          bridge=scope.mobileChatEmbed;sync();return ()=>{bridge=undefined;if(active)sync();};
        }));
        sync();
        return ()=>{active=false;win.removeEventListener('resize',sync);win.removeEventListener('pageshow',sync);
          touch?.removeEventListener?.('change',sync);listeners.clear();fiber?.dispose?.();};
      }
      return {get:()=>value,subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},mount};
    }
    function typography(md,size){
      return `${md}{--dsh-content-font-size:${size}px;font-size:${size}px;min-width:0;max-width:100%;overflow-wrap:anywhere;-webkit-text-size-adjust:100%}
        ${md} > :is(p,ol,ul,blockquote,dl,figure),${md} .md-table-wide :is(th,td){font-size:${size}px}
        ${md} :is(.md-table-wide,.md-code-block,pre){display:block;min-width:0;max-width:100%;overflow-x:auto;overscroll-behavior-inline:contain;box-sizing:border-box}
        ${md} > table{display:block;max-width:100%;overflow-x:auto}
        ${md} .md-table-wide table{width:max-content;min-width:100%}
        ${md} .md-table-wide :is(th,td){max-width:68vw;overflow-wrap:anywhere}
        ${md} pre,${md} pre code{white-space:pre;overflow-wrap:normal}
        ${md} :is(img,video){max-width:100%;height:auto}`;
    }
    const css=`
      [data-composer-dock]:has(.dcs-phone-trigger){gap:6px;flex-wrap:wrap;padding-top:0}
      .dcs button.dcs-phone-trigger{padding:1px 6px;min-width:44px;min-height:36px;font-size:13px;justify-content:center;touch-action:manipulation}
      .dcs-phone-trigger i{display:none}
      .dcs-touch-slot:empty,[data-dcs-quiet] .dcs-touch-slot{display:none}
      .dcs-touch-slot{width:100%;box-sizing:border-box;min-width:0;padding-inline:var(--dsh-composer-side-clearance,8px)}
      .dcs-candidates{display:flex;align-items:center;gap:4px;background:var(--dsw-alias-bg-layer-1,Canvas);color:var(--dsw-alias-label-primary,CanvasText);border-radius:14px;padding:0 4px;box-shadow:var(--dsw-elevation-soft)}
      .dcs-candidates button{font:inherit;font-size:14px;min-width:40px;min-height:44px;touch-action:manipulation;border:0;background:transparent;color:inherit;padding:4px 6px}
      .dcs-candidates button:first-child{flex:1;min-width:0;display:flex;gap:6px;align-items:center;text-align:start}
      .dcs-candidates span{flex:1;overflow-wrap:anywhere;max-height:3.1em;line-height:1.5;overflow-y:auto;white-space:pre-wrap}
      .dcs-candidates small{color:var(--dsw-alias-link,currentColor)}
      .dcs .dcs-return{align-self:center;min-height:44px;border-radius:24px;padding-inline:20px;margin-bottom:env(safe-area-inset-bottom,0px)}
      [data-composer-seat]:has([data-dcs-quiet]) :is([data-composer-card],[data-composer-dock]){display:none!important}
      .dcs-scrim{position:fixed;inset:0;z-index:1099;background:rgb(0 0 0 / .26);touch-action:none}
      .dcs.dcs-popup.dcs-sheet[data-page]{padding:0 max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));
        border-radius:20px 20px 0 0;background:var(--paper);font-size:15px;overflow-x:hidden;scroll-padding-block:64px 72px;touch-action:pan-y pinch-zoom;
        transform:translateY(var(--drag,0px));transition:transform .16s ease-out}
      .dcs.dcs-popup.dcs-sheet[data-drag][data-page],.dcs-sheet .sheet-head{transition:none}
      .dcs-sheet .sheet-head{position:sticky;top:0;z-index:3;background:var(--paper);display:flex;align-items:center;justify-content:space-between;
        padding-top:8px;touch-action:none;user-select:none;-webkit-user-select:none}
      .dcs-sheet .sheet-head:before{content:'';position:absolute;width:38px;height:4px;left:calc(50% - 19px);top:8px;background:var(--dsw-alias-border-l3,var(--line));border-radius:4px}
      .dcs-sheet .sheet-head button{border:0;background:transparent;min-width:44px;padding:6px}
      .dcs-sheet .sheet-head strong{padding-inline:8px;text-align:center}
      .dcs-sheet .sheet-head .close{font-size:22px}
      .dcs.dcs-sheet .entry-button{font-size:15px;padding:8px;gap:8px;overflow-wrap:anywhere}
      .dcs-sheet .entry-button .end{font-size:12px;text-align:end;max-width:55%}
      .dcs.dcs-sheet :is(button:not(.dot),select,summary,.check){min-height:44px;touch-action:manipulation}
      .dcs.dcs-sheet .dot{width:32px;min-height:32px}
      .dcs-sheet :is(input:not([role=switch]),select){font-size:16px!important;max-width:100%}
      .dcs-sheet .check{margin:4px 0}.dcs-sheet .check input{flex-shrink:0}
      .dcs.dcs-sheet .entry-button.all{background:var(--hover);font-size:16px;justify-content:center}
      .dcs.dcs-sheet .intro{margin:8px 8px 0;font-size:12px;text-wrap:pretty}.dcs.dcs-sheet .sub{padding-inline:0}
      .dcs.dcs-sheet .intro details{margin:0;padding:0;border:0}.dcs.dcs-sheet .intro summary{line-height:38px;min-height:38px;color:var(--ink)}
      .dcs-sheet .intro details[open]{padding-bottom:10px}.dcs-sheet .sheet-head,.dcs-sheet button{user-select:none;-webkit-user-select:none}
      .dcs-sheet .sizes{display:flex;gap:4px;background:var(--hover);padding:3px;border-radius:12px;margin:6px 0}
      .dcs-sheet .sizes button{flex:1;padding:0 3px;border:1px solid transparent;background:transparent}
      .dcs-sheet .sizes button[aria-pressed=true]{background:var(--paper);border-color:var(--line);font-weight:600}
      .dcs-sheet .mobile-actions{display:flex;gap:8px;margin-block:8px}.dcs-sheet .mobile-actions button{flex:1;display:flex;gap:6px;align-items:center;justify-content:center}
      .dcs.dcs-sheet footer{bottom:calc(-1 * max(12px,env(safe-area-inset-bottom)));padding-bottom:max(12px,env(safe-area-inset-bottom))}
      .dcs-sheet .channel{grid-template-columns:minmax(4em,auto) minmax(32px,1fr) 60px 12px}
      .dcs-sheet .channel input[type=range]{min-height:40px}.dcs-sheet .colors input[type=number]{height:38px}
      @media(prefers-reduced-motion:reduce){.dcs.dcs-sheet[data-page]{transition:none}}
    `;
    function geometry(win){
      const v=win.visualViewport,w=v?.width||win.innerWidth,height=v?.height||win.innerHeight;
      const width=Math.min(w,540);
      return {width,left:(v?.offsetLeft||0)+(w-width)/2,bottom:Math.max(0,win.innerHeight-(v?.offsetTop||0)-height),
        maxHeight:Math.max(0,Math.min(height-12,height*(height<550 ? .96 : .84)))};
    }
    function watch(node,close){
      const doc=node.ownerDocument,win=doc.defaultView,v=win.visualViewport;
      function place(){
        for(const [key,value] of Object.entries(geometry(win)))node.style[key]=value+'px';
        const el=doc.activeElement;
        if(node.contains(el)&&el.matches('input,select,textarea'))el.scrollIntoView({block:'nearest'});
      }
      function keydown(e){
        if(e.isComposing||e.keyCode===229||e.defaultPrevented||node.querySelector('[aria-haspopup=menu][aria-expanded=true]'))return;
        if(e.key==='Tab'){
          const items=[...node.querySelectorAll('button,input,select,a[href],summary,[tabindex]')].filter(el=>el.tabIndex>=0&&!el.matches(':disabled')&&el.getClientRects().length);
          const first=items[0],last=items.at(-1);
          if(first&&(doc.activeElement===(e.shiftKey?first:last)||doc.activeElement===node||!node.contains(doc.activeElement))){
            e.preventDefault();e.stopPropagation();(e.shiftKey?last:first).focus();
          }
          return;
        }
        if(e.key!=='Escape')return;
        e.preventDefault();e.stopPropagation();close(true);
      }
      win.addEventListener('resize',place);v?.addEventListener('resize',place);v?.addEventListener('scroll',place);
      doc.addEventListener('keydown',keydown,true);place();
      return ()=>{win.removeEventListener('resize',place);v?.removeEventListener('resize',place);v?.removeEventListener('scroll',place);doc.removeEventListener('keydown',keydown,true);};
    }
    function drag(node,close){
      let start;
      function finish(e){
        if(!start||start.id!==e.pointerId)return;
        const offset=e.clientY-start.y;start=null;
        node.removeAttribute('data-drag');node.style.removeProperty('--drag');
        if(e.type==='pointerup'&&offset>=64)close(false);
      }
      return {onPointerDown(e){
        if(start||!e.isPrimary||e.button!==0||e.target.closest('button'))return;
        e.currentTarget.setPointerCapture(e.pointerId);start={id:e.pointerId,y:e.clientY};node.setAttribute('data-drag','');
      },onPointerMove(e){if(start?.id===e.pointerId)node.style.setProperty('--drag',Math.max(0,e.clientY-start.y)+'px');},
      onPointerUp:finish,onPointerCancel:finish,onLostPointerCapture:finish};
    }
    function Header({root,page,t,back,close}){
      const handlers=useRef(null),latest=useRef(close);latest.current=close;
      const events=Object.fromEntries(['onPointerDown','onPointerMove','onPointerUp','onPointerCancel','onLostPointerCapture'].map(k=>[k,e=>{
        handlers.current??=drag(root.current,restore=>latest.current(restore));handlers.current[k](e);
      }]));
      return h('div',{className:'sheet-head',...events},page==='home'?h('span',{style:{width:44}}):
        h('button',{type:'button',onClick:back,'aria-label':t('back')},'←'),h('strong',null,t(page==='home'?'title':page)),
        h('button',{className:'close',type:'button',onClick:()=>close(true),'aria-label':t('close')},'×'));
    }
    function Sizes({size,t,set,disabled}){
      return h('div',{className:'sizes',role:'group','aria-label':t('size')},[15,17,19,22].map((n,i)=>
        h('button',{key:n,type:'button',style:{fontSize:13+i},disabled,'aria-pressed':size===n,onClick:()=>set(n)},t(['small','normal','large','largest'][i]))));
    }
    return {create,css,typography,watch,geometry,drag,Header,Sizes};
  },
});
