
// ============================================
// AQUASENSE - HISTORICAL DATA PAGE
// js/pages/history.js
// ============================================

import {
    loginAnonymously
} from "../firebase/auth.js";

import {
    getHistory,
    getHistoryByDateRange
} from "../services/history-service.js";

import {
    formatNumber,
    formatDateTime,
    formatSensorValue
} from "../utils/formatters.js";

// ============================================
// PAGE STATE
// ============================================

let historyInitialized = false;
let initializationPromise = null;

let allRecords = [];
let filteredRecords = [];

let currentPage = 1;

const PAGE_SIZE = 15;

// ============================================
// SENSOR CONFIGURATION
// ============================================

const SENSOR_CONFIG = {
    temperature: {
        label: "Temperature",
        unit: "°C",
        decimals: 1
    },

    tds: {
        label: "TDS",
        unit: "ppm",
        decimals: 0
    },

    ec: {
        label: "Electrical Conductivity",
        unit: "µS/cm",
        decimals: 0
    },

    turbidity: {
        label: "Turbidity",
        unit: "value",
        decimals: 0
    }
};

// ============================================
// DOM HELPERS
// ============================================

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);

    if (element) {
        element.textContent = value ?? "—";
    }
}

// ============================================
// VALUE HELPERS
// ============================================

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

function safeFormat(sensor, value, decimals) {
    if (toNumber(value) === null) {
        return "—";
    }

    return formatSensorValue(
        sensor,
        Number(value),
        decimals
    );
}

// Turbidity is displayed as the raw sensor value.
function safeFormatTurbidity(value) {
    const number = toNumber(value);

    if (number === null) {
        return "—";
    }

    return formatNumber(number, 0);
}

// ============================================
// TIMESTAMP NORMALIZATION
// ============================================

function normalizeTimestamp(value) {
    if (value === null || value === undefined) {
        return null;
    }

    let timestamp = value;

    if (typeof timestamp === "object") {
        if (typeof timestamp.toMillis === "function") {
            timestamp = timestamp.toMillis();
        } else if (timestamp.seconds) {
            timestamp = timestamp.seconds * 1000;
        } else {
            return null;
        }
    }

    timestamp = Number(timestamp);

    if (!Number.isFinite(timestamp) || timestamp <= 0) {
        return null;
    }

    // Convert Unix seconds to milliseconds.
    if (timestamp < 1000000000000) {
        timestamp *= 1000;
    }

    return timestamp;
}

// ============================================
// NORMALIZE HISTORY RECORD
// ============================================

function normalizeRecord(record) {
    if (!record || typeof record !== "object") {
        return null;
    }

    const timestamp = normalizeTimestamp(
        record.timestamp ??
        record.updatedAt ??
        record.createdAt
    );

    if (!timestamp) {
        return null;
    }

    const temperature = toNumber(record.temperature);
    const tds = toNumber(record.tds);

    const actualEC = toNumber(record.ec);

    // EC = TDS / 0.65
    const ec = actualEC !== null
        ? actualEC
        : (tds !== null ? tds / 0.65 : null);

    // Support both Firebase field names.
    const turbidity = toNumber(
        record.turbidity ?? record.turbidityRaw
    );

    return {
        id: String(record.id ?? record.key ?? timestamp),

        deviceId: record.deviceId || "ESP32_AQUASENSE",

        timestamp,

        temperature,
        tds,
        ec,

        ecEstimated: actualEC === null && tds !== null,

        // One canonical Turbidity value.
        turbidity,
        turbidityRaw: turbidity
    };
}

// ============================================
// NORMALIZE ALL RECORDS
// ============================================

function normalizeRecords(records) {
    if (!Array.isArray(records)) {
        return [];
    }

    return records
        .map(normalizeRecord)
        .filter(Boolean)
        .sort((a, b) => b.timestamp - a.timestamp);
}

// ============================================
// DATE HELPERS
// ============================================

