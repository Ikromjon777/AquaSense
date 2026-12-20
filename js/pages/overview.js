
// ======================================================
// AQUASENSE - PREMIUM OVERVIEW PAGE
// File: js/pages/overview.js
// ======================================================

import { loginAnonymously } from "../firebase/auth.js";

import {
    getLatestSensorData,
    subscribeToLatestSensorData,
    getMeasurements
} from "../firebase/database.js";

// ======================================================
// CONFIGURATION
// ======================================================

const CONFIG = {
    deviceTimeout: 90000,

    historyLimit: 100,
    chartLimit: 20,
    recentLimit: 5,

    // EC calculation:
    // TDS = EC * factor
    // EC = TDS / factor
    tdsToEcFactor: 0.65,

    // Preliminary screening thresholds only
    tdsLimit: 1000,
};

// ======================================================
// PAGE STATE
// ======================================================

let overviewInitialized = false;

let clockInterval = null;
let deviceStatusInterval = null;

let unsubscribeLatest = null;
let trendChart = null;

let currentSensorData = null;
let refreshInProgress = false;

// ======================================================
// DOM HELPERS
// ======================================================

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);

    if (element) {
        element.textContent = value;
    }
}

// ======================================================
// DATA HELPERS
// ======================================================

function toNumber(value) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return null;
    }

    const number = Number(value);

    return Number.isFinite(number)
        ? number
        : null;
}

function normalizeTimestamp(value) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return null;
    }

    if (
        typeof value === "number" ||
        /^\d+$/.test(String(value))
    ) {
        const number = Number(value);

        return number < 1000000000000
            ? number * 1000
            : number;
    }

    const parsed = Date.parse(value);

    return Number.isFinite(parsed)
        ? parsed
        : null;
}

// ======================================================
// EC CALCULATION FROM TDS
// ======================================================

function calculateEC(tds) {
    const tdsValue = toNumber(tds);

    if (
        tdsValue === null ||
        CONFIG.tdsToEcFactor <= 0
    ) {
        return null;
    }

    return tdsValue / CONFIG.tdsToEcFactor;
}

// ======================================================
// SENSOR DATA NORMALIZATION
// ======================================================

function normalizeSensorData(data) {
    if (!data || typeof data !== "object") {
        return null;
    }

    const timestamp = normalizeTimestamp(
        data.timestamp ?? data.updatedAt ?? data.createdAt
    );

    const now = Date.now();

    const online = Boolean(
        timestamp &&
        now - timestamp <= CONFIG.deviceTimeout &&
        now >= timestamp - 5000
    );

    const tds = toNumber(data.tds);

    // Match Live Monitoring exactly: prefer direct EC from ESP32/Firebase;
    // if the payload omits EC, use the same configured TDS-to-EC fallback.
    // Use the same source and fallback as Live Monitoring:
    // direct raw.ec first, otherwise TDS / factor (factor = 0.65).
    const directEC = toNumber(data.ec);
    const ec = directEC !== null
        ? directEC
        : calculateEC(tds);

    return {
        temperature: toNumber(data.temperature),

        tds,

        ec,

        ecEstimated: directEC === null && ec !== null,

        turbidity: toNumber(data.turbidity),

        turbidityRaw: toNumber(data.turbidityRaw),

        deviceId:
            data.deviceId || "ESP32_AQUASENSE",

        timestamp,

        online
    };
}

// ======================================================
// FORMATTERS
// ======================================================

function formatNumber(value, decimals = 1) {
    if (value === null || value === undefined) {
        return "—";
    }

    return Number(value).toLocaleString(
        "en-US",
        {
            maximumFractionDigits: decimals
        }
    );
}

function formatDateTime(timestamp) {
    if (!timestamp) {
        return "No data received";
    }

    return new Date(timestamp).toLocaleString(
        "en-US",
        {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        }
    );
}

