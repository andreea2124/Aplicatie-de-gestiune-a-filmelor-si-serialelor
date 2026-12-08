# Stage 11: AI log

## Tools
- Claude Code (VS Code extension)

## Key requests

### 1. Studying the guide
- Asked: Read the Stage 11 guide and say what has to be done to match it; do nothing without my approval.
- Got: The steps adapted to this project and the open points (what is public, the catalog shared by all users, which routes to protect).
- Changed or rejected: Chose a public catalog, titles typed by hand kept in the shared catalog, and Random pick hidden from visitors.

### 2. Authentication, backend and frontend
- Asked: Make all the necessary changes and ask whenever an approval is needed.
- Got: `routes/auth.js`, `middleware/auth.js`, `req.user.id` in `routes/lista.js`, the startup check for `JWT_SECRET`, two demo users, `AuthContext`, `ProtectedRoute`, the login and register pages and the token in `api.js`.
- Changed or rejected: Names and messages follow the project (`lista`, English). My List is reset when the account changes. The guide's logout kept the last private page, so the next user landed on it; both updates now run in one transition. Tested the API with curl and the interface in a browser; `npm run lint` and `npm run build` pass.

## What I learned
- bcrypt does not decrypt anything: it compares the password with the stored hash.
- A JWT can be read by anyone, but it cannot be changed without the secret.
- The security is on the server: every query filters by `req.user.id`, and another user's item answers 404.
