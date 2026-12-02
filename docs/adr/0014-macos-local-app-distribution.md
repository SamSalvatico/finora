# Distribute a local macOS app to an initial pilot group

Confirmed on 2026-12-02: distribute the existing web interface and Fastify server as an installed macOS app for a small group of nontechnical users. Each person keeps financial data on their own computer, and the installation handles server startup without terminal commands or separate developer-tool setup. This extends ADR 0003's local application model with desktop distribution; a hosted service is outside this initial release.

Start with macOS to validate installation and support before adding other operating systems. Launching the app starts Fastify and opens the interface in the user's normal browser. Google Drive sync remains optional, with application configuration managed by the distributor rather than each recipient. The existing recovery secret requirement remains in force.

Pilot updates use replacement app downloads and preserve existing local data. Defer Developer ID signing and Apple notarization for this pilot. This simplifies release preparation but can require a recipient to approve the app in macOS Privacy & Security settings before first use. See [Apple's opening guidance](https://support.apple.com/en-us/102445).

The initial pilot supports Apple Silicon Macs (M1 and newer). Use Google External Testing with distributor-managed test users; the owner accepts sign-in renewal after seven days. See [Google's refresh-token rules](https://developers.google.com/identity/protocols/oauth2#expiration). This records the intended audience configuration, not a verified change to a Google project.

Defer simplified setup for automatic EODHD price downloads. Manual pricing and existing price imports remain available. Closing the browser tab leaves Fastify running; choosing Quit in the launcher stops it safely.

The owner confirmed the requirements and packaging design on 2026-12-02. The design interview is complete. The [macOS packager and launcher](../macos-distribution.md) implement this design. Automated archive tests cover native startup, isolated dependencies, financial writes, backup restore, app relocation, replacement, and shutdown. Finder launch, Google consent, and the minimum macOS version still need separate-Mac verification before pilot delivery.

## Accepted packaging design

Distribute a ZIP containing a macOS app with a small native launcher, an Apple Silicon Node runtime, and the required application files. The launcher starts Fastify on loopback, waits for readiness, and opens the default browser. It remains available for Quit and stops its own server process on exit. Reopening the app must reuse its existing instance. An occupied port or startup failure must produce a clear message without opening an unrelated service.

Store the database and writable application state in the user's Application Support directory, outside the app bundle. Preserve existing backup, restore, encryption, and synchronization rules. Package only selected application files and the intended OAuth application configuration. Exclude developer financial data, personal credentials, tokens, recovery secrets, and local synchronization state.

Preserve the API's runtime directory structure, embedded migrations, shared package resolution, and OAuth helper files. Keep shared TypeScript package sources outside dependency paths where Node refuses type stripping. See [Node's TypeScript dependency rules](https://nodejs.org/api/typescript.html#type-stripping-in-dependencies). Verify the bundled native SQLite module against the bundled Node runtime. A production dependency copy alone does not establish a working package.

Use the ordinary Node 26.13 arm64 runtime as the initial packaging candidate. Its supported minimum is macOS 13.5, subject to launcher and clean-machine verification. See [Node 26.13 platform requirements](https://github.com/nodejs/node/blob/v26.13.0/BUILDING.md#platform-list). Validate launch, persistence, shutdown, replacement updates, imports, restore, and Google authorization on a Mac without developer tools before pilot delivery. Require Quit before app replacement, preserve Keychain identity, and verify database schema compatibility when changing versions.
