
// ============================================
// AQUASENSE - WATER QUALITY ASSESSMENT
// js/pages/potability.js
// ============================================

import {
    getLatestSensorData,
    subscribeToLatestSensorData
} from "../firebase/database.js";

import { loginAnonymously } from "../firebase/auth.js";

import {
    formatNumber,
    formatDateTime
} from "../utils/formatters.js";

// ============================================
// CONFIGURATION
// ============================================

const SCREENING_THRESHOLDS = {
    tds: {
        min: 0,
        max: 1000
    }
};

let unsubscribeSensorData = null;
let pageInitialized = false;
let currentReadings = null;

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

function showElement(id) {
    const element = getElement(id);

    if (element) {
        element.hidden = false;
    }
}

// ============================================
// VALUE NORMALIZATION
// ============================================

function normalizeValue(value) {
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

function normalizeTimestamp(value) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return null;
    }

    const numericValue = Number(value);

    if (Number.isFinite(numericValue)) {
        return numericValue < 1e12
            ? numericValue * 1000
            : numericValue;
    }

    const parsed = Date.parse(value);

    return Number.isNaN(parsed) ? null : parsed;
}

function normalizeReadings(data) {
    if (!data || typeof data !== "object") {
        return null;
    }

    const temperature = normalizeValue(data.temperature);
    const tds = normalizeValue(data.tds);

    const directEC = normalizeValue(data.ec ?? data.ec_uScm ?? data.conductivity ?? data.ec_us_cm);
    // If device EC is absent, estimate consistently using TDS / 0.65.
    const ec = directEC !== null
        ? directEC
        : (tds !== null ? tds / 0.65 : null);

    const turbidity = normalizeValue(data.turbidity);
    const turbidityRaw = normalizeValue(data.turbidityRaw);

    return {
        temperature,
        tds,
        ec,

        ecEstimated: directEC === null && ec !== null,
        ecSource: directEC !== null ? "device" : (ec !== null ? "estimated" : "unavailable"),

        // The sensor's available turbidity value is displayed without applying a fixed pass/fail threshold.
        turbidity,
        turbidityRaw,

        timestamp: normalizeTimestamp(
            data.timestamp ?? data.updatedAt
        ),

        deviceId: data.deviceId || "ESP32_AQUASENSE",

        online: data.online === true
    };
}

// ============================================
// DISPLAY FORMATTING
// ============================================

function formatSensorValue(value, decimals = 0) {
    if (value === null || value === undefined) {
        return "—";
    }

    return formatNumber(value, decimals);
}

// ============================================
// SENSOR VALUE DISPLAY
// ============================================

function renderSensorValues(readings) {
    // Main sensor cards
    setText(
        "potabilityTemperature",
        readings.temperature === null
            ? "—"
            : `${formatSensorValue(readings.temperature, 1)} °C`
    );

    setText(
        "potabilityTDS",
        readings.tds === null
            ? "—"
            : `${formatSensorValue(readings.tds, 0)} ppm`
    );

    setText(
        "potabilityEC",
        readings.ec === null
            ? "—"
            : `${formatSensorValue(readings.ec, 0)} µS/cm`
            + (readings.ecEstimated ? " (estimated)" : "")
    );

    const turbidityDisplay = readings.turbidity !== null
        ? readings.turbidity
        : readings.turbidityRaw;

    setText(
        "potabilityTurbidity",
        turbidityDisplay === null
            ? "—"
            : formatSensorValue(turbidityDisplay, readings.turbidity !== null ? 2 : 0)
    );

    // Parameter assessment cards
    setText(
        "potabilityTDSValue",
        readings.tds === null
            ? "—"
            : `${formatSensorValue(readings.tds, 0)} ppm`
    );

    setText(
        "potabilityTurbidityValue",
        turbidityDisplay === null
            ? "—"
            : formatSensorValue(turbidityDisplay, readings.turbidity !== null ? 2 : 0)
    );

    // Device information
    setText("potabilityDeviceId", readings.deviceId);

    setText(
        "potabilityLastUpdate",
        readings.timestamp
            ? formatDateTime(readings.timestamp)
            : "Time unavailable"
    );
}

// ============================================
// SCREENING LOGIC
// ============================================

function assessParameter(value, threshold) {
    if (value === null || value === undefined) {
        return {
            status: "unavailable",
            label: "Data unavailable"
        };
    }

    if (
        value >= threshold.min &&
        value <= threshold.max
    ) {
        return {
            status: "within-screening-range",
            label: "Within screening range"
        };
    }

    return {
        status: "outside-screening-range",
        label: "Outside screening range"
    };
}

