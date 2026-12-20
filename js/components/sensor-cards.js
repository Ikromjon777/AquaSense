
/**
 * AQUASENSE
 * Sensor Cards Component
 * js/components/sensor-cards.js
 *
 * Displays live water-quality sensor readings.
 * Firebase integration is handled by sensor-service.js.
 *
 */

// ============================================
// SENSOR CONFIGURATION
// ============================================

const SENSOR_CONFIG = {
    temperature: {
        title: "Water Temperature",
        shortTitle: "Temperature",
        unit: "°C",
        description: "Current water temperature",
        icon: "thermometer",
        color: "temperature",
        decimals: 1,
        min: 0,
        max: 50
    },

    tds: {
        title: "Total Dissolved Solids",
        shortTitle: "TDS Level",
        unit: "ppm",
        description: "Dissolved solids concentration",
        icon: "droplets",
        color: "tds",
        decimals: 0,
        min: 0,
        max: 2000
    },

    ec: {
        title: "Electrical Conductivity",
        shortTitle: "EC Level",
        unit: "µS/cm",
        description: "EC value received from ESP32 device",
        icon: "activity",
        color: "ec",
        decimals: 0,
        min: 0,
        max: 5000
    },

    turbidity: {
        title: "Turbidity Sensor",
        shortTitle: "Turbidity",
        unit: "value",
        description: "Turbidity sensor measurement",
        icon: "waves",
        color: "turbidity",
        decimals: 0,
        min: 0,
        max: 4095
    }
};

// ============================================
// SENSOR ICONS
// ============================================

const SENSOR_ICONS = {
    thermometer: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14 14.76V5a2 2 0 0 0-4 0v9.76a4 4 0 1 0 4 0Z"/>
            <path d="M12 11v6"/>
        </svg>
    `,

    droplets: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2.5S5 10 5 14.5a7 7 0 0 0 14 0C19 10 12 2.5 12 2.5Z"/>
            <path d="M9 15.5a3 3 0 0 0 3 3"/>
        </svg>
    `,

    activity: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 12h4l3-8 5 16 3-8h5"/>
        </svg>
    `,

    waves: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 8c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/>
            <path d="M2 13c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/>
            <path d="M2 18c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/>
        </svg>
    `
};

// ============================================
// SENSOR STATE
// ============================================

const sensorState = {
    temperature: null,
    tds: null,
    ec: null,
    turbidity: null
};

let cardsContainer = null;

let globalOnlineStatus = false;
let globalTimestamp = null;

// ============================================
// HELPERS
// ============================================

function isValidValue(value) {
    return (
        value !== null &&
        value !== undefined &&
        value !== "" &&
        Number.isFinite(Number(value))
    );
}

function formatSensorValue(value, decimals = 0) {
    if (!isValidValue(value)) {
        return "—";
    }

    return Number(value).toFixed(decimals);
}

function formatSensorTime(timestamp) {
    if (!isValidValue(timestamp)) {
        return "Waiting for data";
    }

    let time = Number(timestamp);

    // Convert seconds to milliseconds.
    if (time < 1000000000000) {
        time *= 1000;
    }

    const date = new Date(time);

    if (Number.isNaN(date.getTime())) {
        return "Waiting for data";
    }

    return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });
}

// ============================================
// NORMALIZE READING
// Supports both:
// { value: 18, online: true }
// and:
// 18
// ============================================

function normalizeReading(reading, sensorKey) {
    if (reading === null || reading === undefined) {
        return null;
    }

    let value;
    let online = globalOnlineStatus;
    let timestamp = globalTimestamp;
    let estimated = false;

    if (typeof reading === "object") {
        value = reading.value;

        if (reading.online !== undefined) {
            online = reading.online === true;
        }

        if (reading.timestamp !== undefined) {
            timestamp = reading.timestamp;
        }

        estimated = reading.estimated === true;

    } else {
        value = reading;
    }

    if (!isValidValue(value)) {
        return null;
    }

    return {
        value: Number(value),
        online,
        timestamp,
        estimated
    };
}

// ============================================
// CREATE SENSOR CARD
// ============================================

function createSensorCard(sensorKey) {
    const config = SENSOR_CONFIG[sensorKey];

    if (!config) return "";

    return `
        <article
            class="sensor-card sensor-card--${config.color}"
            data-sensor-card="${sensorKey}"
        >
            <div class="sensor-card-top">

                <div class="sensor-card-icon">
                    ${SENSOR_ICONS[config.icon]}
                </div>

                <span
                    class="sensor-card-status is-waiting"
                    data-sensor-status="${sensorKey}"
                >
                    <span class="status-dot"></span>
                    Waiting
                </span>

            </div>

            <div class="sensor-card-info">

                <p class="sensor-card-label">
                    ${config.shortTitle}
                </p>

                <h3
                    class="sensor-card-value"
                    data-sensor-value="${sensorKey}"
                >
                    —
                    <span class="sensor-card-unit">
                        ${config.unit}
                    </span>
                </h3>

                <p
                    class="sensor-card-description"
                    data-sensor-description="${sensorKey}"
                >
                    ${config.description}
                </p>

            </div>

            <div class="sensor-card-bottom">

                <span class="sensor-card-range">
                    Display range: ${config.min}–${config.max}
                    ${config.unit}
                </span>

                <span
                    class="sensor-card-time"
                    data-sensor-time="${sensorKey}"
                >
                    Waiting for data
                </span>

            </div>
        </article>
    `;
}

