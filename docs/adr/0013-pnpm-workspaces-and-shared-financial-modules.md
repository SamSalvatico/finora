# pnpm workspaces and shared financial modules

Use pnpm workspaces with one root lockfile and workspace:* local dependencies. Separate apps/web, apps/api, and apps/mobile, with packages/domain for financial types and rules, packages/data for SQLite schema, migrations, records and JSON backups, and packages/sync for change tracking and synchronization behavior.

Share financial behavior and migrations while keeping web and mobile interfaces separate. Shared packages cannot import apps; domain must not depend on React, Fastify, SQLite, or platform APIs. Isolate SQLite driver differences behind a small interface, and keep platform-specific Drive authorization, secure storage, and transport adapters in apps. This moves responsibilities out of the current mixed server/client/shared layout without creating a shared UI package or duplicating financial rules.

Start with pnpm scripts; additional build orchestration is deferred until required. Preserve Fastify autoload plugins and dedicated route folders under apps/api/src.

During the initial folder move, retain the existing Node persistence implementation behind explicit @financial-life/data/node/* exports. These entry points are not mobile-compatible. Extracting the portable database interface and adding the Expo SQLite adapter belong to the mobile stage. Create apps/mobile and packages/sync when their implementations begin.
