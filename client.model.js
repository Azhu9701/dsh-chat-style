// Adapted from @michengai/dsh-codex-ui 2.4.26 by MichengAI (Apache-2.0).
// Includes dsh-composer-predictions (MIT). See licenses/codex-ui/.
// Rebound the original menu to the scoped model catalog and reading panel.
window.__ModuleLoader__.load({id:'dsh-chat-style',chunk:'client.model.js',factory(require){
const React=require('react'),h=React.createElement;
const IconChevronDownOutlineMedium=({className})=>h('span',{'aria-hidden':true,className},'⌄');
//#region src/client/composer/prediction-route-state.ts
const PREDICTION_ROUTE_STORAGE_KEY = "codex-ui.composer.prediction-route";
let currentRouteChoice = (() => {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PREDICTION_ROUTE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && typeof parsed.provider === "string" && typeof parsed.model === "string" && parsed.provider && parsed.model) return {
      provider: parsed.provider.trim(),
      model: parsed.model.trim(),
      ...typeof parsed.reasoningEffort === "string" && parsed.reasoningEffort.trim() !== "" ? { reasoningEffort: parsed.reasoningEffort.trim() } : {}
    };
    return null;
  } catch {
    return null;
  }
})();
const listeners$1 = /* @__PURE__ */ new Set();
function getPredictionRoute() {
  return currentRouteChoice;
}
function setPredictionRoute(choice) {
  currentRouteChoice = choice;
  if (typeof window !== "undefined") try {
    if (choice && choice.provider && choice.model) window.localStorage.setItem(PREDICTION_ROUTE_STORAGE_KEY, JSON.stringify(choice));
    else window.localStorage.removeItem(PREDICTION_ROUTE_STORAGE_KEY);
  } catch {}
  listeners$1.forEach((fn) => {
    try {
      fn();
    } catch {}
  });
}
function subscribePredictionRoute(listener) {
  listeners$1.add(listener);
  return () => {
    listeners$1.delete(listener);
  };
}
//#endregion
//#region src/client/composer/PredictionModelPicker.tsx
let cachedProviders = null;
/**
* 智能输入预测模型选择器（单字段级联选择组件）
* 对齐官方 Chat 式单字段交互：
* - 紧凑单字段展示；
* - 默认「跟随当前会话」；
* - 下拉通过 Menu Submenu 支持推理模型档位级联点选。
*/
function PredictionModelPicker({ t, disabled = false }) {
  const ui=require('@deepseek-ai/dsh-client-ui-primitives');
  const react_jsx_runtime=require('react/jsx-runtime');
  const currentRoute = (0, React.useSyncExternalStore)(subscribePredictionRoute, getPredictionRoute, getPredictionRoute);
  const [open, setOpen] = (0, React.useState)(false);
  const [providers, setProviders] = (0, React.useState)(() => cachedProviders ?? []);
  (0, React.useEffect)(() => {
    if (!open) return;
    if (cachedProviders !== null) {
      setProviders(cachedProviders);
      return;
    }
    let cancelled = false;
    fetch('/api/dsh-chat-style/composer/models', {mode:'same-origin',redirect:'error'}).then((res) => res.ok ? res.json() : null).then((data) => {
      if (cancelled || !data?.ok || !Array.isArray(data.providers)) return;
      cachedProviders = data.providers;
      setProviders(data.providers);
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open]);
  const handleSelect = (id) => {
    setOpen(false);
    if (id === "__follow_session__") {
      setPredictionRoute(null);
      return;
    }
    if (id.startsWith("model::")) {
      const [, p, m] = id.split("::");
      if (p && m) setPredictionRoute({
        provider: p,
        model: m
      });
      return;
    }
    if (id.startsWith("effort::")) {
      const [, p, m, eff] = id.split("::");
      if (p && m) {
        if (eff === "__auto__") setPredictionRoute({
          provider: p,
          model: m
        });
        else setPredictionRoute({
          provider: p,
          model: m,
          reasoningEffort: eff
        });
      }
    }
  };
  const triggerText = (() => {
    if (!currentRoute || !currentRoute.provider || !currentRoute.model) return t("composer.modelFollowSession") || "跟随当前会话 (默认)";
    let foundModelName = currentRoute.model;
    for (const p of providers) if (p.id === currentRoute.provider) {
      const m = p.models.find((item) => item.id === currentRoute.model);
      if (m?.name) foundModelName = m.name;
      break;
    }
    if (currentRoute.reasoningEffort) return `${foundModelName} · ${currentRoute.reasoningEffort}`;
    return foundModelName;
  })();
  const selectedId = (() => {
    if (!currentRoute || !currentRoute.provider || !currentRoute.model) return "__follow_session__";
    if (currentRoute.reasoningEffort) return `effort::${currentRoute.provider}::${currentRoute.model}::${currentRoute.reasoningEffort}`;
    for (const p of providers) if (p.id === currentRoute.provider) {
      const m = p.models.find((item) => item.id === currentRoute.model);
      if (m?.reasoning?.efforts && m.reasoning.efforts.length > 0) return `effort::${currentRoute.provider}::${currentRoute.model}::__auto__`;
      break;
    }
    return `model::${currentRoute.provider}::${currentRoute.model}`;
  })();
  const items = [{
    id: "__follow_session__",
    label: t("composer.modelFollowSession") || "跟随当前会话 (默认)"
  }];
  if (providers.length > 0) {
    items.push({
      type: "separator",
      id: "sep_follow"
    });
    for (const p of providers) {
      items.push({
        type: "label",
        id: `group_${p.id}`,
        text: p.name
      });
      for (const m of p.models) {
        const efforts = m.reasoning?.efforts ?? [];
        if (efforts.length === 0) items.push({
          id: `model::${p.id}::${m.id}`,
          label: m.name || m.id
        });
        else {
          const submenuEntries = [{
            id: `effort::${p.id}::${m.id}::__auto__`,
            label: t("composer.effortAuto") || "自动最低档 (推荐)"
          }];
          for (const eff of efforts) submenuEntries.push({
            id: `effort::${p.id}::${m.id}::${eff.id}`,
            label: eff.name ? `${eff.name} (${eff.id})` : eff.id
          });
          items.push({
            id: `model_parent::${p.id}::${m.id}`,
            label: m.name || m.id,
            submenu: submenuEntries
          });
        }
      }
    }
  }
  return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
    className: "dcu-prediction-model-picker-root",
    children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("style", { children: `
        .dcu-prediction-model-picker-root {
          display: inline-flex;
          align-items: center;
          position: relative;
        }
        .dcu-prediction-model-trigger {
          display: inline-flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          min-width: 140px;
          max-width: 280px;
          height: 32px;
          padding: 0 10px;
          font-size: 13px;
          border-radius: 6px;
        }
        .dcu-prediction-model-label {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          flex: 1 1 auto;
          text-align: left;
        }
        .dcu-prediction-model-arrow {
          flex: 0 0 auto;
          transition: transform 150ms ease;
          opacity: 0.7;
        }
        .dcu-prediction-model-arrow.is-rotated {
          transform: rotate(180deg);
        }
      ` }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ui.Menu, {
      open,
      anchor: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(ui.Button, {
        variant: "outline",
        size: "sm",
        disabled,
        "aria-expanded": open,
        "aria-haspopup": "menu",
        className: `dcu-prediction-model-trigger ${open ? "is-open" : ""}`,
        onClick: () => {
          if (!disabled) setOpen((prev) => !prev);
        },
        children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
          className: "dcu-prediction-model-label",
          title: triggerText,
          children: triggerText
        }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconChevronDownOutlineMedium, {
          size: 12,
          className: `dcu-prediction-model-arrow ${open ? "is-rotated" : ""}`
        })]
      }),
      items,
      selectedId,
      onClose: () => setOpen(false),
      onSelect: handleSelect,
      portal: true,
      dense: true,
      align: "end"
    })]
  });
}
//#endregion
return {getPredictionRoute,setPredictionRoute,subscribePredictionRoute,PredictionModelPicker};
}});
