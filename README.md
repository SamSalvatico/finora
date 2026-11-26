# Financial Life

Local, single-user financial tracker. Requires Node 26.13+ and npm.

- `npm ci` installs locked dependencies.
- `npm run dev` runs the API on 127.0.0.1:3000 and Vite on 127.0.0.1:5173.
- `npm run typecheck`, `npm test`, `npm run build` verify the app.
- `npm start` serves the built app at http://127.0.0.1:3000.

The SQLite database is `data/financial-life.sqlite`, outside build output and ignored by Git. Set `FINANCIAL_LIFE_DB` to use another file; `PORT` changes the API port. Stop with Ctrl+C; records remain on disk. Rebuilding does not remove the database.
