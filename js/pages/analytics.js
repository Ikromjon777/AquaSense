
/* =========================================================
   AQUASENSE - PROFESSIONAL ANALYTICS PAGE
   File: js/pages/analytics.js
========================================================= */

import { loginAnonymously } from "../firebase/auth.js";

import {
    getAnalyticsData,
    getAnalyticsByDateRange,
    generateAnalyticsSummary,
    aggregateMeasurements
} from "../services/analytics-service.js";

// =========================================================
// CONFIGURATION
// =========================================================

const CONFIG = {
    ecFactor: 0.65,
    chartLimit: 5000,

    thresholds: {
        tds: 1000
    }
};

const SENSOR_CONFIG = {
    temperature: {
        label: "Temperature",
        unit: "°C",
        decimals: 1,
        color: "#20d7c2",
        canvas: "analytics-temperature-chart",
        currentId: "analyticsTemperatureCurrent"
    },

    tds: {
        label: "TDS",
        unit: "ppm",
        decimals: 0,
        color: "#68a5ff",
        canvas: "analytics-tds-chart",
        currentId: "analyticsTDSCurrent"
    },

    ec: {
        label: "Electrical Conductivity",
        unit: "µS/cm",
        decimals: 0,
        color: "#bd85ff",
        canvas: "analytics-ec-chart",
        currentId: "analyticsECCurrent"
    },

    turbidityRaw: {
        label: "Turbidity",
        unit: "value",
        decimals: 0,
        color: "#f5c45e",
        canvas: "analytics-turbidity-chart",
        currentId: "analyticsTurbidityCurrent"
    }
};

// =========================================================
// PAGE STATE
// =========================================================

let analyticsInitialized = false;
let initializationPromise = null;

let currentRecords = [];
let currentSummary = null;

let chartInstances = {};


// =========================================================
// DOM HELPERS
// =========================================================

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);

    if (element) {
        element.textContent = value ?? "—";
    }
}

function setHTML(id, value) {
    const element = getElement(id);

    if (element) {
        element.innerHTML = value;
    }
}


// =========================================================
// NUMBER HELPERS
// =========================================================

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

function formatNumber(value, decimals = 1) {
    const number = toNumber(value);

    if (number === null) {
        return "—";
    }

    return number.toLocaleString("en-US", {
        minimumFractionDigits: 0,
        maximumFractionDigits: decimals
    });
}

function safeAverage(values) {
    const valid = values
        .map(toNumber)
        .filter(value => value !== null);

    if (!valid.length) return null;

    return valid.reduce((sum, value) => sum + value, 0)
        / valid.length;
}

function getValidValues(records, key) {
    return records
        .map(record => toNumber(record[key]))
        .filter(value => value !== null);
}


// =========================================================
// DATE AND TIME HELPERS
// =========================================================

function normalizeTimestamp(value) {
    if (value === null || value === undefined) {
        return null;
    }

    let timestamp = value;

    if (typeof timestamp === "object") {
        if (typeof timestamp.toMillis === "function") {
            timestamp = timestamp.toMillis();

        } else if (typeof timestamp.seconds === "number") {
            timestamp = timestamp.seconds * 1000;

        } else {
            return null;
        }
    }

    if (typeof timestamp === "string") {
        const parsed = Date.parse(timestamp);

        if (Number.isFinite(parsed)) {
            return parsed;
        }
    }

    timestamp = Number(timestamp);

    if (!Number.isFinite(timestamp) || timestamp <= 0) {
        return null;
    }

    return timestamp < 1000000000000
        ? timestamp * 1000
        : timestamp;
}

function formatTime(timestamp) {
    if (!timestamp) return "—";

    return new Date(timestamp).toLocaleTimeString(
        "en-US",
        {
            hour: "2-digit",
            minute: "2-digit"
        }
    );
}

