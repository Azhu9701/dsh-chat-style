# 阅读专注 · Reading Focus

![阅读专注 · 以机器人规格书为例展示中英文排版与数值强调](assets/reading-focus.png)

**长对话里，先看到结论。** 在 DeepSeek Harness 的原生会话里调整中英文排版、折叠已完成的步骤，并让新会话从第一条回复开始「讲人话」。

[中文使用指南](docs/DETAIL.md) · [English](#install) · [npm](https://www.npmjs.com/package/dsh-chat-style) · [聚身之家](https://www.aiman.world/)

## 安装与上手

1. 打开 DSH 的「插件 → 添加插件」，输入 `dsh-chat-style`，确认安装并启用。手机功能需要宿主安装 `1.4.0` 或更高版本。
2. 点底栏上下文用量旁的「阅读」。只想换字体，可以直接进「阅读风格」预览。读长文试试「书架」，读参数表试试「技术手册」。
3. 点「一键开启全部优化」可保存新会话偏好。用 `⌘K` 或 `Ctrl+K` 搜索其他对话，等待时点 ☆ 收藏项目灵感。选装页可以直接跳过。

**只装一个包就能用。** 15 套预设、21 款离线字体、按需加载上下文、会话切换和归档灵感都已内置。装过独立版会优先复用。GenUI、邻座和采了么可按需勾选，统一确认。

**使用前请留意**，一键开启包含 AI 补全。补全会将草稿、近期对话和工具摘要交给所选模型，可能消耗额度。处理敏感内容前，可在「阅读 → 功能设置 → 智能输入预测」中关闭。只调整排版无需开启补全。

**手机上使用**　用手机浏览器或 DSH App 内嵌聊天网页连接同一个宿主。点「阅读」调字号、搜索会话或进入沉浸阅读。向下拖动菜单顶部即可关闭。手机排版单独保存，同一会话的「讲人话」设置两端共用。

## 来自 AIMAN.World · 聚身之家

读到一台机械臂标称负载 `5 kg`，下一步往往是查具体型号、比对同系列产品，再回到厂商资料核对条件。**衢州聚身机器人有限公司**的 [聚身之家](https://www.aiman.world/) 持续整理机器人、企业与零部件的公开资料，保留来源和时间，方便你从一条参数追到原始证据。

[查机器人型号](https://www.aiman.world/robots) · [看产业图谱](https://www.aiman.world/graph) · [通过 API 或 MCP 接入](https://www.aiman.world/developers)

## Install

In DeepSeek Harness, open **Plugins → Add plugin**, enter `dsh-chat-style` and enable it. Mobile controls require version `1.4.0` or later on the host.

Reading Focus is an open-source project from [AIMAN.World](https://www.aiman.world/en). Explore the robotics database to trace product specifications, manufacturers and components back to their sources.

Choose from 15 styles and adjust Chinese and Latin fonts, size, line height, tracking, column width, paragraph spacing, paper tint and accent.

## Presets

Open **Read** beside the context meter. The popup floats above the button.
Click outside or press Escape to close it. Opening it never changes preferences.

**Enable all optimizations** applies your current style and text size, compacts
work details and usage, folds completed steps, and enables plain language in
this chat and future chats, Chinese project ideas and AI prediction with continuation. This can
consume model credits. The model and history scope stay as selected.

**Local plugins** includes AIMAN on-demand context for new agents, a quick
session switcher (`⌘K` or `Ctrl+K`) and archive ideas. Existing standalone
plugins take precedence. Enable all also starts installed RTK, Stack Compass
and GenUI. RTK commands only persist for the host process. The public RTK
1.3.3 package is skipped on DSH 0.4. Compatible local builds remain usable.

Select optional extensions together and confirm once, or skip the list and
keep the core features. Nearby and CaiLeMe require an explicit selection.
No rooms are opened and no rewards are claimed by Reading Focus. GenUI keeps
its own renderer, prompt and usage settings. The host checks pinned registry
packages and reports activation per plugin. No source directory is required.
Profile changes affect other chats. Script approvals and compatibility
exceptions stay in the host manager. Weave and context analytics are separate.

For individual changes, open **Reading style**, choose a preset, check the
bilingual sample and select **Apply to chat**. The initial pairing is **Bookshelf**.

| Preset | Pairing | Size / line-height | Width |
| --- | --- | --- | --- |
| Bookshelf | 霞鹜文楷 + Inter | 17px / 1.95 | 640 |
| Source Han Sans | 思源黑体 CN + Source Sans 3 | 16px / 1.9 | 700 |
| Source Han Serif | 思源宋体 CN + Source Serif 4 | 17px / 2 | 680 |
| Long read | Noto Serif SC + Source Serif 4 | 17px / 2 | 660 |
| Technical manual | Noto Sans SC + Source Sans 3 | 16px / 1.95 | 780 |
| Large print | Noto Sans SC + Atkinson Hyperlegible Next | 19px / 2 | 700 |
| Feature story | 站酷小薇 + Newsreader | 17px / 1.95 | 680 |
| Library | Noto Sans SC + Inter | 16px / 1.9 | 680 |
| Magazine | Inter + Noto Sans SC | 15px / 1.8 | 720 |
| Newspaper | Noto Serif SC + Inter | 15px / 1.85 | 700 |
| Editorial | Noto Serif SC + IBM Plex Serif | 16px / 1.9 | 680 |
| Classical | 霞鹜文楷 + Inter | 17px / 2 | 640 |
| Modern | IBM Plex Sans + Noto Sans SC | 16px / 1.8 | 720 |
| Handwriting | 马善政毛笔楷 + Inter | 17px / 1.9 | 660 |
| Vintage | 霞鹜文楷 + Inter | 16px / 1.9 | 660 |

On phones, open **Read** in a browser or the DSH App’s embedded web chat. Pick a text size, search recent chats or enter focus mode. Drag the header down to close. Tap a suggestion to insert it into your draft. Tap ↻ to cycle or × to dismiss.

Desktop Apply synchronizes the host text size. Phone typography stays local to the browser or webview. Plain language follows the conversation. Compact work details, final-reply
folding, completion collapse and compact usage are opt-in. Pausing styles
removes the plugin CSS and preserves host settings.

## Sidebar and input

Recent chats sit above the native workspace browser. Filter by title or workspace,
open the native session menu with a right click, or use the section selector to
narrow the workspace list. Section membership uses workspace IDs. When available,
the old Codex UI sections are read once from the same DSH origin. Subsequent edits
and pinned launcher preferences stay on this device. Use More for pinning.

Read → Features offers Off, Continuation only, and Prediction & continuation.
Suggestions stream at the caret after a 500 ms pause (3 characters minimum).
The combined mode also suggests a follow-up when the chat is idle and the
input is empty. Tab inserts a completed suggestion, Alt + Up/Down cycles and
Escape dismisses it. The native history and resize handles remain available.

Prediction uses the current model or the model and reasoning effort chosen in
the composer menu. It may consume credits and sends up to 10 recent messages,
6 tool summaries including arguments and output, and the last 4,000 draft
characters to that provider. Disable prediction before handling sensitive data.
Previous local-only and disabled modes keep model calls off.

The prediction engine, overlay and model picker are adapted from MichengAI's
`@michengai/dsh-codex-ui` 2.4.26 under [Apache-2.0](licenses/codex-ui/LICENSE),
including [MIT-licensed contributions](licenses/codex-ui/THIRD-PARTY-NOTICES.md).

## Free combination

Expand **Customize** to edit a preset. **My pairing** remembers the last
applied custom style on this device. Switching to a preset keeps that slot.
The font menu also includes 龙藏体, 莽行书, 站酷快乐体, Fraunces, Lora,
Spectral and EB Garamond. Missing glyphs use system fallback.

## Reading contrast and Chinese progress hints

Headings, emphasis, body copy, quotations and status labels use a contrast
scale derived from the chat background and paper tint. A readable custom text
color stays intact. The scale contracts on mid-tone backgrounds.

On Chinese clients the optional hints module temporarily simplifies chat
status labels. Its dictionary adapter targets the DSH 0.4 locale runtime and
leaves labels alone if the dictionary is unavailable. The waiting strip uses
the session title locally to rank ideas. After six seconds it can prefetch
the latest archive and up to two random older issues from Stack Compass on
the same origin. Suggestions start after ten seconds. The device remembers
up to 256 displayed projects and deprioritizes recent wording. It sends no
conversation data. Stack Compass may retrieve and translate public listings.
Without Stack Compass the host reads public bonfy/github-trending archives
anonymously from GitHub. It can also fill missing older issues by date.
Built-in ideas remain available offline. Ideas appear beside the active chat
timer, pause on hover and focus, and respect reduced motion. Star a project to
keep the idea in the reading panel across chats on this device. This saves a
local bookmark only. Closing the hints keeps saved projects available.

## Plain language

Turn on **Plain language** in **Read → Features** or run `/chat-plain on`. The next reply
gets a short style instruction to lead with the answer, explain necessary terms
and distinguish verified outcomes from assumptions. User-specified formats and
detail take priority. Use `/chat-plain off` or `/chat-plain status` to disable
or check it. This opt-in preference is independent of typography and follows
the session's recorded commands. **Plain language in new chats** separately
sets the default from the first reply. The host stores only change times to
recover the default when a chat was created. Explicit chat choices take
priority and delegated subagents are excluded. It makes no additional model calls.

When `dsh-plain-talk` already supplies an active `plain-talk` section, this
plugin yields to it. Its switch, vocabulary memory and checker remain separate.
No other plugin is required. The host and client both need the updated bundle.

## How it works

- Host settings: `ui-chat` (`transcriptView` / `foldedReplies` /
  `collapseTiming` / `performanceUsage`) and desktop-only `ui-theme.fontSize`, written
  through `ctx.remote.settings.mutate` and confirmed by a fresh
  `describe()`.
- Layout uses scoped Markdown rules for body text, headings, lists, tables
  and blockquotes. Line height is independent of the host font-size delta.
- Each WOFF2 subset is a revisioned DSH module loaded with `require.async`.
  This keeps working on linked installations where the desktop asset route
  still returns 404 after an export change. The active pair loads three faces.
  The preview shares those faces for its heading, body and bold sample. Unused faces
  are removed from `document.fonts` when their last view closes. The host may
  keep downloaded modules cached. No external font CDN or transcript scanning
  is needed. The offline package is about 36 MB. The entry script contains no
  embedded font data.
- Run `npm test` to check settings, storage migration, presets, font paths,
  content revisions, licenses and prompt behavior. For the host integration test
  run `ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" tests/plain.test.mjs` in
  the DSH desktop environment. Run `npm pack --dry-run` to inspect the bundle.

See [docs/DETAIL.md](docs/DETAIL.md) for the full mechanism.

## License

[AGPL-3.0-only](LICENSE) for the plugin. Font files carry their respective [OFL 1.1 notices](licenses/).
Adobe's unmodified CN variable WOFF2 files and respective notices come from
[Source Han Sans 2.005](https://github.com/adobe-fonts/source-han-sans/tree/a4f7cf94edfb9d7ffbdfc4841de276358bd7e0f2/Variable/WOFF2/TTF/Subset) and
[Source Han Serif 2.003](https://github.com/adobe-fonts/source-han-serif/tree/7889f11bf31170b5d092a083b357c8c8130f89e0/Variable/WOFF2/TTF/Subset).
The remaining Simplified Chinese and Latin WOFF2 subsets except Reading Kai SC are from Fontsource 6.0.0
packages named after each license file. Noto Sans SC and Noto Serif SC use
the `@fontsource-variable` weight axis. Reading Kai SC is the renamed regular
GB2312 subset of LXGW WenKai 1.530 retained from this plugin's 1.0.0 release.
