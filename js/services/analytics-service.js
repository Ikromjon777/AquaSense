
// ============================================
// AQUASENSE - ANALYTICS SERVICE
// js/services/analytics-service.js
// ============================================

import {
    getMeasurements,
    getMeasurementsByDate
} from "../firebase/database.js";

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
        decimals: 2
    }
};

const SENSOR_KEYS = Object.keys(SENSOR_CONFIG);

// ============================================
// DATA NORMALIZATION
// ============================================

function normalizeValue(value) {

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

function normalizeTimestamp(value) {

    const timestamp = Number(value);

    if (!Number.isFinite(timestamp) || timestamp <= 0) {
        return null;
    }

    // Convert seconds to milliseconds if necessary
    return timestamp < 1000000000000
        ? timestamp * 1000
        : timestamp;
}

function normalizeRecords(records = []) {

    return records
        .map((record) => ({
            ...record,

            timestamp: normalizeTimestamp(record.timestamp),

            temperature: normalizeValue(record.temperature),

            tds: normalizeValue(record.tds),

            ec: normalizeValue(record.ec),

            turbidity: normalizeValue(record.turbidity ?? record.turbidityRaw),
            turbidityRaw: normalizeValue(record.turbidityRaw)
        }))
        .filter((record) => record.timestamp !== null)
        .sort((a, b) => a.timestamp - b.timestamp);
}

// ============================================
// GET SENSOR VALUES
// ============================================

function getSensorValues(records, sensor) {

    if (!SENSOR_CONFIG[sensor]) {
        throw new Error(`Unknown sensor: ${sensor}`);
    }

    return records
        .map((record) => record[sensor])
        .filter((value) => value !== null);
}

// ============================================
// LOAD ANALYTICS DATA
// ============================================

export async function getAnalyticsData(limit = 1000) {

    try {

        const records = await getMeasurements(limit);

        return normalizeRecords(records);

    } catch (error) {

        console.error(
            "AquaSense: Failed to load analytics data:",
            error
        );

        throw error;
    }
}

// ============================================
// LOAD DATA BY DATE RANGE
// ============================================

export async function getAnalyticsByDateRange(
    startDate,
    endDate,
    limit = 5000
) {

    const startTime = new Date(startDate).getTime();

    const endTime = new Date(endDate).getTime();

    if (
        !Number.isFinite(startTime) ||
        !Number.isFinite(endTime) ||
        startTime > endTime
    ) {
        throw new Error("Invalid analytics date range.");
    }

    try {

        const records = await getMeasurementsByDate(
            startTime,
            endTime,
            limit
        );

        return normalizeRecords(records);

    } catch (error) {

        console.error(
            "AquaSense: Failed to load analytics range:",
            error
        );

        throw error;
    }
}

// ============================================
// SENSOR STATISTICS
// ============================================

export function calculateSensorStatistics(records, sensor) {

    const values = getSensorValues(
        normalizeRecords(records),
        sensor
    );

    if (values.length === 0) {

        return {
            sensor,
            label: SENSOR_CONFIG[sensor].label,
            unit: SENSOR_CONFIG[sensor].unit,
            count: 0,
            minimum: null,
            maximum: null,
            average: null,
            median: null,
            latest: null,
            standardDeviation: null
        };
    }

    const sorted = [...values].sort(
        (a, b) => a - b
    );

    const sum = values.reduce(
        (total, value) => total + value,
        0
    );

    const average = sum / values.length;

    const middle = Math.floor(sorted.length / 2);

    const median = values.length % 2 === 0
        ? (sorted[middle - 1] + sorted[middle]) / 2
        : sorted[middle];

    const variance = values.reduce(
        (total, value) =>
            total + Math.pow(value - average, 2),
        0
    ) / values.length;

    return {
        sensor,
        label: SENSOR_CONFIG[sensor].label,
        unit: SENSOR_CONFIG[sensor].unit,
        count: values.length,
        minimum: Math.min(...values),
        maximum: Math.max(...values),
        average,
        median,
        latest: values[values.length - 1],
        standardDeviation: Math.sqrt(variance)
    };
}

export function calculateAllSensorStatistics(records) {

    const normalized = normalizeRecords(records);

    return SENSOR_KEYS.reduce((result, sensor) => {

        result[sensor] = calculateSensorStatistics(
            normalized,
            sensor
        );

        return result;

    }, {});
}

// ============================================
// CHANGE AND TREND ANALYSIS
// ============================================

export function calculateSensorTrend(records, sensor) {

    const normalized = normalizeRecords(records);

    if (!SENSOR_CONFIG[sensor]) {
        throw new Error(`Unknown sensor: ${sensor}`);
    }

    const validRecords = normalized.filter(
        (record) => record[sensor] !== null
    );

    if (validRecords.length < 2) {

        return {
            sensor,
            direction: "insufficient-data",
            change: null,
            percentageChange: null,
            firstValue: validRecords[0]?.[sensor] ?? null,
            latestValue: validRecords[0]?.[sensor] ?? null
        };
    }

    const firstValue = validRecords[0][sensor];

    const latestValue =
        validRecords[validRecords.length - 1][sensor];

    const change = latestValue - firstValue;

    const percentageChange = firstValue !== 0
        ? (change / Math.abs(firstValue)) * 100
        : null;

    return {
        sensor,

        direction: change > 0
            ? "increasing"
            : change < 0
                ? "decreasing"
                : "stable",

        change,
        percentageChange,
        firstValue,
        latestValue
    };
}

export function calculateAllSensorTrends(records) {

    return SENSOR_KEYS.reduce((result, sensor) => {

        result[sensor] = calculateSensorTrend(
            records,
            sensor
        );

        return result;

    }, {});
}

// ============================================
// TIME-BASED AGGREGATION
// ============================================

export function aggregateMeasurements(
    records,
    interval = "hour"
) {

    const normalized = normalizeRecords(records);

    const validIntervals = [
        "hour",
        "day",
        "week",
        "month"
    ];

    if (!validIntervals.includes(interval)) {
        throw new Error("Unsupported aggregation interval.");
    }

    const groups = {};

    normalized.forEach((record) => {

        const date = new Date(record.timestamp);

        let key;

        if (interval === "hour") {

            date.setMinutes(0, 0, 0);

            key = date.toISOString();

        } else if (interval === "day") {

            date.setHours(0, 0, 0, 0);

            key = date.toISOString().slice(0, 10);

        } else if (interval === "week") {

            date.setHours(0, 0, 0, 0);

            const day = date.getDay();

            date.setDate(
                date.getDate() - (day === 0 ? 6 : day - 1)
            );

            key = date.toISOString().slice(0, 10);

        } else {

            key = `${date.getFullYear()}-${String(
                date.getMonth() + 1
            ).padStart(2, "0")}`;
        }

        if (!groups[key]) {

            groups[key] = {
                period: key,
                count: 0,
                temperature: [],
                tds: [],
                ec: [],
                turbidity: []
            };
        }

        groups[key].count++;

        SENSOR_KEYS.forEach((sensor) => {

            if (record[sensor] !== null) {
                groups[key][sensor].push(record[sensor]);
            }
        });
    });

    return Object.values(groups)

        .sort((a, b) =>
            a.period.localeCompare(b.period)
        )

        .map((group) => {

            const result = {
                period: group.period,
                count: group.count
            };

            SENSOR_KEYS.forEach((sensor) => {

                const values = group[sensor];

                result[sensor] = values.length
                    ? values.reduce(
                        (sum, value) => sum + value,
                        0
                    ) / values.length
                    : null;
            });

            return result;
        });
}

// ============================================
// CORRELATION ANALYSIS
// ============================================

export function calculateSensorCorrelation(
    records,
    sensorA,
    sensorB
) {

    if (
        !SENSOR_CONFIG[sensorA] ||
        !SENSOR_CONFIG[sensorB]
    ) {
        throw new Error(
            "Unknown sensor in correlation calculation."
        );
    }

    const pairs = normalizeRecords(records)

        .filter((record) => (
            record[sensorA] !== null &&
            record[sensorB] !== null
        ))

        .map((record) => [
            record[sensorA],
            record[sensorB]
        ]);

    if (pairs.length < 2) {

        return {
            sensorA,
            sensorB,
            correlation: null,
            sampleCount: pairs.length
        };
    }

    const meanA = pairs.reduce(
        (sum, pair) => sum + pair[0],
        0
    ) / pairs.length;

    const meanB = pairs.reduce(
        (sum, pair) => sum + pair[1],
        0
    ) / pairs.length;

    let covariance = 0;

    let varianceA = 0;

    let varianceB = 0;

    pairs.forEach(([a, b]) => {

        covariance += (a - meanA) * (b - meanB);

        varianceA += Math.pow(a - meanA, 2);

        varianceB += Math.pow(b - meanB, 2);
    });

    const denominator = Math.sqrt(
        varianceA * varianceB
    );

    return {
        sensorA,
        sensorB,

        correlation: denominator === 0
            ? null
            : covariance / denominator,

        sampleCount: pairs.length
    };
}

// ============================================
// COMPLETE ANALYTICS SUMMARY
// ============================================

export function generateAnalyticsSummary(records) {

    const normalized = normalizeRecords(records);

    return {

        totalMeasurements: normalized.length,

        firstMeasurement:
            normalized[0]?.timestamp ?? null,

        lastMeasurement:
            normalized.at(-1)?.timestamp ?? null,

        // Used by the Overview page
        sensorStatistics:
            calculateAllSensorStatistics(normalized),

        sensorTrends:
            calculateAllSensorTrends(normalized),

        correlations: {

            temperatureTDS:
                calculateSensorCorrelation(
                    normalized,
                    "temperature",
                    "tds"
                ),

            tdsTurbidity:
                calculateSensorCorrelation(
                    normalized,
                    "tds",
                    "turbidity"
                ),

            temperatureTurbidity:
                calculateSensorCorrelation(
                    normalized,
                    "temperature",
                    "turbidity"
                )
        }
    };
}

// ============================================
// EXPORT SENSOR CONFIGURATION
// ============================================

export { SENSOR_CONFIG, SENSOR_KEYS };
