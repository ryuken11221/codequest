# CodeQuest

A 30-day beginner Python course as one small app: a map of thirty days, one
lesson a day, and a handful of checked quests each day. It follows the chapters
of *Intro To Python Programming* by John Elder (Codemy.com) from environment
setup through the math flashcard game.

**Zero third-party dependencies.** No framework, no bundler, no build step, no
CDN fonts or icons, no analytics, no network requests at all. The page is plain
HTML, CSS and classic scripts, and the two native shells are built from each
operating system's own tooling.

## Run it

```sh
bun scripts/serve.ts          # http://127.0.0.1:4321
```

Bun is the runtime Freebuff Desktop already ships; nothing is installed. You can
also open `index.html` straight from the file system — the app deliberately uses
classic `<script>` tags so `file://` works.

Check the course data (structure, answer keys, no external URLs):

```sh
bun content/validate.ts
```

## Build the apps

**macOS** — built and verified on this machine:

```sh
./native/macos/build.sh
```

Produces `dist-native/CodeQuest.app` and `dist-native/CodeQuest-macOS.zip`
(universal arm64 + x86_64, ad-hoc signed, own icon). It is not notarised, so the
first launch needs right-click → Open. A Developer ID certificate would remove
that step.

**Windows** — authored here, never compiled here (this machine has no .NET,
MSVC or wine):

```powershell
powershell -ExecutionPolicy Bypass -File native\windows\build.ps1
```

That needs the .NET 8 SDK on a Windows machine and produces
`dist-native\windows\CodeQuest.exe` plus its `web\` folder. The only package is
`Microsoft.Web.WebView2`, the official wrapper for the runtime that ships with
Windows 10/11.

If you would rather not install anything, `native/windows/CodeQuest.cmd` opens
the same bundled course in an Edge app window — no build step, Edge being
preinstalled on Windows 10/11.

## How it is put together

```
index.html              the shell (classic scripts, no module loader)
app.js                  routing, rendering, quest checking, progress, highlighting
style.css               one theme, system fonts, inline SVG
content/week1..4.js     the 30 days, as plain data
content/validate.ts     checks the data; run before shipping a content change
scripts/serve.ts        loopback preview server
native/macos/           Swift + WKWebView shell and build script
native/windows/         WinForms + WebView2 project, publish script, .cmd launcher
```

- **Routing** is hash-based: `#/`, `#/day/12`, `#/certificate`, `#/settings`, `#/about`.
- **Quests** are checked in the page by comparing answers, never by running
  Python. Seven types: choose one, fill the gaps, write the line, put in order,
  predict the output, fix the bug, and build it (a self-marked checklist).
- **Comparison** ignores spacing, quote style, capitalisation and comments, so
  `print("Hi")` and `print('hi')  # greet` both pass where either is accepted.
- **Progress** is `{version, xp, streak, lastPlayed, name, days}` in
  `localStorage`, keyed per day and per quest. If storage is blocked the app
  keeps working in memory and tells you to export.
- **XP**: 10 per quest, 50 extra for each boss day. Level = floor(XP / 100) + 1.
- **Offline**: no fetch, no fonts, no images from anywhere. The Mac bundle and
  the Windows build copy the same four files plus `content/`.

## Adding or changing a lesson

Read `AGENTS.md` — it documents the day/quest shape, the rules the validator
enforces, and the zero-dependency constraints. `bun content/validate.ts` must
pass.

## Credits

The curriculum follows *Intro To Python Programming* by John Elder
(Codemy.com), and the short code examples come from that book. The teaching
notes are written for this app. This is an independent study aid, not published
by or affiliated with Codemy.com. The book's own website and course are worth
your money if you like the material.
