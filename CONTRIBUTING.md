# Contribute to Vault In Time

Try the [first-report tutorial](docs/first-report.md). If a step is unclear or fails, open a [GitHub issue](https://github.com/SamSalvatico/vault-in-time/issues).

Include the app version or commit, operating system, steps, and expected and actual results. Use fictional data in examples and screenshots. Keep personal records, backups, PINs, and credentials private.

For a security issue, follow the [security policy](SECURITY.md).

Small documentation changes and bug fixes are welcome. For a larger change, open an issue first. Describe the problem you want to solve.

## Set up for development

Follow the steps to [get the source](docs/run-locally.md#get-the-source) and [install dependencies](docs/run-locally.md#install-dependencies). From the repository directory, run `pnpm dev` to start Fastify and Vite.

For first PIN setup in development, run this command in a second terminal in the same directory.

```sh
node apps/api/src/access-cli.ts setup --database "$PWD/data/financial-life.sqlite" --ui-origin http://127.0.0.1:5173
```

Open the private URL from the terminal. After PIN setup, use [the Vite app](http://127.0.0.1:5173). Set `PORT` to change the API port and Vite proxy target. Vite still uses port 5173. The servers bind to loopback.

## Workspace structure

| Path | Purpose |
| --- | --- |
| `apps/web` | React and Vite interface |
| `apps/api` | Fastify application, routes, and provider integration |
| `apps/mobile` | Expo Android companion and Drive verification app |
| `apps/desktop` | macOS launcher |
| `packages/domain` | Shared financial rules, contracts, and calculations |
| `packages/data` | Backup contracts, migrations, and SQLite adapters |
| `packages/sync` | Encrypted sync protocol and Drive transport |

Use `@financial-life/domain/<module>`, `@financial-life/data/backups`, and `@financial-life/data/portable/<module>` for portable code. Use `@financial-life/data/node/<module>` for Node database operations. Mobile uses `@financial-life/data/expo`. Apps can import shared packages. Shared packages must not import apps.

The web app reads its Vite settings from the root `.env` file. The production web build goes to `dist/client`.

## Run checks

Use the style of the files you edit. Run the relevant checks from the repository root.

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Browser tests use a temporary SQLite database and the production build. If you set `PLAYWRIGHT_BROWSERS_PATH`, use the same value to install Chromium and to run the tests.

Include the checks and results in your pull request.