function calculateAssessment(readings) {
    const tdsResult = assessParameter(
        readings.tds,
        SCREENING_THRESHOLDS.tds
    );

    const availableResults = [
        tdsResult
    ].filter(
        result => result.status !== "unavailable"
    );

    let classification = "insufficient-data";

    if (availableResults.length > 0) {
        const hasWarning = availableResults.some(
            result => result.status === "outside-screening-range"
        );

        classification = hasWarning
            ? "tds-outside-screening-range"
            : "tds-within-screening-range";
    }

    let warning =
        "Preliminary screening only. Laboratory testing is required to establish drinking water safety.";

    if (readings.ecEstimated) {
        warning +=
            " EC is estimated from TDS and is not directly measured.";
    }

    return {
        classification,
        results: {
            tds: tdsResult
        },
        warning
    };
}

// ============================================
// PARAMETER RESULT DISPLAY
// ============================================

function getResultClass(status) {
    const classes = {
        "within-screening-range": "good",
        "outside-screening-range": "warning",
        unavailable: "unknown"
    };

    return classes[status] || "unknown";
}

function renderParameterResult(sensor, result) {
    const element = getElement(
        `potability-${sensor}-result`
    );

    if (!element || !result) {
        return;
    }

    element.className =
        `quality-parameter-result ${getResultClass(result.status)}`;

    element.textContent = result.label;
}

// ============================================
// OVERALL RESULT DISPLAY
// ============================================

function renderOverallResult(result) {
    const card = getElement("potabilityOverallResult");

    if (!card) {
        return;
    }

    const states = {
        "tds-within-screening-range": {
            title: "TDS within preliminary range",
            description:
                "The available TDS reading is within the configured preliminary screening range. This is not a complete water-safety assessment.",
            status: "unknown"
        },

        "tds-outside-screening-range": {
            title: "TDS outside preliminary range",
            description:
                "The TDS reading is outside the configured preliminary screening range. Further investigation is recommended.",
            status: "warning"
        },

        "insufficient-data": {
            title: "Insufficient sensor data",
            description:
                "Required sensor readings are not available for a complete preliminary screening.",
            status: "unknown"
        }
    };

    const state =
        states[result.classification] ||
        states["insufficient-data"];

    card.dataset.status = state.status;

    const title = card.querySelector(
        "[data-potability-title]"
    );

    const description = card.querySelector(
        "[data-potability-description]"
    );

    if (title) {
        title.textContent = state.title;
    }

    if (description) {
        description.textContent = state.description;
    }

    showElement("potabilityOverallResult");
}

// ============================================
// WARNING DISPLAY
// ============================================

function renderWarning(message) {
    const warning = getElement("potabilityWarning");

    if (!warning) {
        return;
    }

    // Keep the existing warning icon and heading.
    const paragraph = warning.querySelector("p");

    if (paragraph) {
        paragraph.textContent = message;
    }
}

// ============================================
// CONNECTION STATUS
// ============================================

function renderConnectionStatus(readings) {
    const statusElement = getElement("potabilityDataStatus");

    if (!statusElement) {
        return;
    }

    if (!readings.timestamp) {
        statusElement.textContent = "Measurement time unavailable";
        return;
    }

    const age = Date.now() - readings.timestamp;

    if (age < 0 || age > 60000) {
        statusElement.textContent = "Last measurement may be outdated";
        return;
    }

    statusElement.textContent = "Live data received";
}

// ============================================
// COMPLETE ASSESSMENT
// ============================================

function renderAssessment(readings) {
    currentReadings = readings;

    renderSensorValues(readings);

    const result = calculateAssessment(readings);

    renderParameterResult(
        "tds",
        result.results.tds
    );

    renderParameterResult(
        "turbidity",
        result.results.turbidity
    );

    renderOverallResult(result);

    setText(
        "potabilityAssessmentTime",
        formatDateTime(Date.now())
    );

    renderConnectionStatus(readings);

    renderWarning(result.warning);

    console.info(
        "AquaSense: Sensor readings received",
        readings
    );
}

// ============================================
// NO DATA STATE
// ============================================

function renderNoData() {
    currentReadings = null;

    const sensorIds = [
        "potabilityTemperature",
        "potabilityTDS",
        "potabilityEC",
        "potabilityTurbidity",
        "potabilityTurbidityRaw",
        "potabilityTDSValue",
        "potabilityTurbidityValue"
    ];

    sensorIds.forEach(id => {
        setText(id, "—");
    });

    setText(
        "potabilityLastUpdate",
        "No data available"
    );

    setText(
        "potabilityDataStatus",
        "Waiting for sensor data"
    );

    const result = {
        classification: "insufficient-data",

        results: {
            tds: {
                status: "unavailable",
                label: "Data unavailable"
            },

            turbidity: {
                status: "unavailable",
                label: "Data unavailable"
            }
        }
    };

    renderParameterResult("tds", result.results.tds);
    renderParameterResult("turbidity", result.results.turbidity);
    renderOverallResult(result);

    renderWarning(
        "No current sensor readings are available. Check the ESP32 connection and Firebase data."
    );
}

// ============================================
// LOAD LATEST SENSOR DATA
// ============================================

