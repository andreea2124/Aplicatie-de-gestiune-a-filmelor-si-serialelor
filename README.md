# Aplicatie-de-gestiune-a-filmelor-si-serialelor
# Plot
A web application for managing and organizing a personal collection of movies and TV shows.

## Data model
| Field | Type | Notes |
| ----------- | ------------ | ------------------------------------- |
| title | text | required, max 100 chars                             |
| watched | boolean | toggled from the list, default false           |
| format | fixed values | movie, series, animation                   |
| category | relation | Action, Comedy, Drama, Romance, Thriller, SF |
| user | relation | the owner of the item                            |

Extra fields saved by the app on each My List item (not part of the required model): `adaugatLa` (date added), `vizionatLa` (date it was marked watched), `notita` (a personal note), `unde` (where to watch it), `revizionari` (how many times it was rewatched), plus `rating` and `episoade`.

Sample data used across all stages:
1. Inception, unwatched, movie
2. Breaking Bad, watched, series
3. Spirited Away, unwatched, animation

## How to run
With Docker only (no Node needed), see stage 12:

    cp .env.example .env                      # then change the passwords and JWT_SECRET
    docker compose up --build                 # app: http://localhost:8080 · API: http://localhost:3001

For development, with instant reload:

    cp .env.example .env                          # database passwords for Docker
    cp backend/.env.example backend/.env          # the same values, read by the server; set your own JWT_SECRET
    docker compose up -d db                       # only MariaDB (Docker Desktop must be running)
    cd backend && npm install && npm run dev      # terminal 1, API on http://localhost:3001
    cd frontend && npm install && npm run dev     # terminal 2, http://localhost:5173

