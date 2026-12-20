
 // ============================================
// AQUASENSE - DEVICE MANAGEMENT PAGE
// js/pages/devices.js
// ============================================

import {
    getDevices,
    getDevice,
    updateDevice,
    subscribeToDevices
} from "../firebase/database.js";

import {
    formatDateTime,
    formatRelativeTime,
    formatDuration
} from "../utils/formatters.js";

let devicesInitialized = false;
let devicesUnsubscribe = null;
let devicesCache = [];
let uptimeInterval = null;

const ONLINE_TIMEOUT = 60000;

// ============================================
// DOM HELPERS
// ============================================

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);

    if (element) {
        element.textContent = value;
    }
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

// ============================================
// DEVICE STATUS
// ============================================

function getDeviceTimestamp(device) {
    const value =
        device.lastSeen ??
        device.lastUpdate ??
        device.updatedAt ??
        device.timestamp;

    if (typeof value === "number") {
        return value;
    }

    if (typeof value === "string") {
        const parsed = Date.parse(value);
        return Number.isNaN(parsed) ? null : parsed;
    }

    return null;
}

function getDeviceStatus(device) {
    if (device.online === false || device.status === "offline") {
        return "offline";
    }

    const timestamp = getDeviceTimestamp(device);

    if (!timestamp) {
        return "unknown";
    }

    return Date.now() - timestamp <= ONLINE_TIMEOUT
        ? "online"
        : "offline";
}

function getStatusLabel(status) {
    const labels = {
        online: "Online",
        offline: "Offline",
        connecting: "Connecting",
        unknown: "Unknown"
    };

    return labels[status] || "Unknown";
}

function getStatusClass(status) {
    const classes = {
        online: "status-online",
        offline: "status-offline",
        connecting: "status-connecting",
        unknown: "status-unknown"
    };

    return classes[status] || "status-unknown";
}

// ============================================
// DEVICE STATISTICS
// ============================================

function renderDeviceStatistics() {
    const total = devicesCache.length;

    const online = devicesCache.filter(
        (device) => getDeviceStatus(device) === "online"
    ).length;

    const offline = devicesCache.filter(
        (device) => getDeviceStatus(device) === "offline"
    ).length;

    setText("devicesTotalCount", total);
    setText("devicesOnlineCount", online);
    setText("devicesOfflineCount", offline);
}

// ============================================
// DEVICE CARDS
// ============================================

