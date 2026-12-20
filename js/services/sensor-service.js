
 // ============================================
// AQUASENSE - SENSOR SERVICE
// js/services/sensor-service.js
// ============================================

import {
    getLatestSensorData,
    subscribeToLatestSensorData
} from "../firebase/database.js";

import {
    loginAnonymously
} from "../firebase/auth.js";

import {
    updateAllSensorCards
} from "../components/sensor-cards.js";

// ============================================
// CONFIGURATION
// ============================================

const OFFLINE_TIMEOUT = 60 * 1000;
const STATUS_CHECK_INTERVAL = 10000;

let unsubscribeLatest = null;
let currentSensorData = null;
let monitoringStarted = false;
let monitoringPromise = null;
let statusInterval = null;

// ============================================
// SENSOR VALUE
// ============================================

function getSensorValue(data, key) {
    if (!data || data[key] === undefined || data[key] === null) {
        return null;
    }

    const value = Number(data[key]);

    return Number.isFinite(value) ? value : null;
}

// ============================================
// TIMESTAMP
// ============================================

function getMeasurementTimestamp(data) {
    if (!data) return null;

    let timestamp =
        data.timestamp ??
        data.updatedAt ??
        data.createdAt ??
        null;

    if (timestamp && typeof timestamp === "object") {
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

    // Convert seconds to milliseconds.
    if (timestamp < 1000000000000) {
        timestamp *= 1000;
    }

    return timestamp;
}

// ============================================
// DEVICE ONLINE STATUS
// ============================================

function isDeviceOnline(data) {
    const timestamp = getMeasurementTimestamp(data);

    if (!timestamp) return false;

    const age = Date.now() - timestamp;

    return age >= -30000 && age <= OFFLINE_TIMEOUT;
}

// ============================================
// NORMALIZE SENSOR DATA
// ============================================

export function normalizeSensorData(data) {
    if (!data || typeof data !== "object") {
        return null;
    }

    const temperature = getSensorValue(data, "temperature");
    const tds = getSensorValue(data, "tds");

    const actualEC = getSensorValue(data, "ec");

    // EC must be supplied by ESP32 firmware (device-side value).
    // Do not silently estimate EC in the browser from TDS.
    const ec = actualEC;

    return {
        deviceId: data.deviceId || "ESP32_AQUASENSE",

        timestamp: getMeasurementTimestamp(data),

        online: isDeviceOnline(data),

        temperature,
        tds,

        ec,
        ecEstimated: false,
        ecSource: actualEC !== null ? "device" : "unavailable",

        turbidity: getSensorValue(data, "turbidity"),
        turbidityRaw: getSensorValue(data, "turbidityRaw")
    };
}

// ============================================
// FORMAT VALUES
// ============================================

function formatValue(value, decimals = 1) {
    if (value === null || value === undefined || !Number.isFinite(value)) {
        return "—";
    }

    return Number(value).toFixed(decimals);
}

// ============================================
// UPDATE SENSOR CARDS
// ============================================

function updateCards(data) {
    if (!data) {
        updateAllSensorCards({
            temperature: null,
            tds: null,
            ec: null,
            turbidity: null,
            turbidityRaw: null,
            online: false
        });

        return;
    }

    // Update the cards using the shared component.
    updateAllSensorCards({
        temperature: data.temperature,
        tds: data.tds,
        ec: data.ec,
        turbidity: data.turbidity,
        turbidityRaw: data.turbidityRaw,
        online: data.online,
        timestamp: data.timestamp
    });

    // Update additional page elements where present.
    const turbidityDisplay = data.turbidityRaw ?? data.turbidity;

    const values = {
        temperatureValue:
            formatValue(data.temperature, 1),

        tdsValue:
            formatValue(data.tds, 1),

        ecValue:
            formatValue(data.ec, 1),

        turbidityValue:
            formatValue(turbidityDisplay, 0),

        deviceStatus:
            data.online ? "Online" : "Offline",

        connectionStatus:
            data.online ? "Online" : "Offline",

        headerDeviceStatus:
            data.online ? "Connected" : "Not connected",

        headerConnectionStatus:
            data.online ? "Connected" : "Not connected"
    };

    Object.entries(values).forEach(([id, value]) => {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }
    });

    // Update device status indicators.
    document.querySelectorAll(
        ".connection-status, [data-device-status]"
    ).forEach(element => {
        element.textContent = data.online ? "Online" : "Offline";

        element.classList.toggle("online", data.online);
        element.classList.toggle("offline", !data.online);
    });
}