function formatInputDate(date) {
    const year = date.getFullYear();

    const month = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        date.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function initializeDateFilters() {
    const startInput = getElement("historyStartDate");
    const endInput = getElement("historyEndDate");

    if (!startInput || !endInput) return;

    const today = new Date();

    const sevenDaysAgo = new Date(today);

    sevenDaysAgo.setDate(today.getDate() - 6);

    const todayString = formatInputDate(today);

    startInput.value = formatInputDate(sevenDaysAgo);
    endInput.value = todayString;

    startInput.max = todayString;
    endInput.max = todayString;
}

// ============================================
// LOAD HISTORY
// ============================================

async function loadHistory() {
    const button = getElement("applyHistoryFilter");

    if (button) {
        button.disabled = true;
        button.classList.add("is-loading");
    }

    setText(
        "historyStatus",
        "Loading historical measurements..."
    );

    try {
        await loginAnonymously();

        const startValue =
            getElement("historyStartDate")?.value;

        const endValue =
            getElement("historyEndDate")?.value;

        let records;

        if (startValue && endValue) {
            const startDate = new Date(
                `${startValue}T00:00:00`
            );

            const endDate = new Date(
                `${endValue}T23:59:59.999`
            );

            if (
                Number.isNaN(startDate.getTime()) ||
                Number.isNaN(endDate.getTime()) ||
                startDate > endDate
            ) {
                throw new Error(
                    "Please select a valid date range."
                );
            }

            records = await getHistoryByDateRange(
                startDate,
                endDate,
                5000
            );

        } else {
            records = await getHistory(1000);
        }

        allRecords = normalizeRecords(records || []);

        applyFilters();

        setText(
            "historyStatus",
            `${allRecords.length} measurements loaded`
        );

        console.info(
            "AquaSense: Historical data loaded",
            allRecords.length
        );

    } catch (error) {
        console.error(
            "AquaSense: History loading failed:",
            error
        );

        setText(
            "historyStatus",
            error.message || "Unable to load historical data."
        );

    } finally {
        if (button) {
            button.disabled = false;
            button.classList.remove("is-loading");
        }
    }
}

// ============================================
// SENSOR FILTER
// ============================================

function recordHasSensorValue(record, sensor) {
    if (sensor === "turbidity") {
        return toNumber(
            record.turbidity ?? record.turbidityRaw
        ) !== null;
    }

    if (sensor === "ec") {
        return record.ec !== null;
    }

    return record[sensor] !== null &&
        record[sensor] !== undefined;
}

// ============================================
// APPLY SEARCH AND FILTERS
// ============================================

function applyFilters() {
    const sensor =
        getElement("historySensorFilter")?.value || "all";

    const search =
        getElement("historySearch")?.value || "";

    filteredRecords = [...allRecords];

    if (sensor !== "all" && SENSOR_CONFIG[sensor]) {
        filteredRecords = filteredRecords.filter(
            record => recordHasSensorValue(record, sensor)
        );
    }

    if (search.trim()) {
        const term = search.trim().toLowerCase();

        filteredRecords = filteredRecords.filter(record => {
            return (
                String(record.deviceId).toLowerCase().includes(term) ||
                String(record.id).toLowerCase().includes(term) ||
                formatDateTime(record.timestamp).toLowerCase().includes(term)
            );
        });
    }

    // Records are sorted newest first.
    currentPage = 1;

    renderHistoryTable();
    renderPagination();
    renderHistorySummary();
}

// ============================================
// HISTORY TABLE
// ============================================

function renderHistoryTable() {
    const tbody = getElement("historyTableBody");

    if (!tbody) return;

    if (!filteredRecords.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="table-empty">
                    No historical measurements found.
                </td>
            </tr>
        `;

        return;
    }

    const startIndex = (currentPage - 1) * PAGE_SIZE;

    const pageRecords = filteredRecords.slice(
        startIndex,
        startIndex + PAGE_SIZE
    );

    tbody.innerHTML = pageRecords.map(record => `
        <tr>
            <td>${formatDateTime(record.timestamp)}</td>

            <td>${escapeHTML(record.deviceId)}</td>

            <td>
                ${safeFormat("temperature", record.temperature, 1)}
            </td>

            <td>
                ${safeFormat("tds", record.tds, 0)}
            </td>

            <td>
                ${safeFormat("ec", record.ec, 0)}
                ${record.ecEstimated ? '<small title="Estimated from TDS"> *</small>' : ""}
            </td>

            <td>
                ${safeFormatTurbidity(
                    record.turbidity ?? record.turbidityRaw
                )}
            </td>

            <td>
                <button
                    type="button"
                    class="btn btn-sm btn-secondary"
                    data-history-detail="${escapeHTML(record.id)}"
                >
                    Details
                </button>
            </td>
        </tr>
    `).join("");

    tbody.querySelectorAll(
        "[data-history-detail]"
    ).forEach(button => {
        button.addEventListener("click", () => {
            const record = filteredRecords.find(
                item => item.id === button.dataset.historyDetail
            );

            if (record) {
                showMeasurementDetails(record);
            }
        });
    });
}

// ============================================
// HTML ESCAPING
// ============================================

function escapeHTML(value) {
    return String(value ?? "").replace(
        /[&<>"']/g,
        character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]
    );
}

// ============================================
// MEASUREMENT DETAILS
// ============================================

function showMeasurementDetails(record) {
    const modal = getElement("historyDetailModal");

    if (!modal) return;

    const details = {
        historyDetailTimestamp:
            formatDateTime(record.timestamp),

        historyDetailDevice:
            record.deviceId,

        historyDetailTemperature:
            safeFormat("temperature", record.temperature, 1),

        historyDetailTDS:
            safeFormat("tds", record.tds, 0),

        historyDetailEC:
            record.ec === null
                ? "—"
                : `${safeFormat("ec", record.ec, 0)} ${record.ecEstimated ? "(estimated)" : ""}`,

        historyDetailTurbidity:
            safeFormatTurbidity(
                record.turbidity ?? record.turbidityRaw
            )
    };

    Object.entries(details).forEach(([id, value]) => {
        setText(id, value);
    });

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
}

function closeMeasurementDetails() {
    const modal = getElement("historyDetailModal");

    if (!modal) return;

    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
}

// ============================================
// HISTORY SUMMARY
// ============================================

function renderHistorySummary() {
    setText(
        "historyTotalRecords",
        formatNumber(filteredRecords.length, 0)
    );

    const totalPages = Math.max(
        1,
        Math.ceil(filteredRecords.length / PAGE_SIZE)
    );

    setText(
        "historyCurrentPage",
        `${currentPage} / ${totalPages}`
    );

    // First record is newest because records are sorted descending.
    const latest = filteredRecords[0];

    setText(
        "historyLatestMeasurement",
        latest
            ? formatDateTime(latest.timestamp)
            : "—"
    );
}

// ============================================
// PAGINATION
// ============================================

function renderPagination() {
    const container = getElement("historyPagination");

    if (!container) return;

    const totalPages = Math.max(
        1,
        Math.ceil(filteredRecords.length / PAGE_SIZE)
    );

    container.innerHTML = `
        <button
            type="button"
            class="btn btn-secondary btn-sm"
            data-history-page="previous"
            ${currentPage <= 1 ? "disabled" : ""}
        >
            Previous
        </button>

        <span class="history-page-label">
            Page ${currentPage} of ${totalPages}
        </span>

        <button
            type="button"
            class="btn btn-secondary btn-sm"
            data-history-page="next"
            ${currentPage >= totalPages ? "disabled" : ""}
        >
            Next
        </button>
    `;

    container.querySelectorAll(
        "[data-history-page]"
    ).forEach(button => {
        button.addEventListener("click", () => {
            const action = button.dataset.historyPage;

            if (action === "previous" && currentPage > 1) {
                currentPage--;
            }

            if (
                action === "next" &&
                currentPage < totalPages
            ) {
                currentPage++;
            }

            renderHistoryTable();
            renderPagination();
            renderHistorySummary();
        });
    });
}

// ============================================
// SEARCH AND FILTER EVENTS
// ============================================

function initializeFilterEvents() {
    const applyButton = getElement("applyHistoryFilter");

    if (
        applyButton &&
        applyButton.dataset.initialized !== "true"
    ) {
        applyButton.dataset.initialized = "true";

        applyButton.addEventListener(
            "click",
            loadHistory
        );
    }

    const sensorFilter = getElement("historySensorFilter");

    if (
        sensorFilter &&
        sensorFilter.dataset.initialized !== "true"
    ) {
        sensorFilter.dataset.initialized = "true";

        sensorFilter.addEventListener(
            "change",
            applyFilters
        );
    }

    const searchInput = getElement("historySearch");

    if (
        searchInput &&
        searchInput.dataset.initialized !== "true"
    ) {
        searchInput.dataset.initialized = "true";

        searchInput.addEventListener(
            "input",
            applyFilters
        );
    }

    const resetButton = getElement("historyResetFilters");

    if (
        resetButton &&
        resetButton.dataset.initialized !== "true"
    ) {
        resetButton.dataset.initialized = "true";

        resetButton.addEventListener("click", () => {
            if (sensorFilter) {
                sensorFilter.value = "all";
            }

            if (searchInput) {
                searchInput.value = "";
            }

            initializeDateFilters();
            loadHistory();
        });
    }
}

// ============================================
// CSV EXPORT
// ============================================

function initializeExportButton() {
    const button = getElement("exportHistoryCSV");

    if (
        !button ||
        button.dataset.initialized === "true"
    ) {
        return;
    }

    button.dataset.initialized = "true";

    button.addEventListener("click", () => {
        if (!filteredRecords.length) {
            setText(
                "historyStatus",
                "No data available to export."
            );

            return;
        }

        const headers = [
            "Timestamp",
            "Device ID",
            "Temperature (C)",
            "TDS (ppm)",
            "EC (uS/cm)",
            "EC Estimated",
            "Turbidity"
        ];

        function escapeCSV(value) {
            const text = value === null || value === undefined
                ? ""
                : String(value);

            return `"${text.replace(/"/g, '""')}"`;
        }

        const rows = filteredRecords.map(record => [
            new Date(record.timestamp).toISOString(),
            record.deviceId,
            record.temperature,
            record.tds,
            record.ec,
            record.ecEstimated ? "Yes" : "No",
            record.turbidity ?? record.turbidityRaw
        ]);

        const csv = [
            headers.map(escapeCSV).join(","),
            ...rows.map(row =>
                row.map(escapeCSV).join(",")
            )
        ].join("\r\n");

        const blob = new Blob(
            ["\uFEFF", csv],
            {
                type: "text/csv;charset=utf-8;"
            }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "aquasense-history.csv";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    });
}

