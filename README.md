# dsh-chat-style

Reading styles for [DeepSeek Harness](https://github.com/deepseek-ai) native sessions.
Nine editorial presets plus free font pairing, line height, tracking, column
width and accent — written to the host's own user settings, verified by
read-back.

![Nine reading presets](assets/presets.jpg)

## Install

From the DSH plugin market, or from npm:

```bash
npm install dsh-chat-style
```

## Presets

First open applies **Bookshelf** once. The panel above the input area holds
nine cards; each writes the host settings and confirms by reading them back:

| Preset | Pairing | Size / line-height | Width |
| --- | --- | --- | --- |
| Bookshelf | 霞鹜文楷 + Inter | 17px / 1.85 | 640 |
| Library | Noto Sans SC + Inter | 16px / 1.8 | 680 |
| Magazine | Inter + Noto Sans SC | 15px / 1.7 | 720 |
| Newspaper | Noto Serif SC + Inter | 15px / 1.75 | 700 |
| Editorial | Noto Serif SC + IBM Plex Serif | 16px / 1.8 | 680 |
| Classical | 霞鹜文楷 + Inter | 17px / 1.9 | 640 |
| Modern | IBM Plex Sans + Noto Sans SC | 16px / 1.7 | 720 |
| Handwriting | 马善政毛笔楷 + Inter | 17px / 1.8 | 660 |
| Vintage | 霞鹜文楷 + Inter | 16px / 1.8 | 660 |

All nine use the compact process view, final-reply folding, completion
collapse and compact usage.

## Free combination

Presets are only a starting point. The panel's lower half lets you pick the
Chinese and Latin fonts independently, and step font size, line height,
tracking, column width and accent. All fonts are OFL-licensed: 霞鹜文楷,
Noto Sans SC, Noto Serif SC, 马善政毛笔楷, 龙藏体, 莽行书, 站酷快乐体,
Inter, IBM Plex Sans, IBM Plex Serif, Source Sans 3, Newsreader, Fraunces,
Lora, Spectral and EB Garamond.

## How it works

- Host settings: `ui-chat` (`transcriptView` / `foldedReplies` /
  `collapseTiming` / `performanceUsage`) and `ui-theme.fontSize`, written
  through `ctx.remote.settings.mutate` and confirmed by a fresh
  `describe()`.
- Layout: a persistent, scoped `<style>` element. Column width rides the
  host's `--dsh-chat-content-width` variable; line height rides the host's
  `--dsh-content-font-delta` axis; body font-family is forced on markdown
  text elements (the host's `font:` shorthand otherwise blocks inheritance).
- Fonts: 霞鹜文楷 is embedded as base64 (offline-ready); the rest load via
  jsDelivr `@font-face`, falling back to system fonts.

See [docs/DETAIL.md](docs/DETAIL.md) for the full mechanism.

## License

AGPL-3.0-only. Bundled fonts are OFL-1.1 licensed.