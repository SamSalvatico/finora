# Run Finora locally

Install Git, Node.js 26.13 or later, and pnpm 12.18.0. Use a terminal that supports POSIX shell syntax.

## Get the source

```sh
git clone https://github.com/SamSalvatico/finora.git
cd finora
```

## Install dependencies

From the repository directory, run this command.

```sh
pnpm install --frozen-lockfile
```

## Start Finora

From the repository directory, run these commands.

```sh
pnpm build
pnpm start
```

Keep this terminal open while you use Finora.

## Set up the app PIN

1. Open a second terminal in the same repository directory.
2. Run this command.

   ```sh
   node apps/api/src/access-cli.ts setup --database "$PWD/data/financial-life.sqlite"
   ```

3. Open the private URL from the terminal.
4. Enter a new six-digit PIN twice.
5. Select **Create PIN**.

If the setup link expires, run the setup command again. After setup, open [Finora on this device](http://127.0.0.1:3000). If you forget the PIN, follow the [PIN recovery procedure](desktop-app-unlock.md#recover-a-forgotten-or-corrupt-pin).

## Stop Finora

Press Ctrl+C in the terminal that runs the server. Finora keeps saved records when the server stops. Closing the browser tab leaves the server running.

## Find your data

Finora uses `data/financial-life.sqlite` in the repository directory. Git ignores this file. Building Finora keeps saved records.

To use a different database, start Finora with this command. Replace the example path with your absolute path.

```sh
FINANCIAL_LIFE_DB=/absolute/path/history.sqlite pnpm start
```

When you set up the PIN, use the same path in the `--database` option. Finora resolves relative database paths from the repository root.

The PIN controls access to the app. Finora stores the SQLite database and JSON backups without encryption. See [Backup and restore](backup-and-restore.md) and [Local storage](desktop-app-unlock.md#storage-boundary).
