const COMMAND = 'chat-plain';
const SECTION = 'chat-style:plain';
const GUIDE = `表达偏好（讲人话）
按用户指定的语言、格式和详略回答。向不熟悉项目历史的读者解释，开头直接给答案，说明实际影响和是否需要用户动手。
优先用日常用语。首次出现的必要术语用一句话解释。准确保留命令、代码、数字、单位和原文引语。
做事时讲清实际改变和验证依据。分清已完成、未验证、推测和阻碍，证据冲突时指出冲突及影响。避免只列内部编号、文件或步骤。
需要选择时给出建议和关键取舍。简单问题简短回答，复杂问题按需要展开。不要复述这段偏好或添加固定汇报模板。`;

// The host calls parse for restored checkpoints and outgoing projected values.
const flag = { parse(value) {
  if (typeof value !== 'boolean') throw TypeError('Expected a plain language preference');
  return value;
} };
function action(raw) {
  switch (raw?.trim().toLowerCase()) {
    case 'on': case '开': return true;
    case 'off': case '关': return false;
    default: return undefined;
  }
}

// Only the built-in command lifecycle is persisted. Pending commands do not
// change the preference until the matching successful completion is committed.
const preference = {
  key: 'chatStylePlain', stateVersion: 1,
  stateSchema: { parse(value) {
    const enabled = flag.parse(value?.enabled);
    if (!Array.isArray(value.pending)) throw TypeError('Invalid pending commands');
    return { enabled, pending: value.pending.map(({ id, target }) => {
      if (typeof id !== 'string') throw TypeError('Invalid command id');
      return { id, target: flag.parse(target) };
    }) };
  } },
  init: () => ({ enabled:false, pending:[] }),
  apply(state, event) {
    if (event.type === 'command/run' && event.data.name === COMMAND) {
      const target = action(event.data.args);
      if (target === undefined) return state;
      return { ...state, pending:[...state.pending.slice(-15), { id:event.data.commandId, target }] };
    }
    if (event.type !== 'command/done' || !state.pending.length) return state;
    const entry = state.pending.find(p => p.id === event.data.commandId);
    if (!entry) return state;
    return { enabled:event.data.kind === 'success' ? entry.target : state.enabled,
      pending:state.pending.filter(p => p !== entry) };
  },
  wire: { viewSchema:flag, view:state => state.enabled, summary:false },
};

export function apply(ctx) {
  // Reading styles remain available in clients without a command-capable host.
  ctx.inject(['commands','sessionProjections','systemPrompt'], async scope => {
    const prefs = await scope.sessionProjections.register(preference);
    scope.commands.register({
      name:COMMAND, description:'讲人话 · 切换本会话的直白表达偏好', input:{ hint:'on | off | status' },
      handler({ rawInput, agent }) {
        const arg = rawInput.trim().toLowerCase();
        if (arg === '' || arg === 'status') {
          return { kind:'success', text:prefs.stateOf(agent.session).enabled ? '本会话已开启讲人话。' : '本会话未开启讲人话。' };
        }
        const target = action(arg);
        if (target === undefined) return { kind:'error', text:'用法 /chat-plain on | off | status' };
        return { kind:'success', text:target ? '已开启讲人话，下次回复生效。' : '已关闭阅读专注的讲人话提示。' };
      },
    });
    scope.systemPrompt.section({
      name:SECTION, order:57, interpolate:false,
      text:({session}) => session && prefs.stateOf(session).enabled ? GUIDE : '',
    });
    // Cooperate with dsh-plain-talk regardless of plugin registration order.
    // Keep an empty own section so DSH can withdraw an earlier admission.
    scope.on('system-prompt/assemble', async (_assembly, _context, next) => {
      const result = await next();
      if (!result.sections.some(s => s.name === 'plain-talk' && !s.retire && s.text.trim())) return result;
      return { ...result, sections:result.sections.map(s =>
        s.name === SECTION && !s.retire && s.text === GUIDE ? { ...s, text:'' } : s) };
    });
  });
}
