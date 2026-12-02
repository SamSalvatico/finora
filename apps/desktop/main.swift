import AppKit

@MainActor
final class ApplicationDelegate: NSObject, NSApplicationDelegate {
    private var server: ServerProcess?
    private var quitting = false
    private let openNotification = NSNotification.Name("app.financiallife.desktop.open")
    private var openItem: NSMenuItem?

    func applicationDidFinishLaunching(_ notification: Notification) {
        let menu = NSMenu(), appItem = NSMenuItem(), appMenu = NSMenu()
        let open = NSMenuItem(title: "Open Financial Life", action: #selector(openBrowser), keyEquivalent: "o")
        open.target = self
        open.isEnabled = false
        appMenu.autoenablesItems = false
        appMenu.addItem(open)
        appMenu.addItem(.separator())
        appMenu.addItem(NSMenuItem(title: "Quit Financial Life", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
        appItem.submenu = appMenu
        menu.addItem(appItem)
        NSApp.mainMenu = menu
        openItem = open
        DistributedNotificationCenter.default().addObserver(self, selector: #selector(openBrowser), name: openNotification, object: nil)
        do {
            guard let resources = Bundle.main.resourceURL else { throw CocoaError(.fileNoSuchFile) }
            let support = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            let owner = ServerProcess(resourcesDirectory: resources, dataDirectory: support.appendingPathComponent("Financial Life", isDirectory: true))
            server = owner
            owner.onReady = { [weak self] _ in
                self?.openItem?.isEnabled = true
                self?.openBrowser()
            }
            owner.onExit = { [weak self] _ in
                guard let self else { return }
                if self.quitting { NSApp.reply(toApplicationShouldTerminate: true) }
                else {
                    self.fail("The local server stopped. Another app may be using port 3000. Quit other copies and reopen Financial Life. Details are in Library/Application Support/Financial Life/server.log.")
                }
            }
            if try !owner.start() {
                DistributedNotificationCenter.default().postNotificationName(openNotification, object: nil, userInfo: nil, deliverImmediately: true)
                NSApp.terminate(nil)
            }
        } catch {
            fail("Financial Life could not start. Check that the app is fully extracted and that your user folder is writable.\n\n" + error.localizedDescription)
        }
    }

    @objc private func openBrowser() {
        guard !quitting, let url = server?.serverURL else { return }
        if !NSWorkspace.shared.open(url) {
            let alert = NSAlert()
            alert.messageText = "Could not open the browser"
            alert.informativeText = "Choose Open Financial Life from the app menu to try again."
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
        openItem?.title = "Stopping Financial Life…"
        server.stop()
        return .terminateLater
    }

    private func fail(_ message: String) {
        let alert = NSAlert()
        alert.messageText = "Financial Life could not run"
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
