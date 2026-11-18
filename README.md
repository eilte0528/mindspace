# Mindspace

A private, local-first desktop app for notes, bookmarks, images and ideas.
Everything is stored in a SQLite database on your own computer.

Mindspace is an independent project inspired by the idea of a "personal mind"
app. It is not affiliated with any other product and uses no third-party
branding or assets.

## Features

- Save links (title, image, summary, reader view), images, notes and highlights
- Local auto-tagging, summaries and dominant-color detection
- Search by keyword, tag, type, site, date ("last month") and color
- Smart Spaces that auto-collect items by rule
- Top of Mind pins, Serendipity (rediscover old items), Moodboards
- `[[wiki links]]` with backlinks, Markdown preview, related items
- Trash with 30-day restore, multi-select bulk actions, command palette (`Ctrl+K`)
- Sync between your devices through a folder you choose (OneDrive, Dropbox…)
- Optional AI summaries/tags with your own Anthropic API key (key stored encrypted)
- Browser extension (`extension/`) and global quick-save hotkey (`Ctrl+Shift+M`)
- Daily rolling database backups with automatic recovery

### Signature features (the ✦ menu)

- **Constellation:** a force-directed map of how your items connect
- **Mind weather:** streaks, a six-month activity heatmap and your current themes
- **Time capsules:** notes hidden until a future date (hidden in the app, not encrypted)
- **Focus Room:** full-screen writing with a word goal and generated ambient sound
- **Export as a web page:** turn any Space, tag or search into a standalone HTML page

## Run from source

Requires Node.js 22 or newer.

```bash
npm install
npm start
```

## Build the Windows app

```bash
npm run package
```

The app is written to `dist/Mindspace-win32-x64/Mindspace.exe`.

## Your data

The database lives at `Documents/Mindspace/mindspace.db`, with daily backups in
`Documents/Mindspace/backups`. It is never part of this repository.

## Browser extension

Load the `extension/` folder via `chrome://extensions` (Developer mode), then
paste the token shown in Mindspace → Settings into the extension popup. The app
only listens on `127.0.0.1`.

## License

MIT
