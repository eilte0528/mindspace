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

### Detection

Everything runs on your computer; nothing is uploaded.

- **Images:** type (screenshot, photo, illustration, logo, document), size and orientation, a five-colour palette with
  colour names, near-duplicate finding, and offline text recognition (OCR, English) that makes text inside images
  searchable and files code screenshots under Code and quote pictures under Ideas & quotes
- **Quotes:** pasted quotes (`“…” — Author`, `> blockquotes`) are saved as quotes with their author
- **Videos:** links to YouTube, Vimeo, TikTok, Twitch, Loom and others (provider, length, channel), plus local video
  files with a thumbnail and length
- **Colours:** search by colour name, colour codes in notes get swatches, a screen colour picker
- **More:** product prices, reading time, authors, PDFs/audio, non-Latin writing systems

### Sections

Everything you save is sorted automatically into sections such as Code, Design, Reading, Videos, Shopping and
Food. Pasted code is detected by its shape (fences, keywords, SQL, shell commands, Dockerfiles), tagged with its
language and shown as a snippet with a Copy button. Links are sorted by website and keywords, quotes and images by
their words and file names. Move any item yourself, edit the keywords and websites for each section, or add your own.

### Built for large libraries

- No limits on notes, quotes, images or links: only your free disk space. Tested with 5,000+ items.
- Images are stored as files (de-duplicated by content) instead of inside the database; link thumbnails are
  cached locally so they never disappear; cards load a page at a time
- **Bulk import** of browser bookmarks (folders become tags), notes (`.md`/`.txt`) and image folders, with
  background enrichment of imported links
- **Duplicate guard**: saving a link you already have opens it instead; "Remove duplicate links" cleans up
- **Tasks hub**: every `- [ ]` checkbox from every note in one list, plus a daily note (`Ctrl+D`)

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
