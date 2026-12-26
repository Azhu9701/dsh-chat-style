import {core, projectPrompt, search} from './reading-context-catalog.js';
import {Archive, prepareStep, releaseHints} from './reading-context-budget.js';

const spec = {
  name:'chat_style_context', version:1, tables:{},
  global:{initial:false, schema:{parse(value) {
    if (typeof value !== 'boolean') throw TypeError('Expected a context preference');
    return value;
  }}},
};

function sameOrigin(req, server) {
  const {'sec-fetch-site':site, origin, host} = req.headers;
  if (site !== undefined && site !== 'same-origin') return false;
  if (origin === undefined) {
    if (req.method === 'GET' || site === 'same-origin') return true;
    // Desktop validates dsh-app://app before forwarding to this listener with
    // its private authentication. It removes Origin and Sec-Fetch-Site.
    return Number.isInteger(server.port) && host === `127.0.0.1:${server.port}` &&
      ['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket?.remoteAddress);
  }
  const protocol = server.protocol ?? (req.socket?.encrypted ? 'https:' : 'http:');
  try {
    return !!host && new URL(origin).origin === origin && origin === new URL(`${protocol}//${host}`).origin;
  } catch { return false; }
}

function registerRoute(server, preference, external) {
  let tail = Promise.resolve();
  const status = () => ({enabled:preference.get() === true, external:external()});
  async function update(value) {
    if (external()) return status();
    if (preference.get() !== value) await preference.set(value);
    if (preference.get() !== value) throw Error('Context preference not saved');
    return status();
  }
  return server.register({kind:'exact', path:'/api/dsh-chat-style/context', auth:'required',
    async handler(req,res,peer) {
      function reply(code, data = {}) {
        if (res.destroyed || res.writableEnded) return;
        res.writeHead(code, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'});
        res.end(JSON.stringify(data));
      }
      if (peer?.principal?.kind !== 'owner') return reply(403);
      if (req.method !== 'GET' && req.method !== 'POST') return reply(405);
      if (!sameOrigin(req,server)) return reply(403);
      try {
        if (req.method === 'GET') return reply(200, status());
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) return reply(415);
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 128) return reply(413);
        }
        let value;
        try { value = JSON.parse(body); } catch { return reply(400); }
        if (typeof value?.enabled !== 'boolean' || Object.keys(value).length !== 1) return reply(400);
        const write = tail.then(() => update(value.enabled));
        tail = write.catch(() => {});
        reply(200, await write);
      } catch { reply(503); }
    },
  });
}

const str = {type:'string'}, offset = {type:'integer'};
const limit = 6;
function definitions(run) {
  function tool(name, description, properties, required) {
    return {name, description, host:'independent',
      parameters:{type:'object', properties, required, additionalProperties:false},
      output:{schema:str, render:(_,text) => [{type:'text',text}]},
      async execute(args,{agent}) {
        const result = run(agent,name,args);
        return typeof result === 'string' ? result : JSON.stringify(result);
      },
    };
  }
  return [
    tool('context_search','Search authorized tools or indexed skills. An empty query lists one page. In native mode use context_activate to load tools.',
      {query:str, kind:{type:'string', enum:['all','tool','skill']}, offset}, ['query']),
    tool('context_activate','Load exact tool names from context_search for the next step until this turn ends. Does not invoke them.',
      {names:{type:'array',items:str}}, ['names']),
    tool('context_inspect','Read the original SDK signature or Lightpanda guide without invoking the tool.',
      {name:str,guide:{type:'boolean'}}, ['name']),
    tool('context_read','Read a page of an archived signature or recall in this live agent.', {ref:str, offset}, ['ref']),
  ];
}

