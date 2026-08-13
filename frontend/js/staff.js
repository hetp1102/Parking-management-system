const API = "/api";

const loginView = document.getElementById("loginView");
const scannerView = document.getElementById("scannerView");
const loginForm = document.getElementById("loginForm");
const loginAlert = document.getElementById("loginAlert");
const resultBox = document.getElementById("resultBox");
const recentScans = document.getElementById("recentScans");
const staffBadge = document.getElementById("staffBadge");

let html5QrCode;
let scanLocked = false;
const history = [];

// restore session
const savedStaff = sessionStorage.getItem("staff");
if (savedStaff) {
  startScannerView(JSON.parse(savedStaff));
}

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginAlert.innerHTML = "";
  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value;

  try {
    const res = await fetch(`${API}/staff/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      loginAlert.innerHTML = `<div class="alert alert-error">${data.error}</div>`;
      return;
    }
    sessionStorage.setItem("staff", JSON.stringify(data.staff));
    startScannerView(data.staff);
  } catch (err) {
    loginAlert.innerHTML = `<div class="alert alert-error">Could not reach the server.</div>`;
  }
});

function startScannerView(staff) {
  loginView.style.display = "none";
  scannerView.style.display = "block";
  staffBadge.textContent = `Logged in as ${staff.name}`;
  initScanner();
}

document.getElementById("logoutBtn").addEventListener("click", () => {
  sessionStorage.removeItem("staff");
  if (html5QrCode) html5QrCode.stop().catch(() => {});
  scannerView.style.display = "none";
  loginView.style.display = "block";
});

function initScanner() {
  html5QrCode = new Html5Qrcode("reader");
  const config = { fps: 10, qrbox: { width: 250, height: 250 } };

  Html5Qrcode.getCameras()
    .then((cameras) => {
      if (!cameras || cameras.length === 0) {
        resultBox.innerHTML = `<div class="alert alert-error">No camera found on this device.</div>`;
        return;
      }
      html5QrCode.start(
        { facingMode: "environment" },
        config,
        onScanSuccess,
        () => {}
      );
    })
    .catch(() => {
      resultBox.innerHTML = `<div class="alert alert-error">Camera access denied or unavailable.</div>`;
    });
}

async function onScanSuccess(decodedText) {
  if (scanLocked) return;
  scanLocked = true;

  try {
    const res = await fetch(`${API}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId: decodedText }),
    });
    const data = await res.json();
    renderScanResult(data);
  } catch (err) {
    resultBox.innerHTML = `<div class="alert alert-error">Verification request failed.</div>`;
  }

  // unlock scanning after a short cooldown to avoid duplicate reads
  setTimeout(() => (scanLocked = false), 2500);
}

function renderScanResult(data) {
  const labels = {
    granted: "✅ Entry Granted",
    invalid: "❌ Invalid QR Code",
    already_used: "⚠️ QR Already Used",
    cancelled: "🚫 Booking Cancelled",
  };
  const cls = data.result || "invalid";
  resultBox.className = `scan-result ${cls}`;
  resultBox.innerHTML = `
    ${labels[cls] || "Unknown result"}<br/>
    <span style="font-weight:400;font-size:0.85rem;">${data.message || ""}</span>
    ${data.booking ? `<div style="margin-top:10px;font-weight:400;font-size:0.85rem;">
        ${data.booking.name} • ${data.booking.vehicleNumber} • ${data.booking.code}
      </div>` : ""}
  `;

  history.unshift({
    time: new Date().toLocaleTimeString(),
    result: cls,
    label: labels[cls],
    code: data.booking ? data.booking.code : "—",
  });
  if (history.length > 6) history.pop();

  recentScans.innerHTML = history
    .map(
      (h) => `<div class="detail-row"><span>${h.time}</span><span>${h.label} (${h.code})</span></div>`
    )
    .join("");
}
