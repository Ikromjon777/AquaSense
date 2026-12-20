
 // ============================================
 // AQUASENSE - WATER QUALITY CALCULATIONS
 // js/utils/calculations.js
 // ============================================

export const SENSOR_LIMITS = {
    temperature: {
        min: 0,
        max: 50,
        unit: "°C"
    },
    tds: {
        min: 0,
        max: 2000,
        unit: "ppm"
    },
    ec: {
        min: 0,
        max: 5000,
        unit: "µS/cm"
    },
    turbidity: {
        min: 0,
        max: 4095,
        unit: "value"
    }
};

// ============================================
// GENERAL HELPERS
// ============================================

function toValidNumber(value) {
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

function calculateAverage(values) {
    const validValues = values
        .map(toValidNumber)
        .filter((value) => value !== null);

    if (validValues.length === 0) return null;

    return validValues.reduce((sum, value) => sum + value, 0) /
        validValues.length;
}

// ============================================
// SENSOR VALUE VALIDATION
// ============================================

export function validateSensorValue(sensor, value) {
    const numericValue = toValidNumber(value);

    if (numericValue === null) {
        return {
            valid: false,
            value: null,
            message: "Invalid or missing sensor value."
        };
    }

    const limits = SENSOR_LIMITS[sensor];

    if (!limits) {
        return {
            valid: false,
            value: numericValue,
            message: "Unknown sensor."
        };
    }

    if (numericValue < limits.min || numericValue > limits.max) {
        return {
            valid: false,
            value: numericValue,
            message: `Value is outside the configured display range (${limits.min}–${limits.max} ${limits.unit}).`
        };
    }

    return {
        valid: true,
        value: numericValue,
        message: "Value is within the configured range."
    };
}

export function validateAllSensorValues(readings = {}) {
    return Object.keys(SENSOR_LIMITS).reduce((result, sensor) => {
        result[sensor] = validateSensorValue(
            sensor,
            readings[sensor]
        );

        return result;
    }, {});
}

// ============================================
// TDS AND EC CALCULATIONS
// ============================================

/**
 * Estimates EC from TDS using a specified conversion factor.
 *
 * EC (µS/cm) = TDS (ppm) / conversionFactor
 *
 * The conversion factor depends on the dissolved substances
 * and calibration method. It must not be assumed universally.
 */
export function estimateECFromTDS(tds, conversionFactor = null) {
    const value = toValidNumber(tds);
    const factor = toValidNumber(conversionFactor);

    if (value === null || factor === null || factor <= 0) {
        return null;
    }

    return value / factor;
}

/**
 * Estimates TDS from EC using a specified conversion factor.
 *
 * TDS (ppm) = EC (µS/cm) × conversionFactor
 */
export function estimateTDSFromEC(ec, conversionFactor = null) {
    const value = toValidNumber(ec);
    const factor = toValidNumber(conversionFactor);

    if (value === null || factor === null || factor <= 0) {
        return null;
    }

    return value * factor;
}

// ============================================
// TEMPERATURE COMPENSATION
// ============================================

/**
 * Calculates temperature-compensated EC.
 *
 * alpha is the temperature coefficient per °C.
 * Use a coefficient supplied by the sensor manufacturer
 * or established during calibration.
 */
export function compensateECForTemperature(
    measuredEC,
    temperature,
    referenceTemperature = 25,
    alpha = null
) {
    const ec = toValidNumber(measuredEC);
    const temp = toValidNumber(temperature);
    const coefficient = toValidNumber(alpha);
    const reference = toValidNumber(referenceTemperature);

    if (
        ec === null ||
        temp === null ||
        coefficient === null ||
        reference === null ||
        coefficient < 0
    ) {
        return null;
    }

    const correction = 1 + coefficient * (temp - reference);

    if (correction <= 0) return null;

    return ec / correction;
}

// ============================================
// STATISTICAL CALCULATIONS
// ============================================

export function calculateMean(values = []) {
    return calculateAverage(values);
}

export function calculateMedian(values = []) {
    const validValues = values
        .map(toValidNumber)
        .filter((value) => value !== null)
        .sort((a, b) => a - b);

    if (validValues.length === 0) return null;

    const middle = Math.floor(validValues.length / 2);

    return validValues.length % 2 === 0
        ? (validValues[middle - 1] + validValues[middle]) / 2
        : validValues[middle];
}

export function calculateMinimum(values = []) {
    const validValues = values
        .map(toValidNumber)
        .filter((value) => value !== null);

    return validValues.length
        ? Math.min(...validValues)
        : null;
}

export function calculateMaximum(values = []) {
    const validValues = values
        .map(toValidNumber)
        .filter((value) => value !== null);

    return validValues.length
        ? Math.max(...validValues)
        : null;
}

export function calculateStandardDeviation(values = []) {
    const validValues = values
        .map(toValidNumber)
        .filter((value) => value !== null);

    if (validValues.length === 0) return null;

    const mean = calculateAverage(validValues);

    const variance = validValues.reduce(
        (sum, value) => sum + Math.pow(value - mean, 2),
        0
    ) / validValues.length;

    return Math.sqrt(variance);
}

// ============================================
// TREND CALCULATIONS
// ============================================

export function calculatePercentageChange(previous, current) {
    const oldValue = toValidNumber(previous);
    const newValue = toValidNumber(current);

    if (oldValue === null || newValue === null || oldValue === 0) {
        return null;
    }

    return ((newValue - oldValue) / Math.abs(oldValue)) * 100;
}

export function determineTrend(values = [], tolerance = 0.01) {
    const validValues = values
        .map(toValidNumber)
        .filter((value) => value !== null);

    if (validValues.length < 2) {
        return "insufficient-data";
    }

    const first = validValues[0];
    const last = validValues[validValues.length - 1];
    const difference = last - first;

    const threshold = Math.max(
        Math.abs(first) * tolerance,
        tolerance
    );

    if (difference > threshold) return "increasing";
    if (difference < -threshold) return "decreasing";

    return "stable";
}

// ============================================
// MOVING AVERAGE
// ============================================

export function calculateMovingAverage(values = [], windowSize = 5) {
    const size = Math.floor(Number(windowSize));

    if (!Number.isFinite(size) || size < 1) {
        throw new Error("Window size must be a positive integer.");
    }

    return values.map((_, index) => {
        const start = Math.max(0, index - size + 1);

        return calculateAverage(
            values.slice(start, index + 1)
        );
    });
}

// ============================================
// OUTLIER DETECTION - IQR METHOD
// ============================================

export function detectOutliersIQR(values = []) {
    const validValues = values
        .map(toValidNumber)
        .filter((value) => value !== null)
        .sort((a, b) => a - b);

    if (validValues.length < 4) {
        return {
            outliers: [],
            lowerBound: null,
            upperBound: null
        };
    }

    const q1 = calculateMedian(
        validValues.slice(0, Math.floor(validValues.length / 2))
    );

    const middle = Math.floor(validValues.length / 2);

    const upperHalf = validValues.length % 2 === 0
        ? validValues.slice(middle)
        : validValues.slice(middle + 1);

    const q3 = calculateMedian(upperHalf);

    const iqr = q3 - q1;
    const lowerBound = q1 - 1.5 * iqr;
    const upperBound = q3 + 1.5 * iqr;

    return {
        outliers: validValues.filter(
            (value) => value < lowerBound || value > upperBound
        ),
        lowerBound,
        upperBound,
        q1,
        q3,
        iqr
    };
}

// ============================================
// SENSOR DATA SUMMARY
// ============================================

export function calculateSensorSummary(readings = []) {
    const sensors = [
        "temperature",
        "tds",
        "ec",
        "turbidity"
    ];

    return sensors.reduce((result, sensor) => {
        const values = readings.map(
            (reading) => reading[sensor]
        );

        result[sensor] = {
            average: calculateMean(values),
            minimum: calculateMinimum(values),
            maximum: calculateMaximum(values),
            median: calculateMedian(values),
            standardDeviation: calculateStandardDeviation(values),
            trend: determineTrend(values),
            count: values.filter(
                (value) => toValidNumber(value) !== null
            ).length
        };

        return result;
    }, {});
}

// ============================================
// WATER QUALITY SCREENING
// ============================================

/**
 * Preliminary screening only.
 *
 * These limits are configurable screening thresholds,
 * not a drinking-water certification or laboratory standard.
 * Temperature is not used to determine potability.
 */
export function screenWaterQuality(readings = {}, thresholds = {}) {
    const tdsLimit = thresholds.tds || {min: 0, max: 1000};
    const tds = toValidNumber(readings.tds);
    const turbidity = toValidNumber(readings.turbidity);

    let classification = "insufficient-data";
    let message = "A TDS measurement is required for preliminary screening.";

    if (tds !== null) {
        const within = tds >= tdsLimit.min && tds <= tdsLimit.max;
        classification = within
            ? "tds-within-screening-range"
            : "tds-outside-screening-range";
        message = within
            ? "The TDS reading is within the configured preliminary screening range. This does not establish overall drinking-water safety."
            : "The TDS reading is outside the configured preliminary screening range. Further assessment is recommended.";
    }

    return {
        classification,
        results: {
            tds: {
                status: tds === null
                    ? "unavailable"
                    : tds >= tdsLimit.min && tds <= tdsLimit.max
                        ? "within-screening-range"
                        : "outside-screening-range",
                value: tds
            },
            turbidity: {
                status: turbidity === null ? "unavailable" : "measurement-available",
                value: turbidity,
                message: "Recorded sensor measurement; no fixed screening threshold is applied."
            }
        },
        message,
        warning: "This is a preliminary screening result, not proof that water is safe to drink. Appropriate chemical and microbiological laboratory testing is required."
    };
}

// ============================================
// CORRELATION
// ============================================

export function calculatePearsonCorrelation(valuesA = [], valuesB = []) {
    if (valuesA.length !== valuesB.length) {
        throw new Error("Both datasets must have the same length.");
    }

    const pairs = valuesA
        .map((value, index) => [
            toValidNumber(value),
            toValidNumber(valuesB[index])
        ])
        .filter(([a, b]) => a !== null && b !== null);

    if (pairs.length < 2) return null;

    const meanA = calculateMean(pairs.map((pair) => pair[0]));
    const meanB = calculateMean(pairs.map((pair) => pair[1]));

    let covariance = 0;
    let varianceA = 0;
    let varianceB = 0;

    pairs.forEach(([a, b]) => {
        covariance += (a - meanA) * (b - meanB);
        varianceA += Math.pow(a - meanA, 2);
        varianceB += Math.pow(b - meanB, 2);
    });

    const denominator = Math.sqrt(varianceA * varianceB);

    return denominator === 0
        ? null
        : covariance / denominator;
}
