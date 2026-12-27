import { ENDPOINTS, escapeHtml } from "./app.js";

const modalOverlay = document.getElementById("modal-overlay");
const closeModalBtn = document.getElementById("close-modal");
const modalStatusDot = document.getElementById("modal-status-dot");
const modalDeviceId = document.getElementById("modal-device-id");
const modalDeviceLocation = document.getElementById("modal-device-location");
const signalSlider = document.getElementById("signal-slider");
const sendSignalBtn = document.getElementById("send-signal-btn");
const signalFeedback = document.getElementById("signal-feedback");
const consoleOutput = document.getElementById("console-output");
const loadLogsBtn = document.getElementById("load-logs-btn");

let currentDevice = null;
const signalType = Object.freeze({
    RebootDevice: 2,
    OpenLock: 1,
});
let selectedSignal = signalType.OpenLock;

function getSignalName(value) {
    return Object.keys(signalType).find(key => signalType[key] === value);
}

export function openModal(device) {
    currentDevice = device;
    modalDeviceId.textContent = device.id;
    modalDeviceLocation.textContent = device.location || "Unknown";
    signalFeedback.textContent = "";

    modalOverlay.classList.remove("hidden");
    modalOverlay.setAttribute("aria-hidden", "false");

    fetchDeviceStatus(device.id);

    const existingLogs = JSON.parse(sessionStorage.getItem(`cachedLogs-${device.id}`) ?? "[]");
    renderLogs(existingLogs);
}

export function closeModal() {
    currentDevice = null;
    modalOverlay.classList.add("hidden");
    modalOverlay.setAttribute("aria-hidden", "true");
}

async function fetchDeviceStatus(deviceId) {
    modalStatusDot.className = "status-dot loading";
    modalStatusDot.title = "Checking status…";

    try {
        const res = await fetch(ENDPOINTS.status(deviceId));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();
        const payload = JSON.parse(data.payload ?? "{}");

        const isOnline = data.deviceStatus === 200;

        modalStatusDot.className = `status-dot ${isOnline ? "online" : "error"}`;
        modalStatusDot.title = isOnline ? "Online" : "Offline";
    } catch (err) {
        modalStatusDot.className = "status-dot error";
        modalStatusDot.title = `Offline (${err.message})`;
    }
}

async function sendSignal() {
    if (!currentDevice || !selectedSignal) return;

    sendSignalBtn.classList.add("sending");
    signalFeedback.textContent = `Sending ${selectedSignal}…`;

    try {
        const res = await fetch(ENDPOINTS.signal(currentDevice.id), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ signalType: selectedSignal }),
        });
        console.log(res);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();
        const payload = JSON.parse(data.payload ?? "{}");

        const isSuccess = data.deviceStatus === 200;

        signalFeedback.textContent = `${getSignalName(selectedSignal)} ${isSuccess ? "signal received & executed ✓" : "request resulted in a failure ✕"}`;
    } catch (err) {
        signalFeedback.textContent = `✕ Failed (${err.message})`;
    } finally {
        sendSignalBtn.classList.remove("sending");
    }
}

async function fetchDeviceLogs(deviceId) {
    consoleOutput.innerHTML = `<div class="log-line log-muted">Fetching logs…</div>`;

    try {
        const res = await fetch(ENDPOINTS.logs(deviceId));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        let logs = await res.json();
        logs = Array.isArray(logs) ? logs : [];

        if (logs.length > 0) {
            sessionStorage.setItem(`cachedLogs-${deviceId}`, JSON.stringify(logs));
        }

        renderLogs(logs);
    } catch (err) {
        consoleOutput.innerHTML = `<div class="log-line log-invalid">Failed to load logs (${err.message})</div>`;
    }
}

function formatLogTime(isoString) {
    if (!isoString) return "--:--:--:--";
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "--:--:--:--";

    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hhmm = d.toTimeString().slice(0, 5);

    return `${dd}.${mm} ${hhmm}`;
}


function renderLogs(logs) {
    if (logs.length === 0) {
        consoleOutput.innerHTML = `<div class="log-line log-muted">No logs found for this device.</div>`;
        return;
    }

    logs.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    consoleOutput.innerHTML = logs
        .map((entry) => {
            const time = formatLogTime(entry.timestamp);
            const status = (entry.status || "INFO").toUpperCase();

            if (status === "VALIDATED") {
                const isValid = Boolean(entry.is_valid);
                const cls = isValid ? "log-neutral" : "log-invalid";
                const emp = entry.employee_id ? ` · ${escapeHtml(entry.employee_id)}` : "";
                const verdict = isValid ? "ACCESS GRANTED" : "ACCESS DENIED";

                return `
                    <div class="log-line ${cls}">
                        <p class="log-time">${time}</p>
                        <p class="log-tag">VALIDATED</p>
                        <p>${verdict} (code: ${escapeHtml(entry.code ?? "—")}${emp})</p>
                    </div>
                `;
            }

            if (status === "RECEIVED") {
                return `
                    <div class="log-line log-muted">
                        <p class="log-time">${time}</p>
                        <p class="log-tag">RECEIVED</p>
                        <p>Code received: ${escapeHtml(entry.received_code ?? "—")}</p>
                    </div>
                `;
            }

            return `
                <div class="log-line log-neutral">
                    <p class="log-time">${time}</p>
                    <p class="log-tag">${escapeHtml(status)}</p>
                    <p>${escapeHtml(JSON.stringify(entry))}</p>
                </div>
            `;
        })
        .join("");
}


signalSlider.addEventListener("click", (e) => {
    const btn = e.target.closest(".signal-option");
    if (!btn) return;

    signalSlider.querySelectorAll(".signal-option").forEach((el) => el.classList.remove("active"));
    btn.classList.add("active");
    selectedSignal = Number(btn.dataset.signal) || -1;
    signalFeedback.textContent = "";
});

sendSignalBtn.addEventListener("click", sendSignal);
sendSignalBtn.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        e.preventDefault();
        sendSignal();
    }
});

loadLogsBtn.addEventListener("click", () => {
    if (currentDevice) fetchDeviceLogs(currentDevice.id);
});

closeModalBtn.addEventListener("click", closeModal);
modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeModal();
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modalOverlay.classList.contains("hidden")) {
        e.stopImmediatePropagation();
        closeModal();
    }
});