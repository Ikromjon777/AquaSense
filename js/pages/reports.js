
 // ============================================
// AQUASENSE - REPORTS PAGE
// js/pages/reports.js
// ============================================

import {
    getHistory,
    getHistoryByDateRange,
    downloadHistoryCSV
} from "../services/history-service.js";

import {
    calculateAllSensorStatistics
} from "../services/analytics-service.js";

import {
    screenWaterQuality
} from "../utils/calculations.js";

import {
    formatNumber,
    formatDateTime
} from "../utils/formatters.js";

let reportsInitialized = false;
let currentReport = null;

// ============================================
// CONFIGURATION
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
        decimals: 2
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
// DATE HELPERS
// ============================================

function getDateInput(id) {
    const value = getElement(id)?.value;

    if (!value) return null;

    const date = new Date(`${value}T00:00:00`);

    return Number.isNaN(date.getTime()) ? null : date;
}

function initializeReportDates() {
    const startInput = getElement("reportStartDate");
    const endInput = getElement("reportEndDate");

    const today = new Date();
    const start = new Date(today);

    start.setDate(today.getDate() - 6);

    if (startInput) {
        startInput.value = start.toISOString().slice(0, 10);
    }

    if (endInput) {
        endInput.value = today.toISOString().slice(0, 10);
    }
}

// ============================================
// LOAD REPORT DATA
// ============================================

async function loadReportData() {
    const button = getElement("generateReport");

    if (button) button.disabled = true;

    setText("reportStatus", "Generating report...");

    try {
        const startDate = getDateInput("reportStartDate");
        const endDate = getDateInput("reportEndDate");

        let records;

        if (startDate && endDate) {
            if (startDate > endDate) {
                throw new Error("Start date cannot be after end date.");
            }

            endDate.setHours(23, 59, 59, 999);

            records = await getHistoryByDateRange(
                startDate,
                endDate,
                5000
            );
        } else {
            records = await getHistory(1000);
        }

        if (!records || records.length === 0) {
            currentReport = null;
            renderEmptyReport();
            setText("reportStatus", "No measurements found for this period.");
            return;
        }

        const normalizedRecords = [...records].sort(
            (a, b) => Number(a.timestamp) - Number(b.timestamp)
        );

        currentReport = buildReport(normalizedRecords);

        renderReport(currentReport);

        setText(
            "reportStatus",
            `Report generated from ${normalizedRecords.length} measurements.`
        );
    } catch (error) {
        console.error("AquaSense report error:", error);

        setText(
            "reportStatus",
            error.message || "Unable to generate report."
        );
    } finally {
        if (button) button.disabled = false;
    }
}

// ============================================
// BUILD REPORT
// ============================================

function buildReport(records) {
    const sensorStatistics = calculateAllSensorStatistics(records);

    const firstRecord = records[0];
    const lastRecord = records[records.length - 1];

    const latestAssessment = screenWaterQuality(lastRecord);

    return {
        generatedAt: Date.now(),
        totalMeasurements: records.length,
        startTimestamp: firstRecord.timestamp,
        endTimestamp: lastRecord.timestamp,
        statistics: sensorStatistics,
        latestAssessment,
        records
    };
}

// ============================================
// SENSOR STATISTICS
// ============================================

function getStatisticValue(statistics, sensor, key) {
    const sensorStats = statistics?.[sensor];

    if (!sensorStats) return null;

    const value = sensorStats[key];

    return Number.isFinite(Number(value))
        ? Number(value)
        : null;
}

function formatStatistic(value, decimals = 2) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) {
        return "—";
    }

    return Number(value).toFixed(decimals);
}

function renderStatistics(report) {
    const container = getElement("reportStatisticsTable");

    if (!container) return;

    const rows = Object.entries(SENSOR_CONFIG).map(([key, config]) => {
        const stats = report.statistics?.[key];

        const average = getStatisticValue(report.statistics, key, "average")
            ?? getStatisticValue(report.statistics, key, "mean");

        const minimum = getStatisticValue(report.statistics, key, "min");
        const maximum = getStatisticValue(report.statistics, key, "max");
        const standardDeviation =
            getStatisticValue(report.statistics, key, "standardDeviation")
            ?? getStatisticValue(report.statistics, key, "stdDev");

        if (!stats) {
            return `
                <tr>
                    <td>${config.label}</td>
                    <td>—</td>
                    <td>—</td>
                    <td>—</td>
                    <td>—</td>
                </tr>
            `;
        }

        return `
            <tr>
                <td>${config.label}</td>
                <td>${formatStatistic(average, config.decimals)} ${config.unit}</td>
                <td>${formatStatistic(minimum, config.decimals)} ${config.unit}</td>
                <td>${formatStatistic(maximum, config.decimals)} ${config.unit}</td>
                <td>${formatStatistic(standardDeviation, config.decimals)}</td>
            </tr>
        `;
    });

    container.innerHTML = `
        <div class="table-wrapper">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Sensor</th>
                        <th>Average</th>
                        <th>Minimum</th>
                        <th>Maximum</th>
                        <th>Std. deviation</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows.join("")}
                </tbody>
            </table>
        </div>
    `;
}

