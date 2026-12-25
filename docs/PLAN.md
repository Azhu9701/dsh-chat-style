# 阅读专注插件功能规划（v0.3）

## 1. 现状诊断（2026-12-25 实测反馈 + 宿主源码核对）

| 控制 | 现象 | 根因（已核对宿主源码） | 结论 |
|---|---|---|---|
| 过程缩进 | 不生效 | 样式写在 `[data-turn-process] > *`（子元素是内联 span）；宿主过程行是单个 `<button data-turn-process>`（TurnProcessNodeView.tsx），缩进应作用在按钮自身的 `padding-left` | 选择器打错层级 |
| 过程行高 / 间距 | 不生效 | 同上；宿主按钮 `height: calc(33px + delta)`、`padding: 0 0 8px`，行高与间距应作用在按钮自身 | 选择器打错层级 |
| 最大宽度 | 不生效 | 宿主 `ConversationRoot.module.css` 在类选择器上定义 `--dsh-chat-content-width`，我的 `:root` 规则优先级更低被盖住；宿主另有自己的宽度偏好键 `dsh.conversation.contentWidth`（ConversationWidthControls） | 优先级不够 / 机制选错 |
| 正文字号 | 不生效（待证） | 写入链路 `remote.settings.mutate('ui-theme', …)` 形状与宿主 ConfigForm 一致，但面板里没有任何读回校验：写了没写成功、写了没应用，看不出来 | 缺读回验证，无法区分「没写成功」与「写了没应用」 |
| 面板样式 | 仅在展开时存在 | `<style>` 渲染在面板组件内，面板收起即卸载，样式随之消失；即使滑块调了，收起后也不保留 | 样式生命周期绑定错了对象 |

## 2. 功能设计（按「能验证」分层）

### A. 宿主设置类（写回真实设置，带读回校验）
- 过程视图：紧凑 / 标准 / 详细 / 冗长（`ui-chat.transcriptView`）
- 折叠后保留：仅最终答复 / 全部答复（`ui-chat.foldedReplies`，冗长模式隐藏）
- 折叠时机：完成后 / 下一条输入前（`ui-chat.collapseTiming`）
- 用量细节：紧凑 / 详细（`ui-chat.performanceUsage`）
- 正文字号：10–22px（`ui-theme.fontSize`）
- 预设：安静阅读 / 标准 / 详细（一键写多个字段）
- **读回校验**：每次写入后重新 `describe`，确认字段值与期望一致才显示「已保存」；不一致显示「未确认」并保留旧值。

### B. 排版类（作用域样式，常驻独立于面板开关）
- 最大宽度：`:root { --dsh-chat-content-width: Xpx !important }`（用 `!important` 压过宿主类规则）；同时写宿主偏好键 `dsh.conversation.contentWidth`，让拖拽手柄与面板一致。
- 过程缩进：`[data-turn-process] { padding-left: Xpx }`（作用在按钮自身）
- 过程行高：`[data-turn-process] { line-height: X }`
- 过程间距：`[data-turn-process] { margin-bottom: Xpx }`
- 样式由独立的常驻组件渲染（面板开关不影响），偏好保存在本机。

### C. 交互形态（保持）
- 平时只显示「阅」字小按钮；点击弹出面板；展开状态记住。
- 单插槽 `conversation.input.dock`（避免双份渲染）。

## 3. 验收标准（每项必须可见变化）
1. 过程缩进滑块拖动 → 过程行整体左移/右移，收起面板后仍保留。
2. 最大宽度滑块拖动 → 会话正文栏宽随之变化，收起面板后仍保留。
3. 字号 +/− → 会话正文明显变大/变小，且面板显示「已保存」（读回通过）。
4. 过程视图切「紧凑」→ 过程行折叠，只剩最终答复。
5. 刷新会话 → 展开状态与排版偏好都恢复。

## 4. 待确认（两个取舍）
1. 过程行高是否只作用于过程行，还是也要作用于正文段落？（正文行高由宿主 `calc(24px + delta)` 驱动，强行覆盖会破坏字号联动；默认只作用于过程行。）
2. 最大宽度用 `!important` 覆盖宿主变量，还是只写宿主偏好键 `dsh.conversation.contentWidth`？（后者更「原生」，但宿主在容器 resize 时才重读，改动可能要等下次 resize 才生效；默认两者都写。）