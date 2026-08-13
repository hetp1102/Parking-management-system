/**
 * Smart Parking Management System - Backend Server
 * ---------------------------------------------------
 * Plain JSON-file storage (no external database needed).
 * Run:  npm install  &&  npm start
 * Server: http://localhost:3000
 */

const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");
const QRCode = require("qrcode");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "frontend")));

// ---------- simple JSON "database" helpers ----------
const DATA_DIR = path.join(__dirname, "data");
const BOOKINGS_FILE = path.join(DATA_DIR, "bookings.json");
const STAFF_FILE = path.join(DATA_DIR, "staff.json");
const CONFIG_FILE = path.join(DATA_DIR, "config.json");

function readJSON(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8"));
  } catch (err) {
    return null;
  }
}
function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf-8");
}

// ---------- helpers ----------
function shortCode(id) {
  return "PARK-" + id.split("-")[0].toUpperCase();
}

function getAvailability(date, time) {
  const bookings = readJSON(BOOKINGS_FILE) || [];
  const config = readJSON(CONFIG_FILE);
  const activeForSlot = bookings.filter(
    (b) => b.date === date && b.time === time && b.status !== "cancelled"
  );
  const booked = activeForSlot.length;
  const total = config.totalSlots;
  return { total, booked, available: Math.max(total - booked, 0) };
}

// =====================================================
// HEALTH
// =====================================================
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// =====================================================
// CONFIG
// =====================================================
app.get("/api/config", (req, res) => {
  const config = readJSON(CONFIG_FILE);
  res.json({ totalSlots: config.totalSlots });
});

app.put("/api/config", (req, res) => {
  const { totalSlots } = req.body;
  if (!totalSlots || totalSlots < 1) {
    return res.status(400).json({ error: "totalSlots must be a positive number" });
  }
  const config = readJSON(CONFIG_FILE);
  config.totalSlots = totalSlots;
  writeJSON(CONFIG_FILE, config);
  res.json({ success: true, totalSlots });
});

// =====================================================
// AVAILABILITY
// =====================================================
app.get("/api/slots/availability", (req, res) => {
  const { date, time } = req.query;
  if (!date || !time) {
    return res.status(400).json({ error: "date and time query params are required" });
  }
  res.json(getAvailability(date, time));
});

// =====================================================
// BOOKING (user facing)
// =====================================================
app.post("/api/book", async (req, res) => {
  try {
    const { name, phone, vehicleNumber, date, time, duration } = req.body;

    if (!name || !phone || !vehicleNumber || !date || !time) {
      return res.status(400).json({ error: "All fields are required" });
    }

    const availability = getAvailability(date, time);
    if (availability.available <= 0) {
      return res.status(409).json({ error: "No slots available for the selected date & time" });
    }

    const bookings = readJSON(BOOKINGS_FILE) || [];
    const id = uuidv4();
    const booking = {
      id,
      code: shortCode(id),
      name,
      phone,
      vehicleNumber,
      date,
      time,
      duration: duration || 1,
      status: "booked",
      entryGranted: false,
      entryTime: null,
      createdAt: new Date().toISOString(),
    };

    bookings.push(booking);
    writeJSON(BOOKINGS_FILE, bookings);

    // QR code encodes the booking id -> scanned by staff to verify entry
    const qrCode = await QRCode.toDataURL(id, { width: 320, margin: 1 });

    res.json({ success: true, booking, qrCode });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong while booking the slot" });
  }
});

app.get("/api/bookings/:id", (req, res) => {
  const bookings = readJSON(BOOKINGS_FILE) || [];
  const booking = bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: "Booking not found" });
  res.json(booking);
});

// =====================================================
// BOOKINGS (admin facing)
// =====================================================
app.get("/api/bookings", (req, res) => {
  const bookings = readJSON(BOOKINGS_FILE) || [];
  res.json(bookings.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

app.delete("/api/bookings/:id", (req, res) => {
  let bookings = readJSON(BOOKINGS_FILE) || [];
  const exists = bookings.some((b) => b.id === req.params.id);
  if (!exists) return res.status(404).json({ error: "Booking not found" });
  bookings = bookings.map((b) =>
    b.id === req.params.id ? { ...b, status: "cancelled" } : b
  );
  writeJSON(BOOKINGS_FILE, bookings);
  res.json({ success: true });
});

// =====================================================
// STAFF - QR VERIFICATION (entry gate)
// =====================================================
app.post("/api/verify", (req, res) => {
  const { bookingId } = req.body;
  if (!bookingId) return res.status(400).json({ error: "bookingId is required" });

  const bookings = readJSON(BOOKINGS_FILE) || [];
  const idx = bookings.findIndex((b) => b.id === bookingId || b.code === bookingId);

  if (idx === -1) {
    return res.status(404).json({ result: "invalid", message: "Booking not found" });
  }

  const booking = bookings[idx];

  if (booking.status === "cancelled") {
    return res.json({ result: "cancelled", message: "This booking was cancelled", booking });
  }

  if (booking.entryGranted) {
    return res.json({ result: "already_used", message: "QR already scanned", booking });
  }

  booking.entryGranted = true;
  booking.entryTime = new Date().toISOString();
  booking.status = "checked-in";
  bookings[idx] = booking;
  writeJSON(BOOKINGS_FILE, bookings);

  res.json({ result: "granted", message: "Entry granted", booking });
});

// =====================================================
// STAFF MANAGEMENT (admin facing) + STAFF LOGIN
// =====================================================
app.get("/api/staff", (req, res) => {
  const staff = (readJSON(STAFF_FILE) || []).map(({ password, ...rest }) => rest);
  res.json(staff);
});

app.post("/api/staff", (req, res) => {
  const { name, username, password } = req.body;
  if (!name || !username || !password) {
    return res.status(400).json({ error: "name, username and password are required" });
  }
  const staff = readJSON(STAFF_FILE) || [];
  if (staff.some((s) => s.username === username)) {
    return res.status(409).json({ error: "Username already exists" });
  }
  const newStaff = {
    id: "staff-" + uuidv4().split("-")[0],
    name,
    username,
    password,
    createdAt: new Date().toISOString(),
  };
  staff.push(newStaff);
  writeJSON(STAFF_FILE, staff);
  const { password: _pw, ...safeStaff } = newStaff;
  res.json({ success: true, staff: safeStaff });
});

app.delete("/api/staff/:id", (req, res) => {
  let staff = readJSON(STAFF_FILE) || [];
  const before = staff.length;
  staff = staff.filter((s) => s.id !== req.params.id);
  if (staff.length === before) return res.status(404).json({ error: "Staff not found" });
  writeJSON(STAFF_FILE, staff);
  res.json({ success: true });
});

app.post("/api/staff/login", (req, res) => {
  const { username, password } = req.body;
  const staff = readJSON(STAFF_FILE) || [];
  const found = staff.find((s) => s.username === username && s.password === password);
  if (!found) return res.status(401).json({ error: "Invalid staff credentials" });
  const { password: _pw, ...safeStaff } = found;
  res.json({ success: true, staff: safeStaff });
});

// =====================================================
// ADMIN LOGIN
// =====================================================
app.post("/api/admin/login", (req, res) => {
  const { username, password } = req.body;
  const config = readJSON(CONFIG_FILE);
  if (username === config.admin.username && password === config.admin.password) {
    return res.json({ success: true });
  }
  res.status(401).json({ error: "Invalid admin credentials" });
});

// =====================================================
// STATS (admin dashboard)
// =====================================================
app.get("/api/stats", (req, res) => {
  const bookings = readJSON(BOOKINGS_FILE) || [];
  const config = readJSON(CONFIG_FILE);
  const today = new Date().toISOString().slice(0, 10);

  const todayBookings = bookings.filter((b) => b.date === today && b.status !== "cancelled");
  const checkedIn = bookings.filter((b) => b.entryGranted).length;
  const cancelled = bookings.filter((b) => b.status === "cancelled").length;

  res.json({
    totalSlots: config.totalSlots,
    totalBookings: bookings.length,
    todayBookings: todayBookings.length,
    checkedIn,
    cancelled,
  });
});

app.listen(PORT, () => {
  console.log(`Smart Parking backend running at http://localhost:${PORT}`);
});