function formatDateTime(timestamp) {
    if (!timestamp) return "—";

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

function formatChartDate(timestamp) {
    if (!timestamp) return "—";

    return new Date(timestamp).toLocaleString(
        "en-US",
        {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        }
    );
}


// =========================================================
// EC CALCULATION
// =========================================================

function calculateEC(tds) {
    const value = toNumber(tds);

    if (value === null) {
        return null;
    }

    return value / CONFIG.ecFactor;
}


// =========================================================
// NORMALIZE ONE FIREBASE RECORD
// =========================================================

function normalizeRecord(record) {
    if (!record || typeof record !== "object") {
        return null;
    }

    const timestamp = normalizeTimestamp(
        record.timestamp ??
        record.updatedAt ??
        record.createdAt
    );

    const temperature = toNumber(record.temperature);
    const tds = toNumber(record.tds);

    const directEC = toNumber(record.ec);

    const ec = directEC !== null
        ? directEC
        : calculateEC(tds);

    const turbidity = toNumber(record.turbidity);
    const turbidityRaw = toNumber(record.turbidityRaw);

    return {
        ...record,

        timestamp,

        temperature,
        tds,

        ec,

        ecEstimated: directEC === null && ec !== null,

        turbidity,
        turbidityRaw
    };
}


// =========================================================
// NORMALIZE ALL RECORDS
// =========================================================

function normalizeRecords(records) {
    if (!Array.isArray(records)) {
        return [];
    }

    const normalized = records
        .map(normalizeRecord)
        .filter(record => record && record.timestamp)
        .sort((a, b) => a.timestamp - b.timestamp);

    return normalized.slice(-CONFIG.chartLimit);
}


// =========================================================
// DATE RANGE
// =========================================================

function getDateRange() {
    const startInput = getElement("analyticsStartDate");
    const endInput = getElement("analyticsEndDate");

    if (!startInput?.value || !endInput?.value) {
        return null;
    }

    const startDate = new Date(
        `${startInput.value}T00:00:00`
    );

    const endDate = new Date(
        `${endInput.value}T23:59:59.999`
    );

    if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime()) ||
        startDate > endDate
    ) {
        throw new Error("Invalid date range.");
    }

    return {
        startDate,
        endDate
    };
}


// =========================================================
// INITIALIZE DATE INPUTS
// =========================================================

