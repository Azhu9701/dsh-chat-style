# 阅读专注

输入区上方平时只显示一个「阅」字小按钮；点击后弹出预设面板，
展开状态记住，下次打开会话时保持上次的样子。

## 预设（打开就有舒服的体验，不用调）

首次打开会话时自动应用「书架」（只应用一次，不覆盖之后的手动选择）。
面板里九张卡片一键切换，每张卡片带本预设字体的实时预览字样，
写入宿主真实设置并读回校验：

- **书架**：霞鹜文楷 + Inter，17px / 1.85，宽度 640
- **图书馆**：Noto Sans SC + Inter，16px / 1.8，宽度 680
- **杂志**：Inter + Noto Sans SC，15px / 1.7，宽度 720
- **报纸**：Noto Serif SC + Inter，15px / 1.75，宽度 700
- **编辑部**：Noto Serif SC + IBM Plex Serif，16px / 1.8，宽度 680
- **古典**：霞鹜文楷 + Inter，17px / 1.9，宽度 640
- **现代极简**：IBM Plex Sans + Noto Sans SC，16px / 1.7，宽度 720
- **手写**：马善政毛笔楷 + Inter，17px / 1.8，宽度 660
- **复古纸张**：霞鹜文楷 + Inter，16px / 1.8，宽度 660

九套都走过程紧凑、只保留最终答复、完成后折叠、用量紧凑。

## 自由组合（预设只是起步）

面板下半部「自由组合」：中文主字体（霞鹜文楷 / Noto Sans SC / Noto Serif SC /
马善政毛笔楷 / 龙藏体 / 莽行书 / 站酷快乐体）与拉丁主字体（Inter / IBM Plex Sans /
IBM Plex Serif / Source Sans 3 / Newsreader / Fraunces / Lora / Spectral /
EB Garamond）独立选择；字号、行距、字距、列宽、强调色独立步进。
强调色落到引用块左 border。组合存为 `custom` 预设，写入与读回校验同预设。

## 机制

- 宿主设置：`ui-chat`（transcriptView / foldedReplies / collapseTiming /
  performanceUsage）与 `ui-theme.fontSize`，写入后重新 describe 读回确认。
- 排版：常驻作用域样式（面板开关不影响），`--dsh-chat-content-width`
  带 `!important` 压过宿主类规则并同步宿主偏好键；过程行作用在
  `[data-turn-process]` 按钮自身；行高走宿主 `--dsh-content-font-delta` 轴。
  正文字体走 `[data-chat-flow] :where(p,h1,…,figcaption)` 的 `!important`
  规则：宿主 MarkdownText 用 `font:` 简写从 `--dsw-font-family` token 写死
  字体族（0.9.0 前只作用在 `[data-chat-flow]` 上，被简写挡住，正文不变）。
- 字体：宿主无字体家族设置，预设带中西文配对字体栈（霞鹜文楷 / Noto Sans SC /
  Noto Serif SC / IBM Plex Serif / IBM Plex Sans / 马善政毛笔楷 + Inter）。
  霞鹜文楷（GB2312 子集，OFL）以 base64 内嵌 client.js，离线可用；
  其余字体以 jsDelivr @font-face 加载，失败退回系统字体栈。

## 边界

不改写宿主消息行，不依赖任何业务插件；样式由常驻组件渲染，卸载即清。