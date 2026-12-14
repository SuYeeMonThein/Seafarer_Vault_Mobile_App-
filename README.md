
  # Seafarer Vault Mobile App UI

  This is a code bundle for Seafarer Vault Mobile App UI. The original project is available at https://www.figma.com/design/PvlonHGhfO2J1WkMqgo8BG/Seafarer-Vault-Mobile-App-UI.

  ## Running the code

  Run `npm i` to install the dependencies.

  Run `npm run dev` to start the development server.
  
  ## Backend

  The API lives in `server/`. It has no dependencies: it uses Node's built-in `http` and `sqlite` modules, so it needs **Node 22.13 or later**. Data is stored in `server/data/vault.db`, which is created and seeded on first run. Delete that file to reset. Every endpoint except `/api/auth/*` requires you to be signed in.

  **Development** (two terminals):

  ```
  npm run server:dev   # API on http://localhost:3001 (restarts on change)
  npm run dev          # Vite; /api is proxied to the backend
  ```

  **Production:** `npm start` builds the frontend and serves it, together with the API, from one process on port 3001 (`PORT` sets the port, `DB_PATH` sets the database path).

  ### Accounts and login

  Users sign up with a name, email and password. Each account has its own documents, voyages, certificates and alerts. Passwords are hashed with scrypt. Sessions last 30 days and are kept in an HttpOnly cookie; the database stores only a hash of each session token. After 5 failed logins for the same email and IP, login is blocked for 15 minutes. Changes to data (POST, PATCH, DELETE) must carry an `X-Requested-With: SeafarerVault` header, which blocks cross-site request forgery.

  A demo account with the sample data is created on first run: **demo@seafarervault.app** / **anchor-demo**. The login screen shows a "Try the demo account" link. Set `SEED_DEMO=0` to skip creating the demo account and hide that link. When serving over HTTPS, set `COOKIE_SECURE=1`.

  | Method | Path | Purpose |
  |---|---|---|
  | GET | `/api/auth/me` | The current user, or 401 |
  | POST | `/api/auth/signup` | `{ fullName, email, password }`: create an account and sign in |
  | POST | `/api/auth/login` | `{ email, password }`: sign in |
  | POST | `/api/auth/logout` | Sign out |
  | GET / PATCH | `/api/profile` | Read or update the profile (rank, contact info, preferences) |
  | GET / POST | `/api/documents` | List or add vault documents |
  | POST | `/api/documents/scan` | Simulated scan; returns a document not yet on file |
  | DELETE | `/api/documents/:id` | Remove a document |
  | GET / POST | `/api/voyages` | List or log a voyage (`{ vessel }`) |
  | DELETE | `/api/voyages/:id` | Remove a voyage |
  | GET | `/api/vessels` | Vessels you can pick from |
  | GET / POST | `/api/certificates` | List certificates or add the next available one |
  | GET | `/api/alerts` | List alerts |
  | PATCH / DELETE | `/api/alerts/:id` | Mark an alert read or dismiss it |
  | POST | `/api/alerts/read-all` | Mark every alert read |