// ============================================
// RENDER ALL SENSOR CARDS
// ============================================

export function renderSensorCards(
    container = "#sensorCardsContainer"
) {
    cardsContainer = typeof container === "string"
        ? document.querySelector(container)
        : container;

    if (!cardsContainer) {
        console.warn(
            "AquaSense: Sensor cards container not found:",
            container
        );

        return false;
    }

    cardsContainer.innerHTML = Object.keys(SENSOR_CONFIG)
        .map(createSensorCard)
        .join("");

    Object.keys(SENSOR_CONFIG).forEach(key => {
        updateSensorCard(key, sensorState[key]);
    });

    return true;
}

// ============================================
// UPDATE ONE SENSOR CARD
// ============================================

export function updateSensorCard(sensorKey, reading) {
    if (!SENSOR_CONFIG[sensorKey]) {
        console.warn(
            `AquaSense: Unknown sensor "${sensorKey}".`
        );

        return;
    }

    const normalized = normalizeReading(
        reading,
        sensorKey
    );

    sensorState[sensorKey] = normalized;

    if (!cardsContainer) return;

    const config = SENSOR_CONFIG[sensorKey];

    const valueElement = cardsContainer.querySelector(
        `[data-sensor-value="${sensorKey}"]`
    );

    const statusElement = cardsContainer.querySelector(
        `[data-sensor-status="${sensorKey}"]`
    );

    const timeElement = cardsContainer.querySelector(
        `[data-sensor-time="${sensorKey}"]`
    );

    const descriptionElement = cardsContainer.querySelector(
        `[data-sensor-description="${sensorKey}"]`
    );

    if (!valueElement || !statusElement || !timeElement) {
        return;
    }

    // No valid reading.
    if (!normalized) {
        valueElement.textContent = "—";

        const unit = document.createElement("span");
        unit.className = "sensor-card-unit";
        unit.textContent = config.unit;

        valueElement.appendChild(unit);

        statusElement.className =
            "sensor-card-status is-waiting";

        statusElement.innerHTML = `
            <span class="status-dot"></span>
            Waiting
        `;

        timeElement.textContent = "Waiting for data";

        return;
    }

    // Display numerical value.
    valueElement.textContent = formatSensorValue(
        normalized.value,
        config.decimals
    );

    const unitElement = document.createElement("span");
    unitElement.className = "sensor-card-unit";
    unitElement.textContent = config.unit;

    valueElement.appendChild(unitElement);

    // Online / offline status.
    const isOnline = normalized.online;

    statusElement.className = isOnline
        ? "sensor-card-status is-online"
        : "sensor-card-status is-offline";

    statusElement.innerHTML = `
        <span class="status-dot"></span>
        ${isOnline ? "Live" : "Offline"}
    `;

    timeElement.textContent = formatSensorTime(
        normalized.timestamp
    );

    // Show estimated EC clearly.
    if (sensorKey === "ec" && descriptionElement) {
        descriptionElement.textContent = normalized.estimated
            ? "EC reported by ESP32 device"
            : config.description;
    }
}

// ============================================
// UPDATE ALL SENSOR CARDS
// Accepts scalar values or reading objects.
// ============================================

export function updateAllSensorCards(readings = {}) {
    if (!readings || typeof readings !== "object") {
        return;
    }

    if (readings.online !== undefined) {
        globalOnlineStatus = readings.online === true;
    }

    if (readings.timestamp !== undefined) {
        globalTimestamp = readings.timestamp;
    }

    const mapping = {
        temperature: readings.temperature,
        tds: readings.tds,
        ec: readings.ec,

        turbidity:
            readings.turbidityRaw !== undefined &&
            readings.turbidityRaw !== null
                ? readings.turbidityRaw
                : readings.turbidity
    };

    Object.keys(SENSOR_CONFIG).forEach(key => {
        if (
            Object.prototype.hasOwnProperty.call(mapping, key)
        ) {
            const value = mapping[key];

            if (value === undefined) {
                return;
            }

            let reading = value;

            if (
                key === "ec" &&
                readings.ecEstimated === true
            ) {
                reading = {
                    value,
                    estimated: true,
                    online: globalOnlineStatus,
                    timestamp: globalTimestamp
                };
            }

            updateSensorCard(key, reading);
        }
    });
}

// ============================================
// GET SENSOR STATE
// ============================================

export function getSensorCardState() {
    return { ...sensorState };
}

// ============================================
// CLEAR SENSOR CARDS
// ============================================

export function clearSensorCards() {
    globalOnlineStatus = false;
    globalTimestamp = null;

    Object.keys(SENSOR_CONFIG).forEach(key => {
        updateSensorCard(key, null);
    });
}

// ============================================
// INITIALIZE SENSOR CARDS
// ============================================

export function initSensorCards(
    container = "#sensorCardsContainer"
) {
    return renderSensorCards(container);
}

// ============================================
// EXPORT CONFIGURATION
// ============================================

export { SENSOR_CONFIG };
