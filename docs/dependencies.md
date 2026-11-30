# Dependency baseline

Checked against npm metadata on 2026-11-26. These are stable `latest` releases with compatible declared engines and required peers for the selected local runtime. This is a design baseline, not an installed or build-tested dependency set; resolve and verify the lockfile when implementation starts.

## Runtime and package policy

The local environment has Node 26.13.0 and pnpm 12.18.0 on macOS arm64. Use pnpm workspaces with one committed pnpm-lock.yaml, exact direct dependency versions, and workspace:* local dependencies. Use Node's native support for erasable TypeScript in backend development and tests, with separate TypeScript checking; Vite builds the React UI.

Use the latest stable versions compatible with the runtime and each other. Exclude alpha, beta, canary, and other prereleases even when newer. For example, Fastify `latest` is 5.12.8 while `next` points at 6.0.0-alpha.6. If implementation starts later, recheck metadata rather than treating this dated list as permanent.

## Application dependencies

| Package | Verified stable version | Purpose / compatibility |
| --- | --- | --- |
| fastify | 5.12.8 | Backend API and validation; Fastify v5 requires Node 20+ |
| @fastify/static | 11.0.0 | Serve the built UI; tagged plugin declares Fastify 5.x |
| react | 19.3.1 | UI |
| react-dom | 19.3.1 | Matches React |
| react-is | 19.3.1 | Match React version as required by Recharts |
| better-sqlite3 | 13.2.0 | Direct SQLite access; Node >=22 |
| decimal.js | 10.6.0 | Financial decimal arithmetic |
| recharts | 3.11.1 | Charts; declared React peers include React 19 |

## Development dependencies

| Package | Verified stable version | Purpose / compatibility |
| --- | --- | --- |
| vite | 8.4.0 | UI development/build; Node ^20.19.0 or >=22.12.0 |
| @vitejs/plugin-react | 6.3.0 | React integration; requires Vite ^8 and the same Node range |
| typescript | 7.0.2 | Type checking |
| @types/node | 26.6.11 | Node types for the selected major |
| @types/react | 19.3.3 | React types |
| @types/react-dom | 19.3.0 | React DOM types; accepts @types/react ^19.3.0 |
| @types/better-sqlite3 | 9.6.0 | Driver declarations; better-sqlite3 13.2.0 does not bundle types |
| @playwright/test | 1.65.1 | Focused keyboard/paste browser verification; Node >=20 |

Vite's additional peers are optional. The React plugin's OXC/Babel/compiler integration peers are optional. Do not install optional integrations without an actual need. Node's test runner and Fastify.inject cover calculations/API checks without a separate backend test framework.

## SQLite choice and remaining verification

The built-in node:sqlite module works in this environment, but the current official documentation marks it as release candidate. Select the stable better-sqlite3 package for this design. Its current release uses bundled platform prebuilds, including macOS arm64; older assumptions about a mandatory install-time native compilation step do not describe this release.

The packages have not been installed. A real install, TypeScript check, native SQLite open/write/reopen check, application build, and keyboard/paste workflow check are still required. Declared compatibility is evidence for selecting the baseline, not proof that the application works.

## Primary references

- Versions and engines were queried using `npm view <package>@latest`; [npm registry metadata](https://registry.npmjs.org/) is the primary version source.
- [Fastify v5 Node requirement](https://fastify.dev/docs/latest/Guides/Migration-Guide-V5/).
- [@fastify/static tagged v11 source](https://raw.githubusercontent.com/fastify/fastify-static/v11.0.0/index.js).
- [better-sqlite3 tagged package metadata](https://raw.githubusercontent.com/WiseLibs/better-sqlite3/v13.2.0/package.json).
- [better-sqlite3 macOS arm64 loader](https://raw.githubusercontent.com/WiseLibs/better-sqlite3/v13.2.0/lib/darwin-arm64.js).
- [Node SQLite stability](https://nodejs.org/api/sqlite.html).
- [Recharts installation and matching react-is](https://github.com/recharts/recharts#installation).

## Implementation verification — 2026-11-26

Rechecked stable npm metadata before installation; the application/development versions above remain the selected releases. Installed exact direct versions with npm 11.20.0 on Node 26.13.0 and committed resolution in `package-lock.json`. Initial install reports no audit vulnerabilities; native better-sqlite3 open/write/reopen, TypeScript checking and Vite production build pass. Full application and browser acceptance remain pending until their implementation tasks finish.

Final acceptance: `npm ci`, required peer resolution, `npm run typecheck`, 28 Node/API checks, production Vite build and 17 Chromium workflows passed. The lockfile contains no prerelease package versions. Reports are loaded separately from entry screens. Matching Playwright Chromium revision 1255 was installed in temporary storage for verification. Real production HTTP and SQLite persistence passed across server and fresh-browser restarts; no browser-profile storage is required.

CSV imports use `csv-parse` 7.0.3, installed as an exact stable dependency on 2026-11-27.

## Workspace migration — 2026-11-30

The repository now uses pnpm 12.18.0 with apps/web, apps/api, packages/domain, and packages/data. The npm lockfile was imported before package ownership changed. The resulting application dependency names and versions match the original lockfile exactly; no application dependency was upgraded. pnpm-lock.yaml includes the pinned package manager and workspace resolution.

A clean pnpm install --frozen-lockfile passed without dependency build-script permissions. SQLite uses the existing bundled native prebuild. Current commands and module ownership are documented in the root README. Expo and synchronization dependencies will be selected in their own stages.
