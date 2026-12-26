// Adapted from @michengai/dsh-codex-ui 2.4.26 by MichengAI (Apache-2.0).
// Includes dsh-composer-predictions (MIT). See licenses/codex-ui/.
// Extracted prompt and normalization functions, exported for the DSH host.
//#region src/composer-prediction-format.ts
const PREDICTION_CUES = {
	next: "Predict the user's next message.",
	continue: "Write only the continuation text."
};
const PREDICTION_LABELS = {
	conversation: "Conversation tail (oldest first):",
	tools: "Recent tool activity (oldest first):",
	draft: "Draft text ending at the caret:"
};
const NO_PREDICTION = "NONE";
function isNoPrediction(text) {
	return text.trim().toUpperCase() === NO_PREDICTION;
}
function predictionLineIdentity(text) {
	return text.replace(/[.:!?]+$/u, "").trim().toLocaleLowerCase();
}
const LABEL_IDENTITIES = Object.values(PREDICTION_LABELS).map(predictionLineIdentity);
const NO_PREDICTION_IDENTITY = predictionLineIdentity(NO_PREDICTION);
/** 只对未结束的末行暂缓显示可能还在输出中的控制文本。 */
function isPredictionPromptEcho(identity, cueIdentity, partial = false) {
	if (identity === "") return true;
	const matches = (marker) => identity === marker || identity.startsWith(marker) && /[ .:!?]/u.test(identity.charAt(marker.length)) || partial && marker.startsWith(identity);
	return cueIdentity !== "" && matches(cueIdentity) || LABEL_IDENTITIES.some(matches) || partial && NO_PREDICTION_IDENTITY.startsWith(identity);
}
//#endregion
/** 最短允许按复述过滤的助手回复长度；"Done" 等短答仍可能是合理的用户下一句。 */
const ECHO_MIN_CHARS = 40;
const NEXT_SYSTEM_PROMPT = [
	"You are the follow-up suggestion engine inside a coding agent chat UI.",
	"You receive the tail of a conversation between a USER and an AI coding agent,",
	"plus a short list of the tools the agent ran recently.",
	"Predict the next messages the USER is most likely to send.",
	"Rules:",
	"- Write as the user would type, in the language of the conversation.",
	"- Return up to {max} candidates, most likely first, one per line.",
	"- No numbering, bullets, quotes, markdown, or explanation.",
	"- At most 20 words per candidate; be concrete and specific, naming the file,",
	"  command, or next step when the conversation makes one obvious.",
	"- If the assistant asked the user a question, answer it.",
	"- Never repeat these instructions, the labels above, or the conversation text verbatim.",
	`- If no meaningful follow-up exists, reply with exactly: ${NO_PREDICTION}`
].join("\n");
const CONTINUE_SYSTEM_PROMPT = [
	"You complete the message a USER is drafting in a coding agent chat UI.",
	"You receive the tail of the conversation, recent tool activity, and the exact",
	"draft text that ends at the caret.",
	"Write what should come next, as the user would type it.",
	"Rules:",
	"- Return up to {max} alternative continuations, most likely first, one per line.",
	"- Write in the language of the conversation and of the draft; never switch to another language.",
	"- Continue from the end of the draft; never repeat text the draft already contains.",
	"- Start with a space only when the draft needs one before the next word.",
	"- No numbering, bullets, quotes, markdown, or explanation.",
	"- At most 25 words per continuation; finish the thought rather than restating it.",
	"- Never repeat these instructions, the labels above, or the draft itself.",
	`- If the draft is already complete, reply with exactly: ${NO_PREDICTION}`
].join("\n");
function extractToolResultText(block) {
	if (block === null || typeof block !== "object") return "";
	if (Array.isArray(block.content)) {
		const text = block.content.map((item) => {
			if (!item || typeof item !== "object") return "";
			if (typeof item.text === "string") return item.text;
			if (typeof item.result === "string") return item.result;
			return "";
		}).filter((t) => t !== "").join("\n").trim();
		if (text !== "") return text;
	}
	if (typeof block.content === "string" && block.content !== "") return block.content.trim();
	if (typeof block.result === "string" && block.result !== "") return block.result.trim();
	if (typeof block.text === "string" && block.text !== "") return block.text.trim();
	return "";
}
/** Serialized-length ceiling of one prompt message; also the clip applied in `buildPrompt`. */
const MAX_MESSAGE_CHARS = 1500;
/** Room kept free for the optional question titles of a question-card reply. */
const REPLY_TITLE_RESERVE = 120;
/** Question titles are only added while the whole reply stays within this size. */
const REPLY_TITLE_LIMIT = 1450;
/** Bound on the labels read per answer; far more than can ever fit the budget. */
const MAX_REPLY_LABELS = 512;
/**
* A user-role message is human-authored only when it carries no source, a plain
* `user` source, or an answered question-card reply. Internal injections
* (runtime-context, skill-catalog, agent-instructions, time-context,
* compact-checkpoint, user-approval, action-cards, ...) stay out of the prompt.
*/
function isHumanUserMessage(message) {
	if (message.role !== "user") return false;
	const source = message.source;
	if (source === void 0 || source === null) return true;
	if (source.kind === "user") return true;
	return source.kind === "user-question-reply" && (source.outcome === void 0 || source.outcome === "answered");
}
/**
* Render a human message for the prompt. A question-card reply serializes
* `questions` before `answers`, so a long question would push the user's actual
* choice out of the clip budget; emit the answers first, keep short question
* titles only if they fit, and stay valid JSON within the message limit.
* Anything unparseable or unexpected falls back to the raw text.
*/
function formatHumanMessageText(message, text) {
	try {
		if (message?.source?.kind !== "user-question-reply") return text;
		const parsed = JSON.parse(text);
		if (parsed === null || typeof parsed !== "object" || parsed.kind !== "answer_to_pending_question" || !Array.isArray(parsed.answers)) return text;
		const entries = [];
		for (const answer of parsed.answers) {
			if (answer === null || typeof answer !== "object" || Array.isArray(answer)) continue;
			const entry = { id: replyPrimitiveText(answer.id, 60) };
			if (Array.isArray(answer.selected)) {
				const selected = [];
				for (const label of answer.selected) {
					if (selected.length >= MAX_REPLY_LABELS) break;
					const value = replyPrimitiveText(label, 200);
					if (value !== "") selected.push(value);
				}
				entry.selected = selected;
			}
			if (typeof answer.custom === "string") entry.custom = clipEscaped(answer.custom, 300);
			entries.push(entry);
		}
		if (entries.length === 0 && parsed.answers.length > 0) return text;
		const wrapper = JSON.stringify({
			kind: parsed.kind,
			answers: []
		}).length;
		const kept = Math.min(entries.length, Math.floor((MAX_MESSAGE_CHARS - wrapper - REPLY_TITLE_RESERVE + 1) / 65));
		if (entries.length > kept) entries.length = Math.max(1, kept);
		const lengths = entries.map((entry) => JSON.stringify(entry).length);
		let room = MAX_MESSAGE_CHARS - wrapper - REPLY_TITLE_RESERVE - (entries.length - 1);
		let left = entries.length;
		const caps = [];
		for (const index of lengths.map((_, position) => position).sort((x, y) => lengths[x] - lengths[y] || x - y)) {
			const cap = Math.min(lengths[index], Math.max(0, Math.floor(room / left)));
			caps[index] = cap;
			room -= cap;
			left -= 1;
		}
		const out = {
			kind: parsed.kind,
			answers: entries.map((entry, index) => fitReplyEntry(entry, caps[index]))
		};
		if (Array.isArray(parsed.questions)) {
			const titles = [];
			for (const question of parsed.questions) {
				if (question === null || typeof question !== "object" || typeof question.question !== "string") continue;
				titles.push({
					id: clipEscaped(replyPrimitiveText(question.id, 60), 24),
					question: clipEscaped(question.question, 80)
				});
				out.questions = titles;
				if (JSON.stringify(out).length > REPLY_TITLE_LIMIT) {
					titles.pop();
					if (titles.length === 0) delete out.questions;
					break;
				}
			}
		}
		const result = JSON.stringify(out);
		return result.length <= MAX_MESSAGE_CHARS ? result : text;
	} catch {
		return text;
	}
}
/** Only strings and primitive scalars are readable; objects are never coerced. */
function replyPrimitiveText(value, maximum) {
	if (typeof value === "string") return clipEscaped(value, maximum);
	if (typeof value === "number" || typeof value === "boolean") return clipEscaped(String(value), maximum);
	return "";
}
/** Characters one code point takes once JSON-escaped (lone surrogates become \uXXXX). */
function escapedCost(char) {
	if (char === "\"" || char === "\\") return 2;
	const code = char.codePointAt(0);
	if (code === 8 || code === 9 || code === 10 || code === 12 || code === 13) return 2;
	if (code < 32 || code >= 55296 && code <= 57343) return 6;
	return char.length;
}
function escapedLength(value) {
	let total = 0;
	for (const char of value) total += escapedCost(char);
	return total;
}
/**
* Cut a string to a JSON-escaped length in one pass, marking the cut with an
* ellipsis. Stops reading as soon as the limit is exceeded.
*/
function clipEscaped(value, maximum) {
	if (maximum <= 0) return "";
	const room = maximum - 1;
	let used = 0;
	let index = 0;
	let cut = -1;
	for (const char of value) {
		const cost = escapedCost(char);
		if (cut < 0 && used + cost > room) cut = index;
		used += cost;
		if (used > maximum) return `${value.slice(0, cut)}…`;
		index += char.length;
	}
	return value;
}
/**
* Trim one answer to a serialized length in a single pass: a long id yields
* first, selected labels keep the longest prefix that fits, and custom text is
* only dropped when labels already carry the answer. A custom-only answer is
* never emptied.
*/
function fitReplyEntry(entry, cap) {
	if (JSON.stringify(entry).length <= cap) return entry;
	const hasSelected = entry.selected !== void 0;
	const labels = entry.selected ?? [];
	const id = clipEscaped(entry.id, Math.min(24, Math.max(4, Math.floor(cap * .25))));
	const shell = (withCustom) => JSON.stringify({
		id,
		...hasSelected ? { selected: [] } : {},
		...withCustom ? { custom: "" } : {}
	}).length;
	let keepCustom = entry.custom !== void 0;
	let room = cap - shell(keepCustom);
	let reserve = 0;
	if (keepCustom && labels.length > 0) {
		const need = escapedLength(entry.custom);
		reserve = Math.min(need, Math.floor(Math.max(0, room) * .4));
		if (need > 0 && reserve < Math.min(need, 8)) {
			keepCustom = false;
			reserve = 0;
			room = cap - shell(false);
		}
	}
	const fitted = { id };
	let used = 0;
	if (hasSelected) {
		const selected = [];
		const labelRoom = room - reserve;
		for (const label of labels) {
			const cost = escapedLength(label) + 2 + (selected.length > 0 ? 1 : 0);
			if (used + cost <= labelRoom) {
				selected.push(label);
				used += cost;
				continue;
			}
			if (selected.length === 0 && labelRoom > 2) {
				const clipped = clipEscaped(label, labelRoom - 2);
				selected.push(clipped);
				used += escapedLength(clipped) + 2;
			}
			break;
		}
		fitted.selected = selected;
	}
	if (keepCustom) {
		const customRoom = room - used;
		if (labels.length === 0) fitted.custom = clipEscaped(entry.custom, Math.max(1, customRoom));
		else if (customRoom >= 1) fitted.custom = clipEscaped(entry.custom, customRoom);
	}
	return fitted;
}
/**
* Render the conversation tail, recent tool activity, and (in continuation
* mode) the draft as one bounded prompt.
* @returns `null` when `next` mode has no completed assistant reply to follow.
*/
function buildPromptContext(session, options, mode, draft) {
	const picked = [];
	const notes = [];
	const callsById = /* @__PURE__ */ new Map();
	for (const message of session.deriveMessages()) {
		if (message === null || typeof message !== "object") continue;
		const blocks = Array.isArray(message.content) ? message.content : [];
		if (message.role === "assistant" || isHumanUserMessage(message)) {
			const text = plainText(blocks);
			if (text !== "") picked.push({
				role: message.role,
				text: clip(formatHumanMessageText(message, text), MAX_MESSAGE_CHARS)
			});
			if (message.role === "assistant" && options.maxToolNotes > 0) for (const block of blocks) {
				if (block === null || typeof block !== "object" || block.type !== "tool-call") continue;
				const note = {
					name: typeof block.name === "string" ? block.name : "tool",
					input: clip(typeof block.arguments === "string" ? block.arguments : "", 400),
					result: "",
					failed: false
				};
				notes.push(note);
				if (typeof block.id === "string" && block.id !== "") callsById.set(block.id, note);
			}
			if (options.maxToolNotes > 0) for (const block of blocks) {
				if (block === null || typeof block !== "object" || block.type !== "tool-result") continue;
				const callId = typeof block.toolCallId === "string" ? block.toolCallId : typeof block.id === "string" ? block.id : "";
				const resText = clip(extractToolResultText(block), 500);
				const note = callId !== "" ? callsById.get(callId) : void 0;
				if (note !== void 0) {
					note.result = resText;
					note.failed = block.isError === true;
				} else notes.push({
					name: "tool",
					input: "",
					result: resText,
					failed: block.isError === true
				});
			}
			continue;
		}
		if ((message.role === "tool" || message.source?.kind === "tool") && options.maxToolNotes > 0) {
			let text = "";
			for (const block of blocks) if (block !== null && typeof block === "object" && block.type === "tool-result") {
				const callId = typeof block.toolCallId === "string" ? block.toolCallId : "";
				const resText = clip(extractToolResultText(block), 500);
				const note = callId !== "" ? callsById.get(callId) : void 0;
				if (note !== void 0) {
					note.result = resText;
					note.failed = block.isError === true;
				} else notes.push({
					name: "tool",
					input: "",
					result: resText,
					failed: block.isError === true
				});
				text = resText;
			}
			if (text === "") {
				text = clip(plainText(blocks) || extractToolResultText(message), 500);
				const callId = typeof message.toolCallId === "string" ? message.toolCallId : "";
				const note = callId !== "" ? callsById.get(callId) : void 0;
				if (note !== void 0) {
					note.result = text;
					note.failed = message.isError === true;
				} else notes.push({
					name: "tool",
					input: "",
					result: text,
					failed: message.isError === true
				});
			}
		}
	}
	if (mode === "next" && (picked.length === 0 || picked.at(-1)?.role !== "assistant")) return null;
	const tail = picked.slice(-options.maxMessages);
	const kept = [];
	let budget = options.maxChars;
	for (let index = tail.length - 1; index >= 0; index -= 1) {
		const message = tail[index];
		if (message.text.length > budget) {
			if (budget > 200) kept.unshift({
				role: message.role,
				text: `…${message.text.slice(-budget)}`
			});
			break;
		}
		budget -= message.text.length;
		kept.unshift(message);
	}
	const lines = [PREDICTION_LABELS.conversation, JSON.stringify(kept)];
	const recent = options.maxToolNotes > 0 ? notes.slice(-options.maxToolNotes) : [];
	if (recent.length > 0) {
		lines.push("", PREDICTION_LABELS.tools);
		for (const note of recent) {
			const status = note.failed ? "failed" : "ok";
			const result = note.result === "" ? "" : ` result=${JSON.stringify(clip(note.result, 320))}`;
			lines.push(`- ${note.name}(${clip(note.input, 320)}) -> ${status}${result}`);
		}
	}
	if (mode === "continue") lines.push("", PREDICTION_LABELS.draft, JSON.stringify(draft), "", PREDICTION_CUES.continue);
	else lines.push("", PREDICTION_CUES.next);
	const lastAssistant = picked.filter((message) => message.role === "assistant").at(-1)?.text ?? "";
	return {
		prompt: lines.join("\n"),
		lastAssistant
	};
}
function plainText(blocks) {
	return blocks.filter((block) => block !== null && typeof block === "object" && block.type === "text" && typeof block.text === "string").map((block) => block.text).join("\n").trim();
}
function clip(text, maximum) {
	return text.length > maximum ? `${text.slice(0, maximum)}…` : text;
}
/** 清洗、去重并限制模型返回的候选。 */
function normalizeCandidates(text, maximum, draft, cue = "", partialLastLine = false, lastAssistant = "") {
	const items = [];
	const seen = /* @__PURE__ */ new Set();
	const prefix = draft === "" ? "" : draft.trimEnd();
	const prefixLower = prefix.toLocaleLowerCase();
	const cueIdentity = predictionLineIdentity(cue);
	const echo = lastAssistant.replace(/\s+/gu, " ").trim();
	const echoIdentity = echo.length >= ECHO_MIN_CHARS ? predictionLineIdentity(echo) : "";
	const lines = text.split("\n");
	for (const [index, raw] of lines.entries()) {
		const hadLeadingSpace = /^\s/u.test(raw);
		const line = raw.replace(/^(?:[-*•]|\d+[.)])\s+/u, "").replace(/^user\s*:\s*/iu, "").trim();
		if (line === "") continue;
		let body = line.replace(/^["'`\u201c\u201d]+|["'`\u201c\u201d]+$/gu, "").replace(/\s+/gu, " ");
		if (isNoPrediction(body)) break;
		const partial = partialLastLine && index === lines.length - 1;
		const originalIdentity = predictionLineIdentity(body);
		if (isPredictionPromptEcho(originalIdentity, cueIdentity, partial)) continue;
		if (prefixLower !== "" && body.toLocaleLowerCase().startsWith(prefixLower)) body = body.slice(prefix.length).replace(/^\s+/u, " ");
		else if (draft !== "" && hadLeadingSpace && !/^\s/u.test(body)) body = ` ${body}`;
		body = draft === "" ? body.trim() : body.replace(/\s+$/u, "");
		if (body.trim() === "") continue;
		body = boundSuggestion(body);
		if (body === "") continue;
		const identity = predictionLineIdentity(body);
		if (identity !== originalIdentity && isPredictionPromptEcho(identity, cueIdentity, partial)) continue;
		if (echoIdentity !== "" && (identity === echoIdentity || originalIdentity === echoIdentity)) continue;
		if (seen.has(identity)) continue;
		seen.add(identity);
		items.push(body);
		if (items.length >= maximum) break;
	}
	return items;
}
function boundSuggestion(line) {
	if (line.length <= 240) return line;
	const cut = line.slice(0, 240);
	const space = cut.lastIndexOf(" ");
	return space > 120 ? cut.slice(0, space) : cut;
}
export { NEXT_SYSTEM_PROMPT, CONTINUE_SYSTEM_PROMPT, PREDICTION_CUES, buildPromptContext, normalizeCandidates };
