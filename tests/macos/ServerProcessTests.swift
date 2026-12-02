import Foundation
import Darwin

@main
struct ServerProcessTests {
    @MainActor static func main() {
        let arguments = CommandLine.arguments
        let server = ServerProcess(
            resourcesDirectory: URL(fileURLWithPath: arguments[1]),
            dataDirectory: URL(fileURLWithPath: arguments[2]),
            port: Int(arguments[3])!
        )
        server.onReady = { url in
            print("READY:\(url.absoluteString)")
            fflush(stdout)
        }
        server.onExit = { status in
            print("EXIT:\(status)")
            fflush(stdout)
            exit(status)
        }
        do {
            guard try server.start() else {
                print("ALREADY_RUNNING")
                exit(0)
            }
            print("PID:\(server.processIdentifier)")
            fflush(stdout)
        } catch {
            fputs("START_ERROR:\(error.localizedDescription)\n", stderr)
            exit(1)
        }
        let input = DispatchSource.makeReadSource(fileDescriptor: STDIN_FILENO, queue: .main)
        input.setEventHandler {
            var bytes = [UInt8](repeating: 0, count: 100)
            let count = read(STDIN_FILENO, &bytes, bytes.count)
            if count <= 0 || String(decoding: bytes.prefix(max(0, count)), as: UTF8.self).contains("quit") {
                input.cancel()
                server.stop()
            }
        }
        input.resume()
        RunLoop.main.run()
    }
}
