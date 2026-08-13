const API = "/api";

const loginView = document.getElementById("loginView");
const dashboardView = document.getElementById("dashboardView");
const loginForm = document.getElementById("loginForm");
const loginAlert = document.getElementById("loginAlert");

// ---------- auth ----------
if (sessionStorage.getItem("isAdmin") === "true") {
  showDashboard();
}

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginAlert.innerHTML = "";
  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value;

  try {
    const res = await fetch(`${API}/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      loginAlert.innerHTML = `<div class="alert alert-error">${data.error}</div>`;
      return;
    }
    sessionStorage.setItem("isAdmin", "true");
    showDashboard();
  } catch (err) {
    loginAlert.innerHTML = `<div class="alert alert-error">Could not reach the server.</div>`;
  }
});

document.getElementById("logoutBtn").addEventListener("click", () => {
  sessionStorage.removeItem("isAdmin");
  dashboardView.style.display = "none";
  loginView.style.display = "block";
});

function showDashboard() {
  loginView.style.display = "none";
  dashboardView.style.display = "block";
  loadStats();
  loadBookings();
  loadStaff();
  loadSettings();
}

// ---------- tabs ----------
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

// ---------- stats ----------
async function loadStats() {
  const res = await fetch(`${API}/stats`);
  const data = await res.json();
  document.getElementById("statTotal").textContent = data.totalSlots;
  document.getElementById("statToday").textContent = data.todayBookings;
  document.getElementById("statChecked").textContent = data.checkedIn;
  document.getElementById("statCancelled").textContent = data.cancelled;
}

// ---------- bookings ----------
async function loadBookings() {
  const res = await fetch(`${API}/bookings`);
  const bookings = await res.json();
  const body = document.getElementById("bookingsBody");

  if (bookings.length === 0) {
    body.innerHTML = `<tr><td colspan="8" class="empty-state">No bookings yet</td></tr>`;
    return;
  }

  body.innerHTML = bookings
    .map(
      (b) => `
      <tr>
        <td>${b.code}</td>
        <td>${b.name}</td>
        <td>${b.vehicleNumber}</td>
        <td>${b.date}</td>
        <td>${b.time}</td>
        <td><span class="pill pill-${b.status}">${b.status}</span></td>
        <td>${b.entryTime ? new Date(b.entryTime).toLocaleTimeString() : "—"}</td>
        <td>${
          b.status !== "cancelled"
            ? `<button class="btn btn-danger btn-sm" onclick="cancelBooking('${b.id}')">Cancel</button>`
            : ""
        }</td>
      </tr>`
    )
    .join("");
}

async function cancelBooking(id) {
  if (!confirm("Cancel this booking?")) return;
  await fetch(`${API}/bookings/${id}`, { method: "DELETE" });
  loadBookings();
  loadStats();
}

document.getElementById("refreshBookings").addEventListener("click", () => {
  loadBookings();
  loadStats();
});

// ---------- staff ----------
async function loadStaff() {
  const res = await fetch(`${API}/staff`);
  const staff = await res.json();
  const list = document.getElementById("staffList");

  if (staff.length === 0) {
    list.innerHTML = `<div class="empty-state">No staff added yet</div>`;
    return;
  }

  list.innerHTML = staff
    .map(
      (s) => `
      <div class="detail-row">
        <span>${s.name} <span style="color:var(--text-muted)">(${s.username})</span></span>
        <button class="btn btn-danger btn-sm" onclick="removeStaff('${s.id}')">Remove</button>
      </div>`
    )
    .join("");
}

document.getElementById("staffForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const staffAlert = document.getElementById("staffAlert");
  staffAlert.innerHTML = "";

  const payload = {
    name: document.getElementById("staffName").value.trim(),
    username: document.getElementById("staffUsername").value.trim(),
    password: document.getElementById("staffPassword").value,
  };

  const res = await fetch(`${API}/staff`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();

  if (!res.ok) {
    staffAlert.innerHTML = `<div class="alert alert-error">${data.error}</div>`;
    return;
  }

  staffAlert.innerHTML = `<div class="alert alert-success">Staff member added</div>`;
  e.target.reset();
  loadStaff();
});

async function removeStaff(id) {
  if (!confirm("Remove this staff member?")) return;
  await fetch(`${API}/staff/${id}`, { method: "DELETE" });
  loadStaff();
}

// ---------- settings ----------
async function loadSettings() {
  const res = await fetch(`${API}/config`);
  const data = await res.json();
  document.getElementById("totalSlots").value = data.totalSlots;
}

document.getElementById("settingsForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const settingsAlert = document.getElementById("settingsAlert");
  settingsAlert.innerHTML = "";

  const totalSlots = Number(document.getElementById("totalSlots").value);
  const res = await fetch(`${API}/config`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ totalSlots }),
  });
  const data = await res.json();

  if (!res.ok) {
    settingsAlert.innerHTML = `<div class="alert alert-error">${data.error}</div>`;
    return;
  }
  settingsAlert.innerHTML = `<div class="alert alert-success">Settings saved</div>`;
  loadStats();
});
