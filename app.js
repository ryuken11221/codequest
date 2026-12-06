/* CodeQuest — 30 days of Python.
 *
 * Zero dependencies, by design: no framework, no bundler, no build step and no
 * network calls. A classic script, so the same file runs over HTTP, from
 * file:// inside the native shells, and offline.
 *
 * Course data lives in content/week*.js. This file renders it and checks
 * answers; it never executes Python.
 */
(function () {
  'use strict'

  var TOTAL_DAYS = 30
  var STORE_KEY = 'codequest.progress.v1'
  var QUEST_XP = 10
  var BOSS_XP = 50

  var course = (Array.isArray(globalThis.COURSE) ? globalThis.COURSE : []).slice()
  course.sort(function (a, b) {
    return a.day - b.day
  })

  var byDay = {}
  course.forEach(function (day) {
    byDay[day.day] = day
  })

  var WEEKS = [
    {
      label: 'World 1 — Foundations',
      from: 1,
      to: 7,
      blurb: 'Setup, your first program, math, variables and input',
    },
    {
      label: 'World 2 — Decisions',
      from: 8,
      to: 14,
      blurb: 'if / elif / else, and / or, string methods, your first game',
    },
    {
      label: 'World 3 — Lists and loops',
      from: 15,
      to: 21,
      blurb: 'Lists, while, for, break and FizzBuzz',
    },
    {
      label: 'World 4 — Functions and capstone',
      from: 22,
      to: 30,
      blurb: 'Functions, default arguments, dictionaries, then the flashcard game',
    },
  ]

  /** "2-5" style stage code: world number, then the stage within that world. */
  function stageLabel(dayNumber) {
    for (var w = 0; w < WEEKS.length; w++) {
      var week = WEEKS[w]
      if (dayNumber >= week.from && dayNumber <= week.to) return w + 1 + '-' + (dayNumber - week.from + 1)
    }
    return String(dayNumber)
  }

  var TYPE_LABEL = {
    choice: 'Choice',
    blanks: 'Fill gaps',
    type: 'Write it',
    order: 'Reorder',
    predict: 'Predict',
    debug: 'Debug',
    project: 'Build it',
  }

  var KEYWORDS = {
    def: 1,
    return: 1,
    if: 1,
    elif: 1,
    else: 1,
    while: 1,
    for: 1,
    in: 1,
    and: 1,
    or: 1,
    not: 1,
    import: 1,
    from: 1,
    as: 1,
    break: 1,
    continue: 1,
    pass: 1,
    True: 1,
    False: 1,
    None: 1,
    try: 1,
    except: 1,
    class: 1,
    with: 1,
    lambda: 1,
    del: 1,
    is: 1,
    global: 1,
  }

  var BUILTINS = {
    print: 1,
    input: 1,
    len: 1,
    int: 1,
    str: 1,
    float: 1,
    range: 1,
    list: 1,
    dict: 1,
    type: 1,
    round: 1,
    abs: 1,
  }

  var TOKEN =
    /#[^\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|[fr]?"(?:\\.|[^"\\\n])*"|[fr]?'(?:\\.|[^'\\\n])*'|\b\d+(?:\.\d+)?\b|[A-Za-z_][A-Za-z0-9_]*/g

  /* Pixel sprites: plain rects on a tiny grid, so they stay crisp at any size
     and cost no font, image or library. */
  var ICONS = {
    mark:
      '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">' +
      '<rect x="0" y="1" width="16" height="14" fill="#37e36b"/>' +
      '<rect x="1" y="2" width="14" height="12" fill="#08080f"/>' +
      '<rect x="3" y="4" width="2" height="2" fill="#ffec27"/>' +
      '<rect x="5" y="6" width="2" height="2" fill="#ffec27"/>' +
      '<rect x="3" y="8" width="2" height="2" fill="#ffec27"/>' +
      '<rect x="7" y="10" width="5" height="2" fill="#37e36b"/>' +
      '<rect x="1" y="13" width="14" height="1" fill="#1f8f45"/>' +
      '</svg>',
    check:
      '<svg viewBox="0 0 10 10" width="11" height="11" shape-rendering="crispEdges" aria-hidden="true">' +
      '<rect x="1" y="4" width="2" height="2" fill="currentColor"/>' +
      '<rect x="3" y="6" width="2" height="2" fill="currentColor"/>' +
      '<rect x="5" y="5" width="2" height="2" fill="currentColor"/>' +
      '<rect x="7" y="3" width="2" height="2" fill="currentColor"/>' +
      '</svg>',
    arrow:
      '<svg viewBox="0 0 10 10" width="13" height="13" shape-rendering="crispEdges" aria-hidden="true">' +
      '<rect x="1" y="4" width="5" height="2" fill="currentColor"/>' +
      '<rect x="5" y="2" width="2" height="2" fill="currentColor"/>' +
      '<rect x="7" y="4" width="2" height="2" fill="currentColor"/>' +
      '<rect x="5" y="6" width="2" height="2" fill="currentColor"/>' +
      '</svg>',
    seal:
      '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true" class="seal">' +
      '<rect x="3" y="2" width="10" height="2" fill="#ffec27"/>' +
      '<rect x="2" y="4" width="2" height="4" fill="#ffec27"/>' +
      '<rect x="12" y="4" width="2" height="4" fill="#ffec27"/>' +
      '<rect x="5" y="4" width="6" height="4" fill="#ffec27"/>' +
      '<rect x="6" y="8" width="4" height="2" fill="#ff9f1c"/>' +
      '<rect x="4" y="10" width="8" height="2" fill="#37e36b"/>' +
      '<rect x="3" y="12" width="10" height="2" fill="#1f8f45"/>' +
      '</svg>',
  }

  /* ------------------------------------------------------------------ DOM */

  function el(tag, props) {
    var node = document.createElement(tag)
    if (props) {
      Object.keys(props).forEach(function (key) {
        var value = props[key]
        if (value === null || value === undefined || value === false) return
        if (key === 'class') node.className = value
        else if (key === 'text') node.textContent = String(value)
        else if (key === 'html') node.innerHTML = value
        else if (key === 'value') node.value = value
        else if (key === 'checked') node.checked = !!value
        else if (key === 'disabled') node.disabled = !!value
        else if (key === 'hidden') node.hidden = !!value
        else if (key.indexOf('on') === 0 && typeof value === 'function')
          node.addEventListener(key.slice(2).toLowerCase(), value)
        else node.setAttribute(key, value === true ? '' : String(value))
      })
    }
    for (var i = 2; i < arguments.length; i++) add(node, arguments[i])
    return node
  }

  function add(node, child) {
    if (child === null || child === undefined || child === false) return
    if (Array.isArray(child)) {
      child.forEach(function (item) {
        add(node, item)
      })
      return
    }
    node.appendChild(child instanceof Node ? child : document.createTextNode(String(child)))
  }

  function icon(name, cls) {
    return el('span', { class: cls || 'icon', html: ICONS[name] })
  }

  /** Text with `backticked` parts as inline code and **double stars** as bold. */
  function richText(value) {
    var out = el('span')
    String(value == null ? '' : value)
      .split('`')
      .forEach(function (part, i) {
        if (!part) return
        if (i % 2 === 1) {
          add(out, el('code', { class: 'inline', text: part }))
          return
        }
        part.split('**').forEach(function (chunk, j) {
          if (!chunk) return
          add(out, j % 2 === 1 ? el('strong', { text: chunk }) : chunk)
        })
      })
    return out
  }

  /* ------------------------------------------------------------- progress */

  function probeStorage() {
    try {
      window.localStorage.setItem('codequest.probe', '1')
      window.localStorage.removeItem('codequest.probe')
      return true
    } catch (error) {
      return false
    }
  }

  var storageOk = probeStorage()

  function emptyProgress() {
    return { version: 1, xp: 0, streak: 0, lastPlayed: null, name: '', days: {} }
  }

  function isCleared(day, questId) {
    var entry = progress.days[day]
    return !!(entry && entry.quests && entry.quests[questId] === true)
  }

  function isDayComplete(dayNumber, source) {
    var spec = byDay[dayNumber]
    var entry = source.days[dayNumber]
    if (!spec || !entry) return false
    return spec.quests.every(function (quest) {
      return entry.quests[quest.id] === true
    })
  }

  function computeXp(source) {
    var total = 0
    Object.keys(source.days).forEach(function (key) {
      var dayNumber = Number(key)
      var spec = byDay[dayNumber]
      var entry = source.days[dayNumber]
      if (!spec || !entry) return
      spec.quests.forEach(function (quest) {
        if (entry.quests[quest.id] === true) total += QUEST_XP
      })
      if (spec.boss && isDayComplete(dayNumber, source)) total += BOSS_XP
    })
    return total
  }

  function sanitize(raw) {
    var out = emptyProgress()
    out.streak = Number.isFinite(raw.streak) ? Math.max(0, Math.floor(raw.streak)) : 0
    out.lastPlayed = typeof raw.lastPlayed === 'string' ? raw.lastPlayed : null
    out.name = typeof raw.name === 'string' ? raw.name.slice(0, 80) : ''
    var days = raw.days && typeof raw.days === 'object' ? raw.days : {}
    Object.keys(days).forEach(function (key) {
      var dayNumber = Number(key)
      var spec = byDay[dayNumber]
      var entry = days[key]
      if (!spec || !entry || typeof entry !== 'object') return
      var marks = {}
      if (entry.quests && typeof entry.quests === 'object') {
        spec.quests.forEach(function (quest) {
          if (entry.quests[quest.id] === true) marks[quest.id] = true
        })
      }
      out.days[dayNumber] = { quests: marks, done: false }
      out.days[dayNumber].done = isDayComplete(dayNumber, out)
    })
    out.xp = computeXp(out)
    return out
  }

  function loadProgress() {
    if (!storageOk) return emptyProgress()
    try {
      var raw = window.localStorage.getItem(STORE_KEY)
      if (!raw) return emptyProgress()
      var parsed = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object' || !parsed.days) return emptyProgress()
      return sanitize(parsed)
    } catch (error) {
      return emptyProgress()
    }
  }

  var progress = loadProgress()

  function saveProgress() {
    progress.xp = computeXp(progress)
    if (storageOk) {
      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(progress))
      } catch (error) {
        storageOk = false
      }
    }
    renderHeaderChips()
  }

  function dayKey(when) {
    var date = new Date(when || Date.now())
    var month = date.getMonth() + 1
    var day = date.getDate()
    return date.getFullYear() + '-' + (month < 10 ? '0' : '') + month + '-' + (day < 10 ? '0' : '') + day
  }

  function touchStreak() {
    var today = dayKey()
    if (progress.lastPlayed === today) return
    var yesterday = dayKey(Date.now() - 86400000)
    progress.streak = progress.lastPlayed === yesterday ? (progress.streak || 0) + 1 : 1
    progress.lastPlayed = today
  }

  function markQuest(dayNumber, questId) {
    if (!progress.days[dayNumber]) progress.days[dayNumber] = { quests: {}, done: false }
    progress.days[dayNumber].quests[questId] = true
    progress.days[dayNumber].done = isDayComplete(dayNumber, progress)
    touchStreak()
    saveProgress()
  }

  function daysDone() {
    var count = 0
    for (var i = 1; i <= TOTAL_DAYS; i++) if (progress.days[i] && progress.days[i].done) count++
    return count
  }

  function nextDay() {
    for (var i = 1; i <= TOTAL_DAYS; i++) if (!(progress.days[i] && progress.days[i].done)) return i
    return TOTAL_DAYS
  }

  function level() {
    return Math.floor(computeXp(progress) / 100) + 1
  }

  /* ---------------------------------------------------------- highlighter */

  function highlight(code) {
    var lines = []
    var current = []
    var text = String(code == null ? '' : code)
    var last = 0
    var match

    function emit(chunk, cls) {
      if (!chunk) return
      var parts = chunk.split('\n')
      for (var i = 0; i < parts.length; i++) {
        if (i > 0) {
          lines.push(current)
          current = []
        }
        if (parts[i]) current.push(cls ? { text: parts[i], cls: cls } : { text: parts[i] })
      }
    }

    TOKEN.lastIndex = 0
    while ((match = TOKEN.exec(text))) {
      emit(text.slice(last, match.index))
      var token = match[0]
      var cls = null
      if (token.charAt(0) === '#') cls = 'tok-com'
      else if (/^[fr]?["']/.test(token)) cls = 'tok-str'
      else if (/^\d/.test(token)) cls = 'tok-num'
      else if (KEYWORDS[token]) cls = 'tok-kw'
      else if (BUILTINS[token]) cls = 'tok-fn'
      emit(token, cls)
      last = match.index + token.length
    }
    emit(text.slice(last))
    lines.push(current)
    return lines
  }

  function copyButton(code) {
    var button = el('button', { class: 'copy', type: 'button', text: 'Copy' })
    button.addEventListener('click', function () {
      function done() {
        button.textContent = 'Copied'
        window.setTimeout(function () {
          button.textContent = 'Copy'
        }, 1400)
      }
      function fallback() {
        var area = el('textarea', { style: 'position:fixed;left:-9999px;top:0' })
        area.value = code
        document.body.appendChild(area)
        area.select()
        try {
          document.execCommand('copy')
          done()
        } catch (error) {
          button.textContent = 'Press Ctrl+C'
        }
        area.remove()
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(done, fallback)
      } else {
        fallback()
      }
    })
    return button
  }

  function codeBlock(code, caption) {
    var pre = el('pre', { class: 'code' })
    highlight(String(code).replace(/\n$/, '')).forEach(function (tokens, index) {
      var line = el('div', { class: 'code-line' })
      add(line, el('span', { class: 'ln', 'aria-hidden': 'true', text: String(index + 1) }))
      var content = el('span', { class: 'lc' })
      if (!tokens.length) add(content, '\u00a0')
      tokens.forEach(function (token) {
        add(content, token.cls ? el('span', { class: token.cls, text: token.text }) : token.text)
      })
      add(line, content)
      add(pre, line)
    })
    var box = el('div')
    add(box, el('div', { class: 'code-wrap' }, String(code).length < 600 ? copyButton(String(code)) : null, pre))
    if (caption) add(box, el('p', { class: 'code-caption', text: caption }))
    return box
  }

  /* ---------------------------------------------------------- answer maths */

  function normalize(source) {
    var text = String(source == null ? '' : source).replace(/\r\n?/g, '\n')
    var out = ''
    var quote = null
    var i = 0
    while (i < text.length) {
      var c = text.charAt(i)
      if (quote) {
        if (c === '\\') {
          out += c + text.charAt(i + 1)
          i += 2
          continue
        }
        if (c === quote) {
          quote = null
          out += '"'
          i++
          continue
        }
        out += c
        i++
        continue
      }
      if (c === '#') {
        // A trailing comment is noise for comparison, but a bare "#" is the
        // answer to "write the comment character" — keep that one.
        if (out.trim().length > 0) {
          while (i < text.length && text.charAt(i) !== '\n') i++
          continue
        }
        out += c
        i++
        continue
      }
      if (c === '"' || c === "'") {
        quote = c
        i++
        continue
      }
      if (/\s/.test(c)) {
        if (out && out.charAt(out.length - 1) !== ' ') out += ' '
        i++
        continue
      }
      out += c.toLowerCase()
      i++
    }
    return out.trim()
  }

  function matchesAny(value, accepted) {
    var mine = normalize(value)
    if (!mine) return false
    return (accepted || []).some(function (candidate) {
      return normalize(candidate) === mine
    })
  }

  function hashString(value) {
    var hash = 2166136261
    for (var i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i)
      hash = Math.imul(hash, 16777619)
    }
    return hash >>> 0
  }

  function seededShuffle(items, seed) {
    var list = items.slice()
    var state = seed || 1
    for (var i = list.length - 1; i > 0; i--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      var j = state % (i + 1)
      var swap = list[i]
      list[i] = list[j]
      list[j] = swap
    }
    return list
  }

  function solutionFor(quest) {
    if (quest.type === 'choice' || quest.type === 'debug') return quest.options[quest.answer]
    if (quest.type === 'blanks') {
      return String(quest.code).replace(/%%(\d+)%%/g, function (whole, index) {
        var alternatives = quest.slots[Number(index) - 1] || ['']
        return alternatives[0]
      })
    }
    if (quest.type === 'type' || quest.type === 'predict') return quest.accept[0]
    if (quest.type === 'order') return quest.lines.join('\n')
    if (quest.type === 'project') return 'Tick every box once you have run the program yourself.'
    return ''
  }

  /* ---------------------------------------------------------------- header */

  function hudChip(cls, key, value, spoken) {
    return el(
      'span',
      { class: 'chip ' + cls, 'aria-label': spoken },
      el('span', { class: 'k', text: key }),
      el('strong', { text: String(value) }),
    )
  }

  function headerChips() {
    var xp = computeXp(progress)
    var lv = Math.floor(xp / 100) + 1
    return el(
      'div',
      { class: 'chips' },
      hudChip('blue', 'LV', lv, 'Level ' + lv),
      hudChip('mint', 'SCORE', xp, xp + ' experience points'),
      hudChip('amber', 'STREAK', progress.streak || 0, (progress.streak || 0) + ' day streak'),
      hudChip('', 'STAGES', daysDone() + '/30', daysDone() + ' of 30 stages cleared'),
    )
  }

  function renderHeaderChips() {
    var holder = document.getElementById('header-chips')
    if (!holder) return
    holder.textContent = ''
    add(holder, headerChips())
  }

  function renderHeader(route) {
    var bar = document.getElementById('topbar')
    if (!bar) return
    bar.textContent = ''
    var nav = el(
      'nav',
      { 'aria-label': 'Main' },
      navLink('#/', 'Map', route.name === 'map'),
      navLink('#/certificate', 'Certificate', route.name === 'certificate'),
      navLink('#/settings', 'Progress', route.name === 'settings'),
      navLink('#/about', 'About', route.name === 'about'),
    )
    var inner = el(
      'div',
      { class: 'topbar-inner' },
      el(
        'a',
        { class: 'brand', href: '#/' },
        el('span', { class: 'mark', html: ICONS.mark }),
        el('span', {}, 'CodeQuest', el('small', { text: '30-stage python quest' })),
      ),
      nav,
    )
    var chips = el('div', { id: 'header-chips' })
    add(chips, headerChips())
    inner.insertBefore(chips, nav)
    add(bar, inner)
  }

  function navLink(href, label, active) {
    return el('a', { href: href, 'aria-current': active ? 'page' : null, text: label })
  }

  /* ------------------------------------------------------------------ map */

  /** A 30-block clear meter: one lit block per finished stage. */
  function stageMeter(done) {
    var pips = el('div', { class: 'pips', 'aria-hidden': 'true' })
    for (var i = 1; i <= TOTAL_DAYS; i++) add(pips, el('span', { class: i <= done ? 'pip on' : 'pip' }))
    return el(
      'div',
      { class: 'meter', role: 'img', 'aria-label': done + ' of ' + TOTAL_DAYS + ' stages cleared' },
      pips,
      el('div', { class: 'meter-cap' }, el('b', { text: Math.round((done / TOTAL_DAYS) * 100) + '%' }), ' stages clear'),
    )
  }

  function stat(value, label) {
    return el('div', { class: 'stat' }, el('b', { text: String(value) }), el('span', { text: label }))
  }

  function tile(dayNumber) {
    var spec = byDay[dayNumber]
    var done = !!(progress.days[dayNumber] && progress.days[dayNumber].done)
    var isNext = !done && dayNumber === nextDay()
    var classes = ['tile']
    if (done) classes.push('done')
    if (isNext) classes.push('next')
    if (spec.boss) classes.push('boss')
    if (dayNumber >= 29) classes.push('capstone')
    var stage = stageLabel(dayNumber)
    var status = done ? 'Clear' : isNext ? 'Next' : spec.boss ? 'Boss' : dayNumber >= 29 ? 'Final' : ''
    return el(
      'a',
      { class: classes.join(' '), href: '#/day/' + dayNumber, 'aria-label': 'Stage ' + stage + ', day ' + dayNumber + ': ' + spec.title + (done ? ' (cleared)' : '') },
      el('span', { class: 'n', text: 'Stage ' + stage }),
      done ? el('span', { class: 'tick', text: '', html: ICONS.check, 'aria-hidden': 'true' }) : null,
      el('span', { class: 't', text: spec.title }),
      status ? el('span', { class: 'tag', text: status }) : null,
    )
  }

  function viewMap() {
    var done = daysDone()
    var next = nextDay()
    var ctaLabel =
      done === TOTAL_DAYS ? 'Replay stage 4-9' : done === 0 ? 'Start stage 1-1' : 'Continue stage ' + stageLabel(next)

    var hero = el(
      'section',
      { class: 'hero' },
      el(
        'div',
        {},
        el('span', { class: 'kicker', text: done === 0 ? 'Player 1 · ready' : 'Save file loaded' }),
        el(
          'div',
          { class: 'chips' },
          el('span', { class: 'chip mint', text: '30 stages' }),
          el('span', { class: 'chip', text: 'Beginner' }),
          el('span', { class: 'chip', text: 'Offline' }),
        ),
        el('h1', { text: done === TOTAL_DAYS ? 'Quest complete. High score saved.' : 'Thirty stages to real Python.' }),
        el('p', {
          text: 'One short lesson and a few checked quests each stage, built on the chapters of Intro To Python Programming. No installs, no accounts, no code leaves this app.',
        }),
        el('div', { class: 'row' }, el('a', { class: 'btn primary', href: '#/day/' + next }, ctaLabel, icon('arrow')), el('a', { class: 'btn ghost', href: '#/certificate', text: 'Certificate' })),
      ),
      stageMeter(done),
    )

    var stats = el(
      'div',
      { class: 'stats' },
      stat(done + '/30', 'Stages cleared'),
      stat(computeXp(progress), 'Score'),
      stat(level(), 'Level'),
      stat(progress.streak || 0, 'Streak'),
    )

    var container = el('div')
    add(container, hero)
    add(container, stats)

    WEEKS.forEach(function (week) {
      var band = el('section', { class: 'band', 'aria-label': week.label })
      add(
        band,
        el('div', { class: 'band-head' }, el('h2', { text: week.label }), el('span', { text: week.blurb })),
      )
      var tiles = el('div', { class: 'tiles' })
      for (var dayNumber = week.from; dayNumber <= week.to; dayNumber++) {
        if (byDay[dayNumber]) add(tiles, tile(dayNumber))
      }
      add(band, tiles)
      add(container, band)
    })

    add(container, el('p', { class: 'attrib' }, 'Quest answers are checked in the page by comparing your code, not by running Python. ', richText('Keep a terminal handy for the **Build it** quests — that is where the real practice happens.')))

    return container
  }

  /* ------------------------------------------------------------------ day */

  function teachCards(day) {
    var list = el('div', { class: 'teach' })
    day.teach.forEach(function (card) {
      var box = el('article', { class: 'card' })
      add(box, el('h3', { text: card.h }))
      if (card.p) add(box, el('p', {}, richText(card.p)))
      if (card.code) {
        add(box, codeBlock(card.code, card.caption))
      } else if (card.caption) {
        add(box, el('p', { class: 'code-caption', text: card.caption }))
      }
      add(list, box)
    })
    return list
  }

  function buildChoice(quest, name) {
    var fieldset = el('fieldset', { class: 'choices' })
    add(fieldset, el('legend', { class: 'small muted', style: 'padding:0 0 6px', text: 'Pick one' }))
    var inputs = quest.options.map(function (option, index) {
      var id = name + '-' + index
      var input = el('input', { type: 'radio', name: name, id: id, value: String(index) })
      add(fieldset, el('label', { for: id }, input, el('span', {}, richText(option))))
      return input
    })
    return {
      node: fieldset,
      read: function () {
        for (var i = 0; i < inputs.length; i++) if (inputs[i].checked) return i
        return -1
      },
      correct: function (value) {
        return value === quest.answer
      },
    }
  }

  function buildBlanks(quest) {
    var parts = String(quest.code).split(/%%(\d+)%%/)
    var box = el('div', { class: 'blank-code' })
    var inputs = {}
    parts.forEach(function (part, index) {
      if (index % 2 === 0) {
        if (part) add(box, el('span', { text: part }))
        return
      }
      var slot = Number(part)
      var hint = (quest.slots[slot - 1] && quest.slots[slot - 1][0]) || ''
      var field = el('input', {
        type: 'text',
        'aria-label': 'Gap ' + slot,
        autocomplete: 'off',
        spellcheck: 'false',
        style: 'width:' + Math.max(6, hint.length + 2) + 'ch',
      })
      inputs[slot] = field
      add(box, field)
    })
    return {
      node: box,
      read: function () {
        var values = {}
        Object.keys(inputs).forEach(function (key) {
          values[key] = inputs[key].value
        })
        return values
      },
      correct: function (values) {
        return Object.keys(inputs).every(function (key) {
          return matchesAny(values[key], quest.slots[Number(key) - 1])
        })
      },
    }
  }

  function buildInput(quest, label, placeholder) {
    var id = 'answer-' + quest.id
    var input = el('input', {
      type: 'text',
      id: id,
      value: quest.start || '',
      placeholder: placeholder || '',
      autocomplete: 'off',
      spellcheck: 'false',
    })
    var field = el('div', { class: 'field' }, el('label', { for: id, text: label }), input)
    return {
      node: field,
      read: function () {
        return input.value
      },
      correct: function (value) {
        return matchesAny(value, quest.accept)
      },
      input: input,
    }
  }

  function buildOrder(quest) {
    var state = seededShuffle(
      quest.lines.map(function (text, index) {
        return { text: text, index: index }
      }),
      hashString(quest.id),
    )
    function inOrder() {
      return state.every(function (item, index) {
        return item.index === index
      })
    }
    if (inOrder()) state.push(state.shift())

    var list = el('ul', { class: 'order' })
    function swap(a, b) {
      var item = state[a]
      state[a] = state[b]
      state[b] = item
      paint()
    }
    function paint() {
      list.textContent = ''
      state.forEach(function (item, index) {
        var up = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Move line ' + (index + 1) + ' up', text: '↑' })
        var down = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Move line ' + (index + 1) + ' down', text: '↓' })
        up.disabled = index === 0
        down.disabled = index === state.length - 1
        up.addEventListener('click', function () {
          swap(index, index - 1)
        })
        down.addEventListener('click', function () {
          swap(index, index + 1)
        })
        add(list, el('li', {}, el('span', { class: 'line-text', text: item.text }), el('span', { class: 'moves' }, up, down)))
      })
    }
    paint()
    return { node: list, read: function () { return inOrder() }, correct: function (value) { return value === true } }
  }

  function buildChecklist(quest) {
    var list = el('ul', { class: 'checklist' })
    var boxes = quest.checklist.map(function (item, index) {
      var id = 'check-' + quest.id + '-' + index
      var input = el('input', { type: 'checkbox', id: id })
      add(list, el('li', {}, el('label', { for: id }, input, el('span', {}, richText(item)))))
      return input
    })
    return {
      node: list,
      read: function () {
        return boxes.every(function (box) {
          return box.checked
        })
      },
      correct: function (value) {
        return value === true
      },
    }
  }

  function questCard(day, quest, index) {
    var card = el('section', { class: 'quest', 'aria-label': 'Quest ' + (index + 1) })
    var attempts = 0
    var cleared = isCleared(day.day, quest.id)

    function paint() {
      card.textContent = ''
      card.className = cleared ? 'quest cleared' : 'quest'
      var head = el(
        'div',
        { class: 'quest-head' },
        el('span', { class: 'num', text: 'Challenge ' + (index + 1) }),
        el('span', { class: 'badge', text: TYPE_LABEL[quest.type] || quest.type }),
        day.boss && quest.type === 'project' ? el('span', { class: 'badge boss', text: 'Boss build' }) : null,
        el('span', { class: 'badge xp', text: QUEST_XP + ' XP' }),
      )
      add(card, head)
      add(card, el('p', { class: 'prompt' }, richText(quest.prompt)))

      if (cleared) {
        add(card, el('div', { class: 'feedback ok' }, el('strong', { text: 'Cleared. ' }), quest.why ? richText(quest.why) : null))
        return
      }

      var name = 'q-' + quest.id
      var control
      if (quest.type === 'choice' || quest.type === 'debug') {
        if (quest.code) add(card, codeBlock(quest.code))
        control = buildChoice(quest, name)
      } else if (quest.type === 'blanks') {
        control = buildBlanks(quest)
      } else if (quest.type === 'type') {
        control = buildInput(quest, 'Your line of code', 'print("...")')
      } else if (quest.type === 'predict') {
        if (quest.code) add(card, codeBlock(quest.code))
        control = buildInput(quest, 'What appears in the terminal?', 'type the output exactly')
      } else if (quest.type === 'order') {
        control = buildOrder(quest)
      } else {
        control = buildChecklist(quest)
      }
      add(card, control.node)

      var feedback = el('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' })
      var reveal = el('div', { class: 'reveal', hidden: true })
      var checkBtn = el('button', { class: 'btn primary', type: 'button', text: 'Check' })
      var revealBtn = el('button', { class: 'btn ghost small', type: 'button', text: 'Solution', hidden: true })

      checkBtn.addEventListener('click', function () {
        var value = control.read()
        if (control.correct(value)) {
          cleared = true
          markQuest(day.day, quest.id)
          paint()
          refreshDay(day.day)
          var live = document.getElementById('quests-live')
          if (live) live.textContent = 'Quest cleared. ' + (quest.why || '')
          return
        }
        attempts++
        feedback.className = 'feedback no'
        feedback.textContent =
          attempts >= 2
            ? 'Still not it. Read the hint, or show one correct answer and type it in yourself.'
            : 'Not quite — trace the code one line at a time and try again.'
        revealBtn.hidden = attempts < 2
        if (control.input) control.input.classList.add('bad')
        if (control.input) control.input.focus()
      })

      revealBtn.addEventListener('click', function () {
        reveal.hidden = false
        reveal.textContent = ''
        add(reveal, el('strong', { text: 'One correct answer' }))
        add(reveal, el('pre', { text: solutionFor(quest) }))
        add(reveal, el('p', { class: 'small muted', text: 'Type it in and press Check to bank the XP.' }))
        if (control.input) {
          control.input.value = solutionFor(quest)
          control.input.classList.remove('bad')
        }
      })

      add(card, el('div', { class: 'quest-actions' }, checkBtn, revealBtn))
      add(card, feedback)
      add(card, reveal)
    }

    paint()
    return card
  }

  function dayDoneBlock(dayNumber) {
    var spec = byDay[dayNumber]
    var complete = progress.days[dayNumber] && progress.days[dayNumber].done
    var holder = el('div', { id: 'day-done' })
    if (!complete || !spec) return holder
    var next = dayNumber < TOTAL_DAYS ? byDay[dayNumber + 1] : null
    add(
      holder,
      el(
        'div',
        { class: 'next-day' },
        el(
          'div',
          {},
          el('h2', {
            text:
              dayNumber === TOTAL_DAYS
                ? 'All thirty stages cleared. Go build something.'
                : spec.boss
                  ? 'Boss down — stage clear.'
                  : 'Stage clear — day ' + dayNumber + ' done.',
          }),
          el('p', {
            text: next
              ? 'Next up: Day ' + next.day + ' — ' + next.title + '.'
              : 'Print the certificate, then keep the filing: your progress file exports from the Progress page.',
          }),
        ),
        el('div', { class: 'row' }, next ? el('a', { class: 'btn primary', href: '#/day/' + next.day }, 'Day ' + next.day, icon('arrow')) : el('a', { class: 'btn primary', href: '#/certificate' }, 'Certificate', icon('arrow'))),
      ),
    )
    return holder
  }

  function refreshDay(dayNumber) {
    var count = document.getElementById('quest-count')
    var spec = byDay[dayNumber]
    if (count && spec) count.textContent = clearedCount(dayNumber) + ' of ' + spec.quests.length + ' cleared'
    var slot = document.getElementById('day-done')
    if (slot) {
      slot.textContent = ''
      var fresh = dayDoneBlock(dayNumber)
      while (fresh.firstChild) slot.appendChild(fresh.firstChild)
    }
  }

  function clearedCount(dayNumber) {
    var entry = progress.days[dayNumber]
    if (!entry) return 0
    return byDay[dayNumber].quests.filter(function (quest) {
      return entry.quests[quest.id] === true
    }).length
  }

  function viewDay(dayNumber) {
    var spec = byDay[dayNumber]
    if (!spec) return viewMissing('There is no Day ' + dayNumber + '. The course runs from Day 1 to Day 30.')

    var container = el('div')
    add(
      container,
      el(
        'div',
        { class: 'breadcrumb' },
        el('a', { href: '#/', text: 'Map' }),
        el('span', { text: '/' }),
        el('span', { text: 'Day ' + dayNumber }),
      ),
    )

    var chips = el(
      'div',
      { class: 'chips' },
      el('span', { class: 'chip blue', text: 'Stage ' + stageLabel(dayNumber) }),
      el('span', { class: 'chip', text: spec.chapter }),
      el('span', { class: 'chip', text: spec.minutes + ' min' }),
      spec.boss ? el('span', { class: 'chip amber', text: 'Boss · +' + BOSS_XP + ' XP' }) : null,
      progress.days[dayNumber] && progress.days[dayNumber].done ? el('span', { class: 'chip mint', text: 'Cleared' }) : null,
    )

    add(
      container,
      el(
        'header',
        { class: 'day-head' },
        chips,
        el('h1', {}, 'Day ' + dayNumber + ' — ' + spec.title),
        el('p', { class: 'objective' }, richText(spec.objective)),
      ),
    )

    add(container, el('section', { class: 'block' }, el('h2', { text: "Today's lesson" }), teachCards(spec)))

    var questsSection = el('section', { class: 'block' })
    var questsHead = el(
      'div',
      { class: 'row', style: 'justify-content:space-between;margin-bottom:12px' },
      el('h2', { style: 'margin:0', text: 'Quests' }),
      el('span', { class: 'chip', id: 'quest-count', text: clearedCount(dayNumber) + ' of ' + spec.quests.length + ' cleared' }),
    )
    add(questsSection, questsHead)

    if (spec.hint) {
      var hintBox = el('div', { class: 'note', hidden: true, text: spec.hint })
      var hintBtn = el('button', { class: 'btn ghost small', type: 'button', text: 'Hint' })
      hintBtn.addEventListener('click', function () {
        hintBox.hidden = !hintBox.hidden
        hintBtn.textContent = hintBox.hidden ? 'Hint' : 'Hide hint'
      })
      add(questsSection, el('div', { style: 'margin-bottom:12px' }, hintBtn, hintBox))
    }

    var list = el('div', { class: 'quests' })
    spec.quests.forEach(function (quest, index) {
      add(list, questCard(spec, quest, index))
    })
    add(questsSection, list)
    add(questsSection, el('p', { id: 'quests-live', class: 'small muted', role: 'status', 'aria-live': 'polite', style: 'margin-top:12px' }))
    add(container, questsSection)

    add(container, dayDoneBlock(dayNumber))

    if (spec.extra) {
      add(container, el('p', { class: 'note' }, el('b', { text: 'Extra reps: ' }), richText(spec.extra)))
    }

    var nav = el('nav', { class: 'row', style: 'justify-content:space-between;margin-top:26px', 'aria-label': 'Days' })
    add(nav, dayNumber > 1 ? el('a', { class: 'btn ghost small', href: '#/day/' + (dayNumber - 1) }, '← Day ' + (dayNumber - 1)) : el('span'))
    add(nav, dayNumber < TOTAL_DAYS ? el('a', { class: 'btn ghost small', href: '#/day/' + (dayNumber + 1) }, 'Day ' + (dayNumber + 1) + ' →') : el('a', { class: 'btn ghost small', href: '#/certificate', text: 'Certificate →' }))
    add(container, nav)

    return container
  }

  /* ----------------------------------------------------------- certificate */

  function viewCertificate() {
    var done = daysDone()
    var complete = done === TOTAL_DAYS
    var container = el('div')
    add(container, el('h1', { class: 'no-print', style: 'margin:0 0 6px;font-size:26px', text: 'Certificate' }))
    add(container, el('p', { class: 'muted no-print', style: 'margin:0 0 18px' }, richText('Finish all 30 days to unlock the printable certificate. Progress is stored on this device only.')))

    if (!complete) {
      var next = nextDay()
      add(
        container,
        el(
          'div',
          { class: 'card' },
          el('h2', { text: done + ' of 30 days cleared' }),
          el('p', { text: 'The certificate appears here once every day is done. ' + (30 - done) + ' to go.' }),
          el('a', { class: 'btn primary', href: '#/day/' + next }, 'Continue Day ' + next, icon('arrow')),
        ),
      )
      return container
    }

    var nameInput = el('input', { type: 'text', id: 'cert-name', value: progress.name || '', placeholder: 'Your name' })
    nameInput.addEventListener('input', function () {
      progress.name = nameInput.value.slice(0, 80)
      saveProgress()
      var label = document.getElementById('cert-name-label')
      if (label) label.textContent = progress.name || 'Your name'
    })

    add(
      container,
      el(
        'div',
        { class: 'field no-print' },
        el('label', { for: 'cert-name', text: 'Name to print on the certificate' }),
        nameInput,
      ),
    )

    var cert = el(
      'section',
      { class: 'cert', 'aria-label': 'Certificate of completion' },
      icon('seal'),
      el('p', { class: 'kicker', text: 'CodeQuest · 30-day Python course' }),
      el('h1', { text: 'Certificate of completion' }),
      el('p', { class: 'small muted', text: 'This certifies that' }),
      el('div', { class: 'name', id: 'cert-name-label', text: progress.name || 'Your name' }),
      el('p', {
        class: 'body',
        text: 'completed thirty days of beginner Python — setup, programs, math, variables and input, conditionals, string handling, lists, loops, functions, dictionaries, and the math flashcard game — with every quest cleared.',
      }),
      el(
        'div',
        { class: 'meta' },
        el('span', { text: '30 days' }),
        el('span', { text: '·' }),
        el('span', { text: computeXp(progress) + ' XP' }),
        el('span', { text: '·' }),
        el('span', { text: 'Level ' + level() }),
        el('span', { text: '·' }),
        el('span', { text: new Date().toLocaleDateString() }),
      ),
      el('p', { class: 'small muted', style: 'margin-top:22px', text: 'Lessons follow Intro To Python Programming by John Elder (Codemy.com).' }),
    )
    add(container, cert)

    var printBtn = el('button', { class: 'btn primary no-print', type: 'button', style: 'margin-top:16px', text: 'Print or save as PDF' })
    printBtn.addEventListener('click', function () {
      window.print()
    })
    add(container, printBtn)
    return container
  }

  /* -------------------------------------------------------------- settings */

  function downloadProgress() {
    progress.xp = computeXp(progress)
    var blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' })
    var url = URL.createObjectURL(blob)
    var link = el('a', { href: url, download: 'codequest-progress.json' })
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(function () {
      URL.revokeObjectURL(url)
    }, 1000)
  }

  function viewSettings() {
    var container = el('div')
    add(container, el('h1', { style: 'margin:0 0 6px;font-size:26px', text: 'Your progress' }))
    add(container, el('p', { class: 'muted', style: 'margin:0 0 18px', text: 'Everything CodeQuest knows about you lives in this app on this device.' }))

    var importInput = el('input', { type: 'file', accept: 'application/json,.json', id: 'import-file' })
    importInput.addEventListener('change', function () {
      var file = importInput.files && importInput.files[0]
      if (!file) return
      var reader = new FileReader()
      reader.onload = function () {
        try {
          var parsed = JSON.parse(String(reader.result))
          if (!parsed || typeof parsed !== 'object' || !parsed.days) throw new Error('shape')
          progress = sanitize(parsed)
          saveProgress()
          importInput.value = ''
          render()
        } catch (error) {
          window.alert('That file did not look like a CodeQuest progress export.')
        }
      }
      reader.readAsText(file)
    })

    var resetBtn = el('button', { class: 'btn', type: 'button', text: 'Erase progress' })
    resetBtn.addEventListener('click', function () {
      if (!window.confirm('Erase all CodeQuest progress on this device? Export a copy first if you want one.')) return
      progress = emptyProgress()
      saveProgress()
      render()
    })

    add(
      container,
      el(
        'div',
        { class: 'card settings' },
        el('h2', { text: 'Saved on this device' }),
        el(
          'p',
          { class: 'small' },
          el('span', { class: 'chip ' + (storageOk ? 'mint' : 'amber'), text: storageOk ? 'localStorage available' : 'memory only — export before closing' }),
        ),
        el('p', { text: 'Days cleared: ' + daysDone() + ' of 30 · XP: ' + computeXp(progress) + ' · streak: ' + (progress.streak || 0) + ' day(s).' }),
        el('div', { class: 'row' }, el('button', { class: 'btn', type: 'button', text: 'Export progress file', onclick: downloadProgress }), el('label', { class: 'btn ghost', for: 'import-file', text: 'Import a progress file' })),
        importInput,
      ),
    )

    add(
      container,
      el(
        'div',
        { class: 'card danger' },
        el('h2', { text: 'Start over' }),
        el('p', { class: 'small muted', text: 'Erasing removes every cleared quest, your XP and your streak from this device. It cannot be undone without an export.' }),
        resetBtn,
      ),
    )

    return container
  }

  /* ----------------------------------------------------------------- about */

  function viewAbout() {
    return el(
      'div',
      {},
      el('h1', { style: 'margin:0 0 6px;font-size:26px', text: 'About CodeQuest' }),
      el('p', { class: 'muted', style: 'margin:0 0 18px', text: 'A thirty-day beginner Python course that runs as one page.' }),
      el(
        'div',
        { class: 'card' },
        el('h2', { text: 'Where the lessons come from' }),
        el('p', {}, richText('The curriculum follows **Intro To Python Programming** by John Elder (Codemy.com), chapter by chapter: environment setup, your first program, math and variables, input, IF/ELIF, string methods, lists, loops, functions, dictionaries, and the math flashcard game. Code examples are the book\'s own short snippets, credited here; the teaching notes are written for this app.')),
        el('p', { class: 'small muted', text: 'This is an independent study aid and is not published by or affiliated with Codemy.com.' }),
      ),
      el(
        'div',
        { class: 'card' },
        el('h2', { text: 'How answers are checked' }),
        el('p', {}, richText('There is no Python interpreter inside this app. Each quest compares what you typed against the accepted answers — ignoring spacing, quote style, capitalisation and comments — so **Build it** quests ask you to run the real program in your own terminal.')),
        el('p', { class: 'small muted', text: 'Progress is stored in localStorage. Nothing is uploaded, and there is no account.' }),
      ),
      el(
        'div',
        { class: 'card' },
        el('h2', { text: 'What is not here' }),
        el('p', { class: 'small muted', text: 'No frameworks, no bundler, no analytics, no fonts or icons fetched from a CDN, no external requests of any kind. The macOS and Windows shells are built from each operating system\'s own tooling.' }),
        el('p', { class: 'small muted', text: 'Keyboard: every control is a real button, radio, checkbox or text field. Tab moves forward, Shift+Tab back, Enter activates. Reading the map never needs a mouse.' }),
      ),
      el('p', { class: 'attrib' }, 'Course data lives in content/week1.js … week4.js. Add a day by following the shape documented in AGENTS.md.'),
    )
  }

  function viewMissing(reason) {
    return el(
      'div',
      { class: 'card' },
      el('h2', { text: 'That page is not here' }),
      el('p', { text: reason || 'Check the link, or head back to the map.' }),
      el('a', { class: 'btn primary', href: '#/', text: 'Back to the map' }),
    )
  }

  function viewBroken() {
    return el(
      'div',
      { class: 'card' },
      el('h2', { text: 'The course files did not load' }),
      el('p', { text: 'The lesson data (content/week1.js … week4.js) is missing or did not parse, so there is nothing to show. Re-copy the app folder and reload.' }),
    )
  }

  /* --------------------------------------------------------------- routing */

  function parseRoute() {
    var raw = (window.location.hash || '').replace(/^#\/?/, '')
    if (!raw) return { name: 'map' }
    var parts = raw.split('/')
    if (parts[0] === 'day' && parts[1]) return { name: 'day', day: Number(parts[1]) }
    if (parts[0] === 'certificate') return { name: 'certificate' }
    if (parts[0] === 'settings') return { name: 'settings' }
    if (parts[0] === 'about') return { name: 'about' }
    return { name: 'missing' }
  }

  function titleFor(route) {
    if (route.name === 'day' && byDay[route.day]) return 'Day ' + route.day + ' · ' + byDay[route.day].title + ' · CodeQuest'
    if (route.name === 'certificate') return 'Certificate · CodeQuest'
    if (route.name === 'settings') return 'Your progress · CodeQuest'
    if (route.name === 'about') return 'About · CodeQuest'
    return 'CodeQuest — 30 days of Python'
  }

  function render() {
    var route = parseRoute()
    renderHeader(route)
    var main = document.getElementById('main')
    if (!main) return
    main.textContent = ''
    var view
    if (!course.length) view = viewBroken()
    else if (route.name === 'day') view = viewDay(route.day)
    else if (route.name === 'certificate') view = viewCertificate()
    else if (route.name === 'settings') view = viewSettings()
    else if (route.name === 'about') view = viewAbout()
    else if (route.name === 'missing') view = viewMissing()
    else view = viewMap()
    add(main, view)
    document.title = titleFor(route)
    window.scrollTo(0, 0)
    if (route.name === 'day') main.focus({ preventScroll: true })
  }

  window.addEventListener('hashchange', render)
  render()
})()
