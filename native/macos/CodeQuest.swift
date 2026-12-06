// CodeQuest for macOS — AppKit + WKWebView, system frameworks only.
//
// The course is bundled into Contents/Resources/web. It is served to the web
// view from a tiny in-process HTTP server on a stable loopback port, rather
// than loaded from file://, because a file URL has a null origin in WebKit and
// localStorage (the learner's progress) would not survive a quit. The server
// binds 127.0.0.1 only and is started and stopped with the app.

import AppKit
import Network
import WebKit

// MARK: - Loopback server

final class LocalServer {
    private let queue = DispatchQueue(label: "com.codequest.server")
    private let root: URL
    private var listener: NWListener?
    private var connections: [ObjectIdentifier: NWConnection] = [:]
    private static let basePort: UInt16 = 47813

    init(root: URL) {
        self.root = root
    }

    /// Starts on the first free port in a small range and returns it.
    func start() -> UInt16? {
        for offset in 0..<5 {
            let candidate = Self.basePort + UInt16(offset)
            guard let endpoint = NWEndpoint.Port(rawValue: candidate) else { continue }

            let parameters = NWParameters.tcp
            parameters.allowLocalEndpointReuse = true
            parameters.requiredLocalEndpoint = .hostPort(host: .ipv4(.loopback), port: endpoint)

            guard let listener = try? NWListener(using: parameters) else { continue }

            let ready = DispatchSemaphore(value: 0)
            var started = false
            listener.stateUpdateHandler = { state in
                switch state {
                case .ready:
                    started = true
                    ready.signal()
                case .failed, .cancelled:
                    ready.signal()
                default:
                    break
                }
            }
            listener.newConnectionHandler = { [weak self] connection in
                self?.accept(connection)
            }
            listener.start(queue: queue)
            _ = ready.wait(timeout: .now() + 1.5)

            if started {
                self.listener = listener
                return candidate
            }
            listener.cancel()
        }
        return nil
    }

    func stop() {
        listener?.cancel()
        listener = nil
        for connection in connections.values {
            connection.cancel()
        }
        connections.removeAll()
    }

    private func accept(_ connection: NWConnection) {
        connections[ObjectIdentifier(connection)] = connection
        connection.stateUpdateHandler = { [weak self] state in
            switch state {
            case .failed, .cancelled:
                self?.forget(connection)
            default:
                break
            }
        }
        connection.start(queue: queue)
        receive(connection, buffer: Data())
    }

    private func forget(_ connection: NWConnection) {
        connections[ObjectIdentifier(connection)] = nil
    }

    private func receive(_ connection: NWConnection, buffer: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] chunk, _, isComplete, error in
            guard let self else { return }
            var buffer = buffer
            if let chunk { buffer.append(chunk) }

            if let headerEnd = buffer.range(of: Data("\r\n\r\n".utf8)) {
                let head = String(decoding: buffer[..<headerEnd.lowerBound], as: UTF8.self)
                self.respond(head: head, on: connection)
                return
            }
            if error != nil || isComplete {
                connection.cancel()
                return
            }
            self.receive(connection, buffer: buffer)
        }
    }

    private func respond(head: String, on connection: NWConnection) {
        let requestLine = head.components(separatedBy: "\r\n").first ?? ""
        let tokens = requestLine.split(separator: " ").map(String.init)
        let rawPath = tokens.count > 1 ? tokens[1] : "/"
        let path = rawPath.split(separator: "?").first.map(String.init) ?? "/"
        let decoded = path.removingPercentEncoding ?? path
        let relative = decoded == "/" ? "index.html" : String(decoded.drop { $0 == "/" })

        let payload: Data
        if relative.contains("..") {
            payload = Self.response(status: "403 Forbidden", type: "text/plain; charset=utf-8", body: Data("Forbidden".utf8))
        } else {
            let file = root.appendingPathComponent(relative)
            if let body = try? Data(contentsOf: file) {
                payload = Self.response(status: "200 OK", type: Self.mimeType(for: relative), body: body)
            } else {
                payload = Self.response(status: "404 Not Found", type: "text/plain; charset=utf-8", body: Data("Not found".utf8))
            }
        }

        connection.send(content: payload, completion: .contentProcessed { [weak self] _ in
            connection.cancel()
            self?.forget(connection)
        })
    }

    private static func mimeType(for path: String) -> String {
        switch (path as NSString).pathExtension.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "ico": return "image/x-icon"
        default: return "application/octet-stream"
        }
    }

    private static func response(status: String, type: String, body: Data) -> Data {
        var header = "HTTP/1.1 \(status)\r\n"
        header += "Content-Type: \(type)\r\n"
        header += "Content-Length: \(body.count)\r\n"
        header += "Cache-Control: no-store\r\n"
        header += "Connection: close\r\n\r\n"
        var data = Data(header.utf8)
        data.append(body)
        return data
    }
}

// MARK: - App

