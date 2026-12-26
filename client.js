window.__ModuleLoader__.load({
  id: 'dsh-chat-style',
  factory(require) {
    const React = require('react');
    const { createElement: h, useState, useEffect, useRef, useSyncExternalStore } = React;
    const prefix = 'dsh-focus-chat:'; // Preserve the 1.0 profile, including custom font ids.
    const PREF = prefix + 'preset', CUSTOM = prefix + 'custom', OPEN = prefix + 'panel-open';
    const COMPACT = { transcriptView: 'compact', foldedReplies: 'final', collapseTiming: 'completion', performanceUsage: 'compact' };
    const zh = {
      kai: ['霞鹜文楷', 'lxgw-wenkai', '76777ba00796'],
      'noto-sans': ['Noto Sans SC', 'noto-sans-sc', 'd4cc248b1dd8'],
      'noto-serif': ['Noto Serif SC', 'noto-serif-sc', '60ef211f4024'],
      xiaowei: ['站酷小薇', 'zcool-xiaowei', 'a87fa38d1663'],
      mashan: ['马善政毛笔楷', 'ma-shan-zheng', '8a439a301e04'],
      longcang: ['龙藏体', 'long-cang', 'ce8c330a74d9'],
      zhimang: ['莽行书', 'zhi-mang-xing', '52872e67a974'],
      zcool: ['站酷快乐体', 'zcool-kuaile', 'fff1bc82904a'],
    };
    const latin = {
      inter: ['Inter', 'inter', 'ef1c1dafe175', '188301b440cd'],
      'source-serif': ['Source Serif 4', 'source-serif-4', '0fa91602ad1b', '07c78be50a92'],
      'source-sans': ['Source Sans 3', 'source-sans-3', '8c5acb1135c9', '926ea7e29af6'],
      atkinson: ['Atkinson Hyperlegible Next', 'atkinson-hyperlegible-next', 'c9d253a5772c', '8ac895204a80'],
      'plex-sans': ['IBM Plex Sans', 'ibm-plex-sans', '144797b3da59', '9e27e755862f'],
      'plex-serif': ['IBM Plex Serif', 'ibm-plex-serif', 'ca590e9202bd', 'dfb97939b3ad'],
      newsreader: ['Newsreader', 'newsreader', 'a13f54d10364', '7041feb14bd2'],
      fraunces: ['Fraunces', 'fraunces', '163c8f45874f', 'dc09d803409b'],
      lora: ['Lora', 'lora', '11b8600a36e7', '0f2475bad593'],
      spectral: ['Spectral', 'spectral', '435b9fbd3613', 'cd12203e918c'],
      'eb-garamond': ['EB Garamond', 'eb-garamond', '02c7b3bfb8f1', 'ddbd49826567'],
    };
    const accents = ['#c9a227','#3d7a5f','#c0392b','#0f1115','#1f3a5f','#8a6d1f','#8a8f98','#7a4a2b','#8b5e34','#4176e6'];
    const tones = { native: null, paper: '#bd8c3d', sage: '#439773', mist: '#5687ca' };
    function pairing(zh, latin, size, lh, track, width, color, gap = 16, tone = 'native') {
      return { zh, latin, size, lh, track, width, accent: accents[color], gap, tone };
    }
    const presets = {
      bookshelf: pairing('kai', 'inter', 17, 1.85, .02, 640, 0),
      essay: pairing('noto-serif', 'source-serif', 17, 1.9, .015, 660, 5, 20, 'paper'),
      technical: pairing('noto-sans', 'source-sans', 16, 1.75, .005, 780, 9, 14, 'mist'),
      clear: pairing('noto-sans', 'atkinson', 19, 1.9, .02, 700, 1, 20, 'sage'),
      feature: pairing('xiaowei', 'newsreader', 17, 1.85, .015, 680, 2, 18),
      library: pairing('noto-sans', 'inter', 16, 1.8, .01, 680, 1),
      magazine: pairing('noto-sans', 'inter', 15, 1.7, 0, 720, 2),
      newspaper: pairing('noto-serif', 'inter', 15, 1.75, 0, 700, 3),
      editorial: pairing('noto-serif', 'plex-serif', 16, 1.8, .01, 680, 4),
      classical: pairing('kai', 'inter', 17, 1.9, .03, 640, 5),
      modern: pairing('noto-sans', 'plex-sans', 16, 1.7, 0, 720, 6),
      hand: pairing('mashan', 'inter', 17, 1.8, .02, 660, 7),
      vintage: pairing('kai', 'inter', 16, 1.8, .02, 660, 8),
    };
    const copy = {
      zh: {
        title: '阅读专注', open: '展开阅读面板', close: '收起阅读面板', read: '阅读', preset: '阅读风格',
        plain: '讲人话', plainHint: '仅本会话 · 下次回复先说结论，少用术语', plainError: '未确认开关状态，请用 /chat-plain status 查询。', plainUnavailable: '会话尚未同步，请确认已加载阅读专注 1.2.0。', plainOn:'讲人话已开启', plainOff:'讲人话已关闭',
        bookshelf: '书架', essay: '长文精读', technical: '技术手册', clear: '大字易读', feature: '人文特写',
        library: '图书馆', magazine: '杂志', newspaper: '报纸', editorial: '编辑部', classical: '古典', modern: '现代极简', hand: '手写', vintage: '复古纸张',
        sample: '沿着江岸走，远处的灯一盏盏亮起。', example: '版本 v1.2 的延迟从 86 ms 降至 42 ms。',
        custom: '我的组合', tune: '自由组合', zh: '中文', latin: '西文', size: '字号', lh: '行距', track: '字距', width: '列宽', gap: '段距',
        tone: '纸色', native: '跟随主题', paper: '暖纸', sage: '青竹', mist: '雾蓝', accent: '强调色',
        compact: '同时精简过程，完成后只保留最终答复', apply: '应用到会话', reset: '还原预设', current: '已用', preview: '预览',
        saving: '正在保存…', saved: '已应用', retry: '无法确认宿主设置，请重试。', volatile: '已应用，无法保存本机偏好。',
        fallback: '部分字体未加载，暂用系统字体。', pause: '暂停排版', resume: '恢复排版', paused: '排版已暂停，宿主设置保留。',
      },
      en: {
        title: 'Reading focus', open: 'Open reading panel', close: 'Close reading panel', read: 'Read', preset: 'Reading style',
        plain: 'Plain language', plainHint: 'This chat only · lead with the answer and explain jargon', plainError: 'Could not confirm. Check /chat-plain status.', plainUnavailable: 'Session not synced. Check that Reading Focus 1.2.0 is loaded.', plainOn:'Plain language on', plainOff:'Plain language off',
        bookshelf: 'Bookshelf', essay: 'Long read', technical: 'Technical manual', clear: 'Large print', feature: 'Feature story',
        library: 'Library', magazine: 'Magazine', newspaper: 'Newspaper', editorial: 'Editorial', classical: 'Classical', modern: 'Modern minimal', hand: 'Handwritten', vintage: 'Vintage paper',
        sample: 'Along the river, lights came on one by one.', example: '中文混排 · v1.2 reduced latency from 86 ms to 42 ms.',
        custom: 'My pairing', tune: 'Customize', zh: 'Chinese', latin: 'Latin', size: 'Size', lh: 'Line height', track: 'Tracking', width: 'Width', gap: 'Paragraph gap',
        tone: 'Paper', native: 'Use theme', paper: 'Warm', sage: 'Sage', mist: 'Mist', accent: 'Accent',
        compact: 'Compact work details and keep only the final reply on completion', apply: 'Apply to chat', reset: 'Reset style', current: 'Active', preview: 'Preview',
        saving: 'Saving…', saved: 'Applied', retry: 'Unable to verify settings. Try again.', volatile: 'Applied for this session only.',
        fallback: 'Some fonts are unavailable. Using system fallback.', pause: 'Pause styles', resume: 'Resume styles', paused: 'Styles paused. Host preferences are unchanged.',
      },
    };
    const bounds = { size: [10,22,1,'px'], lh: [1.5,2.1,.05,''], track: [0,.05,.005,'em'], width: [560,860,20,'px'], gap: [8,28,2,'px'] };
    const has = (dict, id) => typeof id === 'string' && Object.hasOwn(dict, id);
    function normalize(value) {
      if (!value || !has(zh, value.zh) || !has(latin, value.latin)) return null;
      const c = { ...presets.bookshelf, zh: value.zh, latin: value.latin };
      for (const [field, [min, max, step]] of Object.entries(bounds)) {
        const v = value[field];
        if (Number.isFinite(v)) c[field] = +Math.min(max, Math.max(min, Math.round(v / step) * step)).toFixed(3);
      }
      if (has(tones, value.tone)) c.tone = value.tone;
      if (typeof value.accent === 'string' && /^#[0-9a-f]{6}$/i.test(value.accent)) c.accent = value.accent;
      return c;
    }
    function read(key) { try { return localStorage.getItem(key); } catch { return null; } }
    function write(key, value) { try { localStorage.setItem(key, value); return true; } catch { return false; } }
    function restore() {
      let custom;
      try { custom = normalize(JSON.parse(read(CUSTOM))); } catch { custom = null; }
      const id = read(PREF);
      const active = has(presets, id) || (id === 'custom' && custom) ? id : 'bookshelf';
      return { id: active, c: active === 'custom' ? custom : presets[active], custom, paused: read(prefix + 'paused') === '1' };
    }
    const family = c => `"DCS-${c.latin}","DCS-${c.zh}",${['noto-sans','zcool'].includes(c.zh) ? 'system-ui,sans-serif' : 'serif'}`;
    function faces(id) {
      const [, name, ...revisions] = zh[id] || latin[id];
      return revisions.map((hash, i) => {
        const weight = i ? 600 : 400;
        return { id, weight, hash, spec:`./client.font-${name}-${weight}-${hash}.js` };
      });
    }
    async function loadBytes(spec) {
      const encoded = await require.async(spec);
      if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(encoded);
      return Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
    }
    // A linked package can be hot-reloaded before its new asset exports are
    // visible to Node. Package-local chunks use the registered entry directly.
    const fontCache = new Map();
    function retainFont({ id, weight, spec }) {
      let item = fontCache.get(spec);
      if (!item) {
        item = { refs:0 };
        fontCache.set(spec,item);
        item.ready = loadBytes(spec).then(async bytes => {
          if (!item.refs) return;
          const face = new FontFace(`DCS-${id}`,bytes,{ weight:String(weight),display:'swap' });
          await face.load();
          if (item.refs) {
            document.fonts.add(face);
            item.face = face;
          }
        });
      }
      item.refs++;
      return { ready:item.ready, release() {
        if (--item.refs) return;
        if (item.face) document.fonts.delete(item.face);
        fontCache.delete(spec);
      } };
    }
    function usePair(c, enabled, preview = false) {
      const [status, setStatus] = useState('loading');
      useEffect(() => {
        if (!enabled) return;
        let active = true;
        setStatus('loading');
        const selected = [...faces(c.zh),...faces(c.latin)].filter(f => !preview || f.weight === 400);
        const handles = selected.map(retainFont);
        Promise.all(handles.map(h => h.ready)).then(
          () => { if (active) setStatus('loaded'); },
          () => { if (active) setStatus('fallback'); });
        return () => { active = false; handles.forEach(h => h.release()); };
      },[enabled,c.zh,c.latin,preview]);
      return status;
    }
    const surface = c => tones[c.tone] ? `color-mix(in srgb,${tones[c.tone]} 9%,transparent)` : 'transparent';
    // Select only normal Markdown in assistant responses, including live output.
    // Keep tool results, reasoning, fenced widgets, code and UI outside these rules.
    const row = '[data-chat-flow] [data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"])';
    const md = `${row} div:is([data-text-interaction-source],[class$="_markdown"],[data-streaming] > div > div):not([data-markdown-variant],[data-turn-process-inline],[data-turn-process-inline] *)`;
    function layout(c) {
      const prose = `${md} > :where(p,ul,ol,blockquote,dl,figure)`;
      const heading = `${md} > :is(h1,h2,h3,h4,h5,h6)`;
      return `
        [data-chat-flow]:not([data-step-process-content]){max-width:min(100%,${c.width}px)}
        ${prose},${heading},${md} .md-table-wide :is(th,td){font-family:${family(c)} !important;letter-spacing:${c.track}em}
        ${prose}{line-height:${c.lh};line-break:strict}
        ${md} > :is(p,ol,ul):not(:first-child){margin-block-start:${c.gap}px}
        ${md} > :is(p,ol,ul):not(:last-child){margin-block-end:${c.gap}px}
        ${md} > :is(ol,ul) li + li{margin-block-start:${Math.round(c.gap * .4)}px}
        ${heading}{text-wrap:balance;line-height:1.48;letter-spacing:${Math.min(.015,c.track)}em}
        ${heading}:not(:first-child){margin-block-start:${c.gap + 10}px}
        ${heading}:not(:last-child){margin-block-end:${Math.round(c.gap * .6)}px}
        ${md} > blockquote{border-inline-start:3px solid ${c.accent};padding-inline-start:.9em}
        ${md} .md-table-wide :is(td,th){font-variant-numeric:tabular-nums;line-height:${Math.min(1.7,c.lh)}}
        ${md} > :where(ul,ol) li::marker{line-height:inherit}
        ${md} :where(p,li,blockquote,td,th,h1,h2,h3,h4,h5,h6) :is(code,kbd,samp,pre){letter-spacing:normal}
        ${tones[c.tone] ? `${md}{background-color:${surface(c)};border-radius:8px;box-shadow:0 0 0 6px ${surface(c)}}` : ''}`;
    }
    async function syncSettings(settings, size, compact) {
      const describe = async () => {
        const result = await settings.describe();
        if (!result?.ok || !Array.isArray(result.value?.namespaces)) throw Error('describe');
        return result.value.namespaces;
      };
      const wanted = [['ui-theme', { fontSize: size }]];
      if (compact) wanted.push(['ui-chat', COMPACT]);
      const current = await describe();
      const pending = wanted.map(([name, values]) => {
        const ns = current.find(n => n.ns === name);
        if (!Number.isSafeInteger(ns?.revision)) throw Error('revision');
        const ops = Object.entries(values).filter(([key, v]) => ns.value?.[key] !== v)
          .map(([key, value]) => ({ op: 'set', path: [key], value }));
        return { name, ops, revision: ns.revision };
      }).filter(item => item.ops.length);
      if (!pending.length) return;
      for (const { name, ops, revision } of pending) {
        const result = await settings.mutate(name, ops, revision);
        if (!result?.ok) throw Error(name);
      }
      const confirmed = await describe();
      for (const [name, values] of wanted) {
        const ns = confirmed.find(n => n.ns === name);
        if (!Object.entries(values).every(([k,v]) => ns?.value?.[k] === v)) throw Error('readback');
      }
    }
    function createStore(settings) {
      const listeners = new Set();
      let state = { ...restore(), busy: false, message: '' };
      function update(changes) {
        state = { ...state, ...changes };
        listeners.forEach(fn => fn());
      }
      return {
        get: () => state,
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        pause() {
          if (state.busy) return;
          const paused = !state.paused;
          update({ paused, message: write(prefix + 'paused', paused ? '1' : '0') ? '' : 'volatile' });
        },
        async apply(id, draft, compact) {
          if (state.busy) return;
          const c = normalize(draft);
          if (!c) return;
          if (!has(presets,id) || Object.keys(c).some(k => c[k] !== presets[id][k])) id = 'custom';
          update({ busy: true, message: 'saving' });
          try {
            await syncSettings(settings, c.size, compact);
            const saved = (id !== 'custom' || write(CUSTOM, JSON.stringify(c))) && write(PREF,id) && write(prefix+'paused','0');
            update({ id, c, custom: id === 'custom' ? c : state.custom, paused: false, busy: false, message: saved ? 'saved' : 'volatile' });
          } catch { update({ busy: false, message: 'retry' }); }
        },
      };
    }
    const panelCss = `
      .dcs{--ink:var(--dsw-alias-label-primary,CanvasText);--muted:var(--dsw-alias-label-secondary,CanvasText);--paper:var(--dsw-alias-bg-layer-1,Canvas);--line:var(--dsw-alias-border-l2,GrayText);--hover:var(--dsw-alias-interactive-bg-hover,ButtonFace);display:flex;flex-direction:column;align-items:flex-end;gap:6px;width:100%;min-width:0;color:var(--ink);font-size:13px;line-height:1.5}
      .dcs *{box-sizing:border-box;min-width:0}
      .dcs button,.dcs select{font:inherit;color:var(--ink);background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:5px 10px;cursor:pointer;min-height:30px}
      .dcs option{color:var(--ink);background:var(--paper)}
      .dcs button:hover,.dcs button[aria-pressed=true]{background:var(--hover)}
      .dcs :focus-visible{outline:2px solid var(--dsw-alias-link,Highlight);outline-offset:2px}
      .dcs button:disabled{cursor:default;opacity:.65}
      .dcs .dsh-chat-style-trigger{border-radius:30px;display:flex;align-items:center;gap:7px}
      .dcs i{width:8px;height:8px;border-radius:50%;box-shadow:inset 0 0 0 1px var(--line)}
      .dcs section{width:min(100%,680px);background:var(--paper);border:1px solid var(--line);border-radius:14px;box-shadow:0 5px 18px var(--line);overflow:auto;overscroll-behavior:contain;max-height:min(52dvh,490px);padding:0 14px;scroll-padding-block:50px}
      .dcs header,.dcs footer,.dcs .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .dcs header,.dcs footer{position:sticky;background:var(--paper);z-index:1;padding:10px 0}
      .dcs header{top:0}.dcs footer{bottom:0;border-top:1px solid var(--line)}
      .dcs header select{flex:1 1 120px;max-width:100%}.dcs header button{border:0;padding-inline:6px}
      .dcs .quick{gap:5px;margin-bottom:10px}.dcs .quick button{flex:1 1 auto;padding:4px 8px;font-size:12px}
      .dcs .quick [aria-pressed=true]{border-color:var(--ink);font-weight:600}
      .dcs .sample{padding:10px 14px;border-inline-start:3px solid;overflow-wrap:anywhere;border-radius:3px 9px 9px 3px;margin-inline:auto;max-width:100%}
      .dcs .spec,.dcs label,.dcs [role=status]{font-size:12px;color:var(--muted);overflow-wrap:anywhere}
      .dcs .spec{margin:7px 0 10px;font-variant-numeric:tabular-nums}
      .dcs .measure{height:3px;border-radius:2px;margin-top:8px;background:var(--line)}
      .dcs .measure span{display:block;height:100%;margin:auto;border-radius:inherit}
      .dcs summary{cursor:pointer;font-weight:600;padding:7px 0}
      .dcs .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,146px),1fr));gap:9px;margin:6px 0 10px}
      .dcs .grid select{width:100%;display:block;text-overflow:ellipsis}
      .dcs .step{display:flex;align-items:center;justify-content:space-between;color:var(--ink);font-variant-numeric:tabular-nums}
      .dcs .step button{font-size:16px;padding:1px 9px}
      .dcs .dot{flex:none;width:24px;min-height:24px;padding:0;border-radius:50%;border:1px solid var(--line)}
      .dcs .dot[aria-pressed=true]{outline:2px solid var(--ink);outline-offset:2px}
      .dcs .check{display:flex;align-items:center;gap:6px;margin:10px 0}
      .dcs footer span{flex:1}.dcs footer .apply{background:var(--ink);color:var(--paper);font-weight:600}
      @media(max-height:480px){.dcs header,.dcs footer{position:static}}
    `;
    function Preview({ c, t }) {
      const status = usePair(c,true,true);
      return h(React.Fragment, null,
        h('div', { className: 'sample', style: { fontFamily: family(c), fontSize: c.size, lineHeight: c.lh, letterSpacing: c.track+'em', borderColor: c.accent, background: surface(c), width: c.width } },
          t('sample'), h('div', { style: { marginTop: c.gap } }, t('example'))),
        h('div', { className:'measure', 'aria-hidden':true }, h('span', { style:{width:`${c.width / bounds.width[1] * 100}%`,background:c.accent} })),
        h('div', { className: 'spec' }, `${zh[c.zh][0]} + ${latin[c.latin][0]} · ${c.size}px / ${c.lh} · ${c.track}em · ${t('width')} ${c.width}px`, status === 'fallback' && h('div', {role:'status'}, t('fallback'))));
    }
    function PlainToggle({t,execute,sessionId,enabled}) {
      const [pending,setPending] = useState(null);
      const [error,setError] = useState(false);
      const ready = typeof enabled === 'boolean' && !!sessionId;
      useEffect(() => {
        if (pending === null) return;
        if (pending === enabled) { setPending(null); setError(false); return; }
        const timer = setTimeout(() => { setError(true); setPending(null); }, 6000);
        return () => clearTimeout(timer);
      }, [pending,enabled]);
      async function toggle() {
        if (!ready || pending !== null) return;
        setPending(!enabled); setError(false);
        try {
          const response = await execute(sessionId, enabled ? '/chat-plain off' : '/chat-plain on');
          if (!response?.ok || response.value?.result?.kind !== 'success') throw Error('command');
        } catch { setPending(null); setError(true); }
      }
      return h('label',{className:'check'},
        h('input',{type:'checkbox',role:'switch',checked:enabled === true,disabled:!ready || pending !== null,onChange:toggle}),
        h('strong',null,t('plain')),h('span',{role:'status'},t(!ready ? 'plainUnavailable' : error ? 'plainError' : pending !== null ? 'saving' : 'plainHint')));
    }
    function Panel({ t, store, active, close, plain }) {
      const [base, setBase] = useState(active.id);
      const [draft, setDraft] = useState(active.c);
      const [compact, setCompact] = useState(false);
      const [dirty, setDirty] = useState(false);
      const disabled = active.busy;
      const source = base === 'custom' ? active.custom : presets[base];
      const pick = id => { setBase(id); setDraft(id === 'custom' ? active.custom : presets[id]); setDirty(true); };
      const change = (k, v) => { setDraft(old => ({ ...old, [k]: v })); setDirty(true); };
      const button = (text, onClick, props) => h('button', { type:'button', disabled, onClick, ...props }, text);
      const select = (key, list) => h('label', { key }, t(key), h('select', { disabled, value:draft[key], onChange:e=>change(key,e.target.value) },
        Object.entries(list).map(([id, data]) => h('option', { key:id, value:id }, key === 'tone' ? t(id) : data[0]))));
      return h('section', { 'aria-label':t('title'), onKeyDown:e=>{ if (e.key === 'Escape') { e.stopPropagation(); close(); } } },
        h('header', null, h('strong', null, t('preset')),
          h('select', { value:base, disabled, 'aria-label':t('preset'), onChange:e=>pick(e.target.value) },
            [...Object.keys(presets), ...(active.custom ? ['custom'] : [])].map(id => h('option', {key:id,value:id}, t(id)+(active.id === id && !active.paused ? ' · '+t('current') : '')))),
          button(t(active.paused ? 'resume' : 'pause'), store.pause),
          button('×', close, { 'aria-label':t('close'), disabled:false })),
        h('div', {className:'row quick'}, ['bookshelf','essay','technical','clear','feature'].map(id => button(t(id),()=>pick(id),{key:id,'aria-pressed':base === id}))),
        h(Preview, {c:draft,t}),
        plain,
        h('details', null, h('summary', null, t('tune')),
          h('div', {className:'grid'}, select('zh',zh),select('latin',latin),select('tone',tones)),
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
          h('span', {role:'status'}, t(disabled ? 'saving' : dirty ? 'preview' : active.message || (active.paused ? 'paused' : 'current'))),
          button(t('reset'),()=>{ pick(base); setCompact(false); },{disabled:disabled || (draft === source && !compact)}),
          button(t('apply'),()=>{setDirty(false);void store.apply(base,draft,compact);},{className:'apply'})));
    }
    function ReadingDock({ t, store, plain, plainStatus }) {
      const active = useSyncExternalStore(store.subscribe, store.get);
      const [open, setOpen] = useState(() => read(OPEN) === '1');
      const trigger = useRef(null);
      function toggle() { write(OPEN, open ? '0' : '1'); setOpen(!open); }
      const c = active.c;
      const status = usePair(c,!active.paused);
      const styles = React.useMemo(() => active.paused ? null : layout(c), [active.paused,c]);
      return h('div', {className:'dcs'},
        h('style', null, panelCss),
        styles && h('style', null, styles),
        open && h(Panel, { t, store, active, plain, close:()=>{ toggle(); trigger.current?.focus(); } }),
        h('button', {ref:trigger,type:'button',className:'dsh-chat-style-trigger','aria-expanded':open,'aria-label':t(open?'close':'open')+' · '+t(active.paused?'paused':active.id),title:!active.paused && status === 'fallback' ? t('fallback') : plainStatus || t('title'),onClick:toggle},
          h('i', {'aria-hidden':true,style:{background:active.paused?'transparent':c.accent}}),t('read'),h('span',{'aria-hidden':true},open?'▾':'▴')));
    }
    return {
      inject: ['slots','locale','remote','remote.settings','remote:commands'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register('chat-style',copy));
        const t = ctx.locale.bind('chat-style');
        const store = createStore(ctx.remote.settings);
        const execute = (sessionId,line) => ctx.remote.commands.execute(sessionId,line,[]);
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name:'conversation.input.dock', id:'chat-style-bar', order:4,
        }, function DockEntry({sessionId,useProjection}) {
          const enabled = useProjection('chatStylePlain');
          return h(ReadingDock,{t,store,
            plainStatus:sessionId && t(typeof enabled !== 'boolean' ? 'plainUnavailable' : enabled ? 'plainOn' : 'plainOff'),
            plain:sessionId && h(PlainToggle,{key:sessionId,t,sessionId,enabled,execute}),
          });
        }));
      },
    };
  },
});