Then open the address printed in the terminal (http://localhost:5173). Requires Docker Desktop and Node `^20.19` or `>=22.12` (Vite 8). The API address is read from `VITE_API_URL` (default `http://localhost:3001`); `frontend/.env.example` documents it. The backend reads `PORT`, `CORS_ORIGIN`, the database settings (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`), `JWT_SECRET` (at least 32 characters, required), `JWT_EXPIRES_IN` and, optionally, `TMDB_API_KEY` from `backend/.env` (see `backend/.env.example`). With a free TMDB key, the "Custom title" form suggests titles while you type and, for the one you pick, adds it to the catalog with its poster, runtime or seasons and description; without the key the form works as before, only without suggestions. The data is stored in MariaDB (see stage 10) and survives restarts.

The static mockup from stages 1 and 2 can still be opened directly: `mockup/index.html` in a browser, no build step, no server.

## Stage 1: Static mockup
The interface designed in plain HTML and CSS, in `mockup/index.html` and `mockup/style.css`.

## Stage 2: Data logic
Plain JavaScript, no DOM. `mockup/filme.js` holds the array and the functions that read and change it. Results are printed in the browser console (F12).

## Stage 3: Vite and React project
The app now lives in `frontend/`, built with Vite. The data from stage 2 moved into the main component; the list is still printed raw.

## Stage 4: components
The list is rendered from the data, through two components:
- `FilmList` receives the whole array and renders one card per item
- `FilmCard` receives a single item through props and displays it

## Stage 5: local state and events
The list lives in React state (`App`). Toggling watched and removing a title work from the page through functions passed down as props (`onComuta`, `onSterge`), and the counter in the header is derived from the list, so it follows automatically. A button in the header switches between light and dark mode: the choice is kept in state and written as `data-theme` on `<html>`, and the CSS only redefines variables. The button shows a sun in light mode and a moon in dark mode. Unlike the guide, the list was not lost on refresh, because it was saved in `localStorage` (since stage 7 it is saved on the server); the theme choice is lost and falls back to the system theme.

## Stage 6: data from a mock API
The catalog (190 titles) is no longer written in the React code: it is served by json-server from `frontend/db.json` (resource `filme`, route `/filme`). The app fetches it on load, through `fetchFilme` in `src/api.js` (the only place with `fetch`; the address comes from `VITE_API_URL`, see `.env.example`), and shows a loading message, the list, or an error message that says to run `npm run api`. My List stays in `localStorage`; moving it to the server is for stage 7.

    npm run api   # terminal 1, http://localhost:3001
    npm run dev   # terminal 2, http://localhost:5173

## Stage 7: form and validation
Titles can be added from the page. The form (`FilmForm`) is controlled and validated, and every change (add, toggle, rating, delete) goes to the API before it shows up in the list.
- My List moved from `localStorage` to the server: resource `lista` in `frontend/db.json` (route `/lista`), next to the read-only catalog `filme`. The ids are given by json-server, never by the frontend.
- `src/api.js` has a common `request` function (JSON header, error on a non-2xx answer, no body on 204) and `fetchLista`, `createFilm` (POST), `updateFilm` (PATCH), `deleteFilm` (DELETE).
- The form is always visible; since stage 8 it is a full-width band above the Catalog and My List panels: title (required, at most 100 characters, not already in the list or in the catalog), format and category. The errors are shown under the fields, not with `alert`. While saving, the button is disabled and says "Saving..."; the fields are cleared only after the server confirms, so the typed text is kept when the API is down.
- A title added from the catalog is saved as a reference (`catalogId`) plus its basic fields; the runtime, seasons and description are still read from the catalog.
- If a toggle, rating or delete fails, an error appears above the list and the list stays on screen.
- `tw.json` (repository root) and the `data-testid` attributes (`form`, `form-title`, `form-format`, `form-categorie`, `form-submit`, `form-error`, `item`, `item-title`, `item-toggle`, `item-delete`, `empty`, `loading`, `error`) mark the elements for the automatic check. The Watched / Unwatched stamp is now a real checkbox, styled like before.

## Stage 8: routing and detail page
Four pages behind React Router (`BrowserRouter` in `main.jsx`, the route map in `App.jsx`), all drawn inside a common `Layout` (a sticky top bar with the `nav` (two `NavLink`s) and the theme button, the header with the stage curtains and marquee, footer, and an `<Outlet />`):
- `/` is `FilmePage`: the custom-title form as a band, then the catalog and My List side by side. The Random pick and Your stats buttons live under the title in the shared header (only shown on this page); `Layout` keeps their open/closed state and passes it to the page through the `<Outlet />` context, and the page draws the dialogs because it has the data. It holds everything `App` held before (state, effect, handlers). The item counter moved from the header into the My List panel, because the header is now shared by every page.
- `/lista/:id` is `FilmDetaliuPage`. The route uses the resource name from `tw.json` (`lista`). The page reads the id with `useParams`, asks the server for exactly that item (`fetchElement`, `GET /lista/:id`) and, when the title comes from the catalog, for its details (`fetchTitluCatalog`). It shows what the ticket does not: format, category, the year, runtime or seasons, the description and the IMDb link. The title can be marked as watched and, once watched, rated, from this page. The effect depends on `[id]`, so going back and forward between items works without a reload. A missing id (`/lista/999`) shows an error message and a link back, not a blank page.
- `/despre` is `DesprePage`, a short static description of the app.
- `*` is `NotFoundPage`, for any other address (`data-testid="not-found"`).

The title on a ticket in My List is now a `Link` to its detail page (`data-testid="item-link"`, replacing `item-title`); the "Details" drop-down was removed from My List tickets because the detail page replaces it (the catalog keeps its drop-down). Navigation never reloads the page: only `fetch` requests appear in the Network tab.

Styles moved next to their components with CSS Modules: every component and page has its own `.module.css` (`Layout`, `FilmCard`, `FilmList`, `FilmForm`, `Catalog`, `CatalogItem`, `Stars`, `Progres`, `Detalii`, `DetaliiCorp`, `RandomPick`, `Ruleta`, `Statistici`, `FilmePage`, `FilmDetaliuPage`). `src/index.css` (the old `App.css`) keeps only the colour variables for both themes, `body`, and the shared classes (`.panel`, `.btn`, `.badge`, `.empty`, `.error`, `.info`, `.ticket-no`, `.dialog-close`, `.sr-only`). `vite.config.js` turns on `localsConvention: 'camelCase'`, so `.add-btn` is used as `styles.addBtn`. The fixed values (`CATEGORII`, `FORMATE`, `ETICHETE_TIP`) are in `src/constants.js`. The `data-testid` attributes from stage 7 are unchanged; stage 8 adds `nav`, `item-link`, `detail`, `detail-title` (and `loading`, `error` on the detail page) and `not-found`.

## Extra: polish after stage 8
Changes made after stage 8, on top of the guide (described as they are now):
- **Shared state.** `ListaProvider` (`src/ListaProvider.jsx`, read with `useLista()`) holds My List and the catalog and every action on them, so the data is loaded once, the list is not reloaded when the page changes, and the header buttons work on every page. Every change still goes to the server first.
- **Top bar and header.** A sticky bar with the logo, the `NavLink`s and the theme button; Random pick and Your stats open from this bar on every page; a "Skip to content" link, `aria-label` on the nav, the page title in the browser tab and scroll to top on every page change.
- **My List.** Count and sort on one line, a search box (title or note), status filters (All / To watch / Watched), the date a title was added or watched, rewatch count, note and where to watch on each ticket, an empty-state ticket, skeleton tickets while loading, and a message at the bottom ("added to My List", "Removed ... Undo"). The list scrolls inside its panel, like the catalog.
- **Detail page.** Besides the facts from the catalog it shows the dates, and lets you edit the note and the place, count rewatches and remove the title.
- **Random pick** first asks where to pick from: the catalog or My List (unwatched titles only); a pick from My List opens its detail page.
- **Plot Wrapped** has two more tiles (titles finished this month, day streak) and a chart of titles finished per month. The dates are recorded from the moment a title is marked as watched, so the old titles do not count.
- **About** has three small cards, the 404 page is a "sold out" ticket, and on small screens the custom-title form is folded until it is opened.

## Extra: catalog and My List
Beyond the guide, the app has two main pages: My List (`/`) and the Catalog (`/catalog`).
- **Catalog** (`Catalog`, `AfisCatalog`, `CatalogItem`): about 1200 titles (new releases up to 2026 and long-time favourites), each with a poster, shown as a poster grid or as a list. A search box (the `/` key jumps to it) and category chips (Action, Comedy, Drama, Romance, Thriller, SF) filter the titles, there is one tab per format (Movies, Series, Animation), and the titles in a tab are grouped by category. Each title has its own page (`/catalog/:id`) with the year, runtime or seasons and episodes, a short description, a link to IMDb and similar titles. The first three titles are the sample data above. The catalog is stored in MariaDB (table `catalog`, see stage 10); the categories and formats used by the filters are constants in `frontend/src/constants.js`.
- **My List**: the titles added from the catalog or typed in with the "Custom title" form (`FilmForm`, see stage 7), which suggests titles from TMDB when the server has a key (see stage 9). The status can be toggled between Unwatched and Watched; once a title is watched it can be rated with 1-5 stars (`Stars`). The list can be sorted (Default order, Unwatched first, Watched first), and a title can be edited (see stage 10) or removed.
- **Random pick** (`RandomPick`, `Ruleta`): a dialog that asks where to pick from (the catalog or My List), then a format, then a category (or "Surprise me"). A slot-machine reel with marquee bulbs spins through the matching titles and stops on a random one that has not been watched yet; a catalog pick can be added to My List, or the reel can be spun again.
- **Episode tracking** (`Progres`): every series in My List shows its progress (a bar and "+1 episode" on the ticket; "More" opens the next episode, the seasons, one episode back and finish the season). The progress is saved on the server (`episoade`, by PATCH); the last episode marks the series as watched. A binge calculator shows, for a chosen number of episodes per day, the finishing date and the time left.
- **Plot Wrapped** (`Statistici`, the "Your stats" button in the top bar): the list in numbers, with animated counters: time spent watching (movie runtimes plus watched episodes), titles and episodes watched, average rating, favourite category, a bar chart per category, the split by format and highlights (top rated, biggest binge, longest watch).

The data logic (`stergeFilm`, `inlocuieste`, `dinCatalog`, `dinFormular`, `ratingNou`, `sorteaza`, `filtreazaCatalog`, `alegeRandom`, plus `schimbareEpisoade`, `dataTerminare`, `statistici`, `bandaRuleta` for the extras) is in `frontend/src/logica.js`, built on the functions from stage 2; since stage 7 the changes are made on the server first, and these functions only prepare the data and update the state.

## AI usage
| Tool | Used for |
| ---- | -------- |
| ChatGPT / Gemini | Structuring the README file and adapting the data model for movies and series. |
| Claude Code | Reviewing the project against each stage guide, fixing the React app to match the mockup, and building the catalog, My List, title details, the mock API (stage 6), the form with server saving (stage 7), routing (stage 8), the Express backend (stage 9), the MariaDB database with editing (stage 10) and authentication with JWT (stage 11) and Docker Compose (stage 12). |

Details per stage: see the `ai-log/` folder.

## Status
- [x] Stage 1: static mockup
- [x] Stage 2: data logic in JavaScript
- [x] Stage 3: Vite and React project
- [x] Stage 4: components rendered from data
- [x] Stage 5: local state and events
- [x] Stage 6: data from a mock API
- [x] Stage 7: form and validation
- [x] Stage 8: routing and detail page
- [x] Stage 9: own backend with Express
- [x] Stage 10: MariaDB and full CRUD
- [x] Stage 11: authentication with JWT
- [x] Stage 12: Docker Compose
- [ ] Stage 13: final presentation

## Stage 1: checklist
- [x] **S1-R1** The theme is approved, and the README has the description, the fields, the sample data and how to run.
- [x] **S1-R2** The README has the AI usage section.
- [x] **S1-R3** `ai-log/etapa-01.md` is filled in.
- [x] **S1-R4** The page has the header, the form with the text field and the fixed list, and three cards with the theme's data.
- [x] **S1-R5** One card is clearly marked as finished.
- [x] **S1-R6** Two columns on desktop, one column under 700 px.
- [x] **S1-R7** The focus is visible with Tab, and the dark theme is readable.
- [x] **S1-R8** The code is published on GitHub, in a public repository, with the commit `Stage 1: ...`.

## Stage 2: checklist
- [x] **S2-R1** The JavaScript file is linked to the page and logs to the console when the page opens.
- [x] **S2-R2** The array has at least three items, each with id, name, state and fixed tag.
- [x] **S2-R3** The list, count, search, add, toggle and delete functions work correctly.
- [x] **S2-R4** Adding rejects the empty name and the invalid tag, with a console message.
- [x] **S2-R5** The original array stays unchanged after adding, shown in the console.
- [x] **S2-R6** The README has the Stage 2 section, and `ai-log/etapa-02.md` is filled in.
- [x] **S2-R7** The commit `Stage 2: ...` is published on GitHub.

## Stage 3: checklist
- [x] **S3-R1** `npm run dev` starts without errors.
- [x] **S3-R2** The page shows the app name and the counter computed from data.
- [x] **S3-R3** The data is the one from the README, not the one from the example.
- [x] **S3-R4** The stage 1 styles are present in the app.
- [x] **S3-R5** `node_modules/` is not on GitHub, and `npm run build` runs without errors.
- [x] **S3-R6** The README is updated, and `ai-log/etapa-03.md` is filled in.
- [x] **S3-R7** The commit `Stage 3: ...` is published on GitHub.

## Stage 4: checklist
- [x] **S4-R1** There are at least two components in `src/components/`, one per file.
- [x] **S4-R2** The card receives data through props and does not read the array directly.
- [x] **S4-R3** The list is rendered with `map` and `key={id}`, with no console warnings.
- [x] **S4-R4** The empty list shows a message.
- [x] **S4-R5** The item's state changes the look of the card.
- [x] **S4-R6** The README is updated, and `ai-log/etapa-04.md` is filled in.
- [x] **S4-R7** The commit `Stage 4: ...` is published on GitHub.

## Stage 5: checklist
- [x] **S5-R1** The list is kept in `useState`, in the parent component.
- [x] **S5-R2** Toggling changes the item's state and the look of the card.
- [x] **S5-R3** Deleting removes the item from the list.
- [x] **S5-R4** The header counter updates automatically, without being kept in state.
- [x] **S5-R5** Updates are immutable: no `push`, `splice` or assignments on state items.
- [x] **S5-R6** The header button switches between the light and the dark theme, in both directions, whatever the system theme is.
- [x] **S5-R7** The console has no warnings; the README and `ai-log/etapa-05.md` are updated.
- [x] **S5-R8** The commit `Stage 5: ...` is published on GitHub.

## Stage 6: checklist
- [x] **S6-R1** `npm run api` starts, and the resource route shows JSON in the browser.
- [x] **S6-R2** The data is no longer written in the React code.
- [x] **S6-R3** The loading message appears while loading.
- [x] **S6-R4** With the API stopped, the error message appears, not a blank page.
- [x] **S6-R5** `fetch` appears only in `api.js`, and the API address is read from the environment variable.
- [x] **S6-R6** The README has the stage section, and `ai-log/etapa-06.md` is filled in.
- [x] **S6-R7** The commit `Stage 6: ...` is published on GitHub.

## Stage 9: own backend
json-server is gone. The API is an Express server in `backend/`, with REST routes, server side validation and CORS. Data is still kept in memory and resets on restart (stage 10 moves it to MariaDB).
- `src/app.js` has the middleware (`cors`, `express.json`), the routers, the 404 route and the central error handler; `src/server.js` only starts it, so the app can be built without taking a port.
- `src/routes/lista.js`: `GET /lista`, `GET /lista/:id`, `POST /lista` (201), `PATCH /lista/:id`, `DELETE /lista/:id` (204). `src/routes/filme.js`: the read-only catalog, `GET /filme` and `GET /filme/:id`. `GET /health` answers `{ "status": "ok" }`.
- `src/validation.js` checks everything on the server (title required and at most 100 characters, `format` and `categorie` from fixed lists identical to `frontend/src/constants.js`, `rating` 0-5, dates, notes, ...) and keeps only known fields (allow list), so an `id` sent by the client is ignored. Wrong data gives `400`, an unknown id gives `404`, and every error has the form `{ "error": "..." }`.
- `GET /cauta?q=` and `GET /cauta/:tip/:id` (in `src/routes/cauta.js`, using `src/tmdb.js`) are the only routes that talk to an outside service: they search TMDB for the "Custom title" form, so the API key stays on the server. `POST /filme` adds a title to the catalog: a title typed by hand in the form goes into the catalog first (with the details TMDB found, if a suggestion was picked) and then into My List, with a `catalogId`, like any catalog title. If the same IMDb id or title and format already exists, the existing one is returned and nothing is duplicated. `validation.js` has one allow list for `/lista` and another for `/filme`. Like My List, the new catalog titles live in memory and reset on restart (stage 10 turns this into an `INSERT`).
- The catalog (190 titles) and the initial My List moved from `frontend/db.json` to `backend/src/data/`. `db.json`, the `api` script and the `json-server` package were removed from the frontend; `request` in `src/api.js` now shows the `error` text sent by the server.

Testing with curl (Git Bash; since stage 11 the `/lista` routes also need a token, see below):

    curl -s -w ' -> %{http_code}
' http://localhost:3001/lista
    curl -s -w ' -> %{http_code}
' -X POST http://localhost:3001/lista -H "Content-Type: application/json" -d '{"titlu":"From curl","format":"movie","categorie":"SF"}'
    curl -s -w ' -> %{http_code}
' -X POST http://localhost:3001/lista -H "Content-Type: application/json" -d '{"titlu":""}'
    curl -s -w ' -> %{http_code}
' http://localhost:3001/lista/999
    curl -s -w ' -> %{http_code}
' -X DELETE http://localhost:3001/lista/8

## Stage 7: checklist
- [x] **S7-R1** The form is controlled: every field has `value` and `onChange`.
- [x] **S7-R2** An empty title shows an error message, and no request is sent.
- [x] **S7-R3** The added item shows up in the list and survives a page reload.
- [x] **S7-R4** Toggling and deleting survive a page reload.
- [x] **S7-R5** The button is disabled while sending, and the form is cleared only when the save succeeds.
- [x] **S7-R6** `tw.json` is in the repository root, and the elements from table 7.3 have the `data-testid` attributes.
- [x] **S7-R7** The README has the stage section, and `ai-log/etapa-07.md` is filled in.
- [x] **S7-R8** The commit `Stage 7: ...` is published on GitHub.

## Stage 8: checklist
- [x] **S8-R1** Navigation from the header changes the page without a reload.
- [x] **S8-R2** A click on an item opens its detail page, with the right data.
- [x] **S8-R3** Reloading on the detail address works, and a missing id shows an error message.
- [x] **S8-R4** An unknown address shows the app's 404 page.
- [x] **S8-R5** Each component has its own `.module.css` file, and `index.css` only has shared styles.
- [x] **S8-R6** The `data-testid` attributes from tables 7.3 and 8.2 are present, and the detail route is `/<resource>/:id` (`/lista/:id`), with the resource from `tw.json`.
- [x] **S8-R7** The README has the stage section, and `ai-log/etapa-08.md` is filled in.
- [x] **S8-R8** The commit `Stage 8: ...` is published on GitHub.

## Stage 9: checklist
- [x] **S9-R1** `npm run dev` in `backend/` starts the API on 3001 (`backend/package.json`, `src/server.js`; open `/health`).
- [x] **S9-R2** All five routes answer with the right codes (`src/routes/lista.js`; curl commands above).
- [x] **S9-R3** Invalid data returns 400 with a clear message (`src/validation.js`; POST with an empty title).
- [x] **S9-R4** The React app works with json-server removed (`frontend/package.json`, `src/api.js`).
- [x] **S9-R5** No CORS errors in the browser console (`src/app.js`, `cors`).
- [x] **S9-R6** The README has the stage section, and `ai-log/etapa-09.md` is filled in.
- [x] **S9-R7** The commit `Stage 9: ...` is published on GitHub.

## Stage 10: MariaDB and full CRUD
MariaDB runs in Docker and the data survives server and container restarts. Editing is done on the detail page, so the CRUD is complete.

    cp .env.example .env
    cp backend/.env.example backend/.env
    docker compose up -d      # start the database
    docker compose down       # stop it, keep the data
    docker compose down -v    # delete the data; the next "up -d" runs the SQL scripts again

- **Tables** (`database/schema.sql`): `users` (a demo user until stage 11), `categorii`, `lista` (My List, with foreign keys to the user, the category and the catalog, `ENUM` for the format and `BOOLEAN` for watched) and, beyond the guide, `catalog`, so that the 1200 titles and the ones added by hand are stored too. The test data is in `database/seed.sql`, generated with `node scripts/build-seed.mjs`.
- **Backend:** a connection pool (`src/db.js`) with the passwords in `.env`, a connection check at startup, parameterized queries only, a `LEFT JOIN` that brings the category name with every item, the new route `GET /categorii`, and a foreign key error answered with 400.
- **Frontend:** the same form (`FilmForm`) adds and edits; the detail page has Edit and Remove (with a confirmation). Editing changes only the My List item, not the catalog title.
- **Changes in behaviour:** the format defaults to `movie` and the category is optional ("No category"); the server orders My List with the unwatched titles first, then the newest; My List is the start page again (`/`), the catalog stays on `/catalog`.

## Stage 10: checklist
- [x] **S10-R1** There are tables with primary keys and foreign keys (`database/schema.sql`).
- [x] **S10-R2** The data survives a server and a container restart (`docker-compose.yml`, volume `db_data`).
- [x] **S10-R3** The list shows the category name, brought by a JOIN (`backend/src/routes/lista.js`).
- [x] **S10-R4** Adding, editing, toggling and deleting work from the interface.
- [x] **S10-R5** No query builds SQL from values sent by the client.
- [x] **S10-R6** `.env` is not on GitHub, and the app does not connect as `root`.
- [x] **S10-R7** `docker compose up -d` starts the database, and `docker compose down -v` resets it to the test data.
- [x] **S10-R8** The README has the stage section, and `ai-log/etapa-10.md` is filled in.
- [x] **S10-R9** The commit `Stage 10: ...` is published on GitHub.

## Stage 11: authentication
Register and login with hashed passwords (bcrypt) and JWT. Every item in My List belongs to a user, and the user id always comes from the token, never from the request body. Demo accounts: `ana@plot.local` and `bogdan@plot.local`, password `parola123`.

The database has to be created again, because the SQL scripts run only on an empty volume. Add `JWT_SECRET` and `JWT_EXPIRES_IN` to `backend/.env` (see `backend/.env.example`); the server refuses to start without a secret of at least 32 characters.

    docker compose down -v
    docker compose up -d

- **Backend:** `POST /auth/register`, `POST /auth/login` and `GET /auth/me` (`src/routes/auth.js`); `requireAuth` (`src/middleware/auth.js`) protects `/lista`, `/cauta` and `POST /filme`. A wrong password and an unknown email get the same answer, another user's item answers 404, and the password hash is never sent to the client.
- **Frontend:** `auth/AuthContext.jsx` and `auth/ProtectedRoute.jsx`, the pages `/login` and `/register`, the token kept in `localStorage` and sent by `request` in `src/api.js`; a 401 on a protected route logs the user out.
- **Public and private:** the catalog (`/catalog`, `/catalog/:id`) and About can be seen without an account. My List is private; "Add to My List" sends a visitor to the login page and back. Random pick, Your stats and the header numbers appear only after logging in.
- **Shared catalog:** a title typed by hand goes into the catalog that everyone sees; the list, notes, rating and status stay private.
- The token in `localStorage` is a simplification: any script running in the page can read it, so real applications prefer `httpOnly` cookies.

Testing with curl (Git Bash):

    TOKEN=$(curl -s -X POST localhost:3001/auth/login -H "Content-Type: application/json" -d '{"email":"ana@plot.local","parola":"parola123"}' | node -pe "JSON.parse(require('fs').readFileSync(0)).token")
    curl -s -w ' -> %{http_code}
' localhost:3001/lista                                      # 401
    curl -s -w ' -> %{http_code}
' -H "Authorization: Bearer $TOKEN" localhost:3001/lista    # Ana's items only
    curl -s -w ' -> %{http_code}
' -H "Authorization: Bearer $TOKEN" localhost:3001/lista/8  # Bogdan's item: 404

## Stage 11: checklist
- [x] **S11-R1** Register creates an account, and the database keeps only a bcrypt hash (`backend/src/routes/auth.js`; `SELECT parola_hash FROM users`).
- [x] **S11-R2** A wrong password and an unknown email get the same 401 message (`backend/src/routes/auth.js`).
- [x] **S11-R3** Without a token the protected route answers 401 (`backend/src/app.js`, `src/middleware/auth.js`; curl above).
- [x] **S11-R4** Two users see different lists (log in as Ana, then Bogdan).
- [x] **S11-R5** Another user's item answers 404 on read, update and delete (`backend/src/routes/lista.js`, `loadElement`).
- [x] **S11-R6** `user_id` comes only from `req.user.id` (`backend/src/routes/lista.js`).
- [x] **S11-R7** A refresh keeps the session, and "Log out" closes it (`frontend/src/auth/AuthContext.jsx`).
- [x] **S11-R8** The README has the stage section, and `ai-log/etapa-11.md` is filled in.
- [x] **S11-R9** The commit `Stage 11: ...` is published on GitHub.

## Stage 12: Docker Compose
The whole app runs with one command: nginx serves the built frontend, Node runs the API, MariaDB keeps the data.

    cp .env.example .env
    docker compose up --build

App: http://localhost:8080 · API: http://localhost:3001 · demo accounts `ana@plot.local` / `bogdan@plot.local`, password `parola123`.

- **Three services** in `docker-compose.yml`: `db` (MariaDB 11.4; `database/schema.sql` and `seed.sql` run on the first start, the data stays in the `db_data` volume), `backend` (built from `backend/Dockerfile`) and `frontend` (built from `frontend/Dockerfile`). The backend starts only after the database reports healthy, and `server.js` still retries the connection 10 times, 3 seconds apart.
- **Addresses:** inside the compose network the backend reaches the database as `db` (`DB_HOST: db`). The React code runs in the browser, so `VITE_API_URL` is `http://localhost:3001`, given as a build argument because Vite writes it into the files at build time. `CORS_ORIGIN` is the frontend's address in Docker, `http://localhost:8080`.
- **Images:** the backend runs `npm ci --omit=dev` and runs as the `node` user, not root. The frontend is built in two steps: Node builds `dist`, then only the files are copied into an nginx image (about 75 MB, no Node inside).
- **nginx** (`frontend/nginx.conf`): `try_files` sends `index.html` for every unknown address, so a refresh on `/lista/1` or `/catalog/5` opens the page instead of a 404; the files in `/assets/` have a hash in their name and are cached for a year.
- **Settings:** everything comes from `.env` (not on Git; `.env.example` is). `DB_ROOT_PASSWORD`, `DB_PASSWORD` and `JWT_SECRET` are required: without them compose refuses to start and says which one is missing. The `JWT_SECRET` in `.env.example` is public, for testing only; put a generated one in `.env`. `TMDB_API_KEY` is optional. If port 8080 or 3001 is taken, change `FRONTEND_PORT` or `BACKEND_PORT` in `.env`.
- **Ready checks:** the backend has its own healthcheck (`GET /health`, which also asks the database), and the frontend starts only after it passes, so `docker compose up -d --wait` returns when the app really answers.
- **Compression:** the API compresses its answers (`compression`; the whole catalog goes from about 520 KB to 190 KB) and nginx gzips the JS and CSS files; `server_tokens off` hides the nginx version.
- **Self-check:** `bash scripts/verifica.sh` (Git Bash) repeats the automatic check on a clean copy of the repository: it starts the stack from `.env.example`, logs in, checks CORS and a refresh on `/lista/1`, adds an item, runs `down` and `up`, checks the item is still there, and removes everything at the end. Stop the project's own stack first; if port 8080 is taken, run `FRONTEND_PORT=8081 bash scripts/verifica.sh`.
- **Unlike the guide,** the database keeps port 3306 published (`DB_PORT`), so the backend can still run with `npm run dev` during development (`docker compose up -d db`).

| Command | What it does |
| --- | --- |
| `docker compose up --build` | builds the images and starts everything |
| `docker compose ps` | shows the state of the three services |
| `docker compose logs -f backend` | follows the backend log |
| `docker compose down` | stops everything, keeps the data |
| `docker compose down -v` | stops and deletes the database, so the SQL scripts run again |

## Stage 12: checklist
- [x] **S12-R1** On a clean clone, `docker compose up --build` starts all three services (`docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`; clone, `cp .env.example .env`, up).
- [x] **S12-R2** The app opens on port 8080 and login works (`docker-compose.yml`: `CORS_ORIGIN`, `VITE_API_URL`; open http://localhost:8080).
- [x] **S12-R3** A refresh on a detail page is not a 404 (`frontend/nginx.conf`, `try_files`; refresh `/lista/1`).
- [x] **S12-R4** The data survives `docker compose down` followed by `up` (`docker-compose.yml`, volume `db_data`).
- [x] **S12-R5** `.env.example` is in the repository and `.env` is not (`.env.example`, `.gitignore`).
- [x] **S12-R6** `package-lock.json` is on GitHub for both projects (`backend/`, `frontend/`).
- [x] **S12-R7** The README has the stage section, and `ai-log/etapa-12.md` is filled in.
- [x] **S12-R8** The commit `Stage 12: ...` is published on GitHub.

## Extra: features after stage 12
Added on top of the guide, after the Docker setup. The database has new parts, so an existing volume has to be created again: `docker compose down -v`, then `docker compose up --build`.
- **Trailers.** Every catalog title can have a trailer (`trailer`, the YouTube video id; 1182 of 1200 titles). The ids were fetched once from TMDB with `node scripts/build-trailers.mjs` and saved in the catalog and in `seed.sql`, so the trailers work on a clean clone without a TMDB key. "Watch trailer" on a title page opens the video in a window over the page, from `youtube-nocookie.com`. A title typed by hand gets its trailer from TMDB when it is added.
- **Reviews and the community rating.** Any user can write one review per catalog title (table `recenzii`, `/filme/:id/recenzii`: public `GET`, `PUT` and `DELETE` with a token, only for the user's own review). A review has no stars of its own: it shows the author's rating from My List, so a user never has two ratings for the same title. The community rating is the average of the My List ratings of all users.
- **Up next.** "+ Up next" on a ticket puts an unwatched title in a queue above My List (`ordine` in `lista`). The queue is reordered by drag-and-drop or with the arrow buttons (`PUT /lista/ordine`), and a title leaves it when it is marked as watched. Random pick can pick from Up next.
- **Picked for you.** Under My List, rows of "Because you liked X": for the titles rated 4 or 5 stars, catalog titles with the same format and category that are not in the list yet (`recomandari` in `logica.js`).
- **Profile** (`/profil`, the user's name in the top bar): the list in numbers, the user's reviews, changing the name (`PATCH /auth/me`) and the password (`PUT /auth/me/parola`, with the current password), and deleting the account (`DELETE /auth/me`, with the password; the list and the reviews go with it, the titles added to the shared catalog stay).
- **Start page.** The login and sign-up pages show what Plot does, with posters from the catalog, next to the form. `/` still sends visitors to `/login`, and the form keeps its `data-testid` attributes.

