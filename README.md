# CraveNChat

CraveNChat lets campus customers browse the canteen menu, place pickup orders in rupees, and chat with other visitors. Kitchen staff sign in to view pending tickets and mark orders collected. The application uses React and Vite, Spring Boot with Java 21, and PostgreSQL. Payments are handled outside the application.

## Public coming-soon site

The public site opens with a business launch notice and an interactive demo tour. It runs without a backend. Customer, Kitchen, Restaurant and Admin all share the same practice orders, menu and campus chat in the current browser tab. The restaurant controls and admin moderation in the tour are simulated in the browser.

Open **Tour guide** to see the end-to-end workflow and the controls available to each role.

| Role | Controls in the public tour |
| --- | --- |
| Customer | Browse stock and dietary details, choose a pickup window, add a note, cancel before acceptance, show the pickup code, or report a chat message. |
| Kitchen | Accept or decline pending orders, start prep, update the ETA, mark food ready, verify pickup codes, close unclaimed orders, and review ticket history. |
| Restaurant | Publish dishes and manage prices, allergens and stock, configure intake capacity and pickup windows, pause ordering, and review collected sales. |
| Admin | Apply a service-wide hold, review or resolve chat reports, restore hidden messages, pause posting, and filter the audit log. |

Follow a ticket from Customer to Kitchen and back to Customer for the pickup code. Return to Kitchen to verify the code and collect it. Cancelling or declining a ticket before prep releases its stock. After prep starts, staff can close an unclaimed ticket and the stock stays used. A restaurant pause, capacity limit or admin hold stops new orders while existing tickets can be fulfilled. Use **Reset tour** to restore the starting data.

For a live rollout of this workflow, the hosted API needs per-role sign-in and permissions, persistent inventory and order history, and order updates across devices. The tour models payment at pickup.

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
