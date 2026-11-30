# CraveNChat

CraveNChat lets campus customers browse the canteen menu, place pickup orders in rupees, and chat with other visitors. Kitchen staff sign in to view pending tickets and mark orders collected. The application uses React and Vite, Spring Boot with Java 21, and PostgreSQL. Payments are handled outside the application.

## Public coming-soon site

The public site opens on a North Campus storefront. Browse restaurants, open a menu and review your bag at checkout. Use **Workspaces** in the preview bar to switch customer profiles or open Kitchen, Restaurant, Admin and the Tour Guide. Each browser tab has its own sample payments, accounts, restaurants, orders and chats.

| Workspace | What to try |
| --- | --- |
| Customer | Shop at several outlets, use pay-at-pickup or a sample prepaid checkout, track orders and message the outlet. |
| Kitchen | Work a single outlet queue. Assign tickets, accept or decline, update the ETA, verify the pickup code and record counter payment. |
| Restaurant | Request and manage listings, assign teams, change menus and pickup settings, reply in the order inbox and reconcile each outlet’s shift. |
| Admin | Switch between operations, support and platform accounts. Approve or hold outlets, claim cases and reports, manage admin access and inspect the audit log. |

For lunch-buddy matching, place a prepaid order at Noodle Corner as Asha and at Campus Café as Kabir. Choose **Meet for lunch** and the same pickup window at both checkouts. Open **Lunch buddies** and accept the invite from both profiles to open the private chat.

The public tour models the business workflows with sample transactions and local role switching. A live rollout needs server-side sign-in and permissions, shared storage and updates across users, a payment provider and real restaurant records. Use **Reset tour** to restore the sample marketplace.

Deploy the coming-soon site on Vercel with the Vite preset and the `frontend` root directory. Leave `VITE_SITE_MODE` unset and use `npm run build` with output in `dist`. The tour does not need an API URL or database.

## Run locally

Install Java 21, Node.js 24 with npm, and PostgreSQL. Create an empty PostgreSQL database named `craveChatDB`. Run these commands in PowerShell from the repository root.

```powershell
cd backend
Copy-Item src/main/resources/application.properties.example src/main/resources/application.properties
```

Set your PostgreSQL username and password in the copied file. To start the API with starter dishes in an empty local database, run the following in the same terminal.

```powershell
$env:SPRING_PROFILES_ACTIVE = 'development'
.\mvnw.cmd spring-boot:run
```

Open a second terminal at the repository root.

```powershell
cd frontend
npm ci
npm run dev
```

Open [the local site](http://localhost:5173) for the tour. You can run the frontend by itself. To open the backend-connected canteen, set `VITE_SITE_MODE=live` before starting Vite. The development client uses the API at `http://localhost:8080/api` by default. To exercise pickup locally, supply the staff key and ordering switch described below before starting the backend.

## Deploy the backend-connected canteen

1. **Prepare PostgreSQL.** Create a dedicated production database with backups. Supply its JDBC URL and credentials to the backend. The current application creates or updates its tables on startup. Use one backend instance because chat subscriptions and rate limits are held in memory.
2. **Deploy the API.** Use a Docker web service with the repository root directory setting set to `backend`. The Dockerfile builds the application. Configure the variables below. Set the health check to `/api/menu/available` and confirm it returns JSON over HTTPS. [Render Docker services](https://render.com/docs/docker)
3. **Deploy the frontend.** In Vercel, import this repository, choose the `frontend` root directory, Vite preset, Node.js 24, `npm ci` install, `npm run build` build and `dist` output. Set `VITE_SITE_MODE=live` and set `VITE_API_BASE_URL` to your actual HTTPS API origin followed by `/api`. Set `FRONTEND_URL` on the backend to the exact public website origin without a trailing slash. Redeploy the corresponding service after changing either URL. [Vercel Vite guide](https://vercel.com/docs/frameworks/frontend/vite)
4. **Load the actual menu.** The production profile starts with an empty menu on a new database. In a trusted `psql` session connected to that database, run the commands below for each dish. Enter the canteen's agreed name, price in INR and description. Available items appear on the public menu. Set `is_available` to false when a dish sells out.
5. **Open pickup.** Give the staff key privately to the person working the counter. Have them open `/kitchen`, sign in and confirm the queue loads. Set `ORDERING_ENABLED=true` on the backend and restart it. Refresh the menu, place one agreed pickup order, check its number and amount against the kitchen ticket, then mark it collected. Set the switch back to false to close intake. Staff can finish existing tickets while intake is closed.

### Backend environment

| Variable | Value |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | `production` |
| `SPRING_DATASOURCE_URL` | PostgreSQL JDBC URL with TLS, such as `jdbc:postgresql://HOST:5432/DATABASE?sslmode=require` |
| `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` | Database credentials |
| `FRONTEND_URL` | Exact HTTPS frontend origin |
| `KITCHEN_ACCESS_KEY` | Random staff secret of at least 32 characters, stored only on the backend |
| `ORDERING_ENABLED` | Defaults to `false`. Set to `true` when staff can fulfill orders |
| `PORT` | Port assigned by the host, defaults to 8080 |

Generate a staff key with `openssl rand -hex 32` or a password manager. Rotating it requires a backend restart and staff must sign in again.

### Enter a menu item with psql

```sql
\prompt 'Dish name: ' dish
\prompt 'Description: ' description
\prompt 'Price in INR: ' price
\prompt 'Comma-separated tags (snack, noodle, beverage, etc.): ' tags
INSERT INTO menu_item (name, description, price, ai_tags, is_available)
SELECT :'dish', :'description', :'price'::numeric, :'tags', true
WHERE length(trim(:'dish')) > 0 AND :'price'::numeric > 0;
```

## Verification

Run `.\mvnw.cmd verify` in `backend`. The integration tests use an isolated H2 database. In `frontend`, run `npm run lint`, `npm test` and `npm run build` for the coming-soon build. To verify a live-site build, set `VITE_SITE_MODE=live` and your production `VITE_API_BASE_URL`. Before opening pickup, confirm that a signed-out visitor cannot view tickets and that two browsers can exchange a message at `/chat`. Campus chat is public and messages are not persisted.

## API

| Endpoint | Purpose |
| --- | --- |
| `GET /api/menu/available` | Published dishes available to order |
| `GET /api/orders/availability` | Whether the kitchen accepts new pickup orders |
| `POST /api/orders/place` | Submit a menu item ID and guest client UUID. Include a fresh UUID in the `Idempotency-Key` header for each intended order and reuse it for retries |
| `GET /api/orders` | Staff bearer key required. Returns pending tickets oldest first |
| `POST /api/orders/{id}/complete` | Staff bearer key required. Marks a pending ticket collected |
| `GET /api/ai/ask?query=...` | Menu recommendations |
| `WS /ws-canteen` | Campus chat over STOMP |
