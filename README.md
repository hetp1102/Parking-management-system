# SmartPark — Smart Parking Management System

A full-stack demo project with three portals:

- **User Portal** (`index.html`) — book a parking slot for a preferred date & time. On success, the backend returns a unique booking ID and a QR code "pass".
- **Staff Portal** (`staff.html`) — staff log in and scan a visitor's QR code with their camera to instantly grant entry.
- **Admin Panel** (`admin.html`) — view live stats, manage all bookings, add/remove staff accounts, and configure total slot capacity.

The UI uses a modern dark theme with gradient accents, cards, and responsive layout (Inter font, custom CSS — no framework needed).

## Project Structure

```
smart-parking-management/
├── backend/
│   ├── server.js          # Express API (booking, verify, staff, admin, stats)
│   ├── package.json
│   └── data/               # JSON "database" (auto-updated at runtime)
│       ├── bookings.json
│       ├── staff.json
│       └── config.json
├── frontend/
│   ├── index.html          # User booking page
│   ├── staff.html          # Staff QR scanner page
│   ├── admin.html          # Admin panel
│   ├── css/style.css
│   └── js/ (user.js, staff.js, admin.js)
└── README.md
```

## How it works

1. **Booking flow**: The user fills the form on `index.html`. The page checks live availability, then `POST /api/book` creates a booking record, generates a unique ID + short code (e.g. `PARK-A1B2C3D4`), and returns a QR code image (the QR encodes the booking ID).
2. **Entry flow**: Staff log in on `staff.html` and scan the QR with their device camera (via the `html5-qrcode` library). The scanned ID is sent to `POST /api/verify`, which marks the booking as checked-in and returns a granted/invalid/already-used/cancelled result.
3. **Admin flow**: `admin.html` calls `/api/stats`, `/api/bookings`, `/api/staff`, and `/api/config` to manage the whole system — cancel bookings, add/remove staff, and change total slot capacity.

## Running the project

Requires [Node.js](https://nodejs.org/) (v16+).

```bash
cd backend
npm install
npm start
```

The server starts at **http://localhost:3000** and also serves the frontend, so you only need one process running:

- User booking page → `http://localhost:3000/`
- Staff scanner → `http://localhost:3000/staff.html`
- Admin panel → `http://localhost:3000/admin.html`

> The QR scanner needs camera access, so open the staff page over `https://` or `http://localhost` (camera access is blocked on plain HTTP from other hosts by most browsers).

## Default credentials

| Portal | Username | Password |
|--------|----------|----------|
| Admin  | `admin`  | `admin123` |
| Staff  | `staff`  | `staff123` |

**Change these before any real-world use** — edit `backend/data/config.json` (admin) and use the Admin Panel's Staff Management tab to manage staff accounts.

## Data storage

This demo uses simple JSON files in `backend/data/` instead of a full database, so it runs anywhere with zero setup. For production use, swap the `readJSON`/`writeJSON` helpers in `server.js` for a real database (PostgreSQL, MongoDB, etc.) and add proper password hashing + authentication (JWT/sessions) — the current login is intentionally minimal for demo purposes.

## Ideas to extend

- Overlapping time-range availability instead of exact date+time match
- Email/SMS notifications with the QR pass
- Password hashing (bcrypt) and JWT-based sessions
- Slot-level assignment (e.g. "Slot A3") shown on the pass
- Payment integration for paid parking