// ============================================
// REPORT SUMMARY
// ============================================

function renderSummary(report) {
    setText(
        "reportTotalMeasurements",
        formatNumber(report.totalMeasurements, 0)
    );

    setText(
        "reportStartTime",
        formatDateTime(report.startTimestamp)
    );

    setText(
        "reportEndTime",
        formatDateTime(report.endTimestamp)
    );

    setText(
        "reportGeneratedAt",
        formatDateTime(report.generatedAt)
    );
}

// ============================================
// WATER SCREENING RESULT
// ============================================

function renderWaterAssessment(report) {
    const container = getElement("reportWaterAssessment");

    if (!container) return;

    const assessment = report.latestAssessment;

    const titleMap = {
        "insufficient-data": "Insufficient data",
        "tds-within-screening-range": "TDS within preliminary range",
        "tds-outside-screening-range": "TDS outside preliminary range"
    };

    const title = titleMap[assessment?.classification]
        || "Assessment unavailable";

    const description =
        assessment?.message ||
        "The available measurements are not sufficient for a complete assessment.";

    container.innerHTML = `
        <div class="report-assessment">
            <h3>${escapeHTML(title)}</h3>
            <p>${escapeHTML(description)}</p>
            <p class="report-warning">
                This is a preliminary screening result, not a drinking-water
                safety certification. Laboratory chemical and microbiological
                testing is required.
            </p>
        </div>
    `;
}

// ============================================
// REPORT RENDERING
// ============================================

function renderReport(report) {
    const content = getElement("reportContent");

    if (content) {
        content.hidden = false;
    }

    renderSummary(report);
    renderStatistics(report);
    renderWaterAssessment(report);

    renderLatestMeasurements(report);
}

// ============================================
// LATEST MEASUREMENTS
// ============================================

function renderLatestMeasurements(report) {
    const container = getElement("reportLatestMeasurements");

    if (!container) return;

    const latest = report.records[report.records.length - 1];

    const rows = Object.entries(SENSOR_CONFIG).map(([key, config]) => {
        const value = latest[key];

        return `
            <div class="report-measurement-item">
                <span>${config.label}</span>
                <strong>
                    ${
                        value == null || !Number.isFinite(Number(value))
                            ? "—"
                            : `${Number(value).toFixed(config.decimals)} ${config.unit}`
                    }
                </strong>
            </div>
        `;
    });

    container.innerHTML = `
        <div class="report-measurements-grid">
            ${rows.join("")}
        </div>
    `;
}

// ============================================
// EMPTY REPORT
// ============================================

function renderEmptyReport() {
    const content = getElement("reportContent");

    if (content) {
        content.hidden = true;
    }

    setText("reportTotalMeasurements", "0");
    setText("reportStartTime", "—");
    setText("reportEndTime", "—");
    setText("reportGeneratedAt", "—");

    const statistics = getElement("reportStatisticsTable");

    if (statistics) {
        statistics.innerHTML = `
            <p class="empty-state">No data available.</p>
        `;
    }

    const assessment = getElement("reportWaterAssessment");

    if (assessment) {
        assessment.innerHTML = "";
    }

    const latest = getElement("reportLatestMeasurements");

    if (latest) {
        latest.innerHTML = "";
    }
}

// ============================================
// EXPORT CSV
// ============================================

function exportReportCSV() {
    if (!currentReport?.records?.length) {
        setText("reportStatus", "Generate a report before exporting.");
        return;
    }

    downloadHistoryCSV(
        currentReport.records,
        "aquasense-report.csv"
    );
}

// ============================================
// EXPORT JSON
// ============================================

function exportReportJSON() {
    if (!currentReport) {
        setText("reportStatus", "Generate a report before exporting.");
        return;
    }

    const blob = new Blob(
        [JSON.stringify(currentReport, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "aquasense-report.json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
}

// ============================================
// PRINT REPORT
// ============================================

function printReport() {
    if (!currentReport) {
        setText("reportStatus", "Generate a report before printing.");
        return;
    }

    window.print();
}

// ============================================
// EVENT LISTENERS
// ============================================

function initializeEvents() {
    getElement("generateReport")?.addEventListener(
        "click",
        loadReportData
    );

    getElement("exportReportCSV")?.addEventListener(
        "click",
        exportReportCSV
    );

    getElement("exportReportJSON")?.addEventListener(
        "click",
        exportReportJSON
    );

    getElement("printReport")?.addEventListener(
        "click",
        printReport
    );
}

// ============================================
// INITIALIZATION
// ============================================

export async function initReportsPage() {
    if (reportsInitialized) return;

    reportsInitialized = true;

    initializeReportDates();
    initializeEvents();

    await loadReportData();

    console.info("AquaSense: Reports page initialized.");
}

// ============================================
// CLEANUP
// ============================================

export function destroyReportsPage() {
    currentReport = null;
    reportsInitialized = false;
}

// ============================================
// AUTOMATIC STARTUP
// ============================================

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initReportsPage,
        { once: true }
    );
} else {
    initReportsPage();
}

window.addEventListener("beforeunload", destroyReportsPage);
