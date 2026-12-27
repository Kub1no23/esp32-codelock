import { get_backend_URL, get_backend_code, get_map_apikey } from "./env.js";
import { openModal, closeModal } from "./modal.js";

const statusDot = document.getElementById("status-dot");
const statsSummary = document.getElementById("stats-summary");
const refreshBtn = document.getElementById("refresh-btn");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayCount = document.getElementById("overlay-count");
const deviceList = document.getElementById("device-list");
const closeOverlayBtn = document.getElementById("close-overlay");
const toast = document.getElementById("toast");

const BE_BASE_URL = get_backend_URL();
const BE_CODE = get_backend_code();
const MAP_APIKEY = get_map_apikey();

if (!BE_BASE_URL) {
    console.error("BE_URL ENV VAR not set:", BE_URL);
}
if (!BE_CODE) {
    console.error("BE_CODE ENV VAR not set:", BE_CODE);
}
if (!MAP_APIKEY) {
    console.error("MAP_APIKEY ENV VAR not set:", MAP_APIKEY);
}
export const ENDPOINTS = {
    devices: () => `${BE_BASE_URL}/devices?code=${BE_CODE}`,
    status: (deviceId) => `${BE_BASE_URL}/devices/${encodeURIComponent(deviceId)}/status?code=${BE_CODE}`,
    signal: (deviceId) => `${BE_BASE_URL}/devices/${encodeURIComponent(deviceId)}/signal?code=${BE_CODE}`,
    logs: (deviceId) => `${BE_BASE_URL}/devices/${encodeURIComponent(deviceId)}/logs?code=${BE_CODE}`,
};

let activeLocation = null;
let groupedDevices = {};
const KNOWN_COORDS = {
    prague: [50.0755, 14.4378],
    praha: [50.0755, 14.4378],
    brno: [49.1951, 16.6068],
    ostrava: [49.8209, 18.2625],
    plzen: [49.7384, 13.3736],
    london: [51.5074, -0.1278],
    amsterdam: [52.3676, 4.9041],
    berlin: [52.52, 13.405],
    vienna: [48.2082, 16.3738],
};


const map = L.map("map", {
    center: [50.0755, 14.4378],
    zoom: 5,
    zoomControl: false,
});
L.tileLayer(`https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=${MAP_APIKEY}`, {
    attribution: "&copy; OpenStreetMap &copy; CARTO",
    subdomains: "abcd",
    maxZoom: 19,
}).addTo(map);
L.control.zoom({ position: "bottomleft" }).addTo(map);
let markersLayer = L.layerGroup().addTo(map);


function groupByLocation(devices) {
    return devices.reduce((acc, device) => {
        const loc = (escapeHtml(device.location) || "Unknown").trim();
        if (!acc[loc]) acc[loc] = [];
        acc[loc].push(device);
        return acc;
    }, {});
}

async function resolveCoords(locationName) {
    const key = locationName.toLowerCase();
    if (KNOWN_COORDS[key]) return KNOWN_COORDS[key];

    try {
        const res = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(locationName)}`
        );
        const data = await res.json();
        if (data && data.length > 0) {
            const coords = [parseFloat(data[0].lat), parseFloat(data[0].lon)];
            KNOWN_COORDS[key] = coords;
            return coords;
        }
    } catch (err) {
        console.warn(`Geocoding failed for "${locationName}":`, err);
        showToast("Failed to translate city name to coordinates.");
    }

    return null;
}

function openOverlay(locationName) {
    const devices = groupedDevices[locationName] || [];
    activeLocation = locationName;
    deviceList.innerHTML = "";

    overlayTitle.textContent = locationName;
    overlayCount.textContent = `${devices.length} ${devices.length === 1 ? "device" : "devices"}`;

    devices.forEach((device) => {
        const card = document.createElement("div");
        card.className = "device-card";
        card.innerHTML = `
      <div class="device-card-top">
        <span class="device-id">${escapeHtml(device.id)}</span>
        <span class="device-badge">ESP32</span>
      </div>
      <div class="device-meta">
        <span>Location: ${escapeHtml(device.location)}</span>
        <span>→</span>
      </div>
    `;

        card.addEventListener("click", () => {
            openModal(device);
        });

        deviceList.appendChild(card);
    });

    overlay.classList.remove("hidden");
    overlay.setAttribute("aria-hidden", "false");
    highlightActiveWaypoint();
}

function closeOverlay() {
    activeLocation = null;
    overlay.classList.add("hidden");
    overlay.setAttribute("aria-hidden", "true");
    highlightActiveWaypoint();
}

function highlightActiveWaypoint() {
    document.querySelectorAll(".waypoint").forEach((el) => {
        el.classList.toggle("active", el.dataset.location === activeLocation);
    });
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.remove("hidden");
    setTimeout(() => toast.classList.add("hidden"), 5000);
}

export function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

async function loadDevices() {
    statusDot.className = "status-dot";
    statsSummary.textContent = "Syncing…";

    try {
        const response = await fetch(ENDPOINTS.devices());
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const devices = await response.json();
        groupedDevices = groupByLocation(devices);

        const locations = Object.keys(groupedDevices);
        statsSummary.textContent = `${devices.length} ${devices.length === 1 ? "device" : "devices"} · ${locations.length} ${locations.length === 1 ? "location" : "locations"
            }`;
        statusDot.className = "status-dot online";

        markersLayer.clearLayers();
        const bounds = [];

        for (const loc of locations) {
            const coords = await resolveCoords(loc);
            if (!coords) continue;

            bounds.push(coords);
            const count = groupedDevices[loc].length;

            const icon = L.divIcon({
                className: "waypoint-wrapper",
                html: `
          <div class="waypoint" data-location="${escapeHtml(loc)}">
            <span class="waypoint-pin"></span>
            <span>${escapeHtml(loc)}</span>
            <span class="waypoint-count">${count}</span>
          </div>
        `,
                iconSize: null,
                iconAnchor: [16, 16],
            });

            const marker = L.marker(coords, { icon }).addTo(markersLayer);
            marker.on("click", () => {
                map.flyTo(coords, Math.max(map.getZoom(), 9), { duration: 0.6 });
                openOverlay(escapeHtml(loc));
            });
        }

        if (bounds.length === 1) {
            map.setView(bounds[0], 7);
        } else if (bounds.length > 1) {
            map.fitBounds(bounds, { padding: [80, 80] });
        }
    } catch (err) {
        console.error("Failed to fetch devices:", err);
        statusDot.className = "status-dot error";
        statsSummary.textContent = "Connection failed";
        showToast(`Failed to load devices (${err.message}). Check Azure CORS & firewall.`);
    }
}


closeOverlayBtn.addEventListener("click", closeOverlay);
refreshBtn.addEventListener("click", loadDevices);
map.on("click", closeOverlay);
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeOverlay();
});

loadDevices();