# Stage 12: AI log

## Tools
- Claude Code (VS Code extension)

## Key requests

### 1. Studying the guide
- Asked: Read the Stage 12 guide and say what has to be done for this project; do nothing without my approval.
- Got: The steps adapted to Plot (service and container names `plot-*`, database `plot`, `seed.sql` kept next to `schema.sql`, the optional `TMDB_API_KEY`) and one open point: the guide stops publishing the database port.
- Changed or rejected: Kept port 3306 published, so the backend can still run with `npm run dev` during development.

### 2. Containerizing the app
- Asked: Do everything the guide asks and ask me before any important decision.
- Got: Connection retries in `server.js`, `backend/Dockerfile`, `frontend/Dockerfile` (Node build, then nginx), `frontend/nginx.conf` with `try_files`, both `.dockerignore` files, the `backend` and `frontend` services in `docker-compose.yml`, the new values in `.env.example`, and the README section.
- Changed or rejected: The server messages stay in English, like the rest of the API. The development instructions now start only the database (`docker compose up -d db`), otherwise the backend container would take port 3001 from `npm run dev`. Tested from a clean copy of the repository with `.env.example` copied as `.env`: the three services start, login works, a refresh on `/lista/1` returns the app, an added item survives `down` and `up`, and the backend waits for the database when it is stopped. Port 8080 was taken by another program on my computer, so the test used `FRONTEND_PORT=8081`, as the guide suggests.

### 3. Hardening after the stage
- Asked: Apply the suggested improvements: a real healthcheck for the backend, compression, and a script that repeats the automatic check.
- Got: `GET /health` now asks the database, a backend healthcheck in `docker-compose.yml` that the frontend waits for, `compression` in Express, gzip and `server_tokens off` in `nginx.conf`, and `scripts/verifica.sh`.
- Changed or rejected: The script copies the files that are on Git instead of cloning, so it can be run before a commit. It passed with `FRONTEND_PORT=8081`; the catalog answer dropped from about 520 KB to 190 KB.

### 4. New features
- Asked: Add trailers, reviews with a community rating, "Because you liked X" suggestions, an Up next queue, a profile page and a start page for visitors; ask me before important decisions.
- Got: Four questions first (where trailers come from, one rating or two, what Up next is, where the start page goes); I chose the recommended option each time. Then `scripts/build-trailers.mjs` and the `trailer` column, the `recenzii` table and `routes/recenzii.js`, `ordine` and `PUT /lista/ordine`, the profile routes in `routes/auth.js`, and the components `Trailer`, `Recenzii`, `UpNext`, `Recomandari`, `Prezentare` and the page `ProfilPage`.
- Changed or rejected: Trailers are stored in the catalog, so they work without a TMDB key. A review uses the author's rating from My List instead of its own stars. The start page is the login page, so the redirect to `/login` checked by the stage 11 tests stays. Tested the API with curl and the pages with screenshots from a headless browser (light and dark theme, phone width); `npm run lint`, `npm run build` and `scripts/verifica.sh` pass.

## What I learned
- The React code runs in the browser, so it must call `localhost:3001`; the name `backend` only exists inside the compose network.
- Vite writes `VITE_API_URL` into the files at build time, so it is a build argument, not a runtime variable.
- nginx does not know the React routes: without `try_files`, a refresh on a detail page is a 404.
