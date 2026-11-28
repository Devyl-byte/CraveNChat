# CraveNChat

CraveNChat is a full-stack portfolio demo for a campus canteen. Browse a menu, place a simulated order, see it arrive in the Demo Kitchen, and try public real-time chat. The React/Vite frontend connects to a Spring Boot API backed by PostgreSQL.

## Features

- Campus menu and simulated orders priced by the backend
- Read-only Demo Kitchen feed with the 50 most recent demo orders
- Real-time campus chat and live order updates with WebSocket/STOMP
- Rule-based food recommendations using menu tags
- PostgreSQL-backed persistence with Spring Data JPA
- React frontend built with Vite, Tailwind CSS, React Router, Axios, and Lucide icons

## Project Structure

```text
CraveNChat/
├── backend/                 # Spring Boot REST API
│   ├── src/main/java/
│   ├── src/main/resources/
│   ├── pom.xml
│   └── mvnw / mvnw.cmd
├── frontend/                # React + Vite client
│   ├── src/
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

## Prerequisites

Install these before running the project:

- Java 21
- Node.js 24
- npm
- PostgreSQL

## Backend Setup

1. Create a PostgreSQL database:

```sql
CREATE DATABASE "craveChatDB";
```

2. Create the backend config file:

```powershell
cd "backend"
copy "src\main\resources\application.properties.example" "src\main\resources\application.properties"
```

3. Update `src/main/resources/application.properties` with your PostgreSQL username and password:

```properties
spring.datasource.url=jdbc:postgresql://localhost:5432/craveChatDB
spring.datasource.username=your_postgres_username
spring.datasource.password=your_postgres_password
```

4. Run the backend:

```powershell
.\mvnw.cmd spring-boot:run
```

The backend runs at:

```text
http://localhost:8080
```

## Frontend Setup

Open a second terminal from the project root.

1. Install dependencies:

```powershell
cd "frontend"
npm ci
```

2. Create the frontend environment file:

```powershell
copy ".env.example" ".env"
```

3. Confirm the API URL in `.env`:

```env
VITE_API_BASE_URL=http://localhost:8080/api
```

4. Run the frontend:

```powershell
npm run dev
```

The frontend usually runs at:

```text
http://localhost:5173
```

## Verification

Backend tests use an in-memory H2 database. Running the full app locally or on Render still requires PostgreSQL. GitHub Actions checks both the frontend and backend on pushes and pull requests.

Backend:

```powershell
cd "backend"
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```

Frontend:

```powershell
cd "frontend"
npm run dev
npm run build
npm run lint
```

## API Overview

- `GET /api/menu` - list all menu items
- `GET /api/menu/available` - list available menu items
- `POST /api/orders/place` - place an order
- `GET /api/orders` - list orders
- `GET /api/ai/ask?query=...` - ask the assistant
- `WS /ws-canteen` - WebSocket endpoint for chat and live updates

## GitHub Notes

Do not commit local config files or generated folders:

- `frontend/.env`
- `backend/src/main/resources/application.properties`
- `node_modules/`
- `dist/`
- `target/`

The repository includes `.env.example` and `application.properties.example` so other developers can create their own local config after cloning.

## Portfolio Deployment

The recommended demo setup is:

- Vercel for the React/Vite frontend
- Render (Docker web service) for the Spring Boot backend
- Neon or another managed PostgreSQL provider for the database

### 1. Deploy the backend

Create a Render web service from this repository with `backend` as the root directory and Docker as the runtime. Configure these environment variables:

```text
SPRING_PROFILES_ACTIVE=production
SPRING_DATASOURCE_URL=jdbc:postgresql://HOST:PORT/DATABASE?sslmode=require
SPRING_DATASOURCE_USERNAME=your_database_username
SPRING_DATASOURCE_PASSWORD=your_database_password
FRONTEND_URL=https://your-project.vercel.app
```

Render supplies `PORT` automatically. Use `/api/menu` as the health-check path.

### 2. Deploy the frontend

Import the same GitHub repository into Vercel and use these settings:

```text
Root Directory: frontend
Framework Preset: Vite
Build Command: npm run build
Output Directory: dist
```

Add this Vercel environment variable to the Production deployment:

```text
VITE_API_BASE_URL=https://your-backend.onrender.com/api
```

After Vercel assigns the final frontend URL, update `FRONTEND_URL` on Render and redeploy the backend. Add preview origins individually as a comma-separated list if they also need backend access.

The frontend shows a sample menu immediately and retries the live API in the background. Ordering becomes available when the live menu loads. For a smoke test, open the menu and Demo Kitchen in separate tabs and confirm a demo order reaches the kitchen. Then open Chat in both tabs and confirm a message appears in both.

Use a dedicated demo database. Orders go into a separate `demo_orders` table, and the public feed lists generated guest aliases. Chat is public and unpersisted. The backend uses in-memory rate limits for this single-instance demo.
