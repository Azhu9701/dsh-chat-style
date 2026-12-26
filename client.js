window.__ModuleLoader__.load({
  id: 'dsh-chat-style',
  factory(require) {
    const React = require('react');
    const {createPortal} = require('react-dom');
    const { createElement: h, useState, useEffect, useRef, useSyncExternalStore } = React;
    const prefix = 'dsh-focus-chat:';
    const PREF = prefix + 'preset', CUSTOM = prefix + 'custom';
    const COMPACT = { transcriptView: 'compact', foldedReplies: 'final', collapseTiming: 'completion', performanceUsage: 'compact' };
    const zh = {
      hanSans: ['思源黑体', 'source-han-sans-cn', 'ff834e0474c5'],
      hanSerif: ['思源宋体', 'source-han-serif-cn', '2e7fe2754768'],
      kai: ['霞鹜文楷', 'lxgw-wenkai', '76777ba00796'],
      'noto-sans': ['Noto Sans SC', 'noto-sans-sc', 'c54067caa3ed'],
      'noto-serif': ['Noto Serif SC', 'noto-serif-sc', 'e1f335920a60'],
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
      bookshelf: pairing('kai', 'inter', 17, 1.95, .02, 640, 0),
      hanSans: pairing('hanSans', 'source-sans', 16, 1.9, .01, 700, 9),
      hanSerif: pairing('hanSerif', 'source-serif', 17, 2, .015, 680, 5, 18, 'paper'),
      essay: pairing('noto-serif', 'source-serif', 17, 2, .015, 660, 5, 20, 'paper'),
      technical: pairing('noto-sans', 'source-sans', 16, 1.95, .005, 780, 9, 14, 'mist'),
      clear: pairing('noto-sans', 'atkinson', 19, 2, .02, 700, 1, 20, 'sage'),
      feature: pairing('xiaowei', 'newsreader', 17, 1.95, .015, 680, 2, 18),
      library: pairing('noto-sans', 'inter', 16, 1.9, .01, 680, 1),
      magazine: pairing('noto-sans', 'inter', 15, 1.8, 0, 720, 2),
      newspaper: pairing('noto-serif', 'inter', 15, 1.85, 0, 700, 3),
      editorial: pairing('noto-serif', 'plex-serif', 16, 1.9, .01, 680, 4),
      classical: pairing('kai', 'inter', 17, 2, .03, 640, 5),
      modern: pairing('noto-sans', 'plex-sans', 16, 1.8, 0, 720, 6),
      hand: pairing('mashan', 'inter', 17, 1.9, .02, 660, 7),
      vintage: pairing('kai', 'inter', 16, 1.9, .02, 660, 8),
    };
    const copy = {
      zh: {
        title: '阅读专注', open: '展开阅读面板', close: '收起阅读面板', read: '阅读', preset: '阅读风格',
        plain: '讲人话', plainHint: '仅本会话 · 先说结论，表达通俗易懂', plainError: '未确认开关状态，请用 /chat-plain status 查询。', plainUnavailable: '会话尚未同步，请确认已加载阅读专注 1.2.0。', plainOn:'讲人话已开启', plainOff:'讲人话已关闭',
        bookshelf: '书架', hanSans:'思源黑体', hanSerif:'思源宋体', essay: '长文精读', technical: '技术手册', clear: '大字易读', feature: '人文特写',
        library: '图书馆', magazine: '杂志', newspaper: '报纸', editorial: '编辑部', classical: '古典', modern: '现代极简', hand: '手写', vintage: '复古纸张',
        sampleTitle: '响应速度', sample: '更新到 v1.2 后，打开《使用手册》、搜索“常见问题”都更快了。', example: '平均延迟从 ', to: ' 降至 ', stop: '。',
        custom: '我的组合', tune: '自由组合', zh: '中文', latin: '西文', size: '字号', lh: '行距', track: '字距', width: '列宽', gap: '段距',
        tone: '纸色', native: '跟随主题', paper: '暖纸', sage: '青竹', mist: '雾蓝', accent: '强调色',
        background: '会话背景', picker: '拾取背景色', hue: '色相', saturation: '饱和度', lightness: '明度', hex: '十六进制色值', contrast: '正文对比度', autoInk: '文字自动配色', hexError: '请输入六位色值，如 #F8F2E6',
        ink:'正文颜色', inkPicker:'拾取正文颜色', adjusted:'对比度不足，实际用色', automatic:'自动配色',
        compact: '同时精简过程，完成后只保留最终答复', apply: '应用到会话', reset: '还原预设', current: '已用', preview: '预览',
        saving: '正在保存…', saved: '已应用', retry: '无法确认宿主设置，请重试。', volatile: '已应用，无法保存本机偏好。',
        fallback: '部分字体未加载，暂用系统字体。', pause: '暂停排版', resume: '恢复排版', paused: '排版已暂停，宿主设置保留。',
      },
      en: {
        title: 'Reading focus', open: 'Open reading panel', close: 'Close reading panel', read: 'Read', preset: 'Reading style',
        plain: 'Plain language', plainHint: 'This chat only · lead with the answer and explain jargon', plainError: 'Could not confirm. Check /chat-plain status.', plainUnavailable: 'Session not synced. Check that Reading Focus 1.2.0 is loaded.', plainOn:'Plain language on', plainOff:'Plain language off',
        bookshelf: 'Bookshelf', hanSans:'Source Han Sans', hanSerif:'Source Han Serif', essay: 'Long read', technical: 'Technical manual', clear: 'Large print', feature: 'Feature story',
        library: 'Library', magazine: 'Magazine', newspaper: 'Newspaper', editorial: 'Editorial', classical: 'Classical', modern: 'Modern minimal', hand: 'Handwritten', vintage: 'Vintage paper',
        sampleTitle: 'Response time', sample: '更新到 v1.2 后，打开《使用手册》、搜索“常见问题”都更快了。', example: 'Average latency dropped from ', to: ' to ', stop: '.',
        custom: 'My pairing', tune: 'Customize', zh: 'Chinese', latin: 'Latin', size: 'Size', lh: 'Line height', track: 'Tracking', width: 'Width', gap: 'Paragraph gap',
        tone: 'Paper', native: 'Use theme', paper: 'Warm', sage: 'Sage', mist: 'Mist', accent: 'Accent',
        background: 'Chat background', picker: 'Pick background color', hue: 'Hue', saturation: 'Saturation', lightness: 'Lightness', hex: 'Hex color', contrast: 'Text contrast', autoInk: 'Automatic text color', hexError: 'Enter six hex digits, e.g. #F8F2E6',
        ink:'Text color', inkPicker:'Pick text color', adjusted:'Contrast adjusted to', automatic:'Auto color',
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
      for (const k of ['bg','ink']) if (Array.isArray(value[k]) && value[k].length === 3 && [360,100,100].every((max,i) =>
        Number.isFinite(value[k][i]) && value[k][i] >= 0 && value[k][i] <= max)) c[k] = [...value[k]];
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
    const isHan = id => id === 'hanSans' || id === 'hanSerif';
    const family = c => (isHan(c.zh) ? `"DCS-${c.zh}","DCS-${c.latin}"` : `"DCS-${c.latin}","DCS-${c.zh}"`) +
      (['hanSans','noto-sans','zcool'].includes(c.zh) ? ',"PingFang SC","Microsoft YaHei",system-ui,sans-serif' : ',"Songti SC","SimSun",serif');
    const variableWeights = { hanSans:'250 900', hanSerif:'250 900', 'noto-sans':'100 900', 'noto-serif':'200 900' };
    function faces(id) {
      const [, name, ...revisions] = zh[id] || latin[id];
      return revisions.map((hash, i) => {
        const weight = variableWeights[id] ?? (i ? '600' : '400'), variant = variableWeights[id] ? 'wght' : weight;
        return { id, weight, hash, spec:`./client.font-${name}-${variant}-${hash}.js` };
      });
    }
    async function loadBytes(spec) {
      const encoded = await require.async(spec);
      if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(encoded);
      return Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
    }
    const hanRange = 'U+2014,U+201C-201D,U+2026,U+2E80-303F,U+31C0-31EF,U+3400-9FFF,U+F900-FAFF,U+FE10-FE1F,U+FE30-FE4F,U+FF01-FF60,U+FFE0-FFE6,U+20000-323AF';
    const fontCache = new Map();
    function retainFont({ id, weight, spec }) {
      let item = fontCache.get(spec);
      if (!item) {
        item = { refs:0 };
        fontCache.set(spec,item);
        item.ready = loadBytes(spec).then(async bytes => {
          if (!item.refs) return;
          const face = new FontFace(`DCS-${id}`,bytes,{ weight,display:'swap',...(isHan(id) && {unicodeRange:hanRange}) });
          await face.load();
          if (item.refs) { document.fonts.add(face); item.face = face; }
        });
      }
      item.refs++;
      return { ready:item.ready, release() {
        if (--item.refs) return;
        if (item.face) document.fonts.delete(item.face);
        fontCache.delete(spec);
      } };
    }
    function usePair(c, enabled) {
      const [status, setStatus] = useState('loading');
      useEffect(() => {
        if (!enabled) return;
        let active = true; setStatus('loading');
        const handles = [...faces(c.zh),...faces(c.latin)].map(retainFont);
        Promise.all(handles.map(h => h.ready)).then(
          () => { if (active) setStatus('loaded'); },
          () => { if (active) setStatus('fallback'); });
        return () => { active = false; handles.forEach(h => h.release()); };
      },[enabled,c.zh,c.latin]);
      return status;
    }
    const rgb = hex => hex.slice(1).match(/../g).map(x => parseInt(x,16));
    const toHex = values => '#' + values.map(x => Math.round(x).toString(16).padStart(2,'0')).join('');
    function toHsl(hex, previous = [0,0,0]) {
      if (!/^#[a-f\d]{6}$/i.test(hex)) return null;
      const [r,g,b] = rgb(hex).map(x=>x/255);
      const high = Math.max(r,g,b), low = Math.min(r,g,b), d = high-low, l = (high+low)/2;
      if (!d) return [previous[0], l === 0 || l === 1 ? previous[1] : 0, l*100];
      const h = high === r ? (g-b)/d : high === g ? 2+(b-r)/d : 4+(r-g)/d;
      return [(h*60+360)%360,Math.min(100,100*d/(1-Math.abs(2*l-1))),l*100];
    }
    function fromHsl([h,s,l]) {
      const a = s/100 * Math.min(l,100-l);
      return toHex([0,8,4].map(n => {
        const k = (n+h/30)%12;
        return (l-a*Math.max(-1,Math.min(k-3,9-k,1)))*255/100;
      }));
    }
    function luminance(hex) {
      return rgb(hex).reduce((sum,v,i) => {
        const x = v/255;
        return sum + [0.2126,0.7152,0.0722][i]*(x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
      },0);
    }
    function readable(bg, requested) {
      const y = luminance(bg)+.05, end = y/.05 >= 1.05/y ? 0 : 100;
      const [hue,sat,l] = requested || [0,0,end];
      for (let i=0;i<=100;i++) for (const delta of i ? [-i,i] : [0]) {
        const lightness = Math.max(0,Math.min(100,l+delta));
        const ink = fromHsl([hue,sat,lightness]), v = luminance(ink)+.05;
        const ratio = Math.max(y/v,v/y);
        if (ratio >= 4.5) return {bg,ink,ratio,adjusted:i>0};
      }
    }
    // Search only the readable side of the paper, retaining hue and saturation.
    function levels(bg,requested,limit=5) {
      const text = readable(bg,requested), y = luminance(bg)+.05, [h,s] = toHsl(text.ink);
      const light = luminance(text.ink) > y-.05, end = light ? 100 : 0;
      const ratio = hex => light ? (luminance(hex)+.05)/y : y/(luminance(hex)+.05);
      const shade = target => {
        let pass = end, fail = 100-end;
        for (let i=0;i<10;i++) {
          const mid = (pass+fail)/2;
          if (ratio(fromHsl([h,s,mid])) >= target) pass = mid; else fail = mid;
        }
        return fromHsl([h,s,pass]);
      };
      const ink = requested ? text.ink : shade(4.5+(text.ratio-4.5)*.42);
      const body = ratio(ink), peak = light ? 1.05/y : y/.05, quiet = 4.5+(body-4.5)*.26;
      const muted = target => { const hex=shade(target); return ratio(hex)>body ? ink : hex; };
      return {...text,ink,ratio:body,heading:shade(body+(peak-body)*.94),strong:shade(body+(peak-body)*.54),
        quiet:muted(quiet),hint:muted(Math.min(limit,quiet)),light};
    }
    function palette(c,dark=false) {
      const bg = c.bg ? fromHsl(c.bg) : typeof dark==='string' ? dark : dark ? '#151517' : '#ffffff', tint = tones[c.tone] && rgb(tones[c.tone]);
      const paper = levels(tint ? toHex(rgb(bg).map((v,i)=>v*.91+tint[i]*.09)) : bg,c.ink);
      return {paper,base:!tint && !c.ink ? paper : levels(bg,null,Math.min(5,4.5+(paper.ratio-4.5)*.12))};
    }
    const surface = c => tones[c.tone] ? `color-mix(in srgb,${tones[c.tone]} 9%,transparent)` : 'transparent';
    const row = '[data-chat-flow] [data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"])';
    const md = `${row} div:is([data-text-interaction-source],[class$="_markdown"],[data-streaming] > div > div):not([data-markdown-variant],[data-turn-process-inline],[data-turn-process-inline] *)`;
    const bodySize = 'var(--dsh-content-font-size,14px)';
    const captionSize = `min(${bodySize} - 1px,max(12px,${bodySize} * .8125))`;
    const summary = '[data-chat-flow] [data-step-process] button[data-process-activity]';
    const contextLabel = '[data-chat-flow] [data-chat-flow-kind="context"] [data-disclosure-row]';
    const headingScale = [1.6875, 1.5, 1.3125, 1.1875, 1.125, 1.0625];
    function backgroundCss(c,prose,heading,dark) {
      const {base,paper} = palette(c,dark);
      const scroll = '[data-conversation-overscroll="none"] > [tabindex="-1"]:has(> [data-chat-flow])';
      const native = 'var(--dsw-alias-bg-base,Canvas)';
      const backing = readable(base.bg).ratio < 9 ? '' : base.light ? 'body:not([data-ds-dark-theme]) ' : 'body[data-ds-dark-theme] ';
      const fill = c.bg || c.ink ? paper.bg : surface(c);
      return `
        ${c.bg ? `${scroll}{background-color:${base.bg}}` : ''}
        ${summary},${contextLabel},[data-chat-flow] [data-chat-running]{color:${base.hint}}
        ${summary}:is(:hover,:focus-visible),${contextLabel}:is(:hover,:focus-visible){color:${base.ink}}
        ${contextLabel} :is([data-context-source],[data-context-summary]){color:inherit}
        ${fill==='transparent'?'':`${md}{background-color:${fill};border-radius:8px;box-shadow:0 0 0 6px ${fill}}`}
        ${prose},${md} .md-table-wide{color:${paper.ink}}
        ${heading}{color:${paper.heading}}
        ${prose} :is(strong,b):not(pre *,code *,kbd *,samp *,a *),${md} .md-table-wide th{color:${paper.strong}}
        ${md} > blockquote,${md} > :is(p,ul,ol,blockquote) li::marker,${md} figcaption{color:${paper.quiet}}
        ${c.bg || c.ink ? `${md} :is(p,li,blockquote,td,th,h1,h2,h3,h4,h5,h6) a:not(pre *,code *){color:${paper.strong};text-decoration:underline;text-underline-offset:.15em}` : ''}
        ${c.bg ? `${md} :not(pre) > code{color:var(--dsw-alias-label-primary,CanvasText);background-color:${native}}
        ${backing}[data-chat-flow] :is([data-chat-flow-kind="user"],[data-chat-flow-kind="steering"]) [class$="_userStack"],
        ${backing}[data-chat-flow] :is([data-chat-history],[data-turn-process],[data-step-process-body],[data-chat-flow-kind="turn-tail"],[data-chat-flow-kind="turn-error"]),
        ${backing}${md} > :is(pre,div:not(.md-table-wide)){background-color:${native}}
        ${backing}[data-chat-flow] [data-step-process-body] [data-chat-flow-kind="context"] [data-disclosure-row]{color:var(--dsw-alias-label-primary,CanvasText)}` : ''}`;
    }
    const frame = 'border:1px solid color-mix(in srgb,currentColor 42%,transparent);border-radius:.32em;padding:0 .3em;background:transparent;font-variant-numeric:tabular-nums';
    const chinese = 'line-break:strict;text-autospace:ideograph-alpha ideograph-numeric;text-spacing-trim:trim-start';
    function layout(c,dark=false) {
      const prose = `${md} > :where(p,ul,ol,blockquote,dl,figure)`;
      const heading = `${md} > :is(h1,h2,h3,h4,h5,h6)`;
      return `
        [data-chat-flow]:not([data-step-process-content]){max-width:min(100%,${c.width}px)}
        ${summary},${contextLabel}{font-size:${captionSize};font-weight:400}
        ${contextLabel}{--dsh-content-font-size-secondary:${captionSize}}
        ${summary} :is([data-step-process-icon],[data-step-process-chevron]) svg,${contextLabel} > span:first-child svg{width:1em;height:1em}
        ${prose},${heading},${md} .md-table-wide :is(th,td){font-family:${family(c)} !important;letter-spacing:${c.track}em;${chinese}}
        ${prose}{line-height:${c.lh};font-weight:400;text-wrap:pretty}
        ${prose} :is(strong,b):not(pre *,code *,kbd *,samp *){font-weight:600}
        ${md} > :is(p,ol,ul):not(:first-child){margin-block-start:${c.gap}px}
        ${md} > :is(p,ol,ul):not(:last-child){margin-block-end:${c.gap}px}
        ${md} > :is(ol,ul) li + li{margin-block-start:${Math.round(c.gap * .4)}px}
        ${heading}{text-wrap:balance;line-height:1.45;font-weight:700;letter-spacing:${Math.min(.01,c.track)}em}
        ${headingScale.map((scale,i) => `${md} > h${i+1}{font-size:${scale}em}`).join('\n')}
        ${heading} :is(strong,b){font-weight:inherit}
        ${heading}:not(:first-child){margin-block-start:calc(${c.gap}px + .75em)}
        ${heading}:not(:last-child){margin-block-end:${Math.round(c.gap * .65)}px}
        ${heading} + :is(p,ol,ul,blockquote){margin-block-start:0}
        ${md} > blockquote{border-inline-start:3px solid ${c.accent};padding-inline-start:.9em}
        ${md} .md-table-wide :is(td,th){font-variant-numeric:tabular-nums;line-height:${Math.min(1.7,c.lh)}}
        ${md} > :where(ul,ol) li::marker{line-height:inherit}
        ${md} :where(p,li,blockquote,td,th,h1,h2,h3,h4,h5,h6) :is(code,kbd,samp,pre){letter-spacing:normal;text-autospace:no-autospace;text-spacing-trim:space-all;text-wrap-style:auto}
        ${backgroundCss(c,prose,heading,dark)}
        ${md} :is(p,li,blockquote,td,th) code:not(pre *,a *,[class~="md-code-block"] *){${frame};color:inherit}`;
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
        async optimized() {
          try {
            const result=await settings.describe(), all=result?.value?.namespaces;
            const value=ns=>all?.find(n=>n.ns===ns)?.value;
            return !!result?.ok && value('ui-theme')?.fontSize===state.c.size && Object.entries(COMPACT).every(([k,v])=>value('ui-chat')?.[k]===v);
          } catch {return false;}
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
            return saved;
          } catch { update({ busy: false, message: 'retry' });return false; }
        },
      };
    }
    const panelCss = `.dcs{--ink:var(--dsw-alias-label-primary,CanvasText);--muted:var(--dsw-alias-label-secondary,CanvasText);--paper:var(--dsw-alias-bg-layer-1,Canvas);--line:var(--dsw-alias-border-l2,GrayText);--hover:var(--dsw-alias-interactive-bg-hover,ButtonFace);display:flex;flex-direction:column;align-items:flex-end;gap:6px;width:100%;min-width:0;color:var(--ink);font-size:13px;line-height:1.5}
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
    function ColorEditor({ c, t, dark, field, disabled, set, raw, setRaw, invalid }) {
      const text = field === 'ink', label = t(text?'ink':'background'), picker = t(text?'inkPicker':'picker');
      const paper = palette(c,dark).paper;
      const values = c[field] || (text ? [216,24,paper.light ? 91 : 18] : paper.light ? [220,18,13] : [38,42,94]);
      const [hue,sat,light] = values, hex = fromHsl(values);
      const pick = value => { const next = toHsl(value,values); if (next) set(next); };
      const change = value => {setRaw(null);set(value);};
      const gradients = ['red,yellow,lime,cyan,blue,magenta,red',
        `${fromHsl([hue,0,light])},${fromHsl([hue,100,light])}`, `black,${fromHsl([hue,sat,50])},white`];
      return h('div',{className:'colors',role:'group','aria-label':label},
        h('div',{className:'row'},h('strong',null,label),
          h('input',{type:'color','aria-label':picker,title:picker,value:hex,disabled,onChange:e=>change(toHsl(e.target.value,values))}),
          h('input',{type:'text','aria-label':label+' '+t('hex'),'aria-invalid':invalid,value:raw ?? (c[field] ? hex : ''),placeholder:'#RRGGBB',pattern:'#?[a-fA-F0-9]{6}',disabled,
            onChange:e=>{ const v=e.target.value.trim();setRaw(v);pick(v.startsWith('#')?v:'#'+v); },
            onBlur:()=>{if(!invalid)setRaw(null);},onKeyDown:e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}}),
          h('button',{type:'button',disabled:disabled || (!c[field] && !invalid),onClick:()=>change(undefined)},t(text?'automatic':'native'))),
        ['hue','saturation','lightness'].map((key,i)=>{
          const max = i ? 100 : 360, unit = i ? '%' : '°';
          const props = {min:0,max,step:1,disabled,value:Math.round(values[i]),'aria-label':label+' '+t(key),onChange:e=>{
            const n = e.target.valueAsNumber;
            if (Number.isFinite(n)) change(values.map((v,k)=>k===i ? Math.min(max,Math.max(0,Math.round(n))) : v));
          }};
          return h('div',{key,className:'channel'},h('span',null,'HSL'[i]+' · '+t(key)),
            h('input',{...props,type:'range','aria-valuetext':props.value+unit,style:{'--swatch':hex,backgroundImage:`linear-gradient(to right,${gradients[i]})`}}),
            h('input',{...props,type:'number','aria-label':label+' '+t(key)+' '+unit}),unit);
        }),
        h('div',{className:'contrast',style:c.ink||c.bg ? {color:paper.ink,background:paper.bg} : {}},
          h('span',null,c.ink ? (paper.adjusted ? t('adjusted')+' ' : '')+paper.ink : t(c.bg?'autoInk':'native')),
          (c.bg||c.ink) && h('span',null,`${t('contrast')} ${paper.ratio.toFixed(2)}∶1`)));
    }
    function Preview({ c, t, dark }) {
      const status = usePair(c,true), {paper} = palette(c,dark);
      return h(React.Fragment, null,
        h('div', { className: 'sample', style: { fontFamily: family(c), fontSize: c.size, lineHeight: c.lh, letterSpacing: c.track+'em', borderColor: c.accent, background:paper.bg, color:paper.ink, width: c.width } },
          h('div', {style:{color:paper.heading,fontSize:headingScale[2]+'em',fontWeight:700,lineHeight:1.45,marginBottom:Math.round(c.gap*.65)}}, t('sampleTitle')),
          t('sample'), h('div', { style: { marginTop: c.gap,color:paper.quiet } }, t('example'),h('span',{className:'value'},'86 ms'),
            t('to'),h('strong',{className:'value',style:{fontWeight:600,color:paper.strong}},'42 ms'),t('stop'))),
        h('div', { className:'measure', 'aria-hidden':true }, h('span', { style:{width:`${c.width / bounds.width[1] * 100}%`,background:c.accent} })),
        h('div', { className: 'spec' }, `${zh[c.zh][0]} + ${latin[c.latin][0]} · ${c.size}px / ${c.lh} · ${c.track}em · ${t('width')} ${c.width}px`, status === 'fallback' && h('div', {role:'status'}, t('fallback'))));
    }
    const inactiveMode={subscribe:()=>()=>{},get:()=>false};
    // Pair only our own two slots in the same composer, even in split views.
    const seats=new WeakMap();
    function useSeat(ref,field,value) {
      React.useLayoutEffect(()=>{
        const seat=ref.current?.closest('[data-composer-seat]');
        if (!seat) return;
        const pair=seats.get(seat) || {};seats.set(seat,pair);
        pair[field]=value ?? ref.current;
        pair.connect?.(pair.target);
        return ()=>{delete pair[field];pair.connect?.(pair.target);};
      },[ref,field,value]);
    }
    function ReadingMeter() {
      const ref=useRef(null);
      useSeat(ref,'target');
      return h('span',{ref,className:'dcs dcs-meter'});
    }
    function ReadingDock({ t, store, plain, plainStatus, extra, session, locale }) {
      const active = useSyncExternalStore(store.subscribe, store.get);
      const [open,setOpen]=useState(false),id=React.useId();
      const trigger = useRef(null), panel=useRef(null), [target,connect]=useState();
      useSeat(panel,'connect',connect);
      function close(restore) {setOpen(false);if(restore)trigger.current?.focus({preventScroll:true});}
      const c = active.c, status = usePair(c,!active.paused);
      const [{Hints,Panel,Settings,modeLabel=inactiveMode},setModules] = useState({});
      const aiActive=useSyncExternalStore(modeLabel.subscribe,modeLabel.get);
      useEffect(()=>{let live=true; extra.then(m=>{if(live)setModules(m);});return ()=>{live=false;};},[extra]);
      const theme = () => {
        const bg=getComputedStyle(document.body).getPropertyValue('--dsw-alias-bg-base').trim();
        const values = /^rgb\([\d, ]+\)$/.test(bg) && bg.match(/\d+/g);
        return values?.length===3 ? toHex(values.map(Number)) : document.body.hasAttribute('data-ds-dark-theme');
      }, [dark,setDark] = useState(theme);
      useEffect(()=>{
        const observer = new MutationObserver(()=>setDark(theme()));
        observer.observe(document.body,{attributes:true,attributeFilter:['data-ds-dark-theme']});
        return ()=>observer.disconnect();
      },[]);
      const styles = React.useMemo(() => active.paused ? null : layout(c,dark), [active.paused,c,dark]);
      const button=h('button', {ref:trigger,type:'button',className:'dsh-chat-style-trigger','aria-expanded':open,'aria-label':t(open?'close':'open')+' · '+t(active.paused?'paused':active.id),
        'aria-haspopup':'dialog','aria-controls':open?id:undefined,onClick:()=>setOpen(v=>!v),title:[t('title'),!active.paused && status === 'fallback' ? t('fallback') : plainStatus,aiActive && modeLabel.text(locale)].filter(Boolean).join(' · ')},
        h('i', {'aria-hidden':true,style:{background:active.paused?'transparent':c.accent}}),t('read'),!target && h('span',{'aria-hidden':true},open?'▾':'▴'));
      return h('div', {ref:panel,className:target?'dcs dcs-closed':'dcs'},
        h('style', null, panelCss),
        styles && h('style', null, styles),
        open && Panel && h(Panel,{key:target?'footer':'fallback',id,t,store,active,dark,plain,trigger,close,locale,Hints,Settings}),
        Hints && h(Hints,{key:session.id,locale,session,anchor:panel,paused:active.paused}),
        target ? createPortal(button,target) : button);
    }
    return {
      inject: ['slots','locale','remote','remote.settings','remote:commands'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register('chat-style',copy));
        const {locale}=ctx, t=locale.bind('chat-style'), store=createStore(ctx.remote.settings);
        const load=async name=>{
          try {return await require.async('./client.'+name+'.js');}
          catch(error){console.warn('Reading extension unavailable',name,error);return {};}
        };
        // DSH uses this entry's revision to invalidate cached chunks, including hints.
        const extra=Promise.all(['panel','hints','composer','sidebar','model','caret','overlay','suite'].map(load)).then(([panel,hints,composer,sidebar,model,caret,overlay,plugins])=>{
          const suite=plugins.create?.(ctx);
          const Overlay=caret.consumeStream && model.getPredictionRoute && overlay.create?.(caret,model.getPredictionRoute);
          return {
            ...panel.create?.({presets,zh,latin,tones,bounds,accents,ColorEditor,Preview,ideas:hints.ideas,prediction:composer.prediction,suite}),Hints:hints.Hints,
            Settings:Overlay && composer.Settings && (props=>h(composer.Settings,{...props,model})),modeLabel:composer.modeLabel,
            mounts:[()=>panel.copy && locale.register('chat-style-menu',panel.copy),()=>hints.install?.(locale),()=>suite?.dispose,()=>suite?.mount(),
              ()=>ctx.inject(['uiWorkspace','contextMenus','uiSession:sessionStatus','layout'],scope=>{
                scope.effect(()=>sidebar.install?.(scope));
              }),
              ()=>ctx.inject(['sessions','inputTriggers'],scope=>{
                if(Overlay)scope.effect(()=>composer.install?.(scope,Overlay,model));
              })],
          };
        });
        ctx.effect(()=>{
          let live=true;const stops=[];
          extra.then(({mounts})=>{if(live)for(const mount of mounts){
            try {stops.push(mount());} catch(error){console.warn('Reading extension could not start',error);}
          }});
          return ()=>{live=false;for(const stop of stops.reverse())if(typeof stop==='function')stop();};
        });
        const execute = (sessionId,line) => ctx.remote.commands.execute(sessionId,line,[]);
        ctx.slots.inject('conversation.composer.dock',()=>ctx.slots.register({
          name:'conversation.composer.dock',id:'chat-style-meter',order:2,
        },ReadingMeter));
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name:'conversation.input.dock', id:'chat-style-bar', order:4,
        }, function DockEntry({sessionId,useProjection,session}) {
          const enabled = useProjection('chatStylePlain'), title = useProjection('title');
          return h(ReadingDock,{key:sessionId,t,store,extra,locale,session:{id:sessionId,running:session?.running,title},
            plainStatus:sessionId && t(typeof enabled !== 'boolean' ? 'plainUnavailable' : enabled ? 'plainOn' : 'plainOff'),
            plain:sessionId && {key:sessionId,t,sessionId,enabled,execute},
          });
        }));
      },
    };
  },
});
