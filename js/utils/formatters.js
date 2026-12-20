
// ============================================
// AQUASENSE - FORMATTERS
// js/utils/formatters.js
// ============================================

export const SENSOR_UNITS = {
    temperature: "°C",
    tds: "ppm",
    ec: "µS/cm",
    turbidity: "value"
};

export const SENSOR_LABELS = {
    temperature: "Temperature",
    tds: "Total Dissolved Solids",
    ec: "Electrical Conductivity",
    turbidity: "Turbidity"
};

// ============================================
// NUMBER FORMATTERS
// ============================================

export function formatNumber(value, decimals = 2) {
    if (
        value === null ||
        value === undefined ||
        value === "" ||
        !Number.isFinite(Number(value))
    ) {
        return "—";
    }

    return new Intl.NumberFormat("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    }).format(Number(value));
}

export function formatInteger(value) {
    if (
        value === null ||
        value === undefined ||
        value === "" ||
        !Number.isFinite(Number(value))
    ) {
        return "—";
    }

    return new Intl.NumberFormat("en-US", {
        maximumFractionDigits: 0
    }).format(Number(value));
}

export function formatPercentage(value, decimals = 1) {
    if (
        value === null ||
        value === undefined ||
        !Number.isFinite(Number(value))
    ) {
        return "—";
    }

    return `${formatNumber(value, decimals)}%`;
}

// ============================================
// SENSOR VALUE FORMATTERS
// ============================================

export function formatSensorValue(sensor, value, decimals = null) {
    const unit = SENSOR_UNITS[sensor];

    if (!unit) {
        return "—";
    }

    if (
        value === null ||
        value === undefined ||
        value === "" ||
        !Number.isFinite(Number(value))
    ) {
        return "—";
    }

    const precision = decimals ?? (
        sensor === "temperature" ? 1 :
        sensor === "turbidity" ? 2 : 0
    );

    return `${formatNumber(value, precision)} ${unit}`;
}

export function formatSensorName(sensor) {
    return SENSOR_LABELS[sensor] || "Unknown Sensor";
}

export function formatSensorUnit(sensor) {
    return SENSOR_UNITS[sensor] || "";
}

// ============================================
// DATE AND TIME FORMATTERS
// ============================================

export function formatDate(date, options = {}) {
    const parsedDate = date instanceof Date
        ? date
        : new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        ...options
    }).format(parsedDate);
}

export function formatTime(date, options = {}) {
    const parsedDate = date instanceof Date
        ? date
        : new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        ...options
    }).format(parsedDate);
}

export function formatDateTime(date) {
    const parsedDate = date instanceof Date
        ? date
        : new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "—";
    }

    return `${formatDate(parsedDate)} ${formatTime(parsedDate)}`;
}

export function formatRelativeTime(date) {
    const parsedDate = date instanceof Date
        ? date
        : new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "—";
    }

    const difference = Date.now() - parsedDate.getTime();
    const seconds = Math.floor(difference / 1000);

    if (seconds < 0) {
        return "In the future";
    }

    if (seconds < 10) return "Just now";
    if (seconds < 60) return `${seconds} seconds ago`;

    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} minutes ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hours ago`;

    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} days ago`;

    return formatDate(parsedDate);
}

export function formatTimestamp(timestamp) {
    if (
        timestamp === null ||
        timestamp === undefined ||
        !Number.isFinite(Number(timestamp))
    ) {
        return "—";
    }

    return formatDateTime(Number(timestamp));
}

// ============================================
// DURATION FORMATTER
// ============================================

export function formatDuration(milliseconds) {
    if (
        !Number.isFinite(Number(milliseconds)) ||
        Number(milliseconds) < 0
    ) {
        return "—";
    }

    const totalSeconds = Math.floor(Number(milliseconds) / 1000);

    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (days > 0) {
        return `${days}d ${hours}h ${minutes}m`;
    }

    if (hours > 0) {
        return `${hours}h ${minutes}m`;
    }

    if (minutes > 0) {
        return `${minutes}m ${seconds}s`;
    }

    return `${seconds}s`;
}

// ============================================
// FILE SIZE FORMATTER
// ============================================

export function formatFileSize(bytes) {
    if (
        !Number.isFinite(Number(bytes)) ||
        Number(bytes) < 0
    ) {
        return "—";
    }

    const units = ["B", "KB", "MB", "GB", "TB"];
    let size = Number(bytes);
    let index = 0;

    while (size >= 1024 && index < units.length - 1) {
        size /= 1024;
        index++;
    }

    return `${formatNumber(size, index === 0 ? 0 : 2)} ${units[index]}`;
}

// ============================================
// STATUS FORMATTERS
// ============================================

export function formatDeviceStatus(status) {
    const normalized = String(status || "").toLowerCase();

    const statuses = {
        online: "Online",
        offline: "Offline",
        connecting: "Connecting",
        disconnected: "Disconnected",
        error: "Error",
        unknown: "Unknown"
    };

    return statuses[normalized] || "Unknown";
}

export function getDeviceStatusClass(status) {
    const normalized = String(status || "").toLowerCase();

    const classes = {
        online: "status-online",
        offline: "status-offline",
        connecting: "status-connecting",
        disconnected: "status-offline",
        error: "status-error",
        unknown: "status-unknown"
    };

    return classes[normalized] || "status-unknown";
}

// ============================================
// TREND FORMATTERS
// ============================================

export function formatTrend(direction) {
    const trends = {
        increasing: "Increasing",
        decreasing: "Decreasing",
        stable: "Stable",
        "insufficient-data": "Insufficient data"
    };

    return trends[direction] || "Unknown";
}

export function getTrendClass(direction) {
    const classes = {
        increasing: "trend-up",
        decreasing: "trend-down",
        stable: "trend-stable",
        "insufficient-data": "trend-neutral"
    };

    return classes[direction] || "trend-neutral";
}

// ============================================
// CSV FIELD FORMATTER
// ============================================

export function formatCSVField(value) {
    const text = value === null || value === undefined
        ? ""
        : String(value);

    return `"${text.replace(/"/g, '""')}"`;
}

// ============================================
// TEXT FORMATTERS
// ============================================

export function capitalizeFirst(value) {
    const text = String(value ?? "").trim();

    if (!text) return "";

    return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatTitle(value) {
    return String(value ?? "")
        .replace(/[_-]+/g, " ")
        .trim()
        .split(/\s+/)
        .map(capitalizeFirst)
        .join(" ");
}

export function truncateText(value, maxLength = 50) {
    const text = String(value ?? "");

    if (text.length <= maxLength) {
        return text;
    }

    return `${text.slice(0, Math.max(0, maxLength - 3))}...`;
}