function formatTime(timestamp) {
    if (!timestamp) {
        return "—";
    }

    return new Date(timestamp).toLocaleTimeString(
        "en-US",
        {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        }
    );
}

function formatRelativeTime(timestamp) {
    if (!timestamp) {
        return "No data received";
    }

    const difference = Date.now() - timestamp;

    if (difference < 0) {
        return "Just now";
    }

    const seconds = Math.floor(difference / 1000);

    if (seconds < 10) {
        return "Just now";
    }

    if (seconds < 60) {
        return `${seconds} seconds ago`;
    }

    const minutes = Math.floor(seconds / 60);

    if (minutes < 60) {
        return `${minutes} minutes ago`;
    }

    const hours = Math.floor(minutes / 60);

    if (hours < 24) {
        return `${hours} hours ago`;
    }

    const days = Math.floor(hours / 24);

    return `${days} days ago`;
}

// ======================================================
// LIVE CLOCK
// ======================================================

function updateOverviewClock() {
    const now = new Date();

    setText(
        "overviewDate",
        now.toLocaleDateString(
            "en-US",
            {
                weekday: "short",
                month: "short",
                day: "numeric",
                year: "numeric"
            }
        )
    );

    setText(
        "overviewClock",
        now.toLocaleTimeString(
            "en-US",
            {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
            }
        )
    );

    setText(
        "footerYear",
        now.getFullYear()
    );
}

function startOverviewClock() {
    updateOverviewClock();

    if (clockInterval) {
        clearInterval(clockInterval);
    }

    clockInterval = setInterval(
        updateOverviewClock,
        1000
    );
}

// ======================================================
// SENSOR METRIC RENDERING
// ======================================================

function renderMetric(
    valueId,
    stateId,
    updateId,
    value,
    decimals = 1
) {
    setText(
        valueId,
        formatNumber(value, decimals)
    );

    setText(
        stateId,
        value === null
            ? "NO DATA"
            : "RECEIVED"
    );

    setText(
        updateId,
        value === null
            ? "No reading"
            : "Latest reading"
    );
}

// ======================================================
// RENDER SENSOR CARDS
// ======================================================

function renderSensorCards(data) {
    if (!data) {
        resetSensorCards();
        return;
    }

    // TEMPERATURE

    renderMetric(
        "overviewTemperature",
        "temperatureState",
        "temperatureUpdated",
        data.temperature,
        1
    );

    // TDS

    renderMetric(
        "overviewTDS",
        "tdsState",
        "tdsUpdated",
        data.tds,
        0
    );

    // ELECTRICAL CONDUCTIVITY (EC)

    setText(
        "overviewEC",
        formatNumber(data.ec, 0)
    );

    setText(
        "ecState",
        data.ec === null
            ? "NO DATA"
            : data.ecEstimated
                ? "ESTIMATED"
                : "RECEIVED"
    );

    setText(
        "ecDescription",
        data.ec === null
            ? "Waiting for TDS data"
            : data.ecEstimated
                ? "Calculated from TDS measurement"
                : "Direct electrical conductivity reading"
    );

    setText(
        "ecUpdated",
        data.ec === null
            ? "No EC value"
            : data.ecEstimated
                ? "Estimated value"
                : "Direct database value"
    );

    // TURBIDITY — display the available sensor measurement without applying a fixed screening threshold.
    const turbidityValue = data.turbidity !== null
        ? data.turbidity
        : data.turbidityRaw;

    setText("overviewTurbidity", turbidityValue === null ? "—" : formatNumber(turbidityValue, data.turbidity !== null ? 2 : 0));
    setText("turbidityUnit", turbidityValue === null ? "—" : "value");
    setText("turbidityDescription", "Turbidity sensor measurement");
    setText("turbidityState", turbidityValue === null ? "NO DATA" : "RECEIVED");

    setText(
        "turbidityUpdated",
        data.turbidity !== null ||
        data.turbidityRaw !== null
            ? "Latest sensor value"
            : "No reading"
    );
}