function initializeDateInputs() {
    const startInput = getElement("analyticsStartDate");
    const endInput = getElement("analyticsEndDate");

    if (!startInput || !endInput) {
        return;
    }

    const today = new Date();
    const sevenDaysAgo = new Date(today);

    sevenDaysAgo.setDate(today.getDate() - 6);

    function toLocalDateString(date) {
        const year = date.getFullYear();

        const month = String(
            date.getMonth() + 1
        ).padStart(2, "0");

        const day = String(
            date.getDate()
        ).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    const todayString = toLocalDateString(today);

    if (!startInput.value) {
        startInput.value = toLocalDateString(sevenDaysAgo);
    }

    if (!endInput.value) {
        endInput.value = todayString;
    }

    startInput.max = todayString;
    endInput.max = todayString;
}


// =========================================================
// STATISTICS
// =========================================================

function calculateStatistics(values) {
    const valid = values
        .map(toNumber)
        .filter(value => value !== null)
        .sort((a, b) => a - b);

    if (!valid.length) {
        return {
            minimum: null,
            maximum: null,
            average: null,
            median: null,
            standardDeviation: null,
            count: 0
        };
    }

    const average = safeAverage(valid);

    const middle = Math.floor(valid.length / 2);

    const median = valid.length % 2 === 0
        ? (valid[middle - 1] + valid[middle]) / 2
        : valid[middle];

    const variance = valid.reduce(
        (sum, value) => sum + Math.pow(value - average, 2),
        0
    ) / valid.length;

    return {
        minimum: valid[0],
        maximum: valid[valid.length - 1],
        average,
        median,
        standardDeviation: Math.sqrt(variance),
        count: valid.length
    };
}

function getSensorValues(sensor) {
    if (sensor === "ec") {
        return currentRecords.map(record => record.ec);
    }

    if (sensor === "turbidityRaw") {
        return currentRecords.map(record => record.turbidity ?? record.turbidityRaw);
    }

    return currentRecords.map(record => record[sensor]);
}


// =========================================================
// SUMMARY GENERATION
// =========================================================

function createSummary(records) {
    let serviceSummary = null;

    try {
        serviceSummary = generateAnalyticsSummary(records);
    } catch (error) {
        console.warn(
            "AquaSense: Summary service could not generate summary.",
            error
        );
    }

    return serviceSummary || {};
}


// =========================================================
// KPI CARDS
// =========================================================

function renderKPI() {
    const records = currentRecords;

    const temperatureValues = getSensorValues("temperature");
    const tdsValues = getSensorValues("tds");
    const ecValues = getSensorValues("ec");
    const turbidityValues = getSensorValues("turbidityRaw");

    const temperatureAverage = safeAverage(temperatureValues);
    const tdsAverage = safeAverage(tdsValues);
    const ecAverage = safeAverage(ecValues);
    const turbidityAverage = safeAverage(turbidityValues);

    setText(
        "analyticsTotalMeasurements",
        records.length.toLocaleString("en-US")
    );

    setText(
        "analyticsAverageTemperature",
        formatNumber(temperatureAverage, 1)
    );

    setText(
        "analyticsAverageTDS",
        formatNumber(tdsAverage, 0)
    );

    setText(
        "analyticsAverageTurbidity",
        formatNumber(turbidityAverage, 0)
    );

    const turbidityCard = getElement(
        "analyticsAverageTurbidity"
    )?.closest(".an-summary-card");

    const turbidityUnitElement = turbidityCard?.querySelector(
        ".an-summary-unit"
    );

    if (turbidityUnitElement) {
        turbidityUnitElement.textContent = "value";
    }

    const turbidityDescription = turbidityCard?.querySelector(
        ".an-summary-description"
    );

    if (turbidityDescription) {
        turbidityDescription.textContent = "Turbidity sensor measurement";
    }

    // Latest measurement timestamp and values.
    const latest = records[records.length - 1];

    if (!latest) {
        setText(
            "analyticsLastMeasurement",
            "No measurement available."
        );

        return;
    }

    const ecLabel = latest.ecEstimated
        ? "Estimated EC"
        : "EC";

    const latestTurbidity = latest.turbidity ?? latest.turbidityRaw;
    const turbidityLabel = latestTurbidity !== null
        ? formatNumber(latestTurbidity, latest.turbidity !== null ? 2 : 0)
        : "Not available";

    setHTML(
        "analyticsLastMeasurement",
        `
            <div style="
                display:grid;
                grid-template-columns:repeat(auto-fit,minmax(145px,1fr));
                gap:14px;
            ">
                <div>
                    <span style="color:#8da5bd;font-size:10px;">
                        LAST UPDATE
                    </span>
                    <div style="color:#eaf4ff;font-weight:700;margin-top:5px;">
                        ${formatDateTime(latest.timestamp)}
                    </div>
                </div>

                <div>
                    <span style="color:#8da5bd;font-size:10px;">
                        TEMPERATURE
                    </span>
                    <div style="color:#20d7c2;font-weight:700;margin-top:5px;">
                        ${formatNumber(latest.temperature, 1)} °C
                    </div>
                </div>

                <div>
                    <span style="color:#8da5bd;font-size:10px;">
                        TDS
                    </span>
                    <div style="color:#68a5ff;font-weight:700;margin-top:5px;">
                        ${formatNumber(latest.tds, 0)} ppm
                    </div>
                </div>

                <div>
                    <span style="color:#8da5bd;font-size:10px;">
                        ${ecLabel.toUpperCase()}
                    </span>
                    <div style="color:#bd85ff;font-weight:700;margin-top:5px;">
                        ${formatNumber(latest.ec, 0)} µS/cm
                    </div>
                </div>

                <div>
                    <span style="color:#8da5bd;font-size:10px;">
                        TURBIDITY
                    </span>
                    <div style="color:#f5c45e;font-weight:700;margin-top:5px;">
                        ${turbidityLabel}
                    </div>
                </div>
            </div>
        `
    );
}


// =========================================================
// CHART HELPERS
// =========================================================

function destroyChart(key) {
    if (chartInstances[key]) {
        chartInstances[key].destroy();
        delete chartInstances[key];
    }
}

function destroyAllAnalyticsCharts() {
    Object.keys(chartInstances).forEach(destroyChart);
}

function createAnalyticsChart({
    key,
    canvasId,
    labels,
    datasets,
    unit,
    beginAtZero = false
}) {
    const canvas = getElement(canvasId);

    if (!canvas) {
        console.warn(
            `AquaSense: Chart canvas not found: ${canvasId}`
        );

        return null;
    }

    if (typeof Chart === "undefined") {
        console.error(
            "AquaSense: Chart.js is not available."
        );

        return null;
    }

    destroyChart(key);

    const chart = new Chart(canvas, {
        type: "line",

        data: {
            labels,

            datasets: datasets.map(dataset => ({
                label: dataset.label,
                data: dataset.data,

                borderColor: dataset.color,
                backgroundColor: dataset.color + "18",

                borderWidth: 2.7,

                pointRadius: labels.length > 35 ? 0 : 3,
                pointHoverRadius: 6,

                pointBackgroundColor: dataset.color,
                pointBorderColor: "#10263b",
                pointBorderWidth: 2,

                tension: 0.35,
                fill: true,
                spanGaps: true
            }))
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            animation: {
                duration: 400
            },

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {
                legend: {
                    display: datasets.length > 1,

                    labels: {
                        color: "#a8bdd1",
                        usePointStyle: true,
                        boxWidth: 7,
                        padding: 16,
                        font: {
                            size: 10
                        }
                    }
                },

                tooltip: {
                    backgroundColor: "#10243a",
                    titleColor: "#eaf4ff",
                    bodyColor: "#c4d7e8",
                    borderColor: "rgba(104,165,205,.25)",
                    borderWidth: 1,
                    padding: 12,

                    callbacks: {
                        label(context) {
                            return `${context.dataset.label}: ${
                                formatNumber(context.parsed.y, 2)
                            } ${unit}`;
                        }
                    }
                }
            },

            scales: {
                x: {
                    grid: {
                        color: "rgba(126,160,190,.08)"
                    },

                    ticks: {
                        color: "#829bb4",
                        maxTicksLimit: 7,
                        maxRotation: 0,
                        font: {
                            size: 10
                        }
                    }
                },

                y: {
                    beginAtZero,
                    grace: "10%",

                    grid: {
                        color: "rgba(126,160,190,.08)"
                    },

                    ticks: {
                        color: "#9bb1c7",
                        font: {
                            size: 10
                        }
                    },

                    title: {
                        display: true,
                        text: unit,
                        color: "#9bb1c7",
                        font: {
                            size: 10,
                            weight: "bold"
                        }
                    }
                }
            }
        }
    });

    chartInstances[key] = chart;

    return chart;
}


// =========================================================
// GET CHART VALUE
// =========================================================

function getChartValue(record, sensor) {
    if (sensor === "turbidityRaw") {
        return record.turbidity ?? record.turbidityRaw;
    }

    return record[sensor] ?? null;
}


// =========================================================
// RENDER FOUR SEPARATE SENSOR CHARTS
// =========================================================

function renderSensorCharts(records) {
    Object.entries(SENSOR_CONFIG).forEach(
        ([sensor, config]) => {
            const validRecords = records.filter(record => {
                return (
                    record.timestamp &&
                    toNumber(getChartValue(record, sensor)) !== null
                );
            });

            const values = validRecords.map(
                record => getChartValue(record, sensor)
            );

            const latestValue = values.length
                ? values[values.length - 1]
                : null;

            setText(
                config.currentId,
                formatNumber(latestValue, config.decimals)
            );

            createAnalyticsChart({
                key: sensor,
                canvasId: config.canvas,
                labels: validRecords.map(record =>
                    formatChartDate(record.timestamp)
                ),

                datasets: [{
                    label: config.label,
                    data: values,
                    color: config.color
                }],

                unit: config.unit
            });
        }
    );

    const turbidityCard = getElement(
        "analytics-turbidity-chart"
    )?.closest(".an-chart-card");

    if (turbidityCard) {
        const unit = turbidityCard.querySelector(".an-chart-unit");
        const footerStrong = turbidityCard.querySelector(".an-chart-footer strong");
        const description = turbidityCard.querySelector(".an-chart-title p");
        const footerText = turbidityCard.querySelector(".an-chart-footer span");

        if (unit) unit.textContent = "value";
        if (footerStrong) footerStrong.textContent = "value";
        if (description) description.textContent = "Turbidity sensor readings over time";
        if (footerText) footerText.textContent = "Recorded sensor values";
    }

    // Clarify EC is estimated where no direct EC sensor exists.
    const ecCard = getElement(
        "analytics-ec-chart"
    )?.closest(".an-chart-card");

    if (ecCard) {
        const description = ecCard.querySelector(
            ".an-chart-title p"
        );

        const footerText = ecCard.querySelector(
            ".an-chart-footer span"
        );

        if (description) {
            description.textContent =
                "Estimated from TDS when direct EC is unavailable";
        }

        if (footerText) {
            footerText.textContent =
                "Direct or estimated conductivity";
        }
    }
}


// =========================================================
// STATISTICS TABLE
// =========================================================

function renderStatisticsTable() {
    const container = getElement(
        "analyticsStatisticsTable"
    );

    if (!container) return;

    const rows = Object.entries(SENSOR_CONFIG).map(
        ([sensor, config]) => {
            const stats = calculateStatistics(
                getSensorValues(sensor)
            );

            return `
                <tr>
                    <td>
                        <strong>${config.label}</strong>
                    </td>

                    <td>${formatNumber(stats.average, config.decimals)}</td>
                    <td>${formatNumber(stats.median, config.decimals)}</td>
                    <td>${formatNumber(stats.minimum, config.decimals)}</td>
                    <td>${formatNumber(stats.maximum, config.decimals)}</td>
                    <td>${formatNumber(stats.standardDeviation, config.decimals)}</td>
                </tr>
            `;
        }
    ).join("");

    container.innerHTML = `
        <table class="analytics-table">
            <thead>
                <tr>
                    <th>PARAMETER</th>
                    <th>MEAN</th>
                    <th>MEDIAN</th>
                    <th>MINIMUM</th>
                    <th>MAXIMUM</th>
                    <th>STD. DEVIATION</th>
                </tr>
            </thead>

            <tbody>
                ${
                    rows || `
                        <tr>
                            <td colspan="6">No statistical data available.</td>
                        </tr>
                    `
                }
            </tbody>
        </table>
    `;
}


// =========================================================
// TREND ANALYSIS
// =========================================================

function getTrendDirection(values) {
    const valid = values
        .map(toNumber)
        .filter(value => value !== null);

    if (valid.length < 3) {
        return {
            direction: "insufficient-data",
            percentage: null
        };
    }

    const split = Math.floor(valid.length / 2);

    const firstHalf = safeAverage(valid.slice(0, split));
    const secondHalf = safeAverage(valid.slice(split));

    if (firstHalf === null || secondHalf === null) {
        return {
            direction: "insufficient-data",
            percentage: null
        };
    }

    const difference = secondHalf - firstHalf;

    const percentage = firstHalf === 0
        ? null
        : (difference / Math.abs(firstHalf)) * 100;

    const tolerance = Math.max(
        Math.abs(firstHalf) * 0.02,
        0.0001
    );

    let direction = "stable";

    if (difference > tolerance) {
        direction = "increasing";
    } else if (difference < -tolerance) {
        direction = "decreasing";
    }

    return {
        direction,
        percentage
    };
}

function renderTrends() {
    const container = getElement("analyticsTrends");

    if (!container) return;

    const items = Object.entries(SENSOR_CONFIG).map(
        ([sensor, config]) => {
            const values = getSensorValues(sensor);

            const trend = getTrendDirection(values);

            const latestValue = values.length
                ? values[values.length - 1]
                : null;

            const trendClass = {
                increasing: "trend-up",
                decreasing: "trend-down",
                stable: "trend-stable",
                "insufficient-data": "trend-neutral"
            }[trend.direction];

            const icon = {
                increasing: "↗",
                decreasing: "↘",
                stable: "→",
                "insufficient-data": "—"
            }[trend.direction];

            const percentage = trend.percentage === null
                ? "Insufficient data"
                : `${trend.percentage > 0 ? "+" : ""}${formatNumber(trend.percentage, 1)}%`;

            const directionText = {
                increasing: "Increasing",
                decreasing: "Decreasing",
                stable: "Stable",
                "insufficient-data": "Insufficient data"
            }[trend.direction];

            return `
                <article class="analytics-insight-card">
                    <h3>${config.label}</h3>

                    <p>
                        Latest value:
                        <strong>
                            ${formatNumber(latestValue, config.decimals)}
                            ${config.unit}
                        </strong>
                    </p>

                    <div class="analytics-trend-change ${trendClass}"
                        style="margin-top:12px;display:flex;gap:8px;align-items:center;">
                        <strong style="font-size:18px;">${icon}</strong>
                        <strong>${directionText}</strong>
                        <span>${percentage}</span>
                    </div>
                </article>
            `;
        }
    );

    container.innerHTML = items.join("");
}


// =========================================================
// CORRELATION CALCULATION
// =========================================================

function calculateCorrelation(records, keyA, keyB) {
    const pairs = records
        .map(record => ({
            x: toNumber(record[keyA]),
            y: toNumber(record[keyB])
        }))
        .filter(pair =>
            pair.x !== null && pair.y !== null
        );

    if (pairs.length < 3) {
        return {
            correlation: null,
            sampleCount: pairs.length
        };
    }

    const meanX = safeAverage(pairs.map(pair => pair.x));
    const meanY = safeAverage(pairs.map(pair => pair.y));

    let numerator = 0;
    let sumX = 0;
    let sumY = 0;

    pairs.forEach(pair => {
        const dx = pair.x - meanX;
        const dy = pair.y - meanY;

        numerator += dx * dy;
        sumX += dx * dx;
        sumY += dy * dy;
    });

    const denominator = Math.sqrt(sumX * sumY);

    if (denominator === 0) {
        return {
            correlation: null,
            sampleCount: pairs.length
        };
    }

    return {
        correlation: numerator / denominator,
        sampleCount: pairs.length
    };
}

function renderCorrelations() {
    const container = getElement(
        "analyticsCorrelations"
    );

    if (!container) return;

    const items = [
        {
            label: "Temperature & TDS",
            keyA: "temperature",
            keyB: "tds"
        },
        {
            label: "TDS & Turbidity",
            keyA: "tds",
            keyB: "turbidityRaw"
        },
        {
            label: "Temperature & Turbidity",
            keyA: "temperature",
            keyB: "turbidityRaw"
        }
    ];

    container.innerHTML = items.map(item => {
        const result = calculateCorrelation(
            currentRecords,
            item.keyA,
            item.keyB
        );

        let interpretation = "Insufficient data";

        if (result.correlation !== null) {
            const absolute = Math.abs(result.correlation);

            if (absolute < 0.3) {
                interpretation = "Weak relationship";
            } else if (absolute < 0.7) {
                interpretation = "Moderate relationship";
            } else {
                interpretation = "Strong relationship";
            }
        }

        return `
            <article class="analytics-insight-card">
                <h3>${item.label}</h3>

                <p>
                    Correlation coefficient:
                    <strong>
                        ${
                            result.correlation === null
                                ? "—"
                                : formatNumber(result.correlation, 3)
                        }
                    </strong>
                </p>

                <p style="margin-top:7px;">
                    ${interpretation}
                </p>

                <p style="margin-top:5px;">
                    ${result.sampleCount} paired samples
                </p>
            </article>
        `;
    }).join("");
}


// =========================================================
// WATER QUALITY ASSESSMENT
// =========================================================

function renderQualityAssessment() {
    const latest = currentRecords[currentRecords.length - 1];

    if (!latest) {
        setText("analyticsQualityTitle", "Awaiting analysis");

        setText(
            "analyticsQualityMessage",
            "No sensor measurements are available."
        );

        setText("analyticsQualityTDS", "—");
        setText("analyticsQualityTurbidity", "—");
        setText("analyticsQualityTemperature", "—");

        return;
    }

    setText(
        "analyticsQualityTDS",
        latest.tds === null
            ? "No data"
            : `${formatNumber(latest.tds, 0)} ppm`
    );

    const qualityTurbidity = latest.turbidity ?? latest.turbidityRaw;
    setText(
        "analyticsQualityTurbidity",
        qualityTurbidity !== null
            ? formatNumber(qualityTurbidity, latest.turbidity !== null ? 2 : 0)
            : "No data"
    );

    setText(
        "analyticsQualityTemperature",
        latest.temperature === null
            ? "No data"
            : `${formatNumber(latest.temperature, 1)} °C`
    );

    const hasTDS = latest.tds !== null;
    const hasTurbidityMeasurement = latest.turbidity !== null || latest.turbidityRaw !== null;

    const tdsOutside = hasTDS &&
        (
            latest.tds < 0 ||
            latest.tds > CONFIG.thresholds.tds
        );

    const icon = getElement("analyticsQualityIcon");

    if (tdsOutside) {
        if (icon) icon.textContent = "!";

        setText(
            "analyticsQualityTitle",
            "Review Required"
        );

        setText(
            "analyticsQualityMessage",
            "One or more available readings are outside the configured preliminary screening limits. This is not a drinking-water safety determination."
        );

        return;
    }

    if (!hasTDS || !hasTurbidityMeasurement) {
        if (icon) icon.textContent = "i";

        setText(
            "analyticsQualityTitle",
            "Partial Assessment"
        );

        setText(
            "analyticsQualityMessage",
            "Some measurements are unavailable. This preliminary overview should be interpreted alongside validated laboratory results."
        );

        return;
    }

    if (icon) icon.textContent = "✓";

    setText(
        "analyticsQualityTitle",
        "Within Configured Screening Range"
    );

    setText(
        "analyticsQualityMessage",
        "The latest TDS and calibrated turbidity values are within the configured preliminary screening limits. This does not certify that the water is safe to drink."
    );
}


// =========================================================
// AGGREGATED CHART
// =========================================================

function renderAggregatedChart(
    records,
    interval = "day"
) {
    let aggregated = [];

    try {
        aggregated = aggregateMeasurements(
            records,
            interval
        ) || [];

    } catch (error) {
        console.warn(
            "AquaSense: Aggregation failed.",
            error
        );
    }

    const labels = aggregated.map(
        item => item.period
    );

    // Include all four live sensor channels in the combined trend.
    // EC uses device value when present, otherwise TDS / 0.65.
    const datasets = [
        {
            label: "Average Temperature (°C)",
            data: aggregated.map(item => toNumber(item.temperature)),
            color: SENSOR_CONFIG.temperature.color
        },
        {
            label: "Average TDS (ppm)",
            data: aggregated.map(item => toNumber(item.tds)),
            color: SENSOR_CONFIG.tds.color
        },
        {
            label: "Average EC (µS/cm)",
            data: aggregated.map(item => {
                const directEC = toNumber(item.ec);
                const tds = toNumber(item.tds);
                return directEC !== null ? directEC : (tds !== null ? tds / CONFIG.ecFactor : null);
            }),
            color: SENSOR_CONFIG.ec.color
        },
        {
            label: "Average Turbidity (sensor value)",
            data: aggregated.map(item => toNumber(item.turbidity)),
            color: SENSOR_CONFIG.turbidityRaw.color
        }
    ];

    createAnalyticsChart({
        key: "aggregation",
        canvasId: "analyticsAggregationChart",
        labels,
        datasets,
        unit: "Sensor values (individual units)"
    });
}


// =========================================================
// COMPLETE ANALYTICS RENDER
// =========================================================

function renderAnalytics(records) {
    currentRecords = normalizeRecords(records);

    currentSummary = createSummary(currentRecords);

    destroyAllAnalyticsCharts();

    renderKPI();

    renderSensorCharts(currentRecords);

    renderStatisticsTable();

    renderTrends();

    renderCorrelations();

    renderQualityAssessment();

    const intervalSelect = getElement(
        "analyticsInterval"
    );

    renderAggregatedChart(
        currentRecords,
        intervalSelect?.value || "day"
    );

    setText(
        "analyticsDataStatus",
        currentRecords.length
            ? `${currentRecords.length.toLocaleString("en-US")} measurements analyzed`
            : "No measurements available for the selected period"
    );
}


// =========================================================
// LOAD ANALYTICS DATA
// =========================================================

async function loadAnalytics() {
    const button = getElement(
        "applyAnalyticsFilter"
    );

    if (button) {
        button.disabled = true;
        button.classList.add("is-loading");
    }

    setText(
        "analyticsDataStatus",
        "Loading analytics data..."
    );

    try {
        await loginAnonymously();

        const range = getDateRange();

        let records;

        if (range) {
            records = await getAnalyticsByDateRange(
                range.startDate,
                range.endDate,
                CONFIG.chartLimit
            );

        } else {
            records = await getAnalyticsData(
                CONFIG.chartLimit
            );
        }

        renderAnalytics(records || []);

    } catch (error) {
        console.error(
            "AquaSense: Analytics loading failed:",
            error
        );

        const message = error.message || "";

        setText(
            "analyticsDataStatus",
            message.includes("Index not defined")
                ? "Firebase timestamp index is missing. Check database rules."
                : "Unable to load analytics data. Check Firebase connection."
        );

    } finally {
        if (button) {
            button.disabled = false;
            button.classList.remove("is-loading");
        }
    }
}


// =========================================================
// FILTER EVENTS
// =========================================================

function initializeFilterEvents() {
    const button = getElement(
        "applyAnalyticsFilter"
    );

    if (
        button &&
        button.dataset.initialized !== "true"
    ) {
        button.dataset.initialized = "true";

        button.addEventListener(
            "click",
            loadAnalytics
        );
    }

    const intervalSelect = getElement(
        "analyticsInterval"
    );

    if (
        intervalSelect &&
        intervalSelect.dataset.initialized !== "true"
    ) {
        intervalSelect.dataset.initialized = "true";

        intervalSelect.addEventListener(
            "change",
            () => {
                if (currentRecords.length) {
                    renderAggregatedChart(
                        currentRecords,
                        intervalSelect.value
                    );
                }
            }
        );
    }
}


// =========================================================
// CSV EXPORT
// =========================================================

function initializeExportButton() {
    const button = getElement("exportAnalyticsCSV");

    if (
        !button ||
        button.dataset.initialized === "true"
    ) {
        return;
    }

    button.dataset.initialized = "true";

    button.addEventListener("click", () => {
        if (!currentRecords.length) {
            setText(
                "analyticsDataStatus",
                "No data available to export"
            );

            return;
        }

        const headers = [
            "Timestamp",
            "Temperature (C)",
            "TDS (ppm)",
            "EC (uS/cm)",
            "EC Estimated",
            "Turbidity"
        ];

        function escapeCSV(value) {
            const text = value === null ||
                value === undefined
                ? ""
                : String(value);

            return `"${text.replace(/"/g, '""')}"`;
        }

        const rows = currentRecords.map(record => [
            record.timestamp
                ? new Date(record.timestamp).toISOString()
                : "",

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
        link.download = "aquasense-analytics.csv";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);

        setText(
            "analyticsDataStatus",
            "Analytics CSV exported successfully"
        );
    });
}


// =========================================================
// INITIALIZE ANALYTICS PAGE
// =========================================================

export async function initAnalyticsPage() {
    if (analyticsInitialized) return;

    if (initializationPromise) {
        return initializationPromise;
    }

    initializationPromise = (async () => {
        try {
            console.info(
                "AquaSense: Initializing Analytics page..."
            );

            setText(
                "footerYear",
                new Date().getFullYear()
            );

            initializeDateInputs();

            initializeFilterEvents();

            initializeExportButton();

            await loadAnalytics();

            analyticsInitialized = true;

            console.info(
                "AquaSense: Analytics page initialized successfully."
            );

        } catch (error) {
            console.error(
                "AquaSense: Analytics initialization failed:",
                error
            );

            setText(
                "analyticsDataStatus",
                "Analytics initialization failed"
            );

        } finally {
            initializationPromise = null;
        }
    })();

    return initializationPromise;
}


// =========================================================
// CLEANUP
// =========================================================

export function destroyAnalyticsPage() {
    destroyAllAnalyticsCharts();

    currentRecords = [];
    currentSummary = null;

    analyticsInitialized = false;
    initializationPromise = null;

    console.info(
        "AquaSense: Analytics page cleaned up."
    );
}


// =========================================================
// AUTOMATIC STARTUP
// =========================================================

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initAnalyticsPage,
        { once: true }
    );

} else {
    initAnalyticsPage();
}


// =========================================================
// PAGE EXIT
// =========================================================

window.addEventListener(
    "beforeunload",
    destroyAnalyticsPage
);
