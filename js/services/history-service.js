
// ============================================
// AQUASENSE - HISTORY SERVICE
// js/services/history-service.js
// ============================================

import {
    getMeasurements,
    getMeasurementsByDate,
    subscribeToMeasurements
} from "../firebase/database.js";

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 5000;

function normalizeLimit(limit) {
    const value = Number(limit);

    if (!Number.isFinite(value) || value < 1) {
        return DEFAULT_LIMIT;
    }

    return Math.min(Math.floor(value), MAX_LIMIT);
}

function normalizeMeasurement(item) {
    return {
        id: item.id,
        deviceId: item.deviceId || "ESP32_001",
        timestamp: Number(item.timestamp) || null,
        temperature: toNumberOrNull(item.temperature),
        tds: toNumberOrNull(item.tds),
        ec: toNumberOrNull(item.ec),
        turbidity: toNumberOrNull(item.turbidity ?? item.turbidityRaw)
    };
}

function toNumberOrNull(value) {
    if (
        value === null ||
        value === undefined ||
        value === "" ||
        !Number.isFinite(Number(value))
    ) {
        return null;
    }

    return Number(value);
}

function sortByTimestamp(records, descending = false) {
    return [...records].sort((a, b) => {
        const difference = (a.timestamp || 0) - (b.timestamp || 0);
        return descending ? -difference : difference;
    });
}

// ============================================
// GET ALL RECENT MEASUREMENTS
// ============================================

export async function getHistory(limit = DEFAULT_LIMIT) {
    try {
        const records = await getMeasurements(normalizeLimit(limit));

        return sortByTimestamp(
            records.map(normalizeMeasurement),
            true
        );
    } catch (error) {
        console.error("AquaSense: Failed to load history:", error);
        throw error;
    }
}

// ============================================
// GET HISTORY BY DATE RANGE
// ============================================

export async function getHistoryByDateRange(
    startDate,
    endDate,
    limit = 1000
) {
    const startTime = new Date(startDate).getTime();
    const endTime = new Date(endDate).getTime();

    if (
        !Number.isFinite(startTime) ||
        !Number.isFinite(endTime) ||
        startTime > endTime
    ) {
        throw new Error("Invalid history date range.");
    }

    try {
        const records = await getMeasurementsByDate(
            startTime,
            endTime,
            normalizeLimit(limit)
        );

        return sortByTimestamp(
            records.map(normalizeMeasurement),
            true
        );
    } catch (error) {
        console.error(
            "AquaSense: Failed to load date-filtered history:",
            error
        );
        throw error;
    }
}

// ============================================
// FILTER HISTORY BY SENSOR
// ============================================

export function filterHistoryBySensor(records, sensor) {
    const allowedSensors = [
        "temperature",
        "tds",
        "ec",
        "turbidity"
    ];

    if (!allowedSensors.includes(sensor)) {
        throw new Error(`Unknown sensor: ${sensor}`);
    }

    return records.filter((record) => {
        return record[sensor] !== null &&
            record[sensor] !== undefined;
    });
}

// ============================================
// FILTER HISTORY BY DEVICE
// ============================================

export function filterHistoryByDevice(records, deviceId) {
    return records.filter((record) => {
        return record.deviceId === deviceId;
    });
}

// ============================================
// SEARCH HISTORY
// ============================================

export function searchHistory(records, searchTerm) {
    const term = String(searchTerm || "")
        .trim()
        .toLowerCase();

    if (!term) return [...records];

    return records.filter((record) => {
        return (
            String(record.deviceId).toLowerCase().includes(term) ||
            String(record.id).toLowerCase().includes(term) ||
            String(record.timestamp).includes(term)
        );
    });
}

// ============================================
// GET HISTORY STATISTICS
// ============================================

export function calculateHistoryStatistics(records, sensor) {
    const validRecords = filterHistoryBySensor(records, sensor);

    if (validRecords.length === 0) {
        return {
            count: 0,
            minimum: null,
            maximum: null,
            average: null,
            latest: null,
            earliest: null
        };
    }

    const values = validRecords.map((record) => record[sensor]);

    const sum = values.reduce((total, value) => total + value, 0);

    return {
        count: values.length,
        minimum: Math.min(...values),
        maximum: Math.max(...values),
        average: sum / values.length,
        latest: validRecords[0][sensor],
        earliest: validRecords[validRecords.length - 1][sensor]
    };
}

// ============================================
// EXPORT HISTORY AS CSV
// ============================================

export function exportHistoryToCSV(records) {
    const headers = [
        "ID",
        "Device ID",
        "Timestamp",
        "Temperature (C)",
        "TDS (ppm)",
        "EC (uS/cm)",
        "Turbidity"
    ];

    const rows = records.map((record) => [
        record.id,
        record.deviceId,
        record.timestamp
            ? new Date(record.timestamp).toISOString()
            : "",
        record.temperature ?? "",
        record.tds ?? "",
        record.ec ?? "",
        record.turbidity ?? record.turbidityRaw ?? ""
    ]);

    const escapeCSV = (value) => {
        const text = String(value ?? "");
        return `"${text.replace(/"/g, '""')}"`;
    };

    return [
        headers.map(escapeCSV).join(","),
        ...rows.map((row) => row.map(escapeCSV).join(","))
    ].join("\r\n");
}

// ============================================
// DOWNLOAD HISTORY CSV
// ============================================

export function downloadHistoryCSV(
    records,
    filename = "aquasense-history.csv"
) {
    const csv = exportHistoryToCSV(records);
    const blob = new Blob(
        ["\uFEFF", csv],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
}

// ============================================
// REAL-TIME HISTORY SUBSCRIPTION
// ============================================

export function watchHistory(callback, onError = null) {
    if (typeof callback !== "function") {
        throw new TypeError("History callback must be a function.");
    }

    return subscribeToMeasurements(
        (records) => {
            const normalized = sortByTimestamp(
                records.map(normalizeMeasurement),
                true
            );

            callback(normalized);
        },
        onError
    );
}

// ============================================
// GET AVAILABLE DATE RANGE
// ============================================

export function getAvailableDateRange(records) {
    const timestamps = records
        .map((record) => record.timestamp)
        .filter((timestamp) => Number.isFinite(timestamp));

    if (timestamps.length === 0) {
        return {
            first: null,
            last: null
        };
    }

    return {
        first: new Date(Math.min(...timestamps)),
        last: new Date(Math.max(...timestamps))
    };
}

// ============================================
// GROUP HISTORY BY DAY
// ============================================

export function groupHistoryByDay(records) {
    return records.reduce((groups, record) => {
        if (!record.timestamp) return groups;

        const date = new Date(record.timestamp)
            .toISOString()
            .slice(0, 10);

        if (!groups[date]) {
            groups[date] = [];
        }

        groups[date].push(record);

        return groups;
    }, {});
}
