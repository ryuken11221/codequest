# CodeQuest — agent notes

A 30-day beginner Python course that runs as one page, plus native shells for
macOS and Windows. Read this before touching anything.

## The one hard rule

**No third-party dependencies.** No npm packages, no frameworks, no bundler, no
build step for the web app, no CDN fonts, icons, scripts or analytics, and no
network requests at runtime. If a feature seems to need a library, write the
small version of it (the syntax highlighter in `app.js` is thirty lines) or say
what cannot be done.

Consequences that are easy to break by accident:

- `index.html` loads **classic scripts**, not ES modules. `type="module"` fails
  from `file://`, which is still the fallback the macOS shell uses if its
  loopback server cannot start.
- The macOS shell serves the bundle from an in-process HTTP server on
  `127.0.0.1:47813` (a stable origin, so `localStorage` survives a quit) and the
  Windows shell maps it to `https://codequest.local`. Opening `index.html` from
  disk still works, but browsers give `file://` a null origin, so progress there
  is memory-only — the Progress page says so.
- Never add `<script src="https://…">`, webfont links, remote images or `fetch()`
  calls. `content/validate.ts` fails the build if `http://` or `https://`
  appears in a lesson or in `index.html`.
- Bun is the dev runtime only (`bun scripts/serve.ts`, `bun content/validate.ts`).
  Nothing in the shipped app depends on it.
- The Windows shell's only package is `Microsoft.Web.WebView2`; do not add more.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | shell, loads `content/week*.js` then `app.js` |
| `app.js` | router, views, quest engine, progress, highlighter |
| `style.css` | the single theme (system fonts, inline SVG only) |
| `content/week1..4.js` | Days 1–7, 8–14, 15–21, 22–30 |
| `content/validate.ts` | data checks, run before calling content done |
| `scripts/serve.ts` | loopback static server on 127.0.0.1:4321 |
| `native/macos/` | `CodeQuest.swift`, `Info.plist`, `make-icon.swift`, `build.sh` |
| `native/windows/` | `CodeQuest.csproj`, `Program.cs`, `build.ps1`, `CodeQuest.cmd` |

## Day shape

```js
{
  day: 12,                 // 1–30, unique
  week: 2,                 // 1–4
  chapter: 'Chapter 4 · String methods',
  title: 'Bend text to your will',
  objective: 'One or two sentences, over 20 characters.',
  minutes: 20,
  boss: false,             // true only on days 7, 14, 21, 28, 30
  hint: 'One nudge for the whole day.',
  extra: 'Book exercises: …',
  teach: [                 // 3–5 cards
    { h: 'Heading', p: 'Prose with `inline code`.' },
    { h: 'Example', code: 'print("Hi")', caption: 'What it does.' }
  ],
  quests: [ /* 2–3, or 3–5 on a boss day */ ]
}
```

Rules the validator enforces: 30 days numbered 1–30 exactly once; weeks
1–7 / 8–14 / 15–21 / 22–30; boss flags on 7, 14, 21, 28, 30 only; 3–5 teach
cards each with a heading and some body; quest ids unique across the whole
course; every quest has a prompt and an explanation; answer keys present and
internally consistent; no external URLs; `index.html` loads nothing remote.

## Quest shape

Common: `id`, `type`, `prompt`, `why` (shown after a correct answer).

| type | Extra fields | Checked by |
| --- | --- | --- |
| `choice` | `options[]`, `answer` (index) | selected index |
| `debug` | `code`, `options[]`, `answer` | selected index |
| `blanks` | `code` with `%%1%%`, `%%2%%`, `slots: [[alts], …]` (markers 1-based, in order) | every gap matches one alternative |
| `type` | `accept[]` | normalised match |
| `predict` | `code`, `accept[]` | normalised match |
| `order` | `lines[]` in the correct order, all distinct | current order equals `lines` |
| `project` | `checklist[]` (2+) | every box ticked |

Accepted answers go through `normalize()` in `app.js`, which drops comments,
collapses whitespace, normalises quote characters and lowercases outside
strings. Inside strings, case and spacing are preserved — so predicting output
stays honest. List every reasonable spelling in `accept`, including `python3`
alongside `python` where a command is involved.

Content rules that keep lessons teachable:

- Follow the book's chapter order and vocabulary. Week 1 is setup, print,
  errors/comments, math, numbers/f-strings, variables, input. Week 2 is
  if / if-else / elif / and-or / string methods / adventure. Week 3 is lists,
  loops, FizzBuzz. Week 4 is functions, default arguments, dictionaries,
  phone book, random, flashcard capstone.
- Short code examples come from the book, credited to John Elder; prose is
  written for this app, never copied wholesale.
- Every day needs one hint and one "extra reps" pointer to the book's exercises.
- Keep the tone plain and concrete. No exclamation-mark cheerleading.

## Verify

```sh
bun content/validate.ts        # must print OK
bun scripts/serve.ts           # http://127.0.0.1:4321 — click through a few days
./native/macos/build.sh        # dist-native/CodeQuest.app, codesign-verified
```

Windows cannot be built on macOS: no .NET, MSVC or wine. `native/windows/` is
authored, not compiled — say so rather than claiming it works.

## Behaviour to preserve

- Progress stays on the device: `localStorage` key `codequest.progress.v1`,
  in-memory fallback, JSON export/import on the Progress page. No accounts, no
  server, no telemetry.
- 10 XP per quest, +50 per completed boss day, level = floor(XP/100)+1.
- Keyboard-complete controls, `aria-live` feedback, reduced-motion support, and
  a certificate that prints cleanly (the print stylesheet hides the chrome).
- One theme. Do not add a dark/light switch unless asked.