function installRuntime(ctx, preference) {
  const agents = new Map();
  // A hot takeover drops the registry immediately. Keep only the IDs of
  // any notices still awaiting their normal turn boundary.
  const notices = new WeakMap();
  const helpers = definitions(run);
  const native = helpers.filter(t => t.name === 'context_search' || t.name === 'context_activate');
  const ptc = helpers.filter(t => t.name !== 'context_activate');
  let changing = false, disposed = false;
  const registration = agent => name => ctx.tools.getRegistration(name, agent);
  function external() {
    // This include intentionally never owns an unscoped name. The standalone
    // plugin may register at any time, even after these Agents already exist.
    try { return helpers.some(t => !!ctx.tools.getRegistration(t.name)); }
    catch { return true; } // A conflicting registration is unsafe to shadow.
  }
  function offered(agent) {
    const state = agents.get(agent);
    return state?.exposed ? (state.native ? native : ptc) : [];
  }
  function release(state) {
    const remove = state.remove;
    state.remove = undefined;
    state.denied.clear();
    remove?.();
  }
  function forget(agent) {
    const state = agents.get(agent);
    if (!state) return;
    agents.delete(agent);
    release(state);
  }
  function refresh(agent, state) {
    // Drop only our own restriction, then take the current root's authorized
    // view. Never construct an allow-list or re-register any original tool.
    release(state);
    state.exposed = false;
    state.catalog.clear();
    const entries = ctx.tools.getAll(agent);
    if (!entries.length || helpers.some(t => registration(agent)(t.name))) return;
    const isNative = !entries.some(t => t.name === 'run_code');
    if (!isNative && entries.length !== 1) return;
    if (state.native !== isNative) {
      state.sdk = undefined;
      state.activated.clear();
    }
    state.native = isNative;
    state.exposed = true;
    const visible = ctx.tools.getAll(agent);
    if (!offered(agent).every(t => registration(agent)(t.name) === t &&
        (!isNative || visible.some(entry => entry.name === t.name)))) {
      state.exposed = false;
      return;
    }
    if (!isNative) return;
    for (const tool of visible) state.catalog.set(tool.name, {name:tool.name, description:tool.description});
    for (const name of state.activated) if (!state.catalog.has(name)) state.activated.delete(name);
    const deny = [...state.catalog.keys()].filter(name => !core.has(name) && !state.activated.has(name));
    if (deny.length) {
      state.remove = agent.ctx.tools.restrict({deny});
      // Agent-local contributions are exempt from inherited restrictions.
      const stillVisible = new Set(ctx.tools.getAll(agent).map(t => t.name));
      state.denied = new Set(deny.filter(name => !stillVisible.has(name)));
    }
  }
  function sync(only) {
    if (changing || disposed || !agents.size) return;
    changing = true; // restrict() and its disposer both emit tools/change.
    try {
      if (external()) {
        for (const agent of agents.keys()) forget(agent);
        return;
      }
      for (const [agent,state] of agents) {
        if (only && agent !== only) continue;
        try { refresh(agent, state); }
        catch {
          state.exposed = false;
          release(state);
        }
      }
    } finally { changing = false; }
  }
  function activate(agent,state,names) {
    if (!Array.isArray(names) || names.some(n => typeof n !== 'string')) throw Error('Invalid tool names');
    const activated = [], alreadyActive = [], unknown = [];
    for (const name of new Set(names)) {
      if (!state.catalog.has(name)) unknown.push(name);
      else if (!state.denied.has(name)) alreadyActive.push(name);
      else if (state.activated.size < limit) {
        state.activated.add(name);
        activated.push(name);
      }
    }
    if (activated.length) sync(agent);
    return {activated:activated.filter(name => state.catalog.has(name) && !state.denied.has(name)),
      alreadyActive, unknown, limit, note:'Loaded tools are callable from the next step.'};
  }
  function run(agent,name,args) {
    const state = agents.get(agent), get = registration(agent);
    if (!state?.exposed || external() || !offered(agent).some(t => t.name === name && get(name) === t)) {
      throw Error('Context optimization inactive');
    }
    if (state.native) {
      if (name === 'context_activate') return activate(agent,state,args.names);
      return search(args, state.catalog.values(), []);
    }
    if (name === 'context_read') return state.archive.read(args, get);
    const tools = state.sdk?.tools ?? new Map();
    if (name === 'context_search') {
      return search(args, [...tools.values()].filter(t => get(t.name) === t.definition), get('skill') ? state.skills : []);
    }
    const entry = tools.get(args.name);
    if (!entry || get(args.name) !== entry.definition) throw Error('Tool unavailable');
    if (args.guide && args.name.startsWith('mcp__lightpanda__') && state.sdk.guide) return state.sdk.guide;
    return state.archive.summarize(entry.block, entry);
  }

  ctx.on('tools/change', () => sync(), {prepend:true});
  ctx.tools.include({
    get:(name,agent) => offered(agent).find(t => t.name === name),
    getAll:agent => offered(agent),
  });
  ctx.on('agent/created', ({agent}) => {
    if (disposed || agents.has(agent) || preference.get() !== true || external()) return;
    const pending = new Set();
    notices.set(agent,pending);
    agents.set(agent, {archive:new Archive(), skills:[], pending, activated:new Set(),
      catalog:new Map(), denied:new Set(), exposed:false});
    sync(agent);
  });
  ctx.on('agent/disposed', ({agent}) => forget(agent));
  ctx.on('system-prompt/assemble', async (_,scope,next) => {
    const result = await next(), agent = scope.agent ?? scope.toolStep?.agent ?? scope.scope;
    const state = agents.get(agent);
    if (!state?.exposed || state.native || external()) return result;
    try { return projectPrompt(result, state, registration(agent)); }
    catch { state.sdk = undefined; return result; }
  });
  ctx.on('agent/pre-step', async ({agent},next) => {
    const decision = await next(), state = agents.get(agent);
    if (!state?.exposed || external()) return decision;
    try { return prepareStep(agent, state, decision, registration(agent)); }
    catch { return decision; }
  }, {prepend:true});
  ctx.on('agent/turn-stopping', ({agent}) => {
    const state = agents.get(agent);
    if (state?.activated.size) {
      state.activated.clear();
      sync(agent);
    }
    const pending = notices.get(agent);
    if (!pending?.size) return;
    try { releaseHints(agent.session, pending); }
    catch { pending.clear(); }
  });
  ctx.effect(() => () => {
    disposed = true;
    for (const agent of agents.keys()) forget(agent);
  });
  return external;
}

export function installContext(ctx) {
  ctx.inject(['storageDomain','tools','agents','systemPrompt'], async scope => {
    let domain;
    try { domain = await scope.storageDomain.open(spec); }
    catch {
      scope.logger?.warn?.('[Reading] Token 优化设置不可用，保留原始上下文。');
      return;
    }
    scope.effect(() => () => domain.close());
    const external = installRuntime(scope, domain.global);
    scope.inject(['webServer'], web => {
      web.effect(() => registerRoute(web.webServer, domain.global, external));
    });
  });
}