async function loadLatestReadings() {
    try {
        console.info("AquaSense: Loading latest Firebase data...");

        const data = await getLatestSensorData();

        console.log("AquaSense Firebase response:", data);

        if (!data) {
            renderNoData();
            return null;
        }

        const readings = normalizeReadings(data);

        if (!readings) {
            renderNoData();
            return null;
        }

        renderAssessment(readings);

        return readings;

    } catch (error) {
        console.error(
            "AquaSense: Failed to load sensor readings:",
            error
        );

        setText(
            "potabilityDataStatus",
            `Data loading error: ${error.message || "Unknown error"}`
        );

        renderWarning(
            "Unable to retrieve sensor data. Check Firebase authentication, database permissions and connection."
        );

        return null;
    }
}

// ============================================
// REAL-TIME SENSOR SUBSCRIPTION
// ============================================

function startSensorSubscription() {
    if (unsubscribeSensorData) {
        return;
    }

    try {
        unsubscribeSensorData = subscribeToLatestSensorData(
            data => {
                console.log(
                    "AquaSense: Realtime Firebase update:",
                    data
                );

                if (!data) {
                    renderNoData();
                    return;
                }

                const readings = normalizeReadings(data);

                if (!readings) {
                    renderNoData();
                    return;
                }

                renderAssessment(readings);
            },

            error => {
                console.error(
                    "AquaSense: Realtime subscription error:",
                    error
                );

                setText(
                    "potabilityDataStatus",
                    "Firebase connection error"
                );
            }
        );

    } catch (error) {
        console.error(
            "AquaSense: Could not start subscription:",
            error
        );

        setText(
            "potabilityDataStatus",
            "Unable to start live monitoring"
        );
    }
}

// ============================================
// STOP SUBSCRIPTION
// ============================================

function stopSensorSubscription() {
    if (typeof unsubscribeSensorData === "function") {
        unsubscribeSensorData();
        unsubscribeSensorData = null;
    }
}

// ============================================
// REFRESH BUTTON
// ============================================

function initializeRefreshButton() {
    const button = getElement("refreshPotability");

    if (!button) {
        return;
    }

    button.addEventListener("click", async () => {
        button.disabled = true;
        button.classList.add("is-loading");

        setText(
            "potabilityDataStatus",
            "Refreshing sensor data..."
        );

        try {
            await loadLatestReadings();
        } finally {
            button.disabled = false;
            button.classList.remove("is-loading");
        }
    });
}

// ============================================
// EXPORT REPORT
// ============================================

function initializeExportButton() {
    const button = getElement("exportPotabilityReport");

    if (!button) {
        return;
    }

    button.addEventListener("click", () => {
        if (!currentReadings) {
            setText(
                "potabilityDataStatus",
                "No readings available to export"
            );
            return;
        }

        const result = calculateAssessment(currentReadings);

        const report = {
            platform: "AquaSense",

            reportType: "Preliminary Water Quality Screening",

            deviceId: currentReadings.deviceId,

            measurementTime: currentReadings.timestamp
                ? new Date(currentReadings.timestamp).toISOString()
                : null,

            assessmentTime: new Date().toISOString(),

            measurements: {
                temperature: currentReadings.temperature,
                tds: currentReadings.tds,

                ec: currentReadings.ec,
                ecEstimated: currentReadings.ecEstimated,

                turbidity: currentReadings.turbidity ?? currentReadings.turbidityRaw
            },

            screeningThresholds: SCREENING_THRESHOLDS,

            screeningResult: result.classification,

            parameterResults: result.results,

            warning: result.warning
        };

        const blob = new Blob(
            [JSON.stringify(report, null, 2)],
            {
                type: "application/json"
            }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;

        link.download =
            "aquasense-water-quality-report.json";

        document.body.appendChild(link);

        link.click();

        link.remove();

        URL.revokeObjectURL(url);
    });
}

// ============================================
// PAGE INITIALIZATION
// ============================================

export async function initPotabilityPage() {
    if (pageInitialized) {
        return;
    }

    pageInitialized = true;

    initializeRefreshButton();
    initializeExportButton();

    try {
        setText(
            "potabilityDataStatus",
            "Connecting to Firebase..."
        );

        await loginAnonymously();

        console.info(
            "AquaSense: Firebase authentication successful."
        );

        await loadLatestReadings();

        startSensorSubscription();

        console.info(
            "AquaSense: Water Quality page initialized."
        );

    } catch (error) {
        console.error(
            "AquaSense initialization error:",
            error
        );

        setText(
            "potabilityDataStatus",
            "Firebase authentication error"
        );

        renderWarning(
            "Firebase authentication failed. Check your authentication configuration."
        );
    }
}

// ============================================
// PAGE CLEANUP
// ============================================

export function destroyPotabilityPage() {
    stopSensorSubscription();

    pageInitialized = false;
    currentReadings = null;
}

// ============================================
// AUTOMATIC STARTUP
// ============================================

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initPotabilityPage,
        {
            once: true
        }
    );
} else {
    initPotabilityPage();
}

window.addEventListener(
    "beforeunload",
    destroyPotabilityPage
);