// ======================================================
// DEVICE CONNECTION STATUS
// ======================================================

function renderDeviceStatus(data) {
    const online = Boolean(data?.online);

    const connection = getElement(
        "overviewConnection"
    );

    if (connection) {
        connection.classList.toggle(
            "is-online",
            online
        );

        connection.classList.toggle(
            "is-offline",
            !online && Boolean(data?.timestamp)
        );
    }

    setText(
        "overviewConnectionText",
        online
            ? "Connected"
            : data?.timestamp
                ? "Device offline"
                : "No device data"
    );

    // Device status badge

    const badge = getElement(
        "overviewDeviceBadge"
    );

    if (badge) {
        badge.textContent = online
            ? "Live"
            : data?.timestamp
                ? "Offline"
                : "Unknown";

        badge.className =
            "ov-status-pill " +
            (
                online
                    ? "status-good"
                    : data?.timestamp
                        ? "status-offline"
                        : "status-neutral"
            );
    }

    // Device footer

    const footer = document.querySelector(
        ".ov-device-footer"
    );

    if (footer) {
        footer.classList.toggle(
            "is-online",
            online
        );

        footer.classList.toggle(
            "is-offline",
            !online && Boolean(data?.timestamp)
        );
    }

    setText(
        "overviewDeviceMessage",
        online
            ? "Device is sending data"
            : "Waiting for a new device update"
    );

    setText(
        "overviewLastSeen",
        data?.timestamp
            ? `Last seen ${formatRelativeTime(data.timestamp)}`
            : "Not yet received"
    );

    setText(
        "overviewDeviceId",
        data?.deviceId || "ESP32_AQUASENSE"
    );

    // Shared header compatibility

    setText(
        "headerDeviceStatus",
        online
            ? "Connected"
            : "Not connected"
    );

    setText(
        "lastMeasurementTime",
        data?.timestamp
            ? formatRelativeTime(data.timestamp)
            : "No data received"
    );

    setText(
        "overviewLastUpdate",
        formatDateTime(data?.timestamp)
    );
}

// ======================================================
// WATER QUALITY STATUS
// ======================================================

function renderQualityStatus(data) {
    const box = getElement("overviewQualityBox");
    const icon = getElement("overviewQualityIcon");
    const title = getElement("overviewQualityTitle");
    const message = getElement("overviewQualityMessage");
    const badge = getElement("overviewQualityBadge");

    if (!box || !icon || !title || !message || !badge) {
        return;
    }

    box.classList.remove(
        "quality-good",
        "quality-warning"
    );

    const available = [];

    // TDS screening

    if (data?.tds !== null && data?.tds !== undefined) {
        available.push({
            name: "TDS",
            value: data.tds,
            limit: CONFIG.tdsLimit,
            unit: "ppm"
        });
    }



    // No usable measurements

    if (available.length === 0) {
        badge.textContent = "Awaiting data";
        badge.className =
            "ov-status-pill status-neutral";

        title.textContent =
            "Not enough data to assess";

        message.textContent =
            "Sensor measurements will appear here when the device sends its first reading.";

        icon.textContent = "…";

        return;
    }

    // Check configured thresholds

    const outside = available.filter(
        item =>
            item.value < 0 ||
            item.value > item.limit
    );

    if (outside.length > 0) {
        box.classList.add("quality-warning");

        badge.textContent = "Review readings";
        badge.className =
            "ov-status-pill status-warning";

        title.textContent =
            "One or more readings are outside the configured range";

        message.textContent =
            outside.map(
                item =>
                    `${item.name}: ${formatNumber(item.value, 2)} ${item.unit}`
            ).join(" · ") +
            ". This is a preliminary screening result only.";

        icon.textContent = "!";

        return;
    }

    badge.textContent = "Measurements received";
    badge.className = "ov-status-pill status-neutral";
    title.textContent = "Preliminary sensor readings are available";
    message.textContent = "Use the Water Quality assessment to evaluate the full parameter set. Sensor readings alone do not certify drinking-water safety.";
    icon.textContent = "i";
}

