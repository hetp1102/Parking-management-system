const API = "/api";

const form = document.getElementById("bookingForm");
const formAlert = document.getElementById("formAlert");
const dateInput = document.getElementById("date");
const timeInput = document.getElementById("time");
const availabilityNote = document.getElementById("availabilityNote");
const submitBtn = document.getElementById("submitBtn");

// default date = today, min = today
const today = new Date().toISOString().slice(0, 10);
dateInput.min = today;
dateInput.value = today;

function showAlert(message, type = "error") {
  formAlert.innerHTML = `<div class="alert alert-${type}">${message}</div>`;
}

function clearAlert() {
  formAlert.innerHTML = "";
}

async function checkAvailability() {
  if (!dateInput.value || !timeInput.value) return;
  try {
    const res = await fetch(
      `${API}/slots/availability?date=${dateInput.value}&time=${timeInput.value}`
    );
    const data = await res.json();
    if (data.available <= 0) {
      availabilityNote.innerHTML = `<span style="color:var(--danger)">No slots available at this time. Please choose another slot.</span>`;
      submitBtn.disabled = true;
    } else {
      availabilityNote.innerHTML = `<span style="color:var(--success)">${data.available} of ${data.total} slots available</span>`;
      submitBtn.disabled = false;
    }
  } catch (e) {
    availabilityNote.innerHTML = "";
  }
}

dateInput.addEventListener("change", checkAvailability);
timeInput.addEventListener("change", checkAvailability);

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAlert();
  submitBtn.disabled = true;
  submitBtn.textContent = "Booking...";

  const payload = {
    name: document.getElementById("name").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    vehicleNumber: document.getElementById("vehicleNumber").value.trim(),
    date: dateInput.value,
    time: timeInput.value,
    duration: Number(document.getElementById("duration").value) || 1,
  };

  try {
    const res = await fetch(`${API}/book`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showAlert(data.error || "Booking failed. Please try again.");
      submitBtn.disabled = false;
      submitBtn.textContent = "Book Parking Slot";
      return;
    }

    renderResult(data.booking, data.qrCode);
    form.reset();
    dateInput.value = today;
    showAlert("Slot booked successfully! Your QR pass is ready.", "success");
  } catch (err) {
    showAlert("Could not reach the server. Is the backend running?");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Book Parking Slot";
  }
});

function renderResult(booking, qrCode) {
  document.getElementById("emptyState").style.display = "none";
  const content = document.getElementById("qrContent");
  content.style.display = "block";

  document.getElementById("bookingCode").textContent = booking.code;
  document.getElementById("qrImage").src = qrCode;
  document.getElementById("rName").textContent = booking.name;
  document.getElementById("rVehicle").textContent = booking.vehicleNumber;
  document.getElementById("rDate").textContent = booking.date;
  document.getElementById("rTime").textContent = booking.time;
  document.getElementById("rDuration").textContent = `${booking.duration} hr`;

  document.getElementById("downloadBtn").onclick = () => {
    const a = document.createElement("a");
    a.href = qrCode;
    a.download = `${booking.code}.png`;
    a.click();
  };
}
