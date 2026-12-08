# Stage 10: AI log

## Tools
- Claude Code (VS Code extension)

## Key requests

### 1. Studying the guide
- Asked: Read the Stage 10 guide carefully and say what has to be done; do nothing without my approval, no commit and no push.
- Got: The steps adapted to this project and the points where the guide and the app disagree (the catalog, the start page, the list order, optional fields).
- Changed or rejected: Chose a fourth table for the catalog, My List back on `/`, the order from the guide, optional format and category, and editing that changes only the My List item.

### 2. Database, backend and editing
- Asked: Do all the steps in the guide and ask whenever an approval is needed.
- Got: `docker-compose.yml`, `database/schema.sql` and a generated `database/seed.sql` (`scripts/build-seed.mjs`), `db.js`, the routes rewritten with parameterized SQL and a JOIN, `GET /categorii`, the form reused for editing, and Edit and Remove (with confirmation) on the detail page.
- Changed or rejected: Names are in the project's terms (`lista`, `vizionat`, `format`) and the messages are in English. Tested the API (foreign key, SQL injection, restart, `down -v`) and the interface in a browser; `npm run lint` and `npm run build` pass.

## What I learned
- A value passed through `?` stays text, even if it looks like SQL.
- The scripts in `docker-entrypoint-initdb.d` run only on an empty volume, so a schema change needs `docker compose down -v`.
- `LEFT JOIN` keeps the items without a category, and `BOOLEAN` comes back from MariaDB as 0 or 1.