// ============================================
// PUBLISH UPDATE EVENT
// ============================================

function publishSensorUpdate(data) {
    window.dispatchEvent(
        new CustomEvent("aquasense:sensor-update", {
            detail: data
        })
    );
}

// ============================================
// PROCESS FIREBASE DATA
// ============================================

function processSensorData(rawData) {
    if (!rawData) {
        currentSensorData = null;

        updateCards(null);
        publishSensorUpdate(null);

        console.warn("AquaSense: No sensor data in Firebase");

        return null;
    }

    const normalized = normalizeSensorData(rawData);

    if (!normalized) return null;

    currentSensorData = normalized;

    // Update all sensor cards.
    updateCards(normalized);

    // Notify charts and other page components.
    publishSensorUpdate(normalized);

    console.log(
        "AquaSense: Sensor data received and cards updated",
        normalized
    );

    return normalized;
}

// ============================================
// OFFLINE STATUS CHECK
// ============================================

export function checkSensorOnlineStatus() {
    if (!currentSensorData) {
        return false;
    }

    const online = isDeviceOnline({
        timestamp: currentSensorData.timestamp
    });

    currentSensorData.online = online;

    updateCards(currentSensorData);
    publishSensorUpdate(currentSensorData);

    return online;
}

function startStatusChecker() {
    if (statusInterval) {
        clearInterval(statusInterval);
    }

    statusInterval = setInterval(
        checkSensorOnlineStatus,
        STATUS_CHECK_INTERVAL
    );
}

// ============================================
// START REAL-TIME MONITORING
// ============================================

export async function startSensorMonitoring() {
    if (monitoringStarted) {
        return currentSensorData;
    }

    if (monitoringPromise) {
        return monitoringPromise;
    }

    monitoringPromise = (async () => {
        try {
            await loginAnonymously();

            console.log(
                "AquaSense: Firebase authentication ready"
            );

            if (unsubscribeLatest) {
                unsubscribeLatest();
                unsubscribeLatest = null;
            }

            unsubscribeLatest = subscribeToLatestSensorData(
                rawData => {
                    processSensorData(rawData);
                },
                error => {
                    console.error(
                        "AquaSense: Sensor subscription failed:",
                        error
                    );

                    if (currentSensorData) {
                        currentSensorData.online = false;
                        updateCards(currentSensorData);
                    }
                }
            );

            monitoringStarted = true;

            startStatusChecker();

            console.log(
                "AquaSense: Real-time monitoring started"
            );

            return currentSensorData;

        } catch (error) {
            console.error(
                "AquaSense: Could not start monitoring:",
                error
            );

            throw error;

        } finally {
            monitoringPromise = null;
        }
    })();

    return monitoringPromise;
}

// ============================================
// STOP MONITORING
// ============================================

export function stopSensorMonitoring() {
    if (unsubscribeLatest) {
        unsubscribeLatest();
        unsubscribeLatest = null;
    }

    if (statusInterval) {
        clearInterval(statusInterval);
        statusInterval = null;
    }

    monitoringStarted = false;
    monitoringPromise = null;

    console.log(
        "AquaSense: Sensor monitoring stopped"
    );
}

// ============================================
// GET CURRENT SENSOR DATA
// ============================================

export function getCurrentSensorData() {
    return currentSensorData;
}

// ============================================
// LOAD LATEST SENSOR DATA
// ============================================

export async function refreshSensorData() {
    try {
        await loginAnonymously();

        const rawData = await getLatestSensorData();

        return processSensorData(rawData);

    } catch (error) {
        console.error(
            "AquaSense: Failed to refresh sensor data:",
            error
        );

        throw error;
    }
}

// ============================================
// BACKWARD COMPATIBILITY
// ============================================

export const loadInitialSensorData = refreshSensorData;

export const initializeSensorService = startSensorMonitoring;

export const subscribeToSensorUpdates = startSensorMonitoring;

export const getLatestSensorReading = getCurrentSensorData;
