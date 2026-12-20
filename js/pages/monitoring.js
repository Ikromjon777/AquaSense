
import { loginAnonymously } from "../firebase/auth.js";

import {
    getLatestSensorData,
    subscribeToLatestSensorData
} from "../firebase/database.js";

// ======================================================
// AQUASENSE - LIVE MONITORING
// ======================================================

const CONFIG = {
    deviceTimeout: 90000,
    chartLimit: 30,
    feedLimit: 8,

    // Estimated EC = TDS / factor
    // This is an approximate conversion, not a direct EC reading.
    tdsToEcFactor: 0.65,

    // Preliminary screening thresholds only
    tdsLimit: 1000,
};

// ======================================================
// PAGE STATE
// ======================================================

let initialized = false;
let initializationPromise = null;

let unsubscribeLatest = null;

let temperatureChart = null;
let tdsChart = null;
let ecChart = null;

let uptimeInterval = null;
let freshnessInterval = null;

let monitoringStartTime = null;

let currentSensorData = null;

let lastChartTimestamp = null;
let lastCountedTimestamp = null;

let measurementCount = 0;

let feedRecords = [];

// ======================================================
// DOM HELPERS
// ======================================================

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const node = getElement(id);

    if (node) {
        node.textContent = value ?? "—";
    }
}

// ======================================================
// VALUE NORMALIZATION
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

    return Number.isFinite(number) ? number : null;
}

// ======================================================
// TIMESTAMP NORMALIZATION
// ======================================================

function normalizeTimestamp(raw) {
    let value =
        raw?.timestamp ??
        raw?.updatedAt ??
        raw?.createdAt ??
        null;

    if (value && typeof value === "object") {
        if (typeof value.toMillis === "function") {
            value = value.toMillis();
        } else if (typeof value.seconds === "number") {
            value = value.seconds * 1000;
        } else {
            return null;
        }
    }

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return null;
    }

    const numeric = Number(value);

    if (Number.isFinite(numeric)) {
        if (numeric <= 0) return null;

        return numeric < 1000000000000
            ? numeric * 1000
            : numeric;
    }

    const parsed = Date.parse(value);

    return Number.isFinite(parsed) ? parsed : null;
}

// ======================================================
// FORMATTERS
// ======================================================

function formatNumber(value, decimals = 1) {
    if (value === null || value === undefined) {
        return "—";
    }

    return Number(value).toLocaleString("en-US", {
        maximumFractionDigits: decimals
    });
}

function formatTime(timestamp) {
    if (!timestamp) return "—";

    return new Date(timestamp).toLocaleTimeString(
        "en-US",
        {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        }
    );
}

function formatDuration(milliseconds) {
    const totalSeconds = Math.max(
        0,
        Math.floor(milliseconds / 1000)
    );

    const hours = Math.floor(totalSeconds / 3600);

    const minutes = Math.floor(
        (totalSeconds % 3600) / 60
    );

    const seconds = totalSeconds % 60;

    return [
        String(hours).padStart(2, "0"),
        String(minutes).padStart(2, "0"),
        String(seconds).padStart(2, "0")
    ].join(":");
}

// ======================================================
// DEVICE CONNECTION
// ======================================================

function isDeviceOnline(timestamp) {
    if (!timestamp) return false;

    const age = Date.now() - timestamp;

    return age >= -30000 && age <= CONFIG.deviceTimeout;
}

// ======================================================
// EC CALCULATION
// ======================================================

function calculateEC(tds) {
    if (
        tds === null ||
        CONFIG.tdsToEcFactor <= 0
    ) {
        return null;
    }

    return tds / CONFIG.tdsToEcFactor;
}

// ======================================================
// NORMALIZE FIREBASE DATA
// ======================================================

function normalizeSensorData(raw) {
    if (!raw || typeof raw !== "object") {
        return null;
    }

    const timestamp = normalizeTimestamp(raw);

    const temperature = toNumber(raw.temperature);
    const tds = toNumber(raw.tds);

    const directEC = toNumber(raw.ec);

    const ec = directEC !== null
        ? directEC
        : calculateEC(tds);

    const turbidity = toNumber(raw.turbidity);
    const turbidityRaw = toNumber(raw.turbidityRaw);

    return {
        deviceId: raw.deviceId || "ESP32_AQUASENSE",

        timestamp,

        temperature,
        tds,
        ec,

        ecEstimated: directEC === null && ec !== null,

        turbidity,
        turbidityRaw,

        online: isDeviceOnline(timestamp)
    };
}

// ======================================================
// CONNECTION STATUS
// ======================================================

function renderConnectionStatus(data) {
    const online = Boolean(data?.online);

    const status = getElement(
        "monitoringConnectionStatus"
    );

    if (status) {
        status.classList.remove("online", "offline");

        status.classList.add(
            online ? "online" : "offline"
        );

        status.textContent = online
            ? "Online"
            : data?.timestamp
                ? "Offline"
                : "Waiting for device";
    }

    setText(
        "monitoringDeviceId",
        data?.deviceId || "ESP32_AQUASENSE"
    );

    setText(
        "monitoringDeviceIdInfo",
        data?.deviceId || "ESP32_AQUASENSE"
    );

    setText(
        "monitoringConnectionInfo",
        online ? "Online" : "Offline"
    );

    setText(
        "monitoringLastUpdate",
        data?.timestamp
            ? formatTime(data.timestamp)
            : "No data"
    );

    setText(
        "monitoringLiveLabel",
        online ? "Live updates active" : "Waiting for data"
    );

    const connectionInfo = getElement(
        "monitoringConnectionInfo"
    );

    if (connectionInfo) {
        connectionInfo.style.color = online
            ? "#20dba0"
            : "#ff8585";
    }
}

// ======================================================
// SENSOR CARDS
// ======================================================

function renderSensorCards(data) {
    if (!data) {
        resetSensorCards();
        return;
    }

    // Circular instrument-style indicators. Progress is a visual scale only,
    // not a regulatory pass/fail threshold.
    const gaugeSpecs = [
        ["monitoringTemperature", data.temperature, 0, 40],
        ["monitoringTDS", data.tds, 0, 2000],
        ["monitoringEC", data.ec, 0, 4000],
        ["monitoringTurbidity", data.turbidity ?? data.turbidityRaw, 0, 2200]
    ];
    gaugeSpecs.forEach(([valueId, value, min, max]) => {
        const valueEl = getElement(valueId);
        const ring = valueEl?.closest(".lm-card-value-row");
        if (!ring) return;
        const n = Number(value);
        const pct = value === null || value === undefined || !Number.isFinite(n)
            ? 0 : Math.max(4, Math.min(100, ((n - min) / (max - min)) * 100));
        ring.style.setProperty("--gauge-progress", `${pct}%`);
        ring.setAttribute("aria-label", value === null || value === undefined ? "No measurement" : `Measurement ${n}`);
    });

    // TEMPERATURE

    setText(
        "monitoringTemperature",
        formatNumber(data.temperature, 1)
    );

    setText(
        "temperatureState",
        data.temperature === null ? "NO DATA" : "LIVE"
    );

    setText(
        "temperatureDescription",
        "Water temperature"
    );

    setText(
        "temperatureUpdated",
        data.temperature === null
            ? "No reading"
            : "Latest sensor reading"
    );

    // TDS

    setText(
        "monitoringTDS",
        formatNumber(data.tds, 0)
    );

    setText(
        "tdsState",
        data.tds === null ? "NO DATA" : "LIVE"
    );

    setText(
        "tdsDescription",
        "Total dissolved solids"
    );

    setText(
        "tdsUpdated",
        data.tds === null
            ? "No reading"
            : "Latest sensor reading"
    );

    // EC

    setText(
        "monitoringEC",
        formatNumber(data.ec, 0)
    );

    setText(
        "ecState",
        data.ec === null
            ? "NO DATA"
            : data.ecEstimated
                ? "ESTIMATED"
                : "LIVE"
    );

    const ecState = getElement("ecState");

    if (ecState) {
        ecState.classList.toggle(
            "estimated",
            Boolean(data.ecEstimated)
        );
    }

    setText(
        "ecDescription",
        data.ec === null
            ? "Waiting for TDS reading"
            : data.ecEstimated
                ? `Estimated from TDS (factor ${CONFIG.tdsToEcFactor})`
                : "Direct EC measurement"
    );

    setText(
        "ecUpdated",
        data.ec === null
            ? "No EC value"
            : data.ecEstimated
                ? "Calculated value"
                : "Direct sensor value"
    );

    // TURBIDITY

    const turbidityState = getElement("turbidityState");

    if (data.turbidity !== null) {
        setText(
            "monitoringTurbidity",
            formatNumber(data.turbidity, 2)
        );

        setText("monitoringTurbidityUnit", "value");
        setText("turbidityState", "LIVE");

        setText(
            "turbidityDescription",
            "Turbidity sensor measurement"
        );

        if (turbidityState) {
            turbidityState.classList.remove("raw");
        }

    } else if (data.turbidityRaw !== null) {
        setText(
            "monitoringTurbidity",
            formatNumber(data.turbidityRaw, 0)
        );

        setText("monitoringTurbidityUnit", "value");
        setText("turbidityState", "SENSOR");

        setText(
            "turbidityDescription",
            "Sensor measurement"
        );

        if (turbidityState) {
            turbidityState.classList.add("raw");
        }

    } else {
        setText("monitoringTurbidity", "—");
        setText("monitoringTurbidityUnit", "—");
        setText("turbidityState", "NO DATA");

        setText(
            "turbidityDescription",
            "Sensor reading unavailable"
        );
    }

    setText(
        "turbidityUpdated",
        data.turbidity !== null || data.turbidityRaw !== null
            ? "Latest sensor reading"
            : "No reading"
    );
}

function resetSensorCards() {
    setText("monitoringTemperature", "—");
    setText("temperatureState", "WAITING");
    setText("temperatureUpdated", "Waiting for reading");

    setText("monitoringTDS", "—");
    setText("tdsState", "WAITING");
    setText("tdsUpdated", "Waiting for reading");

    setText("monitoringEC", "—");
    setText("ecState", "WAITING");
    setText("ecDescription", "Waiting for TDS reading");
    setText("ecUpdated", "Waiting for reading");

    setText("monitoringTurbidity", "—");
    setText("monitoringTurbidityUnit", "value");
    setText("turbidityState", "WAITING");
    setText("turbidityDescription", "Waiting for sensor");
    setText("turbidityUpdated", "Waiting for reading");
}

// ======================================================
// CHART CONFIGURATION
// ======================================================

const CHART_SETTINGS = {
    temperature: {
        id: "temperatureTrendChart",
        label: "Temperature",
        unit: "°C",
        color: "#20d7c2",
        decimals: 1
    },

    tds: {
        id: "tdsTrendChart",
        label: "TDS",
        unit: "ppm",
        color: "#68a5ff",
        decimals: 0
    },

    ec: {
        id: "ecTrendChart",
        label: "EC (Estimated)",
        unit: "µS/cm",
        color: "#bd85ff",
        decimals: 0
    }
};

// ======================================================
// CREATE INDIVIDUAL CHART
// ======================================================

function createTrendChart(settings) {
    const canvas = getElement(settings.id);

    if (!canvas) {
        console.error(
            `AquaSense: Canvas not found: ${settings.id}`
        );

        return null;
    }

    if (typeof Chart === "undefined") {
        console.error(
            "AquaSense: Chart.js library was not loaded."
        );

        return null;
    }

    return new Chart(canvas, {
        type: "line",

        data: {
            labels: [],

            datasets: [{
                label: settings.label,
                data: [],

                borderColor: settings.color,
                backgroundColor: settings.color + "18",

                borderWidth: 2.8,

                pointRadius: 3,
                pointHoverRadius: 6,

                pointBackgroundColor: settings.color,
                pointBorderColor: "#10243a",
                pointBorderWidth: 2,

                fill: true,
                tension: 0.35,
                spanGaps: true
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            animation: {
                duration: 350
            },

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
                    borderColor: settings.color,
                    borderWidth: 1,

                    titleColor: "#e8f5ff",
                    bodyColor: "#b8ccdd",

                    padding: 12,

                    callbacks: {
                        label(context) {
                            const value = context.parsed.y;

                            return `${settings.label}: ${
                                formatNumber(value, settings.decimals)
                            } ${settings.unit}`;
                        }
                    }
                }
            },

            scales: {
                x: {
                    grid: {
                        color: "rgba(126, 160, 190, .08)"
                    },

                    ticks: {
                        color: "#829bb4",
                        maxTicksLimit: 8,

                        font: {
                            size: 10
                        }
                    }
                },

                y: {
                    beginAtZero: false,
                    grace: "10%",

                    grid: {
                        color: "rgba(126, 160, 190, .08)"
                    },

                    ticks: {
                        color: settings.color,

                        font: {
                            size: 11
                        },

                        callback(value) {
                            return formatNumber(
                                value,
                                settings.decimals
                            );
                        }
                    },

                    title: {
                        display: true,
                        text: settings.unit,
                        color: settings.color
                    }
                }
            }
        }
    });
}

// ======================================================
// INITIALIZE THREE SEPARATE CHARTS
// ======================================================

function initializeChart() {
    destroyTrendCharts();

    temperatureChart = createTrendChart(
        CHART_SETTINGS.temperature
    );

    tdsChart = createTrendChart(
        CHART_SETTINGS.tds
    );

    ecChart = createTrendChart(
        CHART_SETTINGS.ec
    );
}

// ======================================================
// ADD POINT TO A CHART
// ======================================================

function addPointToChart(chart, value, timestamp) {
    if (!chart || !timestamp) {
        return;
    }

    chart.data.labels.push(
        formatTime(timestamp)
    );

    chart.data.datasets[0].data.push(value);

    while (
        chart.data.labels.length > CONFIG.chartLimit
    ) {
        chart.data.labels.shift();
        chart.data.datasets[0].data.shift();
    }

    chart.update("none");
}

// ======================================================
// UPDATE THREE CHARTS
// ======================================================

function addChartMeasurement(data) {
    if (!data || !data.timestamp) {
        return;
    }

    // Avoid adding the same Firebase measurement twice.
    if (
        lastChartTimestamp !== null &&
        data.timestamp <= lastChartTimestamp
    ) {
        return;
    }

    // 1. Temperature
    addPointToChart(
        temperatureChart,
        data.temperature,
        data.timestamp
    );

    // 2. TDS
    addPointToChart(
        tdsChart,
        data.tds,
        data.timestamp
    );

    // 3. EC
    addPointToChart(
        ecChart,
        data.ec,
        data.timestamp
    );

    lastChartTimestamp = data.timestamp;
}

// ======================================================
// RESET ALL CHARTS
// ======================================================

function resetChart() {
    const charts = [
        temperatureChart,
        tdsChart,
        ecChart
    ];

    charts.forEach(chart => {
        if (!chart) return;

        chart.data.labels = [];

        chart.data.datasets.forEach(dataset => {
            dataset.data = [];
        });

        chart.update();
    });

    // Keep lastChartTimestamp so an old Firebase event
    // is not inserted again after resetting.
}

// ======================================================
// DESTROY ALL CHARTS
// ======================================================

function destroyTrendCharts() {
    [
        temperatureChart,
        tdsChart,
        ecChart
    ].forEach(chart => {
        if (chart) {
            chart.destroy();
        }
    });

    temperatureChart = null;
    tdsChart = null;
    ecChart = null;
}

// ======================================================
// LIVE DATA FEED
// ======================================================

function renderFeed() {
    const body = getElement("monitoringFeedBody");

    if (!body) return;

    if (feedRecords.length === 0) {
        body.innerHTML = `
            <tr>
                <td colspan="5" class="lm-empty-feed">
                    Waiting for sensor data...
                </td>
            </tr>
        `;

        return;
    }

    body.innerHTML = feedRecords.map((record, index) => {
        let turbidityText = "—";

        const turbidityValue = record.turbidity !== null
            ? record.turbidity
            : record.turbidityRaw;
        if (turbidityValue !== null) {
            turbidityText = formatNumber(turbidityValue, record.turbidity !== null ? 2 : 0);
        }

        return `
            <tr>
                <td>
                    <span class="lm-feed-time">
                        <span class="lm-feed-dot"
                            style="background:${
                                index === 0 ? "#20dba0" : "#527f9f"
                            }">
                        </span>
                        ${formatTime(record.timestamp)}
                    </span>
                </td>

                <td>${formatNumber(record.temperature, 1)} °C</td>
                <td>${formatNumber(record.tds, 0)} ppm</td>
                <td>${formatNumber(record.ec, 0)} µS</td>
                <td>${turbidityText}</td>
            </tr>
        `;
    }).join("");
}

// ======================================================
// WATER QUALITY INDICATOR
// ======================================================

function renderQuality(data) {
    const summary = getElement(
        "monitoringQualitySummary"
    );

    if (!summary) return;

    summary.classList.remove("warning");

    const icon = getElement("monitoringQualityIcon");
    const title = getElement("monitoringQualityTitle");
    const message = getElement("monitoringQualityMessage");

    const available = [];

    if (data?.tds !== null && data?.tds !== undefined) {
        available.push({
            name: "TDS",
            value: data.tds,
            limit: CONFIG.tdsLimit,
            unit: "ppm"
        });
    }

    // Turbidity is displayed as the available sensor measurement.
    setText(
        "qualityTDS",
        data?.tds !== null && data?.tds !== undefined
            ? `${formatNumber(data.tds, 0)} ppm`
            : "No data"
    );

    const qualityTurbidity = data?.turbidity ?? data?.turbidityRaw;
    setText(
        "qualityTurbidity",
        qualityTurbidity !== null && qualityTurbidity !== undefined
            ? formatNumber(qualityTurbidity, data?.turbidity !== null && data?.turbidity !== undefined ? 2 : 0)
            : "No data"
    );

    if (available.length === 0) {
        if (icon) icon.textContent = "i";

        if (title) {
            title.textContent = "Waiting for readings";
        }

        if (message) {
            message.textContent =
                "Sensor measurements will appear here when data is received from the device.";
        }

        return;
    }

    const outside = available.filter(
        item => item.value < 0 || item.value > item.limit
    );

    if (outside.length > 0) {
        summary.classList.add("warning");

        if (icon) icon.textContent = "!";

        if (title) {
            title.textContent = "Review sensor readings";
        }

        if (message) {
            message.textContent =
                outside.map(item =>
                    `${item.name}: ${formatNumber(item.value, 2)} ${item.unit}`
                ).join(" · ") +
                ". One or more values are outside the configured screening range.";
        }

        return;
    }

    if (available.length < 2) {
        if (icon) icon.textContent = "i";

        if (title) {
            title.textContent = "Partial assessment";
        }

        if (message) {
            message.textContent =
                "Available sensor readings provide preliminary context. A complete water assessment requires additional parameters and validated laboratory analysis.";
        }

        return;
    }

    if (icon) icon.textContent = "i";

    if (title) {
        title.textContent = "Measurements received";
    }

    if (message) {
        message.textContent =
            "Current sensor readings are available. Use the Water Quality assessment for model-based evaluation of the complete parameter set.";
    }
}

// ======================================================
// MEASUREMENT COUNTER
// ======================================================

function updateMeasurementCount(timestamp) {
    if (
        !timestamp ||
        timestamp === lastCountedTimestamp
    ) {
        return;
    }

    lastCountedTimestamp = timestamp;
    measurementCount += 1;

    setText(
        "monitoringMeasurementCount",
        measurementCount.toLocaleString("en-US")
    );
}

// ======================================================
// PROCESS SENSOR DATA
// ======================================================

function handleSensorData(rawData) {
    if (!rawData) {
        currentSensorData = null;

        resetSensorCards();
        renderConnectionStatus(null);
        renderQuality(null);

        setText("monitoringLastUpdate", "No data available");
        setText("monitoringLiveLabel", "Waiting for data");

        return;
    }

    const data = normalizeSensorData(rawData);

    if (!data) {
        console.warn(
            "AquaSense: Invalid sensor data received."
        );

        return;
    }

    currentSensorData = data;

    renderConnectionStatus(data);
    renderSensorCards(data);
    renderQuality(data);

    if (data.timestamp) {
        updateMeasurementCount(data.timestamp);

        addChartMeasurement(data);

        const alreadyInFeed = feedRecords.some(
            item => item.timestamp === data.timestamp
        );

        if (!alreadyInFeed) {
            feedRecords = [
                data,
                ...feedRecords
            ].slice(0, CONFIG.feedLimit);

            renderFeed();
        }
    } else if (feedRecords.length === 0) {
        feedRecords = [data];
        renderFeed();
    }

    console.info(
        "AquaSense: Sensor data received",
        data
    );
}

// ======================================================
// LOAD INITIAL DATA
// ======================================================

async function loadInitialData() {
    await loginAnonymously();

    const rawData = await getLatestSensorData();

    handleSensorData(rawData);

    return rawData;
}

// ======================================================
// FIREBASE REALTIME SUBSCRIPTION
// ======================================================

function startLiveUpdates() {
    if (unsubscribeLatest) return;

    unsubscribeLatest = subscribeToLatestSensorData(
        rawData => {
            handleSensorData(rawData);
        },

        error => {
            console.error(
                "AquaSense: Firebase subscription error:",
                error
            );

            setText(
                "monitoringLiveLabel",
                "Live connection error"
            );
        }
    );

    console.info(
        "AquaSense: Firebase real-time updates started."
    );
}

function stopLiveUpdates() {
    if (typeof unsubscribeLatest === "function") {
        unsubscribeLatest();
        unsubscribeLatest = null;
    }
}

// ======================================================
// CHECK DEVICE FRESHNESS
// ======================================================

function checkDeviceStatus() {
    if (!currentSensorData) {
        renderConnectionStatus(null);
        return;
    }

    currentSensorData.online = isDeviceOnline(
        currentSensorData.timestamp
    );

    renderConnectionStatus(currentSensorData);
}

function startFreshnessChecker() {
    if (freshnessInterval) {
        clearInterval(freshnessInterval);
    }

    freshnessInterval = setInterval(
        checkDeviceStatus,
        5000
    );
}

// ======================================================
// UPTIME COUNTER
// ======================================================

function startUptimeCounter() {
    monitoringStartTime = Date.now();

    if (uptimeInterval) {
        clearInterval(uptimeInterval);
    }

    const update = () => {
        if (!monitoringStartTime) return;

        setText(
            "monitoringUptime",
            formatDuration(Date.now() - monitoringStartTime)
        );
    };

    update();

    uptimeInterval = setInterval(update, 1000);
}

// ======================================================
// REFRESH BUTTON
// ======================================================

async function refreshMonitoring() {
    const button = getElement("refreshMonitoring");

    if (button?.disabled) return;

    if (button) {
        button.disabled = true;
        button.classList.add("is-loading");
        button.textContent = "Refreshing...";
    }

    try {
        await loadInitialData();

        setText(
            "monitoringLiveLabel",
            currentSensorData?.online
                ? "Live updates active"
                : "Waiting for data"
        );

    } catch (error) {
        console.error(
            "AquaSense: Refresh failed:",
            error
        );

        setText(
            "monitoringLiveLabel",
            "Refresh failed"
        );

    } finally {
        if (button) {
            button.disabled = false;
            button.classList.remove("is-loading");
            button.textContent = "⟳ Refresh Data";
        }
    }
}

// ======================================================
// BUTTON EVENT LISTENERS
// ======================================================

function initializeButtons() {
    const refreshButton = getElement(
        "refreshMonitoring"
    );

    if (
        refreshButton &&
        refreshButton.dataset.initialized !== "true"
    ) {
        refreshButton.dataset.initialized = "true";

        refreshButton.addEventListener(
            "click",
            refreshMonitoring
        );
    }

    const resetButton = getElement(
        "resetMonitoringChart"
    );

    if (
        resetButton &&
        resetButton.dataset.initialized !== "true"
    ) {
        resetButton.dataset.initialized = "true";

        resetButton.addEventListener(
            "click",
            resetChart
        );
    }
}

// ======================================================
// INITIALIZE MONITORING PAGE
// ======================================================

export async function initMonitoringPage() {
    if (initialized) return;

    if (initializationPromise) {
        return initializationPromise;
    }

    initializationPromise = (async () => {
        try {
            console.info(
                "AquaSense: Initializing Live Monitoring..."
            );

            setText(
                "footerYear",
                new Date().getFullYear()
            );

            resetSensorCards();

            renderConnectionStatus(null);
            renderQuality(null);

            // Create three independent charts.
            initializeChart();

            initializeButtons();

            startUptimeCounter();

            await loadInitialData();

            startLiveUpdates();

            startFreshnessChecker();

            initialized = true;

            console.info(
                "AquaSense: Live Monitoring initialized successfully."
            );

        } catch (error) {
            console.error(
                "AquaSense: Monitoring initialization failed:",
                error
            );

            setText(
                "monitoringLiveLabel",
                "Connection error"
            );

            setText(
                "monitoringConnectionInfo",
                "Connection error"
            );

        } finally {
            initializationPromise = null;
        }
    })();

    return initializationPromise;
}

// ======================================================
// CLEANUP
// ======================================================

export function destroyMonitoringPage() {
    stopLiveUpdates();

    if (uptimeInterval) {
        clearInterval(uptimeInterval);
        uptimeInterval = null;
    }

    if (freshnessInterval) {
        clearInterval(freshnessInterval);
        freshnessInterval = null;
    }

    destroyTrendCharts();

    monitoringStartTime = null;

    initialized = false;
    initializationPromise = null;

    console.info(
        "AquaSense: Live Monitoring stopped."
    );
}

// ======================================================
// PAGE STARTUP
// ======================================================

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initMonitoringPage,
        { once: true }
    );
} else {
    initMonitoringPage();
}

// ======================================================
// PAGE EXIT
// ======================================================

window.addEventListener(
    "beforeunload",
    destroyMonitoringPage
);
