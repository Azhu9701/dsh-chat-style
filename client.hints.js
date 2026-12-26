window.__ModuleLoader__.load({
  id:'dsh-chat-style', chunk:'client.hints.js',
  factory(require) {
    const {createElement:h,useEffect,useState,useSyncExternalStore} = require('react');
    const {createPortal} = require('react-dom');
    const key = 'dsh-chat-style:ideas';
    const savedKey = key+':saved';
    const validRepo = repo=>typeof repo==='string' && /^\w[\w-]{0,38}\/[\w-][\w.-]{0,99}$/.test(repo);
    const repoId = item=>item.repo.toLowerCase();
    const projectLink = item=>({href:'https://github.com/'+item.repo,target:'_blank',rel:'noopener noreferrer'});
    function bookmark(item) {
      if (!validRepo(item?.repo) || typeof item.text!=='string' || !item.text.trim()) return null;
      const saved={repo:item.repo,text:item.text.slice(0,300)};
      if (validDate(item.date)) saved.date=item.date;
      if (saved.date && item.builtin===true) saved.builtin=true;
      if (typeof item.label==='string') saved.label=item.label.slice(0,40);
      return saved;
    }
    function readSaved() {
      const list=JSON.parse(localStorage.getItem(savedKey) ?? '[]');
      if (!Array.isArray(list)) throw Error('Invalid saved projects');
      const byRepo=new Map();
      for (const value of list) {
        const item=bookmark(value);
        if (item && !byRepo.has(repoId(item))) byRepo.set(repoId(item),item);
      }
      return [...byRepo.values()];
    }
    const listeners=new Set();
    let snapshot={items:[],error:''};
    function publish(items,error='') {
      snapshot={items,error};
      listeners.forEach(fn=>fn());
    }
    function refresh() {
      try { publish(readSaved()); } catch { publish(snapshot.items,'暂时无法读取收藏'); }
    }
    function storageChanged(event) {
      if (event.key===savedKey || event.key===null) refresh();
    }
    function subscribe(fn) {
      if (!listeners.size) { refresh(); window.addEventListener('storage',storageChanged); }
      listeners.add(fn);
      return ()=>{listeners.delete(fn);if (!listeners.size) window.removeEventListener('storage',storageChanged);};
    }
    const getSaved=()=>snapshot;
    function save(item,add) {
      const entry=bookmark(item);
      if (!entry) return;
      try {
        const items=readSaved().filter(x=>repoId(x)!==repoId(entry));
        if (add) items.unshift(entry);
        localStorage.setItem(savedKey,JSON.stringify(items));
        publish(items);
      } catch {publish(snapshot.items,add?'收藏失败，请检查本机存储':'未能取消收藏，请重试');}
    }
    // DSH 0.4 substitutes {duration} via template.replace. Format only this
    // template, leaving the shared time units and the host clock untouched.
    class LiveClock extends String {
      replace(pattern,substitution) {
        const label=super.replace(pattern,substitution);
        const parts=/^思考 (?:(\d+)小时)?(?:(\d+)分)?(\d+)秒$/.exec(label);
        if (!parts) return label;
        const [,hours,minutes='0',seconds]=parts;
        const fields=hours ? [hours,minutes,seconds] : [minutes,seconds];
        return '思考 '+fields.map(n=>n.padStart(2,'0')).join(':');
      }
    }
    const words = {
      'chat.deepDiving':'思考', 'chat.deepDivingFor':new LiveClock('思考 {duration}'),
      'message.contextInjection':'资料', 'message.contextRecall':'回顾',
      'message.stepProcess.thinking':'思考',
      'message.stepProcess.thinkingNext':'思考',
      'message.stepProcess.done.thinking':'分析',
      'message.stepProcess.done.context':'资料',
      'message.stepProcess.joinTwo':'{first}、{second}', 'message.stepProcess.sharedPrefix':'',
      'message.stepProcess.comma':'、',
      'message.stepProcess.more':'{title}等',
    };
    for (const [id,label] of Object.entries({
      read:'查阅',readImage:'看图',write:'写入',edit:'修改',search:'查找',
      commands:'执行',code:'运行',webSearch:'搜索',webFetch:'浏览',
      subagents:'协作',plan:'规划',questions:'确认',tools:'工具',
    })) {
      words['message.stepProcess.prepare.'+id]='准备';
      words['message.stepProcess.'+id]=label;
      words['message.stepProcess.done.'+id]=id==='questions' ? '提问' : label;
    }

    // 0.4 has one dictionary owner per language. Patch only existing strings
    // and restore only our own values. No DOM edits or language preference writes.
    function install(locale) {
      let current, original={};
      const restore=()=>{
        for (const [k,v] of Object.entries(original)) if (current[k]===words[k]) current[k]=v;
        original={};
      };
      const sync=()=>{
        const dict=locale.dicts?.get?.('chat')?.get?.('zh');
        if (current===dict) return;
        restore(); current=dict;
        if (!dict || Object.isFrozen(dict)) return;
        for (const [k,v] of Object.entries(words)) {
          if (!Object.getOwnPropertyDescriptor(dict,k)?.writable || typeof dict[k]!=='string') continue;
          original[k]=dict[k]; dict[k]=v;
        }
      };
      sync();
      const off=locale.subscribe(sync);
      return ()=>{off();restore();};
    }

    const topics = [
      [/阅读|排版|字体|会话|界面|设计|前端|\bui\b|design|font|typogra|chat|frontend/i,'adobe-fonts/source-han-sans','同一段话换两种字体，哪种让你更快找到关键数字？'],
      [/机器人|机械|仿真|robot|simulation|运动控制/i,'google-deepmind/mujoco','先在模拟环境里试一次抓取失败，看看机械臂能不能自己重来。'],
      [/图纸|加工|三维|建模|cad|cnc|3d|mesh/i,'FreeCAD/FreeCAD','把两版零件叠在一起，只给改过的孔位上色，审图会快多少？'],
      [/语音|录音|音频|speech|audio|voice/i,'openai/whisper','把会议录音变成文字后，能不能点一句结论就听到当时的原话？'],
      [/表格|分析|报表|数据|sql|analytics|visualization|chart/i,'duckdb/duckdb','把几个月的表格放在一起，试着找出第一次出现异常的那一天。'],
      [/搜索|检索|知识库|search|retrieval|rag\b/i,'meilisearch/meilisearch','让搜索识别一个写错的字，能少掉多少次“没找到”？'],
      [/测试|自动化|浏览器|browser|testing|automation/i,'microsoft/playwright','让电脑每天走一遍最常用的操作，出错时留下当时的画面。'],
      [/助手|智能体|模型|agent|llm|deepseek|\bai\b/i,'ollama/ollama','挑一道常见问题，比较本机小模型和云端回答，哪些步骤可以留在本机？'],
    ];
    const angles = [
      [/手机|mobile|android/i,'手机操作','如果在手机上只留一个按钮，你会把哪件事交给它？'],
      [/代码审查|code.review/i,'检查代码','如果把问题标在改动的那一行，能省几次来回确认？'],
      [/演示|demo\b/i,'复现演示','能不能把一次成功演示变成同事也能重现的三个步骤？'],
      [/字体|\bfonts?\b|typograph/i,'字体','把容易混淆的 0 和 O 并排放，换哪种字体最容易分清？'],
      [/界面|\bui\b|设计|\bdesign\b/i,'界面设计','把最常用的动作放到手边，能让新用户少找一次菜单吗？'],
      [/沙盒|sandbox/i,'安全试跑','先让新功能在副本里试跑，看完结果再决定是否应用。'],
      [/语音|audio|voice/i,'语音交互','如果只说一句话就能查询，屏幕上还需要显示什么？'],
      [/评估|评测|evaluation|mlflow/i,'比较效果','同一道问题交给两个版本，遮住名字后，你会选哪份回答？'],
      [/图纸|建模|\bcad\b|\b3d\b/i,'三维建模','如果只显示这次改动的零件，谁能最快发现装配冲突？'],
      [/检索|\bsearch\b|retrieval/i,'查找资料','如果每条结论都能跳到原文那一行，核对能快多少？'],
      [/机器人|\brobot(?:s|ics)?\b/i,'机器人','能不能把失败动作慢放，找出第一次偏离轨迹的瞬间？'],
      [/\b(?:cli|terminal|command.line|shell)\b|命令行/i,'命令行','把每天反复敲的三条命令合成一条，出错时能看出停在哪一步吗？'],
      [/\b(?:test(?:ing|s)?|debug|debugging)\b|测试|调试/i,'测试','把上次出错的输入做成一个小测试，新版本能通过吗？'],
      [/\b(?:db|sql|database|databases|analytics|csv)\b|数据库/i,'数据分析','给同一张表加十倍数据，哪条查询会先慢下来？'],
      [/\b(?:monitoring|logging|logs|tracing)\b|监控|日志/i,'运行监控','挑一次慢请求，能从日志里看出时间花在哪一步吗？'],
      [/\b(?:agents?|llms?|chatbots?|assistants?)\b|智能体/i,'智能助手','给助手一条缺少条件的任务，它会先问清楚哪一点？'],
      [/\b(?:video|image|images|photo|graphics)\b|视频|图片/i,'图像处理','把同一张图缩到手机大小，哪些细节最先看不清？'],
      [/\b(?:docs|documentation|markdown|notes)\b|文档/i,'阅读文档','让第一次使用的人只看一页说明，能独立做出第一个样例吗？'],
      [/\b(?:automation|automate|workflow|workflows)\b|自动化/i,'自动化','从中间断开一次，重试时能跳过已经完成的步骤吗？'],
      [/\b(?:api|sdk|apis)\b|接口/i,'接口','试着省掉一个必填参数，报错能直接告诉你怎么改吗？'],
      [/\b(?:tutorials?|awesome|collection|examples?)\b|教程/i,'学习','挑一个最小示例，只改一个参数，结果和预想的一样吗？'],
    ];
    const seenKey=key+':seen', historyLimit=256;
    let memoryOnly;
    const textId=text=>text.toLowerCase().replace(/[\s\p{P}]/gu,'');
    function recent() {
      if (memoryOnly) return memoryOnly;
      try {
        const list=JSON.parse(localStorage.getItem(seenKey)??'[]');
        if (Array.isArray(list)) return list.slice(0,historyLimit).filter(x=>
          validRepo(x?.repo) && typeof x.text==='string' && x.text.length<=300);
      } catch {}
      return [];
    }
    function remember(item) {
      const repo=repoId(item),text=textId(item.text),past=recent();
      if (past[0]?.repo===repo && past[0].text===text) return;
      const list=[{repo,text},...past.filter(x=>x.repo!==repo)].slice(0,historyLimit);
      try {localStorage.setItem(seenKey,JSON.stringify(list));memoryOnly=undefined;}
      catch {memoryOnly=list;}
    }
    function shuffle(list) {
      for (let i=list.length-1;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [list[i],list[j]]=[list[j],list[i]];
      }
      return list;
    }
    function validDate(value) {
      if (typeof value!=='string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return false;
      const date=new Date(value);
      return value>='2015-08-18' && +date<=+new Date() && date.toISOString().slice(0,10)===value;
    }
    const prompts=[
      s=>`读到「${s}」，你会用哪个实际任务试试它？`,
      s=>`「${s}」能帮你省掉哪一步手工操作？`,
      s=>`如果只有十分钟，你会怎么验证「${s}」的效果？`,
      s=>`想想上次遇到的难题，「${s}」能派上用场吗？`,
      s=>`「${s}」最值得拿来和哪个现有工具比较？`,
    ];
    const experiments=[
      '用你熟悉的一份样本跑一次，和手工结果比，差别在哪？',
      '照着项目说明试一遍，哪一步最值得补一张图？',
      '把输入换成空文件，提示能让人知道下一步怎么做吗？',
      '拿上周最费时的工作试一遍，能省下几分钟？',
      '让同事只看示例，能在十分钟内复现你的结果吗？',
      '和手头的工具各做一次同样的任务，哪一步最省事？',
    ];
    function projects(issue,builtin=false) {
      const date=issue?.date,items=[];
      if (!validDate(date) || !Array.isArray(issue.items)) return items;
      for (const entry of issue.items.slice(0,800)) {
        const repo=entry?.repo;
        if (!validRepo(repo)) continue;
        const summary=[entry.descriptionZh,entry.description].find(v=>typeof v==='string' && v.trim())?.slice(0,300)
          .replace(/[\p{Cc}\p{Cf}\s]+/gu,' ').trim() || '';
        const context=repo+' '+summary;
        const topic=topics.find(([re])=>re.test(context));
        const angle=angles.find(([re])=>re.test(summary || repo.split('/')[1]));
        if (!angle && !summary) continue;
        const excerpt=summary.match(/[\p{Script=Han}][^。！？；，\n]{1,21}/u)?.[0];
        const text=angle?.[2] || (excerpt ? prompts[textId(excerpt).length%prompts.length](excerpt)
          : experiments[textId(summary).length%experiments.length]);
        items.push({repo,date,topic,text,label:angle?.[1] || '试一试',summary,builtin});
      }
      return items;
    }
    const local=topics.map(topic=>({repo:topic[1],text:topic[2],topic}));
    function rank(incoming,title,current) {
      const match=topics.find(([pattern])=>pattern.test(title));
      const past=recent(),repos=new Map(),texts=new Map();
      // New projects first. If the pool runs out, recycle the oldest ones.
      past.forEach((x,i)=>{
        repos.set(x.repo,past.length-i);
        if (i<12 && !texts.has(x.text)) texts.set(x.text,12-i);
      });
      const ranked=shuffle([...incoming,...local]).filter(x=>!current || repoId(x)!==repoId(current)).map(item=>({
        item,seen:repos.get(repoId(item))||0,repeated:texts.get(textId(item.text))||0,
        archive:!!item.date,relevant:!!match && item.topic===match,
      }));
      ranked.sort((a,b)=>(a.repeated===12)-(b.repeated===12) || a.seen-b.seen ||
        a.repeated-b.repeated || b.archive-a.archive || b.relevant-a.relevant);
      return ranked.map(x=>x.item);
    }
    function suggestions(issue,title='') {
      const items=(Array.isArray(issue)?issue:[issue]).flatMap(x=>projects(x));
      return mergeQueue([],rank(items,title));
    }

    // Compass 1.8 returns one issue in `today` and only dates in `history`.
    let pool=[],cache,expires=0;
    const compass='/project-ops/trending?period=archive',embedded='/chat-style/archive';
    async function archive(url) {
      try {
        const response=await fetch(url,{
          credentials:'same-origin',mode:'same-origin',redirect:'error',referrerPolicy:'no-referrer',
          cache:'no-store',signal:AbortSignal.timeout(25000),
        });
        const limit=2*1024*1024;
        if (!response.ok || !/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||'') ||
            Number(response.headers.get('content-length'))>limit) {
          await response.body?.cancel();
          return {status:response.status};
        }
        const decoder=new TextDecoder(),reader=response.body.getReader();
        let body='',size=0;
        while (true) {
          const {done,value}=await reader.read();
          if (done) break;
          size+=value.byteLength;
          if (size>limit) {await reader.cancel();return {};}
          body+=decoder.decode(value,{stream:true});
        }
        return {status:response.status,data:JSON.parse(body+decoder.decode())};
      } catch {return {};}
    }
    async function loadPool() {
      pool=[];
      const {status,data:index}=await archive(compass);
      const byRepo=new Map();
      let first=null;
      function include(issue,builtin=false) {
        const items=projects(issue,builtin);
        if (!items.length) return;
        first??=issue;
        // A repo can occur in both the overall list and language-specific lists.
        for (const item of items) if (!byRepo.has(repoId(item))) byRepo.set(repoId(item),item);
        pool=[...byRepo.values()];
      }
      async function supplement(missing=[]) {
        const query=missing.length?'?date='+missing.join('&date='):'';
        const {data}=await archive(embedded+query);
        if (Array.isArray(data?.issues)) for (const issue of data.issues.slice(0,3)) {
          if (!missing.length || missing.includes(issue?.date)) include(issue,true);
        }
        return first;
      }
      // DSH serves 404 for unregistered paths. An auth denial, timeout or
      // corrupt response is not evidence that Compass is absent.
      if (status===404) return supplement();
      if (!index) return null;
      include(index.today);
      const history=Array.isArray(index.history)?index.history.slice(0,12000):[];
      const dates=new Set(history.map(x=>x?.date).filter(validDate));
      dates.delete(index.today?.date);
      const missing=[];
      let denied=false;
      await Promise.all(shuffle([...dates]).slice(0,2).map(async date=>{
        const {data,status}=await archive(compass+'&date='+date);
        const empty=data?.today?.date===date && Array.isArray(data.today.items) && !data.today.items.length;
        if (status===404 || status===502 || empty) missing.push(date);
        else if (status===401 || status===403) denied=true;
        else if (data?.today?.date===date) include(data.today);
      }));
      return !denied && missing.length?supplement(missing):first;
    }
    function report() {
      if (cache && Date.now()<expires) return cache;
      expires=Infinity;
      cache=loadPool().then(issue=>{expires=Date.now()+(issue?30*60*1000:30000);return issue;},()=>{expires=Date.now()+30000;return null;});
      return cache;
    }
    const css=`
      [data-chat-running]:has(> .dcs-inline){flex-direction:row;flex-wrap:wrap;align-items:center;column-gap:12px;min-width:0}
      [data-chat-running]>.dcs-inline{display:flex;align-items:center;gap:5px;flex:1 1 350px;min-width:0;max-width:100%;margin-top:4px;font-size:inherit;line-height:1.45}
      .dcs-inline a{flex:1;min-width:0;color:inherit;text-decoration:none;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
      .dcs-inline button{font:inherit;color:inherit;cursor:pointer;flex:none;min-width:26px;min-height:28px;border:none;background:transparent;padding:2px 4px;border-radius:5px}
      .dcs-inline button svg{display:block;margin:auto}
      [data-chat-running]:has(>.dcs-idea-phone){column-gap:4px;flex-wrap:nowrap}
      [data-chat-running]>.dcs-inline.dcs-idea-phone{gap:0;flex:1 1 0;min-width:0;flex-wrap:nowrap;margin:0;line-height:1.4}
      [data-chat-running]:has(>.dcs-idea-phone[data-expanded]){flex-wrap:wrap}
      [data-chat-running]>.dcs-idea-phone[data-expanded]{flex:1 1 100%;flex-wrap:wrap}
      .dcs-inline.dcs-idea-phone button{min-width:36px;min-height:40px;touch-action:manipulation}
      .dcs-inline.dcs-idea-phone .idea-title{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:start;padding-inline:0 4px}
      .dcs-inline .idea-info{flex-basis:100%;overflow-wrap:anywhere;padding-block:4px}
      .dcs-inline .idea-info a{display:block;text-decoration:underline;padding-block:8px}
      .dcs-inline a:hover,.dcs-inline a:focus-visible,.dcs-saved a:hover{text-decoration:underline;text-underline-offset:3px}
      .dcs-inline button:hover,.dcs-inline button[aria-pressed=true]{background:color-mix(in srgb,currentColor 9%,transparent)}
      .dcs-inline button[aria-pressed]{font-size:17px;line-height:1}.dcs-inline :focus-visible{outline:2px solid currentColor;outline-offset:1px}
      .dcs-saved{border-top:1px solid var(--line);margin-top:6px}.dcs-saved .entry{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line)}
      .dcs-saved a{flex:1;text-decoration:none;overflow-wrap:anywhere;color:var(--ink)}.dcs-saved small{display:block;color:var(--muted);font-size:12px}
      .dcs-saved button{flex:none;font-size:12px}.dcs-saved p{margin:4px 0 10px;color:var(--muted)}
    `;
    const source=item=>(item.builtin?'GitHub 归档':'技术罗盘')+' · '+item.date;
    function Saved({expanded=false}={}) {
      const {items,error}=useSyncExternalStore(subscribe,getSaved);
      return h(expanded?'div':'details',{className:'dcs-saved'},!expanded && h('summary',null,`灵感收藏 · ${items.length}`),
        error && h('p',{role:'status'},error),
        !items.length && !error && h('p',null,'看到感兴趣的项目，点提示旁的 ☆，就能在这里找回。'),
        items.map(item=>h('div',{key:repoId(item),className:'entry'},
          h('a',{...projectLink(item)},h('strong',null,item.repo+' ↗'),h('small',null,item.text),
            h('small',null,item.date ? source(item) : '精选项目')),
          h('button',{type:'button','aria-label':'取消收藏 '+item.repo,onClick:()=>save(item,false)},'取消收藏'))));
    }
    // Only the transient timer area belonging to this dock can host an idea.
    function watchStatus(anchor,sessionId,update) {
      const root=anchor?.closest('[data-conversation-session]');
      if (!root || !sessionId || root.getAttribute('data-conversation-session')!==sessionId) return;
      let current=null;
      const sync=()=>{
        const same=root.getAttribute('data-conversation-session')===sessionId;
        if (same && current && root.contains(current) && !current.hasAttribute('data-holding')) return;
        const next=same && [...root.querySelectorAll('[data-chat-running]:not([data-holding])')]
          .find(el=>el.closest('[data-conversation-session]')===root) || null;
        if (current!==next) { current=next; update(next); }
      };
      const observer=new MutationObserver(sync);
      observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['data-holding','data-conversation-session']});
      sync();
      return ()=>observer.disconnect();
    }
    function Inline({anchor,session,close,mobile}) {
      const [target,setTarget]=useState(null);
      useEffect(()=>watchStatus(anchor.current,session.id,setTarget),[anchor,session.id]);
      return target && createPortal(h(Carousel,{title:session.title||'',close,mobile}),target);
    }
    function mergeQueue(previous,incoming) {
      const result=[],repos=new Set(),texts=new Set();
      for (const x of [...previous.slice(0,1),...incoming,...previous.slice(1)]) {
        const repo=repoId(x),text=textId(x.text);
        if (repos.has(repo) || texts.has(text)) continue;
        repos.add(repo);texts.add(text);result.push(x);
      }
      return result;
    }
    function Carousel({title,close,mobile}) {
      const {items:saved,error}=useSyncExternalStore(subscribe,getSaved);
      const [item,setItem]=useState(null);
      // A late issue is available on the next draw, never swapped under the pointer.
      const [expanded,expand]=useState(false);
      const next=()=>{report();expand(false);setItem(rank(pool,title,item)[0]);};
      const [hover,setHover]=useState(false),[focus,setFocus]=useState(false),[hidden,setHidden]=useState(document.hidden);
      useEffect(()=>{
        const visibility=()=>setHidden(document.hidden);
        document.addEventListener('visibilitychange',visibility);
        return ()=>document.removeEventListener('visibilitychange',visibility);
      },[]);
      useEffect(()=>{
        if (hidden || item) return;
        const prefetch=setTimeout(report,6000),delay=setTimeout(next,10000);
        return ()=>{clearTimeout(prefetch);clearTimeout(delay);};
      },[hidden,title,item]);
      useEffect(()=>{
        if (hidden || hover || focus || mobile&&expanded || !item || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const timer=setTimeout(next,18000);
        return ()=>clearTimeout(timer);
      },[item,hidden,hover,focus,title,mobile,expanded]);
      useEffect(()=>{if (item && !hidden) remember(item);},[item,hidden]);
      if (!item) return null;
      const starred=saved.some(x=>repoId(x)===repoId(item));
      return h('div',{className:mobile?'dcs-inline dcs-idea-phone':'dcs-inline','data-expanded':mobile&&(expanded||error)?'':undefined,role:'group','aria-label':'等待时的灵感',onMouseEnter:()=>setHover(!mobile),onMouseLeave:()=>setHover(false),
        onFocus:e=>setFocus(!mobile||e.target?.matches?.(':focus-visible')),onBlur:e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocus(false);}},
        h('style',null,css),
        mobile?h('button',{className:'idea-title',type:'button','aria-expanded':expanded,onClick:()=>expand(!expanded)},item.repo.split('/')[1]+' · '+item.text):
          h('a',{...projectLink(item),title:[item.date&&source(item),item.repo,item.summary,item.text].filter(Boolean).join('\n')},
          h('span',null,item.repo.split('/')[1]+'　'),item.text),
        error && h('span',{role:'status'},error),
        h('button',{type:'button','aria-pressed':starred,'aria-label':(starred?'取消收藏 ':'收藏项目 ')+item.repo,
          title:starred?'已收藏，可在「阅读 → 灵感收藏」查看':'收藏项目，稍后在「阅读」里查看',onClick:()=>save(item,!starred)},starred?'★':'☆'),
        h('button',{type:'button',onClick:next,'aria-label':'换一条',title:'换一条'},
          h('svg',{width:15,height:15,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,
            strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,focusable:'false'},
            h('path',{d:'M20 10a8.25 8.25 0 1 0-.6 6M20 4v6h-6'}))),
        h('button',{type:'button',onClick:close,'aria-label':'关闭灵感提示',title:'关闭灵感提示，可在阅读面板重新开启'},'×'),
        mobile&&expanded&&h('div',{className:'idea-info'},item.text,item.summary&&h('div',null,item.summary),
          h('small',null,item.date?source(item):'精选项目'),h('a',{...projectLink(item)},item.repo,' ↗')));
    }
    const observers=new Set();
    let preference;
    const notify=()=>observers.forEach(fn=>fn());
    function syncPreference(event){if(event.key===key||event.key===null){preference=undefined;notify();}}
    const ideas={
      subscribe(fn){
        if(!observers.size)window.addEventListener('storage',syncPreference);
        observers.add(fn);return ()=>{observers.delete(fn);if(!observers.size)window.removeEventListener('storage',syncPreference);};
      },
      active(){try{return preference ?? localStorage.getItem(key)!=='off';}catch{return preference ?? true;}},
      saved(){return preference===undefined && ideas.active();},
      set(value){
        preference=value;
        try{localStorage.setItem(key,value?'on':'off');preference=undefined;return true;}
        catch{return false;}finally{notify();}
      },
    };
    function Hints({locale,session,open,paused,anchor,view,mobile}) {
      const enabled=useSyncExternalStore(ideas.subscribe,ideas.active);
      const language=useSyncExternalStore(fn=>locale.subscribe(fn),()=>locale.getSnapshot().active);
      const toggle=ideas.set;
      if (language!=='zh') return null;
      if(view==='saved')return h('div',null,h('style',null,css),h(Saved,{expanded:true}));
      if (open) return h('div',null,h('style',null,css),view!=='settings' && h(Saved),
        h('label',{className:'check'},h('input',{type:'checkbox',role:'switch',checked:enabled,onChange:e=>toggle(e.target.checked)}),
          h('strong',null,'等待时看灵感'),h('span',null,preference===undefined?'在用时旁显示，点 ☆ 收藏项目':'仅本次有效，无法保存到本机。')));
      return !paused && enabled && session?.running ? h(Inline,{anchor,session,mobile,close:()=>toggle(false)}) : null;
    }
    return {install,Hints,ideas,suggestions,words,report,Carousel,Inline,watchStatus,Saved,save,subscribe,getSaved,mergeQueue};
  },
});