// ======================================================
// RENDER ALL LATEST SENSOR DATA
// ======================================================

function renderLatestSensorData(rawData) {
    const data = normalizeSensorData(rawData);

    currentSensorData = data;

    if (!data) {
        resetSensorCards();

        renderDeviceStatus(null);
        renderQualityStatus(null);

        return;
    }

    renderSensorCards(data);

    renderDeviceStatus(data);

    renderQualityStatus(data);

    console.info(
        "AquaSense: Latest sensor data updated",
        data
    );
}

// ======================================================
// RESET SENSOR CARDS
// ======================================================

function resetSensorCards() {
    renderMetric(
        "overviewTemperature",
        "temperatureState",
        "temperatureUpdated",
        null
    );

    renderMetric(
        "overviewTDS",
        "tdsState",
        "tdsUpdated",
        null
    );

    setText("overviewEC", "—");
    setText("ecState", "NO DATA");
    setText("ecDescription", "Waiting for TDS data");
    setText("ecUpdated", "No EC value");

    setText("overviewTurbidity", "—");
    setText("turbidityUnit", "—");
    setText("turbidityDescription", "Sensor value unavailable");
    setText("turbidityState", "NO DATA");
    setText("turbidityUpdated", "No reading");
}

// ======================================================
// HISTORY DATA
// ======================================================

function normalizeHistoryRecords(records) {
    if (!Array.isArray(records)) {
        return [];
    }

    return records
        .map(record => {
            const tds = toNumber(record.tds);
            const directEC = toNumber(record.ec);

            return {
                ...record,

                timestamp: normalizeTimestamp(
                    record.timestamp ?? record.updatedAt
                ),

                temperature: toNumber(record.temperature),

                tds,

                ec: directEC !== null
                    ? directEC
                    : calculateEC(tds),

                turbidity: toNumber(record.turbidity),

                turbidityRaw: toNumber(record.turbidityRaw)
            };
        })
        .sort(
            (a, b) =>
                (a.timestamp || 0) -
                (b.timestamp || 0)
        );
}

// ======================================================
// RECENT MEASUREMENTS TABLE
// ======================================================

function renderRecentMeasurements(records) {
    const body = getElement("overviewRecentBody");

    if (!body) return;

    if (!records.length) {
        body.innerHTML = `
            <tr>
                <td colspan="4" class="ov-table-empty">
                    No saved measurements found.
                </td>
            </tr>
        `;

        return;
    }

    const recentRecords = records
        .slice(-CONFIG.recentLimit)
        .reverse();

    body.innerHTML = recentRecords.map(record => {
        const turbidityValue = record.turbidity ?? record.turbidityRaw;
        const turbidityText = turbidityValue === null
            ? "—"
            : formatNumber(turbidityValue, record.turbidity !== null ? 2 : 0);

        return `
            <tr>
                <td>${formatTime(record.timestamp)}</td>
                <td>${formatNumber(record.temperature, 1)}</td>
                <td>${formatNumber(record.tds, 0)}</td>
                <td>${turbidityText}</td>
            </tr>
        `;
    }).join("");
}

// ======================================================
// TDS TREND CHART
// ======================================================

