// Adapted from @michengai/dsh-codex-ui 2.4.26 by MichengAI (Apache-2.0).
// Includes dsh-composer-predictions (MIT). See licenses/codex-ui/.
// Bound to the new endpoint and a revision-checked DSH insertion action.
window.__ModuleLoader__.load({id:'dsh-chat-style',chunk:'client.overlay.js',factory(require){
const React=require('react'),h=React.createElement;
const ENDPOINT='/api/dsh-chat-style/composer/prediction/stream';
function insertCandidate(actions,draft,revision,value) {
  try {
    const span=actions.captureInsertion();
    return !!span && span.draftRev===revision && span.start===span.end && span.end===draft.length &&
      actions.insertText(value,span)===true;
  } catch {return false;}
}
function create(caret,getPredictionRoute) {
const {SETTLE_MS,TYPE_PAUSE_MS,CONTINUE_MIN_CHARS,EDITOR_INSET_TOP,EDITOR_INSET_LEFT,EDITOR_INSET_RIGHT,EDITOR_SCROLL_MARGIN,FALLBACK_LINE_HEIGHT,NO_GHOST,composerElementsNear,caretAtEnd,hasComposerHint,isRtlContext,lineTextRects,isTriggerToken,streamingCandidate,joinContinuation,sameBox,parseSseText,consumeStream,renderPredictionGhost}=caret;
function ComposerPredictionOverlay(props) {
  const { sessionId, useSession, useInput, inputActions, enabled = true, mode = "all", nextEnabled, continueEnabled, t } = props;
  const predictionsEnabled = enabled !== false;
  const allowNext = nextEnabled !== void 0 ? nextEnabled : predictionsEnabled && mode === "all";
  const allowContinue = continueEnabled !== void 0 ? continueEnabled : predictionsEnabled && (mode === "continue" || mode === "all");
  const draft = useInput ? useInput((state) => state === void 0 ? "" : state.draft || "") : "";
  const running = useSession ? useSession((state) => state?.running === true) : false;
  const [ghost, setGhost] = React.useState(NO_GHOST);
  const [box, setBox] = React.useState(null);
  const [compositionEnd, setCompositionEnd] = React.useState(0);
  const anchorRef = React.useRef(null);
  const elements = () => composerElementsNear(anchorRef.current);
  const seat=()=>anchorRef.current?.closest('[data-composer-seat]');
  const abortRef = React.useRef(null);
  const composingRef = React.useRef(false);
  const dismissedRef = React.useRef(null);
  const acceptRef = React.useRef(null);
  const cycleRef = React.useRef(null);
  const currentRef = React.useRef("");
  const nextTimer=React.useRef();
  const request = React.useCallback(async (mode, draftText) => {
    if (!sessionId || typeof sessionId !== "string" || !sessionId.trim()) return;
    if (typeof document !== "undefined" && document.hidden) return;
    if(seat()?.querySelector('[data-dcs-quiet]'))return;
    // Visibility restoration can beat the initial delay. Only one next-prompt
    // request may own the current empty draft, even before the first SSE delta.
    if(mode==='next'&&(composingRef.current||dismissedRef.current||currentRef.current||
      (abortRef.current&&!abortRef.current.signal.aborted)))return;
    if(mode==='next')clearTimeout(nextTimer.current);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setGhost({
      mode,
      items: [],
      index: 0,
      stream: "",
      active: true
    });
    const settle = (items) => {
      if (controller.signal.aborted) return;
      setGhost((previous) => {
        if (previous.mode !== mode) return previous;
        if (items.length === 0) return NO_GHOST;
        return {
          mode,
          items,
          index: 0,
          stream: "",
          active: false
        };
      });
    };
    try {
      const selectedRoute = getPredictionRoute();
      const payload = {
        sessionId,
        mode,
        draft: draftText
      };
      if (selectedRoute && selectedRoute.provider && selectedRoute.model) payload.route = selectedRoute;
      const response = await fetch(ENDPOINT, {
        method: "POST", mode:"same-origin", credentials:"same-origin", redirect:"error",
        headers: {
          "content-type": "application/json",
          accept: "text/event-stream"
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      if (!response.ok || controller.signal.aborted) {
        settle([]);
        return;
      }
      if (!(response.headers.get("content-type") || "").includes("text/event-stream")) {
        const payload = await response.json().catch(() => null);
        settle(Array.isArray(payload?.suggestions) ? payload.suggestions.filter((item) => typeof item === "string" && item !== "") : typeof payload?.suggestion === "string" && payload.suggestion !== "" ? [payload.suggestion] : []);
        return;
      }
      if (response.body === null) {
        const done = parseSseText(await response.text().catch(() => "")).find((event) => event.type === "done");
        settle(Array.isArray(done?.items) ? done.items.filter((item) => typeof item === "string" && item !== "") : []);
        return;
      }
      if (!await consumeStream(response.body, controller.signal, (event) => {
        if (controller.signal.aborted) return;
        if (event.type === "delta" && typeof event.text === "string") setGhost((previous) => previous.active && previous.mode === mode ? {
          ...previous,
          stream: previous.stream + event.text
        } : previous);
        else if (event.type === "done") {
          const items = Array.isArray(event.items) ? event.items.filter((item) => typeof item === "string" && item !== "") : [];
          settle(items);
        } else if (event.type === "error") settle([]);
      })) settle([]);
    } catch {
      if (!controller.signal.aborted) settle([]);
    } finally {if(abortRef.current===controller)abortRef.current=null;}
  }, [sessionId]);
  React.useEffect(() => {
    if (predictionsEnabled) return;
    abortRef.current?.abort();
    setGhost(NO_GHOST);
    setBox(null);
  }, [predictionsEnabled]);
  React.useEffect(() => {
    if (!allowNext && ghost.mode === "next") {
      abortRef.current?.abort();
      setGhost(NO_GHOST);
      setBox(null);
    }
  }, [allowNext, ghost.mode]);
  React.useEffect(() => {
    const onCompositionStart = (e) => {
      if(!elements()?.editor.contains(e.target))return;
      composingRef.current = true;
      abortRef.current?.abort();
      setGhost(NO_GHOST);
      setBox(null);
    };
    const onCompositionEnd = (e) => {
      if(!elements()?.editor.contains(e.target))return;
      composingRef.current = false;
      setCompositionEnd((value) => value + 1);
    };
    const owner=seat(),quiet=()=>{abortRef.current?.abort();setGhost(NO_GHOST);setBox(null);};
    owner?.addEventListener('dcs-quiet',quiet);
    document.addEventListener("compositionstart", onCompositionStart, true);
    document.addEventListener("compositionend", onCompositionEnd, true);
    return () => {
      owner?.removeEventListener('dcs-quiet',quiet);
      document.removeEventListener("compositionstart", onCompositionStart, true);
      document.removeEventListener("compositionend", onCompositionEnd, true);
    };
  }, []);
  React.useEffect(() => {
    dismissedRef.current = null;
    abortRef.current?.abort();
    setGhost(NO_GHOST);
    setBox(null);
    return () => abortRef.current?.abort();
  }, [sessionId]);
  React.useEffect(() => {
    abortRef.current?.abort();
    setGhost(NO_GHOST);
    if (dismissedRef.current !== null && dismissedRef.current.draft !== draft) dismissedRef.current = null;
  }, [draft]);
  React.useEffect(() => {
    if (!running) return;
    abortRef.current?.abort();
    setGhost(NO_GHOST);
    dismissedRef.current = null;
  }, [running]);
  React.useEffect(() => {
    if (sessionId === void 0 || sessionId === null) return void 0;
    if (!allowNext || running || draft !== "") return void 0;
    if (dismissedRef.current !== null && dismissedRef.current.draft === draft) return void 0;
    const timer = nextTimer.current = setTimeout(() => {
      if (composingRef.current) return;
      request("next", "");
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [
    sessionId,
    running,
    draft,
    request,
    allowNext,
    compositionEnd
  ]);
  React.useEffect(() => {
    if (sessionId === void 0 || sessionId === null) return void 0;
    if (!allowContinue || draft.trim() === "" || draft.length < CONTINUE_MIN_CHARS) return void 0;
    if (isTriggerToken(draft)) return void 0;
    if (dismissedRef.current !== null && dismissedRef.current.draft === draft) return void 0;
    const timer = setTimeout(() => {
      if (composingRef.current) return;
      const found = elements();
      if (found === null) return;
      if (caretAtEnd(found.editor, draft) === null) return;
      if (hasComposerHint(found.editor)) return;
      request("continue", draft.slice(-4e3));
    }, TYPE_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [
    sessionId,
    draft,
    request,
    allowContinue,
    compositionEnd
  ]);
  React.useEffect(() => {
    const onVisibility = () => {
      if (!allowNext || document.hidden) return;
      if (draft !== "" || running) return;
      if (currentRef.current !== "" || dismissedRef.current !== null) return;
      if (sessionId === void 0 || sessionId === null) return;
      request("next", "");
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [
    draft,
    running,
    sessionId,
    request,
    allowNext
  ]);
  const rawCandidate = ghost.items.length > 0 ? ghost.items[Math.min(ghost.index, ghost.items.length - 1)] ?? "" : streamingCandidate(ghost.stream, ghost.mode === "continue" ? "continue" : "next");
  const current = ghost.mode === "continue" ? joinContinuation(draft, rawCandidate) : rawCandidate;
  currentRef.current = current;
  const hasCandidate = current !== "";
  const visible = predictionsEnabled && current !== "" && box !== null && (ghost.mode === "next" ? allowNext && draft === "" && !running : allowContinue && draft.trim() !== "" && !isTriggerToken(draft));
  React.useLayoutEffect(() => {
    if (ghost.mode !== "next") return void 0;
    const measure = () => {
      const found = elements();
      if (found === null) {
        setBox((previous) => previous === null ? previous : null);
        return;
      }
      const cardRect = found.card.getBoundingClientRect();
      const editorRect = found.editor.getBoundingClientRect();
      if (editorRect.width <= 0 || editorRect.height <= 0) {
        setBox((previous) => previous === null ? previous : null);
        return;
      }
      const computed = window.getComputedStyle(found.editor);
      const lineHeight = Number.parseFloat(computed.lineHeight);
      const paddingTop = Number.parseFloat(computed.paddingTop);
      const paddingLeft = Number.parseFloat(computed.paddingLeft);
      const topInset = Number.isFinite(paddingTop) ? paddingTop : EDITOR_INSET_TOP;
      const leftInset = Number.isFinite(paddingLeft) ? paddingLeft : EDITOR_INSET_LEFT;
      const next = {
        top: Math.max(0, Math.round(editorRect.top - cardRect.top + topInset)),
        left: Math.max(0, Math.round(editorRect.left - cardRect.left + leftInset)),
        right: Math.max(EDITOR_INSET_RIGHT, Math.round(cardRect.right - editorRect.right + EDITOR_SCROLL_MARGIN)),
        height: Number.isFinite(lineHeight) && lineHeight > 0 ? Math.round(lineHeight) : FALLBACK_LINE_HEIGHT
      };
      if (computed.direction === "rtl") {
        next.paddingLeft = "6px";
        next.paddingRight = "2px";
        next.direction = "rtl";
      }
      setBox((previous) => sameBox(previous, next) ? previous : next);
    };
    measure();
    const found = elements();
    let observer;
    if (found !== null && typeof ResizeObserver === "function") {
      observer = new ResizeObserver(measure);
      observer.observe(found.card);
      observer.observe(found.editor);
    }
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [
    ghost.mode,
    draft,
    sessionId,
    running,
    hasCandidate
  ]);
  React.useLayoutEffect(() => {
    if (ghost.mode !== "continue") return void 0;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const found = elements();
      if (found === null) {
        setBox((previous) => previous === null ? previous : null);
        return;
      }
      const caret = caretAtEnd(found.editor, draft);
      if (caret === null) {
        setBox((previous) => previous === null ? previous : null);
        return;
      }
      const editorRect = found.editor.getBoundingClientRect();
      if (editorRect.width <= 0 || editorRect.height <= 0) {
        setBox((previous) => previous === null ? previous : null);
        return;
      }
      if (hasComposerHint(found.editor)) {
        setBox((previous) => previous === null ? previous : null);
        return;
      }
      const cardRect = found.card.getBoundingClientRect();
      const computed = window.getComputedStyle(found.editor);
      const lineHeight = Number.parseFloat(computed.lineHeight);
      const height = Number.isFinite(caret.height) && caret.height > 0 ? Math.round(caret.height) : Number.isFinite(lineHeight) && lineHeight > 0 ? Math.round(lineHeight) : FALLBACK_LINE_HEIGHT;
      const rtl = isRtlContext(computed.direction, draft);
      const left = Math.max(0, caret.left - cardRect.left);
      const lineRects = lineTextRects(found.editor, caret);
      let maxWidth;
      if (rtl) {
        let limit = cardRect.left;
        for (const rect of lineRects) if (rect.right <= caret.left + 1) limit = Math.max(limit, rect.right);
        maxWidth = caret.left - limit - 16;
      } else {
        let limit = cardRect.right;
        for (const rect of lineRects) if (rect.left >= caret.left - 1) limit = Math.min(limit, rect.left);
        maxWidth = limit - (cardRect.left + left) - 16;
      }
      if (maxWidth < 48 && !props.mobile) {
        setBox((previous) => previous === null ? previous : null);
        return;
      }
      const top = caret.top - cardRect.top;
      if (top < 0 || top > cardRect.height - 8) {
        setBox((previous) => previous === null ? previous : null);
        return;
      }
      const next = rtl ? {
        top: Math.round(top),
        right: Math.max(0, Math.round(cardRect.right - caret.left)),
        maxWidth: Math.round(maxWidth),
        height,
        paddingTop: "0px",
        paddingRight: "3px",
        paddingBottom: "0px",
        paddingLeft: "4px",
        direction: "rtl"
      } : {
        top: Math.round(top),
        left: Math.round(left),
        maxWidth: Math.round(maxWidth),
        height
      };
      setBox((previous) => sameBox(previous, next) ? previous : next);
    };
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(measure);
    };
    measure();
    document.addEventListener("selectionchange", schedule);
    document.addEventListener("scroll", schedule, true);
    const found = elements();
    window.addEventListener("resize", schedule);
    let observer;
    if (found !== null && typeof ResizeObserver === "function") {
      observer = new ResizeObserver(schedule);
      observer.observe(found.card);
      observer.observe(found.editor);
    }
    let mutations;
    if (found !== null && typeof MutationObserver === "function") {
      mutations = new MutationObserver(schedule);
      const filter = {
        attributes: true,
        attributeFilter: ["style", "class"]
      };
      mutations.observe(found.editor, filter);
      mutations.observe(found.card, filter);
    }
    return () => {
      if (frame !== 0) cancelAnimationFrame(frame);
      document.removeEventListener("selectionchange", schedule);
      document.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
      mutations?.disconnect();
    };
  }, [
    ghost.mode,
    draft,
    sessionId,
    running,
    hasCandidate,props.mobile
  ]);
  const accept = () => {
    const value = currentRef.current;
    if (value === "" || ghost.active || !insertCandidate(inputActions,draft,props.draftRev,value)) return false;
    const expected = ghost.mode === "continue" ? draft + value : value;
    dismissedRef.current = { draft: expected };
    abortRef.current?.abort();
    setGhost(NO_GHOST);
    setBox(null);
    try {
      const found = elements();
      if (found !== null && !found.card.contains(document.activeElement)) found.editor.focus();
    } catch {}
    return true;
  };
  acceptRef.current = accept;
  const cycle = (delta) => {
    setGhost((previous) => {
      if (previous.items.length <= 1) return previous;
      const index = (previous.index + delta + previous.items.length) % previous.items.length;
      return {
        ...previous,
        index
      };
    });
  };
  cycleRef.current = cycle;
  React.useEffect(() => {
    if (!visible) return void 0;
    const onKeyDown = (event) => {
      if (event.defaultPrevented || composingRef.current || event.repeat && event.key === "Tab") return;
      if (event.isComposing === true || event.keyCode === 229) return;
      const found = elements();
      if (found === null) return;
      const target = typeof Node !== "undefined" && event.target instanceof Node ? event.target : null;
      const inEditor = found.editor.contains(document.activeElement);
      if (!(found.card.contains(document.activeElement) || target !== null && found.card.contains(target))) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        dismissedRef.current = { draft };
        abortRef.current?.abort();
        setGhost(NO_GHOST);
        setBox(null);
        return;
      }
      if (event.altKey && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        if (ghost.items.length <= 1) return;
        event.preventDefault();
        event.stopPropagation();
        cycleRef.current?.(event.key === "ArrowDown" ? 1 : -1);
        return;
      }
      if (event.key !== "Tab" || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
      if (!inEditor || ghost.active) return;
      if (ghost.mode === "continue" && caretAtEnd(found.editor, draft) === null) return;
      if (ghost.mode === "continue" && hasComposerHint(found.editor)) {
        abortRef.current?.abort();
        setGhost(NO_GHOST);
        setBox(null);
        return;
      }
      if (!acceptRef.current?.()) return;
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [
    visible,
    draft,
    ghost.items.length,
    ghost.active,
    ghost.mode
  ]);
  const anchor = h("span", {
    ref: anchorRef,
    "data-composer-prediction-anchor": "",
    "aria-hidden": "true",
    style: { display: "none" }
  });
  if (!visible || box === null) return anchor;
  if(props.mobile){
    const found=elements(),target=found?.card.closest('[data-composer-seat]')?.querySelector('.dcs-touch-slot');
    if(!target||!found||found.card.dataset.composerSession!==sessionId)return anchor;
    const insert=()=>{
      if(composingRef.current||found.editor.hasAttribute('data-composer-composing')||props.menu?.getSnapshot().open)return;
      if(ghost.mode==='continue'&&(!caretAtEnd(found.editor,draft)||hasComposerHint(found.editor)))return;
      if(window.getSelection()?.isCollapsed===false)return;
      accept();
    };
    const dismiss=()=>{dismissedRef.current={draft};abortRef.current?.abort();setGhost(NO_GHOST);setBox(null);};
    const bar=h('div',{className:'dcs-candidates',role:'group','aria-label':t('ai'),
      onPointerDown:e=>{if(e.isPrimary&&e.button===0)e.preventDefault();}},
      h('button',{type:'button',disabled:ghost.active,onClick:insert},h('span',null,current),!ghost.active&&h('small',null,t('accept'))),
      ghost.items.length>1&&h('button',{type:'button','aria-label':t('cycle'),onClick:()=>cycle(1)},'↻'),
      h('button',{type:'button','aria-label':t('dismiss'),onClick:dismiss},'×'));
    return h(React.Fragment,null,anchor,require('react-dom').createPortal(bar,target));
  }
  return renderPredictionGhost({
    ghost,
    box,
    current,
    t,
    anchor
  });
}
return ComposerPredictionOverlay;
}
return {create,insertCandidate};
}});
