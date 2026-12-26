# dsh-chat-style

Reading styles for [DeepSeek Harness](https://github.com/deepseek-ai) native sessions.
Preview 13 reading styles and adjust the Chinese and Latin fonts, size,
line height, tracking, column width, paragraph spacing, paper tint and accent.

![Reading panel in DSH, showing the Bookshelf pairing and four new styles](assets/reading-panel.png)

## Install

From the DSH plugin market, or from npm:

```bash
npm install dsh-chat-style
```

## Presets

Open **Read** above the composer. Choose a style, check the bilingual sample,
then select **Apply to chat**. The initial pairing is **Bookshelf**. Opening
the panel alone never changes host preferences.

| Preset | Pairing | Size / line-height | Width |
| --- | --- | --- | --- |
| Bookshelf | 霞鹜文楷 + Inter | 17px / 1.85 | 640 |
| Long read | Noto Serif SC + Source Serif 4 | 17px / 1.9 | 660 |
| Technical manual | Noto Sans SC + Source Sans 3 | 16px / 1.75 | 780 |
| Large print | Noto Sans SC + Atkinson Hyperlegible Next | 19px / 1.9 | 700 |
| Feature story | 站酷小薇 + Newsreader | 17px / 1.85 | 680 |
| Library | Noto Sans SC + Inter | 16px / 1.8 | 680 |
| Magazine | Inter + Noto Sans SC | 15px / 1.7 | 720 |
| Newspaper | Noto Serif SC + Inter | 15px / 1.75 | 700 |
| Editorial | Noto Serif SC + IBM Plex Serif | 16px / 1.8 | 680 |
| Classical | 霞鹜文楷 + Inter | 17px / 1.9 | 640 |
| Modern | IBM Plex Sans + Noto Sans SC | 16px / 1.7 | 720 |
| Handwriting | 马善政毛笔楷 + Inter | 17px / 1.8 | 660 |
| Vintage | 霞鹜文楷 + Inter | 16px / 1.8 | 660 |

Apply synchronizes the host text size. Compact work details, final-reply
folding, completion collapse and compact usage are opt-in. Pausing styles
removes the plugin CSS and preserves host settings.

## Free combination

Expand **Customize** to edit a preset. **My pairing** remembers the last
applied custom style on this device. Switching to a preset keeps that slot.
The font menu also includes 龙藏体, 莽行书, 站酷快乐体, Fraunces, Lora,
Spectral and EB Garamond. Missing glyphs use system fallback.

## Plain language

Turn on **Plain language** in **Read** or run `/chat-plain on`. The next reply
gets a short style instruction to lead with the answer, explain necessary terms
and distinguish verified outcomes from assumptions. User-specified formats and
detail take priority. Use `/chat-plain off` or `/chat-plain status` to disable
or check it. This opt-in preference is independent of typography and follows
the session's recorded commands. It makes no additional model calls.

When `dsh-plain-talk` already supplies an active `plain-talk` section, this
plugin yields to it. Its switch, vocabulary memory and checker remain separate.
No other plugin is required. The host and client both need the updated bundle.

## How it works

- Host settings: `ui-chat` (`transcriptView` / `foldedReplies` /
  `collapseTiming` / `performanceUsage`) and `ui-theme.fontSize`, written
  through `ctx.remote.settings.mutate` and confirmed by a fresh
  `describe()`.
- Layout uses scoped Markdown rules for body text, headings, lists, tables
  and blockquotes. Line height is independent of the host font-size delta.
- Each WOFF2 subset is a revisioned DSH module loaded with `require.async`.
  This keeps working on linked installations where the desktop asset route
  still returns 404 after an export change. The active pair loads three faces.
  A preview shares those faces and only needs regular weights. Unused faces
  are removed from `document.fonts` when their last view closes. The host may
  keep downloaded modules cached. No external font CDN or transcript scanning
  is needed. The offline package is about 15 MB. The entry script contains no
  embedded font data.
- Run `npm test` to check settings, storage migration, presets, font paths,
  content revisions, licenses and prompt behavior. For the host integration test
  run `ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" tests/plain.test.mjs` in
  the DSH desktop environment. Run `npm pack --dry-run` to inspect the bundle.

See [docs/DETAIL.md](docs/DETAIL.md) for the full mechanism.

## License

AGPL-3.0-only for the plugin. Font files carry their respective [OFL 1.1 notices](licenses/).
The Chinese Simplified and Latin WOFF2 subsets are from Fontsource 6.0.0
packages named after each license file. Reading Kai SC is the renamed regular
GB2312 subset of LXGW WenKai 1.530 retained from this plugin's 1.0.0 release.