final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate {
    private var window: NSWindow!
    private var webView: WKWebView!
    private var server: LocalServer?
    private var pendingSelftest: String?
    private var selftestFinished = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        // Native smoke test: --selftest=read | --selftest=play
        // Runs the real page in the real web view, without showing a window, and
        // prints one JSON line. Used to prove that progress survives a relaunch.
        if let mode = Self.requestedSelftest() {
            NSApp.setActivationPolicy(.accessory)
            let configuration = WKWebViewConfiguration()
            configuration.websiteDataStore = .default()
            configuration.defaultWebpagePreferences.allowsContentJavaScript = true
            webView = WKWebView(
                frame: NSRect(x: 0, y: 0, width: 1180, height: 820),
                configuration: configuration
            )
            webView.navigationDelegate = self
            pendingSelftest = mode
            loadCourse()
            DispatchQueue.main.asyncAfter(deadline: .now() + 30) { [weak self] in
                guard let self, !self.selftestFinished else { return }
                print("SELFTEST timeout")
                exit(1)
            }
            return
        }

        buildMenu()

        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.defaultWebpagePreferences.allowsContentJavaScript = true

        webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.uiDelegate = self

        window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1180, height: 820),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "CodeQuest"
        window.minSize = NSSize(width: 900, height: 640)
        window.contentView = webView
        window.setFrameAutosaveName("CodeQuestMain")
        window.center()
        window.makeKeyAndOrderFront(nil)

        loadCourse()
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    func applicationWillTerminate(_ notification: Notification) {
        server?.stop()
    }

    private func loadCourse() {
        guard let webRoot = Bundle.main.resourceURL?.appendingPathComponent("web") else {
            presentMissingBundle()
            return
        }

        let local = LocalServer(root: webRoot)
        if let port = local.start() {
            server = local
            // A stable loopback origin keeps localStorage between launches.
            if let url = URL(string: "http://127.0.0.1:\(port)/index.html") {
                webView.load(URLRequest(url: url))
                return
            }
        }

        // Fallback: still runs, but progress is memory-only for this session.
        let index = webRoot.appendingPathComponent("index.html")
        guard FileManager.default.fileExists(atPath: index.path) else {
            presentMissingBundle()
            return
        }
        webView.loadFileURL(index, allowingReadAccessTo: webRoot)
    }

    private func presentMissingBundle() {
        let alert = NSAlert()
        alert.messageText = "CodeQuest could not find its lessons"
        alert.informativeText =
            "Contents/Resources/web is missing from the app bundle. Rebuild it with native/macos/build.sh."
        alert.runModal()
        NSApp.terminate(nil)
    }

    // MARK: - Native smoke test

    private static func requestedSelftest() -> String? {
        for argument in CommandLine.arguments where argument.hasPrefix("--selftest=") {
            let mode = String(argument.dropFirst("--selftest=".count))
            if mode == "read" || mode == "play" { return mode }
        }
        return nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let mode = pendingSelftest else { return }
        pendingSelftest = nil
        runSelftest(mode)
    }

    private func runSelftest(_ mode: String) {
        let script = mode == "play" ? Self.playScript : Self.readScript
        webView.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { [weak self] result in
            guard let self, !self.selftestFinished else { return }
            self.selftestFinished = true
            switch result {
            case .success(let value):
                if let data = try? JSONSerialization.data(withJSONObject: value, options: [.sortedKeys]),
                   let text = String(data: data, encoding: .utf8) {
                    print("SELFTEST \(text)")
                    exit(0)
                }
                print("SELFTEST unreadable result")
                exit(1)
            case .failure(let error):
                print("SELFTEST error: \(error.localizedDescription)")
                exit(1)
            }
        }
    }

    /// Reads what the learner would see: header chips, the map's ticks and a
    /// day's check marks, straight out of the running app.
    private static let readScript = """
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const raw = localStorage.getItem('codequest.progress.v1');
    location.hash = '#/';
    await sleep(300);
    const chips = Array.from(document.querySelectorAll('#header-chips .chip')).map((chip) => chip.textContent.trim());
    const ticked = Array.from(document.querySelectorAll('.tile.done')).map((tile) => tile.getAttribute('aria-label'));
    const nextTile = document.querySelector('.tile.next') ? document.querySelector('.tile.next').getAttribute('aria-label') : null;
    const cta = document.querySelector('.hero .btn.primary') ? document.querySelector('.hero .btn.primary').textContent.trim() : null;
    location.hash = '#/day/1';
    await sleep(300);
    const cleared = document.querySelectorAll('.quest.cleared').length;
    const count = document.getElementById('quest-count');
    const banner = document.querySelector('.next-day h2');
    return {
      origin: location.origin,
      stored: raw ? JSON.parse(raw) : null,
      chips: chips,
      tickedDays: ticked,
      nextTile: nextTile,
      cta: cta,
      day1Cleared: cleared,
      day1Count: count ? count.textContent : null,
      day1Banner: banner ? banner.textContent : null
    };
    """

    /// Plays Day 1 by driving the page's own controls: radios, the gap input,
    /// the checkboxes and each quest's Check button.
    private static let playScript = """
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    location.hash = '#/day/1';
    await sleep(350);
    const spec = globalThis.COURSE.find((entry) => entry.day === 1);
    for (let index = 0; index < spec.quests.length; index += 1) {
      const card = Array.from(document.querySelectorAll('.quest')).find((node) => node.getAttribute('aria-label') === 'Quest ' + (index + 1));
      if (!card) continue;
      const quest = spec.quests[index];
      if (quest.type === 'choice' || quest.type === 'debug') {
        card.querySelectorAll('input[type=radio]')[quest.answer].checked = true;
      } else if (quest.type === 'blanks') {
        const gaps = card.querySelectorAll('.blank-code input');
        quest.slots.forEach((alternatives, slot) => { gaps[slot].value = alternatives[0]; });
      } else if (quest.type === 'type' || quest.type === 'predict') {
        card.querySelector('input[type=text]').value = quest.accept[0];
      } else if (quest.type === 'project') {
        card.querySelectorAll('input[type=checkbox]').forEach((box) => { box.checked = true; });
      }
      card.querySelector('button.btn.primary').click();
    }
    await sleep(250);
    const raw = localStorage.getItem('codequest.progress.v1');
    return {
      xp: raw ? JSON.parse(raw).xp : null,
      day1: raw ? JSON.parse(raw).days['1'] : null,
      cleared: document.querySelectorAll('.quest.cleared').length,
      banner: document.querySelector('.next-day h2') ? document.querySelector('.next-day h2').textContent : null
    };
    """

    // The course is offline by design: anything on the web leaves the app.
    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url,
              let scheme = url.scheme?.lowercased() else {
            decisionHandler(.allow)
            return
        }
        if scheme == "http" || scheme == "https" {
            let isLocal = url.host == "127.0.0.1" || url.host == "localhost"
            if !isLocal {
                NSWorkspace.shared.open(url)
                decisionHandler(.cancel)
                return
            }
        }
        decisionHandler(.allow)
    }

    @objc private func reloadApp(_ sender: Any?) {
        webView.reload()
    }

    @objc private func zoomIn(_ sender: Any?) {
        webView.pageZoom = min(2.0, webView.pageZoom + 0.1)
    }

    @objc private func zoomOut(_ sender: Any?) {
        webView.pageZoom = max(0.6, webView.pageZoom - 0.1)
    }

    @objc private func zoomReset(_ sender: Any?) {
        webView.pageZoom = 1.0
    }

    private func buildMenu() {
        let mainMenu = NSMenu()

        let appItem = NSMenuItem()
        let appMenu = NSMenu()
        appMenu.addItem(
            withTitle: "About CodeQuest",
            action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)),
            keyEquivalent: ""
        )
        appMenu.addItem(.separator())
        appMenu.addItem(
            withTitle: "Hide CodeQuest",
            action: #selector(NSApplication.hide(_:)),
            keyEquivalent: "h"
        )
        appMenu.addItem(
            withTitle: "Quit CodeQuest",
            action: #selector(NSApplication.terminate(_:)),
            keyEquivalent: "q"
        )
        appItem.submenu = appMenu
        mainMenu.addItem(appItem)

        let editItem = NSMenuItem()
        let editMenu = NSMenu(title: "Edit")
        editMenu.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
        editMenu.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
        editMenu.addItem(.separator())
        editMenu.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(
            withTitle: "Select All",
            action: #selector(NSText.selectAll(_:)),
            keyEquivalent: "a"
        )
        editItem.submenu = editMenu
        mainMenu.addItem(editItem)

        let viewItem = NSMenuItem()
        let viewMenu = NSMenu(title: "View")
        let reload = NSMenuItem(title: "Reload", action: #selector(reloadApp(_:)), keyEquivalent: "r")
        reload.target = self
        viewMenu.addItem(reload)
        viewMenu.addItem(.separator())
        for (title, action, key) in [
            ("Zoom In", #selector(zoomIn(_:)), "+"),
            ("Zoom Out", #selector(zoomOut(_:)), "-"),
            ("Actual Size", #selector(zoomReset(_:)), "0"),
        ] {
            let item = NSMenuItem(title: title, action: action, keyEquivalent: key)
            item.target = self
            viewMenu.addItem(item)
        }
        viewItem.submenu = viewMenu
        mainMenu.addItem(viewItem)

        let windowItem = NSMenuItem()
        let windowMenu = NSMenu(title: "Window")
        windowMenu.addItem(
            withTitle: "Minimize",
            action: #selector(NSWindow.miniaturize(_:)),
            keyEquivalent: "m"
        )
        windowMenu.addItem(withTitle: "Zoom", action: #selector(NSWindow.zoom(_:)), keyEquivalent: "")
        windowItem.submenu = windowMenu
        mainMenu.addItem(windowItem)

        NSApp.mainMenu = mainMenu
        NSApp.windowsMenu = windowMenu
    }
}

let application = NSApplication.shared
let delegate = AppDelegate()
application.delegate = delegate
application.setActivationPolicy(.regular)
application.run()
