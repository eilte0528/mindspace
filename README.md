# Mindspace

A private, local-first desktop app for notes, bookmarks, images and ideas.
Everything is stored in a SQLite database on your own computer.

Mindspace is an independent project inspired by the idea of a "personal mind"
app. It is not affiliated with any other product and uses no third-party
branding or assets.

## Features

- Save links (title, image, summary, reader view), images, notes and highlights
- Local auto-tagging, summaries and dominant-color detection
- Search by meaning, keyword, tag, type, site, date ("last month") and color: ranked results, related words ("dessert" finds cake), "quoted phrases", and close matches when nothing fits exactly. Runs on this computer, no model download
- Related cards by shared meaning, and automatic tags that include repeated two-word phrases
- Your own note on any card, searchable and shown on the card
- Archive: hide items without deleting them (also for a whole selection)
- Reading list: "Read later" with an estimated reading time, unread and read filters
- Reminders: "tomorrow 9am", "friday 3pm", "in 2 hours", "dec 3"; a notification when due
- Tag manager: rename a tag, merge two tags, or remove one everywhere
- Find similar: pictures that look alike first, then items about the same things
- Sort (newest, oldest, A to Z, recently opened) and small, medium or large cards
- Smart Spaces that auto-collect items by rule
- Top of Mind pins, Serendipity (rediscover old items), Moodboards
- `[[wiki links]]` with backlinks, Markdown preview, related items
- Trash with 30-day restore, multi-select bulk actions, command palette (`Ctrl+K`)
- Sync between your devices through a folder you choose (OneDrive, Dropboxâ€¦)
- Optional AI summaries/tags with your own Anthropic API key (key stored encrypted)
- Browser extension (`extension/`) and global quick-save hotkey (`Ctrl+Shift+M`)
- Daily rolling database backups with automatic recovery

### PDFs

- Drop PDFs onto the window, or use âœ¦ â†’ "Add PDF filesâ€¦" (also in `Ctrl+K` and Import). Mindspace keeps its own copy,
  stored once by content, so moving or deleting the original never breaks anything
- Each PDF gets its first page as a cover, page count, author, a summary and searchable text. Scanned PDFs (pictures of
  pages) are read with OCR. Invoices, research papers, rÃ©sumÃ©s and books (ISBN) are recognised and filed for you
- A link to a PDF is downloaded and kept as a real PDF
- Built-in reader: page by page, zoom, and Find across the whole file with the matches highlighted. It remembers
  where you stopped. You can also open it in your PDF app, show the file, or save a copy
- The library search covers the first ~60,000 characters of each PDF; the reader's Find covers the whole file

### Detection

Everything runs on your computer; nothing is uploaded.

- **Images:** type (screenshot, photo, illustration, logo, document), size and orientation, a five-colour palette with
  colour names, near-duplicate finding, and offline text recognition (OCR, English) that makes text inside images
  searchable and files code screenshots under Code and quote pictures under Ideas & quotes
- **People, faces and objects:** finds whether and where people appear (counts and outline boxes only, nobody is
  identified, no face data is kept), plus books, laptops, food, animals, vehicles and about 70 other everyday things,
  all offline. Pictures are filed under People, Reading, Food, Nature & animals or Travel accordingly
- **Books, QR codes, video players:** ISBN numbers in notes and photos, QR codes decoded from pictures (never opened
  automatically), and screenshots of a video player recognised from their time readout
- **Quotes:** pasted quotes (`â€œâ€¦â€ â€” Author`, `> blockquotes`) are saved as quotes with their author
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

### Signature features (the âœ¦ menu)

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

## Build the app

Mindspace runs on Windows, Linux and Mac.

```bash
npm run package:win     # dist/Mindspace-win32-x64/Mindspace.exe
npm run package:linux   # dist/Mindspace-linux-x64/Mindspace
npm run package:mac     # dist/Mindspace-darwin-arm64/Mindspace.app (Apple chip) and -darwin-x64 (Intel)
```

The Linux and Windows apps can be built on any computer. Build the Mac app on a Mac: it has to be signed there,
or macOS refuses to open it.

To get all three without setting anything up, use GitHub: open the repository's **Actions** tab, pick
**Build apps** and press **Run workflow**. The finished apps are listed at the bottom of the run as downloads.
Pushing a version tag (for example `git tag v1.0.1 && git push origin v1.0.1`) builds them too and attaches them
to a GitHub release.

- **Linux:** unpack `Mindspace-linux-x64.tar.gz` and run `Mindspace` inside it. On Ubuntu 24.04 and later, if it
  closes at once with a sandbox message, run `sudo chown root Mindspace-linux-x64/chrome-sandbox && sudo chmod 4755 Mindspace-linux-x64/chrome-sandbox` once.
- **Mac:** unzip and drag `Mindspace.app` to Applications. The app is not signed with an Apple developer
  account, so the first time, right-click it and choose **Open** (or allow it under System Settings → Privacy & Security).

## Your data

Images and PDFs are stored as files in `Documents/Mindspace/media` (the database holds only references). The JSON
backup export includes images but not PDFs, so back that folder up too, or use the sync folder, which copies it.

The database lives at `Documents/Mindspace/mindspace.db`, with daily backups in
`Documents/Mindspace/backups`. It is never part of this repository.

## Security

Mindspace works offline and keeps your data on your computer. What protects it:

- The window is sandboxed and can only show the app's own page. It cannot be sent to a website, and it has no access to files or programs.
- Only the app's own window may give commands to the main program; anything else is refused.
- Links open in your browser only if they are web links (`http` or `https`). Never files, network shares or program links.
- Files you add are checked by their real type. Network paths, look-alike file names ("clip.mp4#x.exe") and programs are refused.
- Saved pages, images and PDFs cannot run script, and the page policy blocks scripts, frames and outside connections.
- The browser-extension port only answers the extension (secret token, right host, extension origin, limited tries, small web-link-only requests).
- Data from a sync folder or backup file is checked before it is trusted. Web downloads have time and size limits.
- The packaged app is sealed into one archive with Electron's safety switches set (no "run as Node" mode, no inspect flags, refuses to start if its code is changed).
- Your Anthropic key (optional) is stored encrypted with the system's own protection (Windows data protection, the Mac Keychain, or the Linux keyring).

Limits: your library is stored as a normal file in Documents/Mindspace (it is not encrypted, so use disk encryption such as BitLocker, FileVault or LUKS if others can use your computer), and no software can promise to be unhackable. Please report problems privately.

## Browser extension

Load the `extension/` folder via `chrome://extensions` (Developer mode), then
paste the token shown in Mindspace â†’ Settings into the extension popup. The app
only listens on `127.0.0.1`.

On YouTube the extension adds a **Mindspace** button to the Share popup (and a
"âœ¦ Mindspace" button beside the video's Share button) that saves the video.
There is also a right-click "Save to Mindspace" menu on any page, link or image.
Browsers don't let other apps add themselves to YouTube's own Share list, so the
extension does it from inside the page.

## License

MIT

## Third-party components

- [Human](https://github.com/vladmandic/human) (MIT) with its CenterNet object model and BlazeFace face-detector model, bundled in `renderer/vendor/human`
- [pdf.js](https://github.com/mozilla/pdf.js) (Apache-2.0), bundled in `renderer/vendor/pdfjs`, for reading PDFs
- [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0), bundled in `renderer/vendor`
- [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0) with English language data, for reading text in images