function renderDevices() {
    const container = getElement("devicesContainer");

    if (!container) return;

    if (!devicesCache.length) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>No devices found</h3>
                <p>Connect your ESP32 device to start monitoring.</p>
            </div>
        `;

        renderDeviceStatistics();
        return;
    }

    container.innerHTML = devicesCache.map((device) => {
        const status = getDeviceStatus(device);
        const timestamp = getDeviceTimestamp(device);

        const deviceId = escapeHTML(device.id || "ESP32_001");
        const deviceName = escapeHTML(
            device.name || "AquaSense ESP32"
        );

        const lastSeen = timestamp
            ? formatRelativeTime(timestamp)
            : "No connection data";

        const temperature = device.temperature;
        const tds = device.tds;
        const turbidity = device.turbidity ?? device.turbidityRaw;

        return `
            <article class="card device-card" data-device-id="${deviceId}">
                <div class="device-card-header">
                    <div class="device-icon">
                        <span>ESP32</span>
                    </div>

                    <span class="device-status ${getStatusClass(status)}">
                        ${getStatusLabel(status)}
                    </span>
                </div>

                <div class="device-card-body">
                    <h3>${deviceName}</h3>

                    <p class="device-id">
                        ID: ${deviceId}
                    </p>

                    <div class="device-info-grid">
                        <div class="device-info-item">
                            <span>Temperature</span>
                            <strong>${temperature == null ? "—" : `${Number(temperature).toFixed(1)} °C`}</strong>
                        </div>

                        <div class="device-info-item">
                            <span>TDS</span>
                            <strong>${tds == null ? "—" : `${Number(tds).toFixed(0)} ppm`}</strong>
                        </div>

                        <div class="device-info-item">
                            <span>Turbidity</span>
                            <strong>${turbidity == null ? "—" : Number(turbidity).toLocaleString()}</strong>
                        </div>
                    </div>

                    <div class="device-last-seen">
                        <span>Last communication</span>
                        <strong>${escapeHTML(lastSeen)}</strong>
                    </div>

                    <div class="device-card-footer">
                        <button
                            type="button"
                            class="btn btn-secondary btn-sm"
                            data-device-details="${deviceId}"
                        >
                            Details
                        </button>

                        <button
                            type="button"
                            class="btn btn-primary btn-sm"
                            data-device-edit="${deviceId}"
                        >
                            Settings
                        </button>
                    </div>
                </div>
            </article>
        `;
    }).join("");

    attachDeviceCardEvents();
    renderDeviceStatistics();
}

// ============================================
// DEVICE DETAILS
// ============================================

function attachDeviceCardEvents() {
    document.querySelectorAll("[data-device-details]").forEach((button) => {
        button.addEventListener("click", () => {
            showDeviceDetails(button.dataset.deviceDetails);
        });
    });

    document.querySelectorAll("[data-device-edit]").forEach((button) => {
        button.addEventListener("click", () => {
            openDeviceSettings(button.dataset.deviceEdit);
        });
    });
}

async function showDeviceDetails(deviceId) {
    try {
        const device = await getDevice(deviceId);

        if (!device) {
            setText("devicesStatus", "Device information not found.");
            return;
        }

        const modal = getElement("deviceDetailsModal");

        if (!modal) return;

        const timestamp = getDeviceTimestamp(device);
        const status = getDeviceStatus(device);

        setText("deviceDetailName", device.name || "AquaSense ESP32");
        setText("deviceDetailId", device.id || deviceId);
        setText("deviceDetailStatus", getStatusLabel(status));
        setText(
            "deviceDetailLastSeen",
            timestamp ? formatDateTime(timestamp) : "Unknown"
        );
        setText(
            "deviceDetailFirmware",
            device.firmwareVersion || "Not provided"
        );
        setText(
            "deviceDetailIP",
            device.ipAddress || "Not provided"
        );
        setText(
            "deviceDetailTemperature",
            device.temperature == null
                ? "—"
                : `${Number(device.temperature).toFixed(1)} °C`
        );
        setText(
            "deviceDetailTDS",
            device.tds == null
                ? "—"
                : `${Number(device.tds).toFixed(0)} ppm`
        );
        setText(
            "deviceDetailTurbidity",
            (device.turbidity ?? device.turbidityRaw) == null
                ? "—"
                : Number(device.turbidity ?? device.turbidityRaw).toLocaleString()
        );

        modal.hidden = false;
        modal.setAttribute("aria-hidden", "false");
    } catch (error) {
        console.error("Device details error:", error);
        setText("devicesStatus", "Unable to load device details.");
    }
}

function closeDeviceDetails() {
    const modal = getElement("deviceDetailsModal");

    if (!modal) return;

    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
}

// ============================================
// DEVICE SETTINGS
// ============================================

function openDeviceSettings(deviceId) {
    const device = devicesCache.find(
        (item) => item.id === deviceId
    );

    if (!device) return;

    const modal = getElement("deviceSettingsModal");

    if (!modal) return;

    const nameInput = getElement("deviceSettingsName");

    if (nameInput) {
        nameInput.value = device.name || "AquaSense ESP32";
    }

    const idInput = getElement("deviceSettingsId");

    if (idInput) {
        idInput.value = deviceId;
    }

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
}

function closeDeviceSettings() {
    const modal = getElement("deviceSettingsModal");

    if (!modal) return;

    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
}

async function saveDeviceSettings(event) {
    event.preventDefault();

    const deviceId = getElement("deviceSettingsId")?.value;
    const name = getElement("deviceSettingsName")?.value.trim();

    if (!deviceId || !name) {
        setText("deviceSettingsStatus", "Please enter a device name.");
        return;
    }

    const button = getElement("saveDeviceSettings");

    if (button) button.disabled = true;

    setText("deviceSettingsStatus", "Saving...");

    try {
        await updateDevice(deviceId, {
            name,
            updatedAt: Date.now()
        });

        setText("deviceSettingsStatus", "Settings saved successfully.");

        closeDeviceSettings();
        await loadDevices();
    } catch (error) {
        console.error("Device settings error:", error);

        setText(
            "deviceSettingsStatus",
            "Unable to save device settings."
        );
    } finally {
        if (button) button.disabled = false;
    }
}

// ============================================
// LOAD DEVICES
// ============================================

async function loadDevices() {
    try {
        const devices = await getDevices();

        devicesCache = Object.entries(devices || {}).map(
            ([id, device]) => ({
                ...device,
                id: device.id || id
            })
        );

        renderDevices();

        setText("devicesStatus", "Device information updated.");
    } catch (error) {
        console.error("AquaSense: Device loading failed:", error);

        setText("devicesStatus", "Unable to load devices.");
    }
}

// ============================================
// REAL-TIME DEVICE UPDATES
// ============================================

function startDeviceListener() {
    if (devicesUnsubscribe) {
        devicesUnsubscribe();
        devicesUnsubscribe = null;
    }

    devicesUnsubscribe = subscribeToDevices((devices) => {
        devicesCache = Object.entries(devices || {}).map(
            ([id, device]) => ({
                ...device,
                id: device.id || id
            })
        );

        renderDevices();
    });
}

// ============================================
// REFRESH
// ============================================

function initializeRefreshButton() {
    getElement("refreshDevices")?.addEventListener(
        "click",
        loadDevices
    );
}

// ============================================
// MODAL EVENTS
// ============================================

function initializeModalEvents() {
    getElement("closeDeviceDetails")?.addEventListener(
        "click",
        closeDeviceDetails
    );

    getElement("closeDeviceSettings")?.addEventListener(
        "click",
        closeDeviceSettings
    );

    getElement("deviceSettingsForm")?.addEventListener(
        "submit",
        saveDeviceSettings
    );

    ["deviceDetailsModal", "deviceSettingsModal"].forEach((id) => {
        const modal = getElement(id);

        modal?.addEventListener("click", (event) => {
            if (event.target === modal) {
                if (id === "deviceDetailsModal") {
                    closeDeviceDetails();
                } else {
                    closeDeviceSettings();
                }
            }
        });
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            closeDeviceDetails();
            closeDeviceSettings();
        }
    });
}

// ============================================
// STATUS REFRESH
// ============================================

function startStatusRefresh() {
    if (uptimeInterval) {
        clearInterval(uptimeInterval);
    }

    uptimeInterval = setInterval(() => {
        renderDevices();
    }, 15000);
}

// ============================================
// INITIALIZATION
// ============================================

export async function initDevicesPage() {
    if (devicesInitialized) return;

    devicesInitialized = true;

    initializeRefreshButton();
    initializeModalEvents();

    await loadDevices();

    startDeviceListener();
    startStatusRefresh();

    console.info("AquaSense: Devices page initialized.");
}

// ============================================
// CLEANUP
// ============================================

export function destroyDevicesPage() {
    if (devicesUnsubscribe) {
        devicesUnsubscribe();
        devicesUnsubscribe = null;
    }

    if (uptimeInterval) {
        clearInterval(uptimeInterval);
        uptimeInterval = null;
    }

    devicesCache = [];
    devicesInitialized = false;
}

// ============================================
// AUTOMATIC STARTUP
// ============================================

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initDevicesPage,
        { once: true }
    );
} else {
    initDevicesPage();
}

window.addEventListener("beforeunload", destroyDevicesPage);