// ============================================
// MODAL EVENTS
// ============================================

function initializeModalEvents() {
    const closeButton = getElement("closeHistoryDetail");

    if (
        closeButton &&
        closeButton.dataset.initialized !== "true"
    ) {
        closeButton.dataset.initialized = "true";

        closeButton.addEventListener(
            "click",
            closeMeasurementDetails
        );
    }

    const modal = getElement("historyDetailModal");

    if (
        modal &&
        modal.dataset.initialized !== "true"
    ) {
        modal.dataset.initialized = "true";

        modal.addEventListener("click", event => {
            if (event.target === modal) {
                closeMeasurementDetails();
            }
        });
    }

    if (!document.body.dataset.historyEscapeInitialized) {
        document.body.dataset.historyEscapeInitialized = "true";

        document.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                closeMeasurementDetails();
            }
        });
    }
}

// ============================================
// INITIALIZE HISTORY PAGE
// ============================================

export async function initHistoryPage() {
    if (historyInitialized) return;

    if (initializationPromise) {
        return initializationPromise;
    }

    initializationPromise = (async () => {
        try {
            console.info(
                "AquaSense: Initializing Historical Data..."
            );

            initializeDateFilters();
            initializeFilterEvents();
            initializeExportButton();
            initializeModalEvents();

            await loginAnonymously();

            await loadHistory();

            historyInitialized = true;

            console.info(
                "AquaSense: History page initialized successfully."
            );

        } catch (error) {
            console.error(
                "AquaSense: History initialization failed:",
                error
            );

            setText(
                "historyStatus",
                "Unable to initialize historical data."
            );

        } finally {
            initializationPromise = null;
        }
    })();

    return initializationPromise;
}

// ============================================
// CLEANUP
// ============================================

export function destroyHistoryPage() {
    allRecords = [];
    filteredRecords = [];

    currentPage = 1;

    historyInitialized = false;
    initializationPromise = null;
}

// ============================================
// AUTOMATIC STARTUP
// ============================================

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initHistoryPage,
        { once: true }
    );
} else {
    initHistoryPage();
}

window.addEventListener(
    "beforeunload",
    destroyHistoryPage
);