function renderTDSChart(records) {
    const canvas = getElement("overviewTDSChart");
    const empty = getElement("overviewChartEmpty");

    if (!canvas) return;

    if (typeof Chart === "undefined") {
        console.error(
            "AquaSense: Chart.js library was not loaded."
        );

        if (empty) {
            empty.textContent = "Chart.js could not be loaded.";
            empty.classList.add("visible");
        }

        return;
    }

    const points = records
        .filter(record => record.tds !== null)
        .slice(-CONFIG.chartLimit);

    setText(
        "overviewChartCount",
        `${points.length} records`
    );

    if (points.length === 0) {
        if (empty) {
            empty.classList.add("visible");
        }

        if (trendChart) {
            trendChart.destroy();
            trendChart = null;
        }

        return;
    }

    if (empty) {
        empty.classList.remove("visible");
    }

    if (trendChart) {
        trendChart.destroy();
        trendChart = null;
    }

    const labels = points.map(record =>
        record.timestamp
            ? new Date(record.timestamp).toLocaleTimeString(
                "en-US",
                {
                    hour: "2-digit",
                    minute: "2-digit"
                }
            )
            : "—"
    );

    const values = points.map(record => record.tds);

    trendChart = new Chart(canvas, {
        type: "line",

        data: {
            labels,

            datasets: [{
                label: "TDS (ppm)",

                data: values,

                borderColor: "#16c8e4",
                backgroundColor: "rgba(22, 200, 228, 0.12)",

                borderWidth: 2.5,
                fill: true,
                tension: 0.36,

                pointRadius: 2,
                pointHoverRadius: 5,

                pointBackgroundColor: "#16c8e4",
                pointBorderColor: "#0b1b30"
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {
                legend: {
                    display: false
                },

                tooltip: {
                    backgroundColor: "#10243a",
                    borderColor: "rgba(93, 210, 231, 0.25)",
                    borderWidth: 1,

                    titleColor: "#dcefff",
                    bodyColor: "#9fb9cf",

                    callbacks: {
                        label: context =>
                            ` ${context.parsed.y} ppm`
                    }
                }
            },

            scales: {
                x: {
                    grid: {
                        display: false
                    },

                    ticks: {
                        color: "#7892aa",
                        maxTicksLimit: 7,

                        font: {
                            size: 10
                        }
                    }
                },

                y: {
                    beginAtZero: true,

                    grid: {
                        color: "rgba(126, 160, 190, 0.10)"
                    },

                    ticks: {
                        color: "#7892aa",

                        font: {
                            size: 10
                        }
                    },

                    title: {
                        display: true,
                        text: "ppm",
                        color: "#7892aa"
                    }
                }
            }
        }
    });
}

// ======================================================
// LOAD HISTORY AND ANALYTICS
// ======================================================

async function loadOverviewAnalytics() {
    try {
        const rawRecords = await getMeasurements(
            CONFIG.historyLimit
        );

        const records = normalizeHistoryRecords(rawRecords);

        renderRecentMeasurements(records);

        renderTDSChart(records);

        setText(
            "totalMeasurements",
            records.length.toLocaleString("en-US")
        );

        console.info(
            "AquaSense: History loaded",
            records.length,
            "records"
        );

    } catch (error) {
        console.error(
            "AquaSense: Unable to load overview history:",
            error
        );

        const body = getElement("overviewRecentBody");

        if (body) {
            body.innerHTML = `
                <tr>
                    <td colspan="4" class="ov-table-empty">
                        Could not load saved measurements.
                    </td>
                </tr>
            `;
        }

        setText(
            "overviewChartCount",
            "Unavailable"
        );
    }
}

// ======================================================
// REFRESH OVERVIEW
// ======================================================

async function refreshOverview() {
    if (refreshInProgress) {
        return;
    }

    refreshInProgress = true;

    const button = getElement("refreshOverview");

    if (button) {
        button.disabled = true;
        button.classList.add("is-loading");
    }

    try {
        await loginAnonymously();

        const latestData = await getLatestSensorData();

        renderLatestSensorData(latestData);

        await loadOverviewAnalytics();

        console.info(
            "AquaSense: Overview refreshed successfully."
        );

    } catch (error) {
        console.error(
            "AquaSense: Overview refresh failed:",
            error
        );

        setText(
            "overviewConnectionText",
            "Firebase connection error"
        );

    } finally {
        if (button) {
            button.disabled = false;
            button.classList.remove("is-loading");
        }

        refreshInProgress = false;
    }
}

// ======================================================
// REAL-TIME FIREBASE SUBSCRIPTION
// ======================================================

function startLiveSensorUpdates() {
    if (typeof unsubscribeLatest === "function") {
        unsubscribeLatest();
        unsubscribeLatest = null;
    }

    unsubscribeLatest = subscribeToLatestSensorData(
        rawData => {
            renderLatestSensorData(rawData);
        },

        error => {
            console.error(
                "AquaSense: Live sensor subscription error:",
                error
            );

            setText(
                "overviewConnectionText",
                "Live connection error"
            );
        }
    );
}

// ======================================================
// REFRESH BUTTON
// ======================================================

function initRefreshButton() {
    const button = getElement("refreshOverview");

    if (!button) return;

    button.addEventListener(
        "click",
        refreshOverview
    );
}

// ======================================================
// DEVICE FRESHNESS CHECK
// ======================================================

function startDeviceStatusCheck() {
    if (deviceStatusInterval) {
        clearInterval(deviceStatusInterval);
    }

    deviceStatusInterval = setInterval(() => {
        if (!currentSensorData) {
            return;
        }

        const timestamp = currentSensorData.timestamp;

        const updatedData = {
            ...currentSensorData,

            online: Boolean(
                timestamp &&
                Date.now() - timestamp <= CONFIG.deviceTimeout &&
                Date.now() >= timestamp - 5000
            )
        };

        currentSensorData = updatedData;

        renderDeviceStatus(updatedData);

    }, 10000);
}

// ======================================================
// INITIALIZE OVERVIEW PAGE
// ======================================================

export async function initOverviewPage() {
    if (overviewInitialized) {
        return;
    }

    overviewInitialized = true;

    console.info(
        "AquaSense: Initializing premium overview..."
    );

    // 1. Initialize clock

    startOverviewClock();

    // 2. Initialize refresh button

    initRefreshButton();

    // 3. Initial interface state

    resetSensorCards();

    renderQualityStatus(null);

    renderDeviceStatus(null);

    try {
        // 4. Authenticate with Firebase

        console.info(
            "AquaSense: Connecting to Firebase..."
        );

        await loginAnonymously();

        console.info(
            "AquaSense: Firebase authentication successful."
        );

        // 5. Load latest sensor data and history

        await refreshOverview();

        // 6. Start real-time Firebase updates

        startLiveSensorUpdates();

        // 7. Check device connection freshness

        startDeviceStatusCheck();

        console.info(
            "AquaSense: Overview initialized successfully."
        );

    } catch (error) {
        console.error(
            "AquaSense: Overview initialization failed:",
            error
        );

        resetSensorCards();

        renderDeviceStatus(null);

        renderQualityStatus(null);

        setText(
            "overviewConnectionText",
            "Connection error"
        );
    }
}

// ======================================================
// CLEANUP
// ======================================================

export function destroyOverviewPage() {
    if (typeof unsubscribeLatest === "function") {
        unsubscribeLatest();
        unsubscribeLatest = null;
    }

    if (clockInterval) {
        clearInterval(clockInterval);
        clockInterval = null;
    }

    if (deviceStatusInterval) {
        clearInterval(deviceStatusInterval);
        deviceStatusInterval = null;
    }

    if (trendChart) {
        trendChart.destroy();
        trendChart = null;
    }

    overviewInitialized = false;

    console.info(
        "AquaSense: Overview page cleaned up."
    );
}

// ======================================================
// PAGE STARTUP
// ======================================================

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initOverviewPage,
        { once: true }
    );
} else {
    initOverviewPage();
}

// ======================================================
// PAGE EXIT
// ======================================================

window.addEventListener(
    "beforeunload",
    destroyOverviewPage
);
