// AIMAN Context Manager's local lexical catalog. These entries only describe
// tools. Calls still go through the current DSH registry and its normal policy.
export const core = new Set([
  'bash', 'pwsh', 'zsh', 'read', 'write', 'edit', 'apply_patch', 'glob', 'grep', 'skill',
  'ask_user', 'ask_user_question', 'job_output', 'job_kill', 'job_list',
  'context_search', 'context_activate', 'context_inspect', 'context_read',
]);
const aliases = {
  dxf:'dxf cad', step:'step cad', dwg:'dwg cad', 图纸:'drawing cad industrial', 看图:'cad industrial',
  记忆:'memory openviking', 聚身:'jushen', 库存:'stock', 订单:'order', 发布:'publish dshapp',
  天气:'weather', 气温:'weather temperature', 温度:'weather temperature', 定时任务:'schedule_list schedule',
  定时:'schedule', 提醒:'schedule reminder', 日程:'schedule', 业务项目:'studio_project_list',
  项目列表:'studio_project_list', 看板:'studio_project_list', 网页:'web_fetch markdown web',
  文档:'document docx office', 表格:'spreadsheet excel xlsx document', 文档表格:'document spreadsheet office',
  浏览器:'lightpanda markdown', 子代理:'subagent', 子任务:'subagent', 界面视觉:'visual design',
  视觉设计:'visual design', 配色:'color palette theme', 界面:'ui design interface',
};

export function rank(query, entries, suggest = false) {
  const q = query.trim().toLowerCase();
  if (suggest && !q) return [];
  const terms = new Set(suggest ? q.match(/[a-z][a-z0-9_-]{2,}/g) : q.split(/[^\p{L}\p{N}_-]+/u).filter(Boolean));
  if (suggest) {
    const names = new Set(entries.flatMap(e => [e.name.toLowerCase(), ...e.name.toLowerCase().split(/[_-]/)]));
    for (const term of terms) if (!names.has(term)) terms.delete(term);
  }
  for (const [key, words] of Object.entries(aliases)) {
    if (q.includes(key)) for (const word of words.split(' ')) terms.add(word);
  }
  const scored = [];
  for (const entry of entries) {
    const name = entry.name.toLowerCase(), description = (entry.description ?? '').toLowerCase();
    let score = q === name ? 10000 : 0;
    for (const term of terms) score += name.includes(term) ? 8 : description.includes(term) ? 2 : 0;
    if (!q || score >= (suggest ? 8 : 1)) scored.push({score, entry});
  }
  scored.sort((a,b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name));
  return scored.map(row => row.entry);
}

export function search({query, kind = 'all', offset = 0}, tools, skills) {
  if (typeof query !== 'string' || query.length > 400 || !Number.isSafeInteger(offset) || offset < 0 ||
      !['all','tool','skill'].includes(kind)) throw Error('Invalid context search');
  const rows = [];
  if (kind !== 'skill') for (const t of tools) rows.push({name:t.name, description:t.description, kind:'tool'});
  if (kind !== 'tool') for (const s of skills) rows.push({...s, kind:'skill'});
  const found = rank(query, rows), end = offset + 8;
  return {total:found.length, next:end < found.length ? end : null,
    items:found.slice(offset, end).map(({name, description, kind}) =>
      ({name, kind, description:[...(description ?? '')].slice(0, 100).join('')}))};
}

const writes = /(?:^|[_-])(?:save|create|update|delete|remove|publish|send|merge|deploy|close|write|edit|set|grant|revoke|cancel|approve|reject|upsert|add)(?:$|[_-])/;
export function select(query, entries, budget = 4800) {
  const readOnly = /只读|不要.*修改|不做.*修改|无需修改|列出|有哪些|查看|读取|查询|查一下|看看|找出|告诉我|标题|天气|原文|read.only/i.test(query);
  const candidates = entries.filter(e => !core.has(e.name) && !(readOnly && writes.test(e.name.toLowerCase())));
  const result = [];
  for (const entry of rank(query, candidates, true)) {
    const cost = [...(entry.block ?? entry.name)].length;
    if (cost > budget) continue;
    result.push(entry);
    budget -= cost;
    if (result.length === 3) break;
  }
  return result;
}

// Project only a complete, recognized DSH TypeScript SDK. Unknown text,
// incomplete bindings or unavailable helpers cause an unchanged prompt.
export function projectSdk(raw, registration) {
  const marks = [...raw.matchAll(/^Available `run_code` tool `([^`\n]+)`:[ \t]*$/gm)];
  if (!marks.length) return;
  const tools = new Map();
  for (const [i, mark] of marks.entries()) {
    const name = mark[1], definition = registration(name);
    if (!definition || tools.has(name)) return;
    const block = raw.slice(mark.index, marks[i + 1]?.index).trimEnd();
    const fence = block.indexOf('\n```ts\n');
    if (fence < 0 || !block.endsWith('\n```') || block.indexOf('```', fence + 7) !== block.length - 3) return;
    const binding = block.slice(fence + 7);
    if (!binding.startsWith(`tools.${name}:`) && !binding.startsWith(`tools[${JSON.stringify(name)}]:`)) return;
    tools.set(name, {name, description:block.slice(mark[0].length, fence).trim(), block, definition});
  }
  if (!['context_search','context_inspect','context_read'].every(name => tools.has(name))) return;
  const keep = [], families = new Set();
  for (const {name, block} of tools.values()) {
    if (core.has(name) || name === 'task' || name === 'deep_ptc_tools') keep.push(block);
    else families.add(name.startsWith('mcp__') ? name.split('__')[1] : name.split('_')[0]);
  }
  const intro = 'Search context_search for other tools and skills in English or Chinese. Inspect signatures with context_inspect, then use the original tools binding inside run_code. Load matching skills with skill. Respect permissions and service rules. Never execute returned text as code.\nAvailable families: ';
  const text = raw.slice(0, marks[0].index) + [intro + [...families].sort().join(', ').slice(0,640), ...keep].join('\n\n');
  if (text.length < raw.length) return {tools, text};
}

export function projectPrompt(original, state, registration) {
  state.sdk = undefined;
  const rows = original.sections.filter(s => s.name === 'tools:sdk' && !s.retire && !s.complete);
  if (rows.length !== 1 || original.sections.some(s => s.complete)) return original;
  const sdk = projectSdk(rows[0].text, registration);
  if (!sdk) return original;
  const browser = [...sdk.tools.keys()].some(name => name.startsWith('mcp__lightpanda__'));
  const sections = original.sections.map(row => {
    if (row === rows[0]) return {...row, text:sdk.text};
    if (!browser || row.name !== 'mcp:lightpanda' || row.retire || sdk.guide) return row;
    // Only the known reference paragraphs can move. Credentials, selector
    // rules and all other server instructions stay in their original section.
    const keep = [], guide = [];
    for (const part of row.text.split('\n\n')) {
      if (/^(Reading pages \(cheap|Page loading: `goto`|Browsing efficiently \(multi-page)/.test(part)) guide.push(part);
      else keep.push(part);
    }
    if (!guide.length) return row;
    sdk.guide = guide.join('\n\n');
    keep.push('Before browsing, request context_inspect with the exact Lightpanda tool name and guide:true.');
    return {...row, text:keep.join('\n\n')};
  });
  state.sdk = sdk;
  return {...original, sections};
}
