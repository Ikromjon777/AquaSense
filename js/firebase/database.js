
// ============================================
// AQUASENSE - FIREBASE DATABASE SERVICE
// js/firebase/database.js
// ============================================

import { database } from "./config.js";

import {
    ref,
    set,
    get,
    push,
    update,
    remove,
    onValue,
    query,
    orderByChild,
    startAt,
    endAt,
    limitToLast,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-database.js";

// ============================================
// DATABASE PATHS
// ============================================

const PATHS = {
    latest: "sensors/latest",
    measurements: "measurements",
    devices: "devices",
    alerts: "alerts",
    calibrations: "calibrations",
    modelResults: "model_results",
    dailySummaries: "daily_summaries"
};

// ============================================
// HELPER FUNCTIONS
// ============================================

function sortByTimestampAscending(items) {
    return items.sort(
        (a, b) => (a.timestamp || 0) - (b.timestamp || 0)
    );
}

function sortByTimestampDescending(items) {
    return items.sort(
        (a, b) => (b.timestamp || 0) - (a.timestamp || 0)
    );
}

// ============================================
// LATEST SENSOR DATA
// ============================================

export async function getLatestSensorData() {
    try {
        const snapshot = await get(
            ref(database, PATHS.latest)
        );

        return snapshot.exists() ? snapshot.val() : null;

    } catch (error) {
        console.error(
            "AquaSense: Failed to get latest sensor data:",
            error
        );

        throw error;
    }
}

// Update latest sensor data
export async function setLatestSensorData(data) {
    try {
        await set(
            ref(database, PATHS.latest),
            {
                ...data,
                updatedAt: serverTimestamp()
            }
        );

        return true;

    } catch (error) {
        console.error(
            "AquaSense: Failed to update latest sensor data:",
            error
        );

        throw error;
    }
}

// Real-time latest sensor subscription
export function subscribeToLatestSensorData(
    callback,
    onError = null
) {
    const databaseRef = ref(
        database,
        PATHS.latest
    );

    const unsubscribe = onValue(
        databaseRef,

        (snapshot) => {
            const data = snapshot.exists()
                ? snapshot.val()
                : null;

            callback(data);
        },

        (error) => {
            console.error(
                "AquaSense: Latest sensor subscription failed:",
                error
            );

            if (typeof onError === "function") {
                onError(error);
            }
        }
    );

    // Firebase onValue returns the unsubscribe function
    return unsubscribe;
}

// ============================================
// SENSOR MEASUREMENTS / HISTORY
// ============================================

// Save a measurement manually
export async function saveMeasurement(data) {
    try {
        const measurementRef = push(
            ref(database, PATHS.measurements)
        );

        const measurement = {
            deviceId: data.deviceId || "ESP32_AQUASENSE",

            timestamp: data.timestamp || Date.now(),

            temperature: data.temperature ?? null,

            tds: data.tds ?? null,

            ec: data.ec ?? null,

            turbidity: data.turbidity ?? null,

            turbidityRaw: data.turbidityRaw ?? null,

            createdAt: serverTimestamp()
        };

        await set(
            measurementRef,
            measurement
        );

        return {
            id: measurementRef.key,
            ...measurement
        };

    } catch (error) {
        console.error(
            "AquaSense: Failed to save measurement:",
            error
        );

        throw error;
    }
}

// Get latest historical measurements
export async function getMeasurements(limit = 100) {
    try {
        const measurementsQuery = query(
            ref(database, PATHS.measurements),
            orderByChild("timestamp"),
            limitToLast(limit)
        );

        const snapshot = await get(
            measurementsQuery
        );

        if (!snapshot.exists()) {
            return [];
        }

        const measurements = Object.entries(
            snapshot.val()
        ).map(([id, value]) => ({
            id,
            ...value
        }));

        return sortByTimestampAscending(
            measurements
        );

    } catch (error) {
        console.error(
            "AquaSense: Failed to get measurements:",
            error
        );

        throw error;
    }
}

// Get measurements between two dates
export async function getMeasurementsByDate(
    startTime,
    endTime,
    limit = 1000
) {
    try {
        const measurementsQuery = query(
            ref(database, PATHS.measurements),
            orderByChild("timestamp"),
            startAt(startTime),
            endAt(endTime),
            limitToLast(limit)
        );

        const snapshot = await get(
            measurementsQuery
        );

        if (!snapshot.exists()) {
            return [];
        }

        const measurements = Object.entries(
            snapshot.val()
        ).map(([id, value]) => ({
            id,
            ...value
        }));

        return sortByTimestampAscending(
            measurements
        );

    } catch (error) {
        console.error(
            "AquaSense: Failed to get date-filtered measurements:",
            error
        );

        throw error;
    }
}

// Real-time measurements subscription
export function subscribeToMeasurements(
    callback,
    onError = null
) {
    const measurementsRef = ref(
        database,
        PATHS.measurements
    );

    const unsubscribe = onValue(
        measurementsRef,

        (snapshot) => {
            const measurements = snapshot.exists()
                ? Object.entries(snapshot.val()).map(
                    ([id, value]) => ({
                        id,
                        ...value
                    })
                )
                : [];

            callback(
                sortByTimestampAscending(measurements)
            );
        },

        (error) => {
            console.error(
                "AquaSense: Measurement subscription failed:",
                error
            );

            if (typeof onError === "function") {
                onError(error);
            }
        }
    );

    return unsubscribe;
}

// ============================================
// DEVICE MANAGEMENT
// ============================================

export async function getDevices() {
    try {
        const snapshot = await get(
            ref(database, PATHS.devices)
        );

        if (!snapshot.exists()) {
            return [];
        }

        return Object.entries(
            snapshot.val()
        ).map(([id, value]) => ({
            id,
            ...value
        }));

    } catch (error) {
        console.error(
            "AquaSense: Failed to get devices:",
            error
        );

        throw error;
    }
}

export async function getDevice(deviceId) {
    try {
        const snapshot = await get(
            ref(
                database,
                `${PATHS.devices}/${deviceId}`
            )
        );

        return snapshot.exists()
            ? snapshot.val()
            : null;

    } catch (error) {
        console.error(
            "AquaSense: Failed to get device:",
            error
        );

        throw error;
    }
}

export async function updateDevice(deviceId, data) {
    try {
        await update(
            ref(
                database,
                `${PATHS.devices}/${deviceId}`
            ),
            {
                ...data,
                updatedAt: serverTimestamp()
            }
        );

        return true;

    } catch (error) {
        console.error(
            "AquaSense: Failed to update device:",
            error
        );

        throw error;
    }
}

// Real-time device subscription
export function subscribeToDevices(
    callback,
    onError = null
) {
    const devicesRef = ref(
        database,
        PATHS.devices
    );

    const unsubscribe = onValue(
        devicesRef,

        (snapshot) => {
            const devices = snapshot.exists()
                ? Object.entries(snapshot.val()).map(
                    ([id, value]) => ({
                        id,
                        ...value
                    })
                )
                : [];

            callback(devices);
        },

        (error) => {
            console.error(
                "AquaSense: Device subscription failed:",
                error
            );

            if (typeof onError === "function") {
                onError(error);
            }
        }
    );

    return unsubscribe;
}

// ============================================
// ALERTS
// ============================================

export async function createAlert(data) {
    try {
        const alertRef = push(
            ref(database, PATHS.alerts)
        );

        const alert = {
            type: data.type || "info",

            title: data.title || "Water Quality Alert",

            message: data.message || "",

            sensor: data.sensor || null,

            value: data.value ?? null,

            acknowledged: false,

            timestamp: Date.now(),

            createdAt: serverTimestamp()
        };

        await set(alertRef, alert);

        return {
            id: alertRef.key,
            ...alert
        };

    } catch (error) {
        console.error(
            "AquaSense: Failed to create alert:",
            error
        );

        throw error;
    }
}

export async function getAlerts(limit = 50) {
    try {
        const alertsQuery = query(
            ref(database, PATHS.alerts),
            orderByChild("timestamp"),
            limitToLast(limit)
        );

        const snapshot = await get(
            alertsQuery
        );

        if (!snapshot.exists()) {
            return [];
        }

        const alerts = Object.entries(
            snapshot.val()
        ).map(([id, value]) => ({
            id,
            ...value
        }));

        return sortByTimestampDescending(
            alerts
        );

    } catch (error) {
        console.error(
            "AquaSense: Failed to get alerts:",
            error
        );

        throw error;
    }
}

export async function acknowledgeAlert(alertId) {
    try {
        await update(
            ref(
                database,
                `${PATHS.alerts}/${alertId}`
            ),
            {
                acknowledged: true,
                acknowledgedAt: serverTimestamp()
            }
        );

        return true;

    } catch (error) {
        console.error(
            "AquaSense: Failed to acknowledge alert:",
            error
        );

        throw error;
    }
}

// ============================================
// CALIBRATION DATA
// ============================================

export async function saveCalibration(
    sensor,
    calibrationData
) {
    try {
        const calibrationRef = push(
            ref(
                database,
                `${PATHS.calibrations}/${sensor}`
            )
        );

        const record = {
            ...calibrationData,

            timestamp: Date.now(),

            createdAt: serverTimestamp()
        };

        await set(
            calibrationRef,
            record
        );

        return {
            id: calibrationRef.key,
            ...record
        };

    } catch (error) {
        console.error(
            "AquaSense: Failed to save calibration:",
            error
        );

        throw error;
    }
}

export async function getLatestCalibration(sensor) {
    try {
        const snapshot = await get(
            ref(
                database,
                `${PATHS.calibrations}/${sensor}`
            )
        );

        if (!snapshot.exists()) {
            return null;
        }

        const records = Object.entries(
            snapshot.val()
        ).map(([id, value]) => ({
            id,
            ...value
        }));

        const sortedRecords = sortByTimestampDescending(
            records
        );

        return sortedRecords[0] || null;

    } catch (error) {
        console.error(
            "AquaSense: Failed to get calibration:",
            error
        );

        throw error;
    }
}

// ============================================
// AI MODEL RESULTS
// ============================================

export async function saveModelResult(data) {
    try {
        const resultRef = push(
            ref(database, PATHS.modelResults)
        );

        const result = {
            modelName: data.modelName || "Unknown Model",

            prediction: data.prediction ?? null,

            confidence: data.confidence ?? null,

            inputData: data.inputData || {},

            timestamp: Date.now(),

            createdAt: serverTimestamp()
        };

        await set(
            resultRef,
            result
        );

        return {
            id: resultRef.key,
            ...result
        };

    } catch (error) {
        console.error(
            "AquaSense: Failed to save model result:",
            error
        );

        throw error;
    }
}

export async function getModelResults(limit = 100) {
    try {
        const resultsQuery = query(
            ref(database, PATHS.modelResults),
            orderByChild("timestamp"),
            limitToLast(limit)
        );

        const snapshot = await get(
            resultsQuery
        );

        if (!snapshot.exists()) {
            return [];
        }

        const results = Object.entries(
            snapshot.val()
        ).map(([id, value]) => ({
            id,
            ...value
        }));

        return sortByTimestampDescending(
            results
        );

    } catch (error) {
        console.error(
            "AquaSense: Failed to get model results:",
            error
        );

        throw error;
    }
}

// ============================================
// DATABASE UTILITIES
// ============================================

export async function checkDatabaseConnection() {
    try {
        const snapshot = await get(
            ref(database, ".info/connected")
        );

        return snapshot.val() === true;

    } catch (error) {
        console.error(
            "AquaSense: Database connection check failed:",
            error
        );

        return false;
    }
}

// Delete historical measurement
export async function deleteMeasurement(
    measurementId
) {
    try {
        await remove(
            ref(
                database,
                `${PATHS.measurements}/${measurementId}`
            )
        );

        return true;

    } catch (error) {
        console.error(
            "AquaSense: Failed to delete measurement:",
            error
        );

        throw error;
    }
}

// ============================================
// EXPORTS
// ============================================

export { database, PATHS };
