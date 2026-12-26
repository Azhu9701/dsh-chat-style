// Adapted from @michengai/dsh-codex-ui 2.4.26 by MichengAI (Apache-2.0).
// Includes dsh-composer-predictions (MIT). See licenses/codex-ui/.
// Transport uses DSH's authenticated peer instead of manually re-authenticating cookies.
import { NEXT_SYSTEM_PROMPT, CONTINUE_SYSTEM_PROMPT, PREDICTION_CUES, buildPromptContext, normalizeCandidates } from './prediction-context.js';
const describeError = () => 'prediction-failed';
/** One request carries a session id, a mode, and a bounded draft. */
const MAX_BODY_BYTES = 65536;
const DEFAULTS = {
	maxOutputTokens: 1024,
	timeoutMs: 2e4,
	maxMessages: 10,
	maxChars: 8e3,
	maxSuggestions: 3,
	maxToolNotes: 6
};
const REASONING_EFFORTS = /* @__PURE__ */ new Set([
	"off",
	"low",
	"high",
	"max"
]);
function resolveOptions(config) {
	const source = config !== null && typeof config === "object" ? config : {};
	const option = (key, minimum, maximum) => {
		const value = source[key];
		return Number.isInteger(value) && value >= minimum && value <= maximum ? value : DEFAULTS[key];
	};
	const provider = textOption(source.provider, 200);
	const model = textOption(source.model, 200);
	return {
		maxOutputTokens: option("maxOutputTokens", 16, 4096),
		timeoutMs: option("timeoutMs", 1e3, 12e4),
		maxMessages: option("maxMessages", 2, 40),
		maxChars: option("maxChars", 500, 4e4),
		maxSuggestions: option("maxSuggestions", 1, 5),
		maxToolNotes: option("maxToolNotes", 0, 20),
		provider: provider !== "" && model !== "" ? provider : "",
		model: provider !== "" && model !== "" ? model : "",
		reasoningEffort: typeof source.reasoningEffort === "string" && REASONING_EFFORTS.has(source.reasoningEffort) ? source.reasoningEffort : ""
	};
}
function textOption(value, maximum) {
	return typeof value === "string" && value.length <= maximum ? value.trim() : "";
}
async function serveJson(ctx, options, cache, inflight, request, response) {
	try {
		const plan = await planRequest(ctx, request, response);
		if (plan === null) return;
		if (plan.error !== void 0) {
			respond(response, plan.status, {
				suggestion: null,
				suggestions: [],
				reason: plan.error
			});
			return;
		}
		const disconnect = watchDisconnect(response);
		try {
			const result = await runPrediction(ctx, options, cache, inflight, plan, [disconnect.signal]);
			if (disconnect.signal.aborted) return;
			respond(response, 200, {
				suggestion: result.items[0] ?? null,
				suggestions: result.items,
				candidates: result.items,
				reason: result.reason,
				cached: result.cached === true
			});
		} catch (error) {
			if (disconnect.signal.aborted) return;
			respond(response, 200, {
				suggestion: null,
				suggestions: [],
				reason: describeError(error)
			});
		}
	} catch (error) {
		const reason = describeError(error);
		ctx.logger?.warn?.("[Reading] 预测处理异常：%s", reason);
		respond(response, 200, {
			suggestion: null,
			suggestions: [],
			reason
		});
	}
}
async function serveStream(ctx, options, cache, inflight, request, response) {
	try {
		const plan = await planRequest(ctx, request, response);
		if (plan === null) return;
		if (plan.error !== void 0) {
			respond(response, plan.status, {
				suggestion: null,
				suggestions: [],
				reason: plan.error
			});
			return;
		}
		const disconnect = watchDisconnect(response);
		openStream(response);
		try {
			sendEvent(response, {
				type: "meta",
				mode: plan.mode
			});
			const result = await runPrediction(ctx, options, cache, inflight, plan, [disconnect.signal], (text) => {
				if (!disconnect.signal.aborted) sendEvent(response, {
					type: "delta",
					text
				});
			});
			if (disconnect.signal.aborted) return;
			if (result.reason !== void 0 && result.items.length === 0) sendEvent(response, {
				type: "error",
				reason: result.reason
			});
			else sendEvent(response, {
				type: "done",
				items: result.items,
				cached: result.cached === true
			});
		} catch (error) {
			if (disconnect.signal.aborted) return;
			sendEvent(response, {
				type: "error",
				reason: describeError(error)
			});
		} finally {
			closeStream(response);
		}
	} catch (error) {
		const reason = describeError(error);
		ctx.logger?.warn?.("[Reading] 预测流处理异常：%s", reason);
		if (response.headersSent === true) closeStream(response);
		else respond(response, 200, {
			suggestion: null,
			suggestions: [],
			reason
		});
	}
}
async function planRequest(ctx, request, response) {
	if (request.method !== "POST") {
		respond(response, 405, {
			suggestion: null,
			suggestions: [],
			reason: "method-not-allowed"
		});
		return null;
	}
	if (request.headers["content-type"]?.split(";", 1)[0].trim().toLowerCase() !== "application/json") return {
		status: 415,
		error: "unsupported-media-type"
	};
	let body;
	try {
		body = await readJsonBody(request);
	} catch {
		return {
			status: 400,
			error: "invalid-body"
		};
	}
	if (body === null || typeof body !== "object" || Array.isArray(body)) return {
		status: 400,
		error: "invalid-body"
	};
	if (body.mode !== void 0 && body.mode !== "next" && body.mode !== "continue") return {
		status: 400,
		error: "invalid-mode"
	};
	const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
	if (sessionId === "") return {
		status: 400,
		error: "missing-session"
	};
	const sessions = ctx.sessions;
	if (!sessions || typeof sessions.get !== "function") {
		ctx.logger?.warn?.("[Reading] 预测请求跳过：未找到有效的 sessions 服务。");
		return {
			status: 200,
			error: "no-sessions-service"
		};
	}
	const session = sessions.get(sessionId);
	if (session == null) return {
		status: 200,
		error: "session-not-live"
	};
	const mode = body?.mode === "continue" ? "continue" : "next";
	const draft = mode === "continue" && typeof body?.draft === "string" ? body.draft.slice(-4e3) : "";
	if (mode === "continue" && draft.trim() === "") return {
		status: 200,
		error: "no-draft"
	};
	if (response.destroyed) return null;
	if (mode === 'continue' && /(?:password|passphrase|secret|api[_ -]?key|token|密码|密钥|验证码)\s*[:=：]|\b(?:sk-|ghp_|github_pat_|bearer\s+)/i.test(draft)) return {status:400,error:'sensitive-draft'};
	const seq = Number(session.seq);
	let clientRoute;
	if (body?.route && typeof body.route === "object") {
		const p = typeof body.route.provider === "string" ? body.route.provider.trim() : "";
		const m = typeof body.route.model === "string" ? body.route.model.trim() : "";
		if (p !== "" && m !== "") clientRoute = {
			provider: p,
			model: m,
			...typeof body.route.reasoningEffort === "string" && body.route.reasoningEffort.trim() !== "" ? { reasoningEffort: body.route.reasoningEffort.trim() } : {}
		};
	}
	return {
		sessionId,
		session,
		mode,
		draft,
		seq,
		key: JSON.stringify([
			sessionId,
			seq,
			mode,
			draft,
			clientRoute?.provider,
			clientRoute?.model,
			clientRoute?.reasoningEffort
		]),
		clientRoute
	};
}
/**
* Run one prediction, serving from or filling the bounded result cache.
* @returns `{ items, reason }`.
*/
async function runPrediction(ctx, options, cache, inflight, plan, signals, onDelta) {
	const remembered = cache.get(plan.key);
	if (remembered !== void 0) return {
		items: remembered.items,
		reason: void 0,
		cached: true
	};
	const controller = new AbortController();
	inflight.add(controller);
	try {
		const result = await predict(ctx, options, plan.session, plan.sessionId, plan.mode, plan.draft, joinSignals([controller.signal, ...signals]), onDelta, plan.clientRoute);
		if (result.items.length > 0 && !controller.signal.aborted && !signals.some((signal) => signal.aborted)) remember(cache, plan.key, { items: result.items });
		return result;
	} finally {
		inflight.delete(controller);
	}
}
/**
* Run one auxiliary model call over the transcript tail and tool activity.
* @returns `{ items }` on success or `{ items: [], reason }` when none is usable.
*/
async function predict(ctx, options, session, sessionId, mode, draft, signal, onDelta, clientRoute) {
	const built = buildPromptContext(session, options, mode, draft);
	if (built === null) return {
		items: [],
		reason: "no-conversation"
	};
	const route = resolveRoute(ctx, session, options, clientRoute);
	if (route === void 0) return {
		items: [],
		reason: "no-route"
	};
	const system = (mode === "continue" ? CONTINUE_SYSTEM_PROMPT : NEXT_SYSTEM_PROMPT).replace("{max}", String(options.maxSuggestions));
	const deadline = timedSignal(signal, options.timeoutMs);
	let text = "";
	let finish;
	try {
		deadline.signal.throwIfAborted();
		const llm = ctx.llm;
		if (!llm || typeof llm.prepareCall !== "function") return {
			items: [],
			reason: "no-llm"
		};
		let targetEffort = void 0;
		if (typeof llm.resolveModelInfo === "function") {
			const cacheKey = `${route.provider}:${route.model}`;
			let effortIds = modelEffortsCache.get(cacheKey);
			if (effortIds === void 0) try {
				const efforts = (await llm.resolveModelInfo(route.provider, route.model, deadline.signal))?.reasoning?.efforts;
				effortIds = Array.isArray(efforts) ? efforts.map((e) => e?.id).filter(Boolean) : [];
				remember(modelEffortsCache, cacheKey, effortIds);
			} catch {
				effortIds = [];
			}
			if (effortIds && effortIds.length > 0) {
				const requested = clientRoute?.reasoningEffort || options.reasoningEffort || "off";
				if (effortIds.includes(requested)) targetEffort = requested;
				else if (effortIds.includes("off")) targetEffort = "off";
				else if (effortIds.includes("low")) targetEffort = "low";
				else targetEffort = effortIds[0];
			}
		}
		const baseConfig = {
			provider: route.provider,
			model: route.model,
			maxTokens: options.maxOutputTokens
		};
		const callConfig = { ...baseConfig };
		if (targetEffort !== void 0) callConfig.reasoningEffort = targetEffort;
		let call;
		try {
			call = await llm.prepareCall(callConfig, deadline.signal);
		} catch (error) {
			const msg = String(error?.message || error?.code || "");
			if (targetEffort !== void 0 && (error?.code === "UNSUPPORTED_REASONING_EFFORT" || msg.includes("does not support reasoning effort"))) call = await llm.prepareCall(baseConfig, deadline.signal);
			else throw error;
		}
		const messages = [{
			role: "user",
			content: [{
				type: "text",
				text: built.prompt
			}]
		}];
		for await (const chunk of call.stream({
			...call.config,
			messages,
			system,
			sessionId,
			purpose: "composer-prediction",
			signal: deadline.signal
		})) {
			deadline.signal.throwIfAborted();
			if (chunk.type === "text-delta") {
				text += chunk.text;
				onDelta?.(chunk.text);
			} else if (chunk.type === "finish") finish = chunk.reason;
		}
		deadline.signal.throwIfAborted();
	} finally {
		deadline.dispose();
	}
	const failure = finishFailure(finish);
	if (failure !== void 0) return {
		items: [],
		reason: failure
	};
	const cue = PREDICTION_CUES[mode === "continue" ? "continue" : "next"];
	const candidateDraft = mode === "continue" ? draft : "";
	const truncated = finish.kind === "max-tokens";
	const lastBreak = truncated ? text.lastIndexOf("\n") : -1;
	if (lastBreak >= 0) {
		const complete = normalizeCandidates(text.slice(0, lastBreak + 1), options.maxSuggestions, candidateDraft, cue, false, built.lastAssistant);
		if (complete.length > 0) return { items: complete };
	}
	const items = normalizeCandidates(text, options.maxSuggestions, candidateDraft, cue, truncated, built.lastAssistant);
	return items.length === 0 ? {
		items: [],
		reason: "empty"
	} : { items };
}
/**
* The llm service ends a failed or cancelled stream with a `finish` chunk whose
* reason carries the normalized failure; only a missing terminal chunk is
* genuinely "unfinished".
*/
function finishFailure(finish) {
	if (finish === void 0) return "unfinished";
	if (finish.kind === "stop" || finish.kind === "max-tokens") return void 0;
	return typeof finish.kind === "string" ? finish.kind : "unfinished";
}
const modelEffortsCache = /* @__PURE__ */ new Map();
function remember(cache, key, entry) {
	cache.delete(key);
	cache.set(key, entry);
	if (cache.size <= 200) return;
	const oldest = cache.keys().next();
	if (!oldest.done) cache.delete(oldest.value);
}
/** Prefer explicit client route first, then fixed host options route, then session route, then default model. */
function resolveRoute(ctx, session, options, clientRoute) {
	if (clientRoute && clientRoute.provider && clientRoute.model) return {
		provider: clientRoute.provider,
		model: clientRoute.model,
		...clientRoute.reasoningEffort ? { reasoningEffort: clientRoute.reasoningEffort } : {}
	};
	if (options.provider !== "" && options.model !== "") return {
		provider: options.provider,
		model: options.model
	};
	const route = session.requestHeader()?.config;
	if (typeof route?.provider === "string" && typeof route.model === "string") return route;
	const fallback = ctx.get("agentDefaultModel")?.currentSelection();
	if (typeof fallback?.provider === "string" && typeof fallback.model === "string") return fallback;
}
async function readJsonBody(request) {
	if (typeof request.on === "function") return new Promise((resolve, reject) => {
		const chunks = [];
		let size = 0;
		let settled = false;
		const fail = (error) => {
			if (settled) return;
			settled = true;
			request.resume?.();
			reject(error);
		};
		request.on("data", (chunk) => {
			if (settled) return;
			size += chunk.length;
			if (size > MAX_BODY_BYTES) {
				fail(/* @__PURE__ */ new Error("body-too-large"));
				return;
			}
			chunks.push(chunk);
		});
		request.on("end", () => {
			if (settled) return;
			settled = true;
			try {
				resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
			} catch (error) {
				reject(error);
			}
		});
		request.on("error", fail);
		request.on("aborted", () => fail(/* @__PURE__ */ new Error("request-aborted")));
		request.on("close", () => fail(/* @__PURE__ */ new Error("request-closed")));
	});
	if (request[Symbol.asyncIterator] !== void 0) {
		const chunks = [];
		let size = 0;
		for await (const chunk of request) {
			const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
			size += buf.length;
			if (size > MAX_BODY_BYTES) throw new Error("body-too-large");
			chunks.push(buf);
		}
		return JSON.parse(Buffer.concat(chunks).toString("utf8"));
	}
	throw new Error("unsupported-request-stream");
}
function openStream(response) {
	response.writeHead(200, {
		"content-type": "text/event-stream; charset=utf-8",
		"cache-control": "no-store, no-transform",
		"x-accel-buffering": "no"
	});
	response.flushHeaders?.();
}
function sendEvent(response, event) {
	if (response.writableEnded || response.destroyed) return;
	response.write(`data: ${JSON.stringify(event)}\n\n`);
}
function closeStream(response) {
	if (response.writableEnded || response.destroyed) return;
	response.end();
}
function watchDisconnect(response) {
	const controller = new AbortController();
	response.on("close", () => {
		if (!response.writableEnded) controller.abort();
	});
	return controller;
}
function respond(response, status, payload) {
	if (response.writableEnded || response.headersSent === true) return;
	response.writeHead(status, {
		"content-type": "application/json; charset=utf-8",
		"cache-control": "no-store"
	});
	response.end(JSON.stringify(payload));
}
function joinSignals(signals) {
	if (typeof AbortSignal.any === "function") return AbortSignal.any(signals);
	const controller = new AbortController();
	for (const signal of signals) {
		if (signal.aborted) {
			controller.abort();
			break;
		}
		signal.addEventListener("abort", () => controller.abort(), { once: true });
	}
	return controller.signal;
}
function timedSignal(signal, timeoutMs) {
	const controller = new AbortController();
	const abort = () => controller.abort();
	if (signal.aborted) controller.abort();
	else signal.addEventListener("abort", abort, { once: true });
	const timer = setTimeout(abort, timeoutMs);
	return {
		signal: controller.signal,
		dispose() {
			clearTimeout(timer);
			signal.removeEventListener("abort", abort);
		}
	};
}
export { resolveOptions, serveJson, serveStream, predict };
