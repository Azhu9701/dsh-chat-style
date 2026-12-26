// Adapted from @michengai/dsh-codex-ui 2.4.26 by MichengAI (Apache-2.0).
// Includes dsh-composer-predictions (MIT). See licenses/codex-ui/.
// Original caret geometry, SSE parser, ghost styles and renderer extracted as one chunk.
window.__ModuleLoader__.load({id:'dsh-chat-style',chunk:'client.caret.js',factory(require){
const React=require('react'),h=React.createElement;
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
//#region src/client/composer/ComposerPredictionOverlay.tsx
/**
* Browser half of composer predictions (移植自 dsh-composer-predictions 1.2.8)
* 具备经真机验证的局部坐标测量、ResizeObserver / selectionchange 监听、流式 SSE 消费器与 Tab/Alt 按键拦截
*/
/** Wait for the settled UI before asking, so a fresh turn is fully committed. */
const SETTLE_MS = 600;
/** Wait for a typing pause before asking for a continuation. */
const TYPE_PAUSE_MS = 500;
/** A continuation needs enough text to continue from. */
const CONTINUE_MIN_CHARS = 3;
/** Ignore the first characters of a streaming answer to avoid flicker. */
const STREAM_MIN_CHARS = 3;
/** Editor text insets from the resident composer styles. */
const EDITOR_INSET_TOP = 4;
const EDITOR_INSET_LEFT = 14;
const EDITOR_INSET_RIGHT = 8;
/** The editable scroll container's right margin, outside the text column. */
const EDITOR_SCROLL_MARGIN = 4;
const FALLBACK_LINE_HEIGHT = 24;
const NO_GHOST = {
  mode: "next",
  items: [],
  index: 0,
  stream: "",
  active: false
};
const NEXT_GHOST_STYLE = {
  position: "absolute",
  display: "flex",
  alignItems: "center",
  gap: "8px",
  boxSizing: "border-box",
  fontFamily: "inherit",
  fontSize: "inherit",
  lineHeight: "inherit",
  color: "var(--dsw-alias-label-caption)",
  background: "transparent",
  paddingTop: "0px",
  paddingRight: "6px",
  paddingBottom: "0px",
  paddingLeft: "2px",
  overflow: "hidden",
  whiteSpace: "nowrap",
  pointerEvents: "none",
  userSelect: "none",
  zIndex: 8
};
/** The continuation ghost hugs its text and sits where the caret is. */
const CONTINUE_GHOST_STYLE = {
  ...NEXT_GHOST_STYLE,
  gap: "6px",
  paddingTop: "0px",
  paddingRight: "4px",
  paddingBottom: "0px",
  paddingLeft: "3px",
  borderRadius: "4px",
  zIndex: 9
};
const TEXT_STYLE = {
  flex: "1 1 auto",
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  opacity: .9
};
const CONTINUE_TEXT_STYLE = {
  ...TEXT_STYLE,
  flex: "0 1 auto"
};
const KEYCAP_STYLE = {
  flex: "none",
  fontFamily: "inherit",
  fontWeight: 400,
  letterSpacing: "0",
  fontSize: "11px",
  lineHeight: "16px",
  padding: "0 6px",
  borderRadius: "4px",
  border: "1px solid var(--dsw-alias-border-l2)",
  color: "var(--dsw-alias-label-tertiary)",
  background: "transparent"
};
const BADGE_STYLE = {
  flex: "none",
  fontSize: "10px",
  lineHeight: "14px",
  color: "var(--dsw-alias-label-tertiary)",
  opacity: .8
};
/**
* Locate the composer card this overlay actually belongs to.
*
* The seat is rendered inside the resident composer card, so the anchor node
* is an ancestor-scoped key: a global `querySelector` would pick whichever
* card happens to be first in the document and paint that conversation's
* ghost over another one.
*/
function composerElementsNear(anchor) {
  if (typeof document === "undefined") return null;
  if (anchor === null || anchor === void 0 || !anchor.isConnected) return null;
  const card = anchor.closest("[data-composer-card]");
  if (card === null) return null;
  const editor = card.querySelector("[contenteditable=\"true\"]") || card.querySelector("[role=\"textbox\"]");
  return editor === null ? null : {
    card,
    editor
  };
}
const LETTER = /\p{L}/u;
/** Scripts written right to left. Only their letters are strong: digits and marks are not. */
const RTL_SCRIPT = /\p{Script=Arabic}|\p{Script=Hebrew}|\p{Script=Syriac}|\p{Script=Thaana}|\p{Script=Nko}|\p{Script=Samaritan}|\p{Script=Mandaic}|\p{Script=Adlam}|\p{Script=Hanifi_Rohingya}|\p{Script=Yezidi}|\p{Script=Imperial_Aramaic}|\p{Script=Phoenician}|\p{Script=Lydian}|\p{Script=Kharoshthi}|\p{Script=Old_South_Arabian}|\p{Script=Old_North_Arabian}|\p{Script=Manichaean}|\p{Script=Avestan}|\p{Script=Inscriptional_Parthian}|\p{Script=Inscriptional_Pahlavi}|\p{Script=Psalter_Pahlavi}|\p{Script=Old_Turkic}|\p{Script=Old_Hungarian}|\p{Script=Meroitic_Hieroglyphs}|\p{Script=Meroitic_Cursive}|\p{Script=Cypriot}|\p{Script=Mende_Kikakui}/u;
/** Strong right-to-left: a letter of an RTL script, or the right-to-left mark. */
function isRtlStrong(character) {
  return character === "‏" || LETTER.test(character) && RTL_SCRIPT.test(character);
}
/** Strong left-to-right: any other letter, or the left-to-right mark. */
function isLtrStrong(character) {
  return character === "‎" || LETTER.test(character) && !RTL_SCRIPT.test(character);
}
/** The collapsed selection inside the editor, when it is there at all. */
function readCaret(editor) {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  const selection = window.getSelection();
  if (selection === null || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (range === null || !range.collapsed) return null;
  if (!editor.contains(range.startContainer)) return null;
  const prefixRange = document.createRange();
  prefixRange.selectNodeContents(editor);
  prefixRange.setEnd(range.startContainer, range.startOffset);
  const prefix = prefixRange.toString();
  const rect = caretRect(range);
  if (rect === null) return null;
  return {
    prefix,
    left: rect.left,
    top: rect.top,
    height: rect.height
  };
}
function caretRect(range) {
  let rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    const rects = range.getClientRects();
    if (rects.length > 0) rect = rects[0];
  }
  if (rect.width === 0 && rect.height === 0 || rect.top === 0 && rect.left === 0) {
    const fallback = rectBeforeCaret(range);
    if (fallback !== null) return fallback;
  }
  if (rect.width === 0 && rect.height === 0) return null;
  return {
    left: rect.left,
    top: rect.top,
    height: rect.height
  };
}
/** Measure the character before the caret when the collapsed range is empty. */
function rectBeforeCaret(range) {
  const node = range.startContainer;
  const offset = range.startOffset;
  if (typeof Node === "undefined" || node === null || node.nodeType !== Node.TEXT_NODE || offset <= 0) return null;
  const data = typeof node.data === "string" ? node.data : "";
  const start = offset >= 2 && /[\uDC00-\uDFFF]/u.test(data[offset - 1] ?? "") && /[\uD800-\uDBFF]/u.test(data[offset - 2] ?? "") ? offset - 2 : offset - 1;
  const probe = document.createRange();
  probe.setStart(node, start);
  probe.setEnd(node, offset);
  const rect = probe.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return {
    left: isRtlStrong(data.slice(start, offset)) ? rect.left : rect.right,
    top: rect.top,
    height: rect.height
  };
}
/** Whether the caret is at the effective end of the draft. */
function caretAtEnd(editor, draft) {
  const caret = readCaret(editor);
  if (caret === null) return null;
  const draftText = collapse(draft.trimEnd());
  const prefix = collapse(caret.prefix.trimEnd());
  if (prefix === "") return null;
  return draftText === prefix ? caret : null;
}
function collapse(text) {
  return text.replace(/\s+/gu, " ").trim();
}
/**
* The host paints a command's argument hint (e.g. after `/goal `) through a
* custom property on the editor's last paragraph. A continuation drawn over it
* would collide, so predictions step aside while a hint is showing.
*/
const EMPTY_COMPOSER_HINTS = /* @__PURE__ */ new Set([
  "",
  "none",
  "\"\"",
  "''"
]);
function hasComposerHint(editor) {
  try {
    const value = window.getComputedStyle(editor).getPropertyValue("--dsh-composer-hint").trim();
    return !EMPTY_COMPOSER_HINTS.has(value);
  } catch {
    return false;
  }
}
/**
* Whether text typed at the caret flows right-to-left. The last strong
* character of the draft decides (digits and punctuation are neutral); only a
* draft without any falls back to the editor's own direction.
*/
function isRtlContext(direction, draft) {
  const characters = Array.from(draft.slice(-4e3));
  for (let index = characters.length - 1; index >= 0; index -= 1) {
    if (isRtlStrong(characters[index])) return true;
    if (isLtrStrong(characters[index])) return false;
  }
  return direction === "rtl";
}
/**
* Boxes of the draft's text that share the caret's visual line. Bidirectional
* text can put earlier words on either side of the caret.
*/
function lineTextRects(editor, caret) {
  const rects = [];
  try {
    const middle = caret.top + caret.height / 2;
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      if (node.data === "") continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      if (typeof range.getClientRects !== "function") return rects;
      for (const rect of Array.from(range.getClientRects())) {
        if (rect.width <= 0 || rect.height <= 0) continue;
        if (rect.top <= middle && middle <= rect.bottom) rects.push({
          left: rect.left,
          right: rect.right
        });
      }
    }
  } catch {}
  return rects;
}
/** A half-typed `/command` or `@reference` is not a message continuation. */
function isTriggerToken(draft) {
  return /(?:^|\s)\/[^\s]*$/u.test(draft) || /(?:^|\s)@"?[^\s]*$/u.test(draft);
}
/** 流式预览只显示候选，不显示模型复述的提示词。 */
function streamingCandidate(stream, mode) {
  if (stream.trim().length < STREAM_MIN_CHARS) return "";
  const lines = stream.split("\n");
  const cue = predictionLineIdentity(PREDICTION_CUES[mode]);
  for (const [index, raw] of lines.entries()) {
    const line = cleanLine(raw);
    if (line === "") continue;
    if (isNoPrediction(line)) return "";
    if (isPredictionPromptEcho(predictionLineIdentity(line), cue, index === lines.length - 1)) continue;
    return line.length > 240 ? line.slice(0, 240) : line;
  }
  return "";
}
function cleanLine(line) {
  return line.trimStart().replace(/^(?:[-*•]|\d+[.)])\s+/u, "").replace(/^user\s*:\s*/iu, "").replace(/^["'`\u201c\u201d]+|["'`\u201c\u201d]+$/gu, "").replace(/\s+/gu, " ").trim();
}
/**
* Join a continuation onto the draft without gluing words together.
* Avoid repeating a separator already present in the exact draft.
*/
function joinContinuation(draft, value) {
  if (draft === "" || value === "") return value;
  if (/\s$/u.test(draft)) return value.replace(/^\s+/u, "");
  if (/^\s/u.test(value)) return value;
  const last = draft.slice(-1);
  const first = value.slice(0, 1);
  if (isCjk(last) || isCjk(first)) return value;
  if (/[([{/\-—"'`]$/u.test(last)) return value;
  if (/^[,.;:!?)\]}%]/u.test(first)) return value;
  return ` ${value}`;
}
function isCjk(character) {
  return /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/u.test(character);
}
function sameBox(left, right) {
  return left !== null && left !== void 0 && left.top === right.top && left.left === right.left && left.height === right.height && left.right === right.right && left.maxWidth === right.maxWidth && left.paddingTop === right.paddingTop && left.paddingBottom === right.paddingBottom && left.paddingLeft === right.paddingLeft && left.paddingRight === right.paddingRight && left.direction === right.direction;
}
/** Parse a fully buffered SSE body, for shells that cannot stream fetch bodies. */
function parseSseText(text) {
  const events = [];
  for (const frame of text.split("\n\n")) for (const line of frame.split("\n")) {
    if (!line.startsWith("data:")) continue;
    const payload = line.slice(5).trim();
    if (payload === "") continue;
    try {
      events.push(JSON.parse(payload));
    } catch {}
  }
  return events;
}
/** Read one SSE body and hand every `data:` payload to the callback. */
async function consumeStream(body, signal, onEvent) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let terminal = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (signal.aborted) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf("\n\n");
      while (boundary >= 0) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        for (const line of frame.split("\n")) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload === "") continue;
          try {
            const event = JSON.parse(payload);
            if (event.type === "done" || event.type === "error") terminal = true;
            onEvent(event);
          } catch {}
        }
        boundary = buffer.indexOf("\n\n");
      }
    }
    return terminal;
  } finally {
    if (signal.aborted) try {
      await reader.cancel();
    } catch {}
    reader.releaseLock();
  }
}
const PREDICTION_PLACEHOLDER_HIDE_CSS = "[data-composer-card]:has([data-composer-prediction]) [data-composer-placeholder]{visibility:hidden !important;}[data-composer-card]:has([data-composer-prediction]) [contenteditable=\"true\"] p:last-child::after,[data-composer-card]:has([data-composer-prediction]) [role=\"textbox\"] p:last-child::after{content:none !important;}";
function renderPredictionGhost(options) {
  const { ghost, box, current, t, anchor } = options;
  const continuation = ghost.mode === "continue";
  const style = continuation ? CONTINUE_GHOST_STYLE : NEXT_GHOST_STYLE;
  const showKeycap = !ghost.active && (!continuation || (box.maxWidth ?? 0) >= 96);
  const showBadge = ghost.items.length > 1;
  return h(React.Fragment, null, h("style", null, PREDICTION_PLACEHOLDER_HIDE_CSS), h("span", {
    role: "status",
    "aria-live": "polite",
    "aria-atomic": "true",
    style: {
      position: "absolute",
      width: 1,
      height: 1,
      padding: 0,
      margin: -1,
      overflow: "hidden",
      clipPath: "inset(50%)",
      whiteSpace: "nowrap"
    }
  }, ghost.active ? "" : t("input.prediction.dismiss") || current), h("div", {
    style: {
      ...style,
      ...box,
      direction: box.direction === "rtl" ? "rtl" : "ltr"
    },
    "aria-hidden": "true",
    "data-composer-prediction": ghost.mode,
    title: current
  }, h("span", { style: continuation ? CONTINUE_TEXT_STYLE : TEXT_STYLE }, current), showBadge ? h("span", {
    style: BADGE_STYLE,
    title: t("input.prediction.more")
  }, `${ghost.index + 1}/${ghost.items.length}`) : null, showKeycap ? h("kbd", {
    style: KEYCAP_STYLE,
    title: t("input.prediction.tab")
  }, "Tab") : null), anchor ?? null);
}
return {SETTLE_MS,TYPE_PAUSE_MS,CONTINUE_MIN_CHARS,EDITOR_INSET_TOP,EDITOR_INSET_LEFT,EDITOR_INSET_RIGHT,EDITOR_SCROLL_MARGIN,FALLBACK_LINE_HEIGHT,NO_GHOST,composerElementsNear,caretAtEnd,hasComposerHint,isRtlContext,lineTextRects,isTriggerToken,streamingCandidate,joinContinuation,sameBox,parseSseText,consumeStream,renderPredictionGhost};
}});
