import AppKit

@MainActor
final class ApplicationDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate {
    private var server: ServerProcess?
    private var quitting = false
    private let openNotification = NSNotification.Name("app.financiallife.desktop.open")
    private var openItem: NSMenuItem?
    private var setupItem: NSMenuItem?
    private var resetItem: NSMenuItem?

    private var canSetUpPIN: Bool {
        !quitting && server?.serverURL != nil && server?.needsSetup == true
    }

    private var defaultBrowserSupportsBrandedHostname: Bool {
        let address = URL(string: "http://\(ServerProcess.brandedHostname)")!
        guard let application = NSWorkspace.shared.urlForApplication(toOpen: address) else { return false }
        switch Bundle(url: application)?.bundleIdentifier {
        case "com.google.Chrome", "org.chromium.Chromium", "com.microsoft.edgemac", "com.brave.Browser",
             "com.vivaldi.Vivaldi", "com.operasoftware.Opera", "org.mozilla.firefox":
            return true
        case "com.apple.Safari", "com.apple.SafariTechnologyPreview":
            if #available(macOS 26.0, *) { return true }
            return false
        default:
            return false
        }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let menu = NSMenu(), appItem = NSMenuItem(), appMenu = NSMenu()
        let open = NSMenuItem(title: "Open Vault In Time", action: #selector(openBrowser), keyEquivalent: "o")
        open.target = self
        open.isEnabled = false
        appMenu.autoenablesItems = false
        appMenu.delegate = self
        appMenu.addItem(open)
        let setup = NSMenuItem(title: "Set up app PIN…", action: #selector(setUpPIN), keyEquivalent: "")
        setup.target = self
        setup.isHidden = true
        setupItem = setup
        appMenu.addItem(setup)
        let reset = NSMenuItem(title: "Reset app PIN…", action: #selector(resetPIN), keyEquivalent: "")
        reset.target = self
        reset.isEnabled = false
        resetItem = reset
        appMenu.addItem(reset)
        appMenu.addItem(.separator())
        appMenu.addItem(NSMenuItem(title: "Quit Vault In Time", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
        appItem.submenu = appMenu
        menu.addItem(appItem)
        NSApp.mainMenu = menu
        openItem = open
        DistributedNotificationCenter.default().addObserver(self, selector: #selector(openBrowser), name: openNotification, object: nil)
        do {
            guard let resources = Bundle.main.resourceURL else { throw CocoaError(.fileNoSuchFile) }
            let support = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            let owner = ServerProcess(
                resourcesDirectory: resources,
                dataDirectory: support.appendingPathComponent("Financial Life", isDirectory: true),
                useBrandedHostname: defaultBrowserSupportsBrandedHostname
            )
            server = owner
            owner.onReady = { [weak self] _ in
                guard let self else { return }
                self.openItem?.isEnabled = true
                self.resetItem?.isEnabled = true
                if self.canSetUpPIN { self.setUpPIN() }
                else { self.openBrowser() }
            }
            owner.onExit = { [weak self] _ in
                guard let self else { return }
                if self.quitting { NSApp.reply(toApplicationShouldTerminate: true) }
                else {
                    self.fail("The local server stopped. Quit other copies and reopen Vault In Time. Details are in Library/Application Support/Financial Life/server.log.")
                }
            }
            if try !owner.start() {
                DistributedNotificationCenter.default().postNotificationName(openNotification, object: nil, userInfo: nil, deliverImmediately: true)
                NSApp.terminate(nil)
            }
        } catch {
            fail("Vault In Time could not start. Check that the app is fully extracted and that your user folder is writable.\n\n" + error.localizedDescription)
        }
    }

    func menuNeedsUpdate(_ menu: NSMenu) {
        setupItem?.isHidden = !canSetUpPIN
    }

    @objc private func setUpPIN() {
        guard canSetUpPIN else { return }
        openAccess(purpose: "setup")
    }

    private func openAccess(purpose: String) {
        do {
            guard let server else { return }
            let url = try server.accessURL(purpose: purpose)
            if NSWorkspace.shared.open(url) { return }
        } catch {
            if purpose == "setup" && !canSetUpPIN { return }
        }
        let alert = NSAlert()
        alert.messageText = purpose == "setup" ? "Could not open PIN setup" : "Could not open PIN recovery"
        let action = purpose == "setup" ? "Set up app PIN…" : "Reset app PIN…"
        alert.informativeText = "Choose \(action) from the Vault In Time menu to try again."
        alert.runModal()
    }

    @objc private func resetPIN() {
        guard !quitting, server?.serverURL != nil else { return }
        let alert = NSAlert()
        alert.messageText = "Reset the app PIN on this device?"
        alert.informativeText = "This locks every browser session and opens local PIN recovery. Your financial data is preserved."
        alert.addButton(withTitle: "Reset app PIN")
        alert.addButton(withTitle: "Cancel")
        if alert.runModal() == .alertFirstButtonReturn { openAccess(purpose: "recover") }
    }

    @objc private func openBrowser() {
        guard !quitting, let url = server?.serverURL else { return }
        if !NSWorkspace.shared.open(url) {
            let alert = NSAlert()
            alert.messageText = "Could not open the browser"
            alert.informativeText = "Choose Open Vault In Time from the app menu to try again."
            alert.runModal()
        }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        openBrowser()
        return true
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        guard let server, server.isRunning else { return .terminateNow }
        quitting = true
        openItem?.isEnabled = false
        resetItem?.isEnabled = false
        openItem?.title = "Stopping Vault In Time…"
        server.stop()
        return .terminateLater
    }

    private func fail(_ message: String) {
        let alert = NSAlert()
        alert.messageText = "Vault In Time could not run"
        alert.informativeText = message
        NSApp.activate(ignoringOtherApps: true)
        alert.runModal()
        NSApp.terminate(nil)
    }
}

let application = NSApplication.shared
let delegate = ApplicationDelegate()
application.setActivationPolicy(.regular)
application.delegate = delegate
application.run()
