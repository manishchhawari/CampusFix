# CampusFix

**Campus Maintenance and Complaint Tracking System**  
Web Development 3 Capstone Project · MANISH GURJAR

[CampusFix - Live Website](https://campusfix-s61v.onrender.com/)

CampusFix helps students report issues in classrooms, labs, and hostels. Administrators assign each report to a technician, and students can follow the repair through a single ticket timeline.

[Setup](#c-how-to-run-the-application) · [Demo logins](#demo-login-credentials) · [Project screenshots](#f-output-screenshots) · [API documentation](#e-actor-wise-api-documentation)

## A. Problem Statement

Campus maintenance requests often arrive through informal messages or verbal complaints. Students have little visibility into progress, administrators struggle to prioritize incoming work, and technicians lack a shared record of what has been assigned and repaired. CampusFix gives all three roles one place to follow a request from report to resolution. A room QR code reduces location-entry mistakes when students report an issue on site.

## B. Solution & Technology Stack

A student reports a specific issue and can attach a photo to show the problem. The admin sees the request, sets its priority, and assigns it to a technician. The technician records the work and adds a repair photo before resolving the ticket. The student sees who handled the request and when each update happened. If the issue returns, the student can reopen the ticket.

For example, when the projector in **Academic Block · Room 302** stops working, a student opens the room’s QR link to prefill the location. The admin assigns the report, the technician records the fix, and the completed repair appears in the student’s ticket history.

| Course concept | Implementation |
|---|---|
| HTML and CSS | Semantic forms, dashboard tables, responsive layouts, solid beige and forest-green palette, and an accessible light/dark toggle |
| JavaScript | Form validation, API calls, search, status and priority filters, room links, and saved theme |
| React | Role-based workspaces, component state, forms, activity timeline, and photo previews |
| Node.js and Express | REST API, login, role and ownership checks, ticket transitions, and image uploads |
| MongoDB and Mongoose | Users, locations, tickets, indexed relationship fields, embedded status events, and photo binaries |
| Supporting packages | Vite builds the frontend, bcrypt hashes passwords, JWT signs sessions, Multer receives photos, and QRCode generates room labels |

Students can report an issue with an optional photo and reopen resolved tickets. Administrators can assign technicians, set priorities, and filter unresolved requests older than 72 hours. Technicians can start a repair, then resolve it with a note and photo. Each transition records the status, actor, note, and time. Both photos are saved with the ticket in MongoDB. The backend checks who can read each ticket and photo. Changes from another dashboard become visible when the user refreshes the requests list or reloads the page.

```text
src/       React pages, components and CSS
server/    Database models, API, seeding, production entry point
scripts/   Local demo, staff bootstrap and integration test
compose.yaml   Optional Docker-based MongoDB
render.yaml    Deployment blueprint for an Express-hosted React build
```

## C. How to Run the Application

### Fastest option in Windows VS Code

1. Install Node.js 22.12+ (Node 24 recommended) and open the extracted **CampusFix** folder in VS Code. The folder should contain `package.json`.
2. Open **Terminal → New Terminal**. Run the following from that folder.

   ```powershell
   npm ci
   npm run demo
   ```

3. Wait for **CampusFix is ready**, then open **http://127.0.0.1:4100**.
4. Use the **Student**, **Admin**, and **Technician** quick sign-in buttons.

The first demo run downloads a MongoDB Community binary and needs internet access. It starts a local MongoDB process without Atlas, API keys, Docker or a separate service installation. The database is stored in `.demo-data/` and persists between runs. Stop the server with Ctrl+C. If PowerShell blocks the npm script shim, use `npm.cmd ci` and `npm.cmd run demo`. If automatic MongoDB setup fails on your device, use the development setup below.

### Demo login credentials

Open the [local CampusFix login page](http://127.0.0.1:4100) after the terminal displays **CampusFix is ready**. Choose a role under **Local Demo Access** for one-click sign-in, or enter its trial credentials manually.

| Role | Demo name | Login email | Demo password | First screen to try |
|---|---|---|---|---|
| Student | Aarav Sharma | `student@campusfix.test` | `CampusFixDemo26!` | **Report an issue** |
| Admin | Meera Patel | `admin@campusfix.test` | `CampusFixDemo26!` | **All requests** |
| Technician | Kabir Singh | `technician@campusfix.test` | `CampusFixDemo26!` | **Assigned jobs** |

To switch roles, use **Sign out** in the sidebar and sign in with the next account. These published credentials belong to the local sample database.

### Sign in with your own accounts

#### Custom local staff accounts

| Role | Name | Sign-in email | Password |
|---|---|---|---|
| Admin | Gyan | `gyan.admin@example.com` | Value of `ADMIN_PASSWORD` in your local `.env` |
| Technician | Raman | `raman.tech@example.com` | Value of `TECHNICIAN_PASSWORD` in your local `.env` |

These IDs apply to the local copy where you configured the custom staff accounts. Enter the matching email and password in the sign-in form and choose **Sign in**. The **Local Demo Access** buttons use the sample accounts listed above.

- **Student** — Select **Create a student account**, enter your name and a separate email, and choose a password of at least 12 characters. Use those details to sign in again.
- **Admin and Technician** — For a regular local or hosted setup, provision these accounts using the staff variables and seed command below. If your local demo has been customized to create staff accounts from its `.env`, sign in manually using the corresponding `ADMIN_EMAIL` and `ADMIN_PASSWORD` or `TECHNICIAN_EMAIL` and `TECHNICIAN_PASSWORD`. Select the matching technician when you assign a ticket.
- Keep real passwords and database connection strings in `.env` or the hosting dashboard. The quick sign-in buttons always open the sample accounts above.

### Clone and develop with MongoDB Community, Docker or Atlas

After pushing this project to GitHub, another developer can run the following. Replace the example repository URL with the actual one.

```powershell
git clone https://github.com/AkshayRao11/CampusFix
cd CampusFix
npm ci
Copy-Item .env.example .env
```

Choose how to run MongoDB:

- **MongoDB Community**. Start your local MongoDB service. Keep the default `MONGODB_URI=mongodb://127.0.0.1:27017/campusfix`.
- **Docker Desktop**. Run `docker compose up -d mongo` in the project folder. Keep the same default URI. The named volume preserves data.
- **MongoDB Atlas**. Create a cluster and a database user with read/write access to the application database. Allow the IP connecting to it in Atlas network access. Paste the driver connection string in `.env`, name the database `campusfix` in the URI, and URL-encode reserved characters in the database password.

| Environment variable | Purpose |
|---|---|
| `MONGODB_URI` | Backend MongoDB connection string |
| `JWT_SECRET` | Private signing key. Set at least 32 characters. Local development can generate a temporary key on each start when blank. |
| `PORT` | Backend port. Keep `4000` for the provided Vite proxy or update `vite.config.js` to match. |
| `DEMO_MODE` | Set `true` only in an isolated local demo database for seeded accounts and sample tickets. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Staff bootstrap. Name is optional. |
| `TECHNICIAN_EMAIL`, `TECHNICIAN_PASSWORD`, `TECHNICIAN_NAME` | Staff bootstrap. Name is optional. Pass a unique email for each role. |
| `TRUST_PROXY_HOPS` | Number of trusted reverse proxy hops on the hosting platform. Leave unset locally. |

To generate a signing key locally, run `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` and copy the result into `.env`. With demo mode off, set the staff variables and run `npm run seed` to create staff accounts. The seed command preserves existing accounts and passwords. Students register through the application.

Run both development servers with `npm run dev`. Open **http://127.0.0.1:5173** for React and **http://127.0.0.1:4000/api/health** for the Express/MongoDB health check.

To run them separately, open two terminals in the project folder:

```text
Terminal 1: node --watch server/index.js
Terminal 2: npx vite --host 127.0.0.1
```

To serve a production build locally, run `npm run build` and then `npm start`. Open **http://127.0.0.1:4000**. Run `npm test` for the database-backed workflow test. The test uses a temporary database directory.

### Deploy the application

1. Push the project to your GitHub repository.
2. Create a web service connected to that repository. The included `render.yaml` contains the Render blueprint values. You can also use the same build and start commands on another Node-capable web host.
3. Configure a production Atlas database and set `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production`, `DEMO_MODE=false`, and the staff bootstrap variables in the hosting dashboard. Set Atlas network access for the host's outbound connection. The host supplies `PORT`.
4. Build with `npm ci --include=dev && npm run build`. Start with `npm run seed && npm start`. Express serves the frontend and APIs on the same domain.
5. Verify that `/api/health` returns `{"ok":true}` at the service URL. Register a student account and test the three roles. Generate room QRs from the public site so phones can open the resulting URLs.

Keep `.env` out of GitHub. Public deployments reject demo mode. The ZIP contains deployable source and configuration. A public deployment requires an authenticated hosting account and Atlas database.

### Evaluation demo

1. As Student, open **Campus locations → Room 302 → Show room QR → Open room link**. On a hosted URL, you can scan the QR with a phone instead.
2. Report a broken projector. Room 302 is preselected.
3. Sign in as Admin, open the report, choose the technician, set priority to High, and save.
4. As Technician, start work and resolve the issue with a repair note and a PNG/JPEG/WebP photo up to 3 MB.
5. As Student, open the report and check the activity timeline and repair proof. Reopen it if the problem returns.

## D. Actors / User Roles

| Actor | Permissions |
|---|---|
| Visitor | See service health and public configuration, register as a student, and sign in |
| Student | Browse locations, report issues, view only their own tickets and photos, reopen their own resolved tickets |
| Admin | View all tickets and photos, list available technicians, set priority and assign or reassign unresolved work |
| Technician | View only tickets and photos assigned to them, start repairs, and resolve work with proof |

Students can sign up through the UI. Staff accounts are provisioned using the seed command. A ticket follows **Reported → Assigned → In Progress → Resolved**. Reopening a resolved ticket clears the current assignment and repair photo and returns it to **Reported**, preserving its activity history.

## E. Actor-Wise API Documentation

Example base URL: `http://127.0.0.1:4000` for dev/production builds or `http://127.0.0.1:4100` for the automatic demo. All protected endpoints require `Authorization: Bearer <token>`. For JSON bodies set `Content-Type: application/json`. Send photos using multipart form data with field name `photo`. The browser or cURL sets the multipart boundary.

### Visitor

| Method and endpoint | Purpose and authorization | Example request | Expected response |
|---|---|---|---|
| GET `/api/health` | Database readiness, public | `GET /api/health` | `200 {"ok":true}` or `503 {"ok":false}` |
| GET `/api/config` | Public UI settings | `GET /api/config` | `200 {"demo":false,"categories":["Classroom equipment", "..."],"priorities":["Normal","High","Urgent"]}` |
| POST `/api/auth/register` | Create a student account, public | `{"name":"Aarav Sharma","email":"aarav@example.com","password":"SamplePass123!"}` | `201 {"user":{"id":"<id>","name":"Aarav Sharma","email":"aarav@example.com","role":"student"},"token":"<jwt>"}` |
| POST `/api/auth/login` | Sign in as any role, public | `{"email":"student@campusfix.test","password":"CampusFixDemo26!"}` (demo) | `200 {"user":{"id":"<id>","name":"Aarav Sharma","email":"student@campusfix.test","role":"student"},"token":"<jwt>"}` |

### Shared by Student, Admin and Technician

| Method and endpoint | Purpose and authorization | Example request | Expected response |
|---|---|---|---|
| GET `/api/me` | Current account, signed in | `GET /api/me` | `200 {"id":"<id>","name":"Aarav Sharma","email":"aarav@example.com","role":"student"}` |
| GET `/api/locations` | Locations for report form and QR cards, signed in | `GET /api/locations` | `200 [{"_id":"<locationId>","code":"AC-302","building":"Academic Block","room":"Room 302"}]` |
| GET `/api/tickets` | Student sees own tickets, Admin sees all tickets, Technician sees assigned tickets | `GET /api/tickets` | `200` array of ticket objects, or `[]` |
| GET `/api/tickets/:id/photos/:kind` | Read photo for an accessible ticket. Kind is `issue` or `repair`. | `GET /api/tickets/<ticketId>/photos/repair` | `200` PNG, JPEG or WebP bytes, or `404` if missing or inaccessible |

### Student

| Method and endpoint | Purpose and authorization | Example request | Expected response |
|---|---|---|---|
| POST `/api/tickets` | Submit an issue as a student | `{"title":"Broken projector","description":"Projector does not power on.","category":"Classroom equipment","location":"<locationId>"}`. Use multipart with the same fields and `photo` if attaching a photo. | `201` ticket with `status: "Reported"` |
| PATCH `/api/tickets/:id/reopen` | Reopen own resolved issue | `{"note":"The projector stopped working again."}` | `200` ticket with `status: "Reported"` and `technician: null` |

### Admin

| Method and endpoint | Purpose and authorization | Example request | Expected response |
|---|---|---|---|
| GET `/api/technicians` | List available technicians, admin only | `GET /api/technicians` | `200 [{"_id":"<technicianId>","name":"Kabir Singh"}]` |
| PATCH `/api/tickets/:id/assign` | Assign or reassign unresolved work, admin only | `{"technicianId":"<technicianId>","priority":"High"}` | `200` ticket with `status: "Assigned"` and populated technician |

### Technician

| Method and endpoint | Purpose and authorization | Example request | Expected response |
|---|---|---|---|
| PATCH `/api/tickets/:id/status` | Advance assigned work as its technician | Start with `{"status":"In Progress","note":"Checking the power cable."}`. Resolve with multipart fields `status=Resolved`, `note=Replaced cable.` and `photo=@repair.png`. | `200` updated ticket with a new history event and `hasRepairPhoto: true` on resolution |

Example multipart request in Windows. Replace the placeholders and use a real image path:

```powershell
curl.exe -X PATCH "http://127.0.0.1:4100/api/tickets/TICKET_ID/status" -H "Authorization: Bearer TECHNICIAN_TOKEN" -F "status=Resolved" -F "note=Replaced the projector power cable." -F "photo=@repair.png"
```

Example ticket response object (IDs abbreviated):

```json
{
  "_id": "<ticketId>",
  "title": "Broken projector",
  "description": "Projector does not power on.",
  "category": "Classroom equipment",
  "location": {"_id":"<locationId>","code":"AC-302","building":"Academic Block","room":"Room 302"},
  "student": {"_id":"<studentId>","name":"Aarav Sharma"},
  "technician": null,
  "status": "Reported",
  "priority": "Normal",
  "hasIssuePhoto": false,
  "hasRepairPhoto": false,
  "history": [{"status":"Reported","actor":"Aarav Sharma","note":"Issue reported","at":"2026-11-29T10:00:00.000Z"}],
  "createdAt": "2026-11-29T10:00:00.000Z",
  "updatedAt": "2026-11-29T10:00:00.000Z"
}
```

API errors use `{"error":"<message>"}`. Common codes are `400` for invalid fields or uploads, `401` for invalid credentials or an expired session, `403` for a role restriction, `404` for an unavailable ticket or photo, `409` for duplicate email or conflicting ticket changes, and `429` for too many authentication attempts.

## F. Output Screenshots

Create an `assets/screenshots/` folder beside this README. Save each screenshot under the matching filename below, then remove the two HTML comment markers around its Markdown image to display it on GitHub.

### Home / Login Page

Capture the CampusFix landing screen with the sign-in form and local demo buttons.

**Screenshot placeholder** · `assets/screenshots/home.png`
![home](image.png)

### Student Dashboard

Capture the student overview showing **Report an issue** and the student’s recent requests.

**Screenshot placeholder** · `assets/screenshots/student-dashboard.png`

![student](image-1.png)

### Admin Dashboard

Capture the admin overview or **All requests** page with the ticket statuses and priority filters.

**Screenshot placeholder** · `assets/screenshots/admin-dashboard.png`
![admin](image-2.png)

### Technician Dashboard

Capture **Assigned jobs** after the admin assigns a ticket to the technician used for the screenshot.

**Screenshot placeholder** · `assets/screenshots/technician-dashboard.png`

![technitian](image-3.png)
