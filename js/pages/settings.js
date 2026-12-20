
 // ============================================
// AQUASENSE - SETTINGS PAGE
// js/pages/settings.js
// ============================================

import {
    getLatestSensorData,
    getDevices,
    updateDevice
} from "../firebase/database.js";

import {
    formatDateTime
} from "../utils/formatters.js";

let settingsInitialized = false;
let currentSettings = {};
let originalSettings = {};

const DEFAULT_SETTINGS = {
    deviceId: "ESP32_001",
    deviceName: "AquaSense ESP32",
    updateInterval: 10,
    temperatureUnit: "C",
    tdsWarning: 1000,
    notificationsEnabled: true,
    soundEnabled: false,
    autoRefresh: true,
    chartAnimation: true,
    theme: "light"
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

function getInputValue(id, fallback = "") {
    const element = getElement(id);

    return element ? element.value : fallback;
}

function getCheckboxValue(id, fallback = false) {
    const element = getElement(id);

    return element ? element.checked : fallback;
}

// ============================================
// LOAD SETTINGS
// ============================================

function loadLocalSettings() {
    try {
        const saved = localStorage.getItem("aquasense_settings");

        if (!saved) {
            currentSettings = { ...DEFAULT_SETTINGS };
            return;
        }

        const parsed = JSON.parse(saved);

        currentSettings = {
            ...DEFAULT_SETTINGS,
            ...parsed
        };
    } catch (error) {
        console.error("Unable to load local settings:", error);
        currentSettings = { ...DEFAULT_SETTINGS };
    }
}

async function loadDeviceSettings() {
    try {
        const devices = await getDevices();

        const deviceId = currentSettings.deviceId;
        const device = devices?.[deviceId];

        if (device) {
            currentSettings.deviceName =
                device.name || currentSettings.deviceName;

            currentSettings.deviceId =
                device.id || deviceId;
        }
    } catch (error) {
        console.error("Unable to load device settings:", error);
    }
}

async function loadSettings() {
    setText("settingsStatus", "Loading settings...");

    loadLocalSettings();
    await loadDeviceSettings();

    originalSettings = { ...currentSettings };

    renderSettings();

    setText("settingsStatus", "Settings loaded.");
}

// ============================================
// RENDER SETTINGS
// ============================================

function renderSettings() {
    const values = {
        settingsDeviceId: currentSettings.deviceId,
        settingsDeviceName: currentSettings.deviceName,
        settingsUpdateInterval: currentSettings.updateInterval,
        settingsTemperatureUnit: currentSettings.temperatureUnit,
        settingsTDSWarning: currentSettings.tdsWarning,
        settingsTheme: currentSettings.theme
    };

    Object.entries(values).forEach(([id, value]) => {
        const element = getElement(id);

        if (element && value !== undefined) {
            element.value = value;
        }
    });

    const checkboxes = {
        settingsNotifications: currentSettings.notificationsEnabled,
        settingsSound: currentSettings.soundEnabled,
        settingsAutoRefresh: currentSettings.autoRefresh,
        settingsChartAnimation: currentSettings.chartAnimation
    };

    Object.entries(checkboxes).forEach(([id, checked]) => {
        const element = getElement(id);

        if (element) {
            element.checked = Boolean(checked);
        }
    });

    updateThemePreview(currentSettings.theme);
}

// ============================================
// COLLECT SETTINGS
// ============================================

function collectSettings() {
    return {
        deviceId: getInputValue(
            "settingsDeviceId",
            currentSettings.deviceId
        ).trim(),

        deviceName: getInputValue(
            "settingsDeviceName",
            currentSettings.deviceName
        ).trim(),

        updateInterval: Number(
            getInputValue(
                "settingsUpdateInterval",
                currentSettings.updateInterval
            )
        ),

        temperatureUnit: getInputValue(
            "settingsTemperatureUnit",
            currentSettings.temperatureUnit
        ),

        tdsWarning: Number(
            getInputValue(
                "settingsTDSWarning",
                currentSettings.tdsWarning
            )
        ),

        notificationsEnabled: getCheckboxValue(
            "settingsNotifications",
            currentSettings.notificationsEnabled
        ),

        soundEnabled: getCheckboxValue(
            "settingsSound",
            currentSettings.soundEnabled
        ),

        autoRefresh: getCheckboxValue(
            "settingsAutoRefresh",
            currentSettings.autoRefresh
        ),

        chartAnimation: getCheckboxValue(
            "settingsChartAnimation",
            currentSettings.chartAnimation
        ),

        theme: getInputValue(
            "settingsTheme",
            currentSettings.theme
        )
    };
}

// ============================================
// VALIDATE SETTINGS
// ============================================

function validateSettings(settings) {
    if (!settings.deviceId) {
        return "Device ID is required.";
    }

    if (!settings.deviceName) {
        return "Device name is required.";
    }

    if (
        !Number.isFinite(settings.updateInterval) ||
        settings.updateInterval < 1 ||
        settings.updateInterval > 3600
    ) {
        return "Update interval must be between 1 and 3600 seconds.";
    }

    if (
        !Number.isFinite(settings.tdsWarning) ||
        settings.tdsWarning < 0
    ) {
        return "TDS warning threshold must be zero or greater.";
    }

    if (!["C", "F"].includes(settings.temperatureUnit)) {
        return "Invalid temperature unit.";
    }

    if (!["light", "dark", "system"].includes(settings.theme)) {
        return "Invalid theme selection.";
    }

    return null;
}

// ============================================
// SAVE SETTINGS
// ============================================

async function saveSettings(event) {
    event?.preventDefault();

    const settings = collectSettings();
    const validationError = validateSettings(settings);

    if (validationError) {
        setText("settingsStatus", validationError);
        return;
    }

    const button = getElement("saveSettings");

    if (button) {
        button.disabled = true;
    }

    setText("settingsStatus", "Saving settings...");

    try {
        localStorage.setItem(
            "aquasense_settings",
            JSON.stringify(settings)
        );

        // Update device name only.
        // Display preferences and thresholds remain local to this browser.
        await updateDevice(settings.deviceId, {
            name: settings.deviceName,
            updatedAt: Date.now()
        });

        currentSettings = { ...settings };
        originalSettings = { ...settings };

        applySettings(settings);

        setText("settingsStatus", "Settings saved successfully.");
    } catch (error) {
        console.error("Settings save error:", error);

        setText(
            "settingsStatus",
            "Unable to save device settings. Please check your connection."
        );
    } finally {
        if (button) {
            button.disabled = false;
        }
    }
}

// ============================================
// APPLY SETTINGS
// ============================================

function applySettings(settings) {
    applyTheme(settings.theme);

    document.documentElement.dataset.temperatureUnit =
        settings.temperatureUnit;

    document.documentElement.dataset.autoRefresh =
        String(settings.autoRefresh);

    document.documentElement.dataset.chartAnimation =
        String(settings.chartAnimation);

    window.dispatchEvent(
        new CustomEvent("aquasense:settings-updated", {
            detail: { ...settings }
        })
    );
}

// ============================================
// THEME
// ============================================

function applyTheme(theme) {
    const root = document.documentElement;

    if (theme === "system") {
        root.removeAttribute("data-theme");
        root.dataset.themeMode = "system";
        return;
    }

    root.dataset.theme = theme;
    root.dataset.themeMode = theme;
}

function updateThemePreview(theme) {
    const preview = getElement("settingsThemePreview");

    if (!preview) return;

    preview.dataset.themePreview = theme;

    const label = preview.querySelector("[data-theme-label]");

    if (label) {
        const labels = {
            light: "Light theme",
            dark: "Dark theme",
            system: "System default"
        };

        label.textContent = labels[theme] || "Theme preview";
    }
}

// ============================================
// RESET SETTINGS
// ============================================

function resetSettings() {
    currentSettings = { ...DEFAULT_SETTINGS };

    renderSettings();

    setText(
        "settingsStatus",
        "Default settings loaded. Click Save to apply them."
    );
}

// ============================================
// CANCEL CHANGES
// ============================================

function cancelChanges() {
    currentSettings = { ...originalSettings };

    renderSettings();

    setText("settingsStatus", "Changes discarded.");
}

// ============================================
// THEME EVENTS
// ============================================

function initializeThemeEvents() {
    getElement("settingsTheme")?.addEventListener("change", (event) => {
        updateThemePreview(event.target.value);
    });
}

// ============================================
// EXPORT SETTINGS
// ============================================

function exportSettings() {
    const settings = collectSettings();

    const blob = new Blob(
        [JSON.stringify(settings, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "aquasense-settings.json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
}

// ============================================
// IMPORT SETTINGS
// ============================================

async function importSettings(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    try {
        const content = await file.text();
        const imported = JSON.parse(content);

        const settings = {
            ...DEFAULT_SETTINGS,
            ...imported
        };

        const error = validateSettings(settings);

        if (error) {
            throw new Error(error);
        }

        currentSettings = settings;

        renderSettings();

        setText(
            "settingsStatus",
            "Settings imported. Click Save to apply them."
        );
    } catch (error) {
        console.error("Settings import error:", error);

        setText(
            "settingsStatus",
            error.message || "Invalid settings file."
        );
    } finally {
        event.target.value = "";
    }
}

// ============================================
// REFRESH DEVICE INFORMATION
// ============================================

async function refreshDeviceInformation() {
    try {
        const data = await getLatestSensorData();

        if (!data) {
            setText("settingsDeviceConnection", "No sensor data available");
            setText("settingsDeviceLastUpdate", "—");
            return;
        }

        const timestamp = Number(data.timestamp || data.updatedAt);

        const online = Number.isFinite(timestamp) &&
            Date.now() - timestamp <= 60000;

        setText(
            "settingsDeviceConnection",
            online ? "Online" : "Offline"
        );

        setText(
            "settingsDeviceLastUpdate",
            Number.isFinite(timestamp)
                ? formatDateTime(timestamp)
                : "Unknown"
        );
    } catch (error) {
        console.error("Device information error:", error);

        setText("settingsDeviceConnection", "Connection unavailable");
        setText("settingsDeviceLastUpdate", "—");
    }
}

// ============================================
// EVENT LISTENERS
// ============================================

function initializeEvents() {
    getElement("settingsForm")?.addEventListener(
        "submit",
        saveSettings
    );

    getElement("saveSettings")?.addEventListener(
        "click",
        saveSettings
    );

    getElement("resetSettings")?.addEventListener(
        "click",
        resetSettings
    );

    getElement("cancelSettings")?.addEventListener(
        "click",
        cancelChanges
    );

    getElement("exportSettings")?.addEventListener(
        "click",
        exportSettings
    );

    getElement("importSettingsFile")?.addEventListener(
        "change",
        importSettings
    );

    getElement("refreshDeviceInformation")?.addEventListener(
        "click",
        refreshDeviceInformation
    );

    initializeThemeEvents();
}

// ============================================
// INITIALIZATION
// ============================================

export async function initSettingsPage() {
    if (settingsInitialized) return;

    settingsInitialized = true;

    initializeEvents();

    await loadSettings();
    await refreshDeviceInformation();

    applySettings(currentSettings);

    console.info("AquaSense: Settings page initialized.");
}

// ============================================
// CLEANUP
// ============================================

export function destroySettingsPage() {
    settingsInitialized = false;
}

// ============================================
// AUTOMATIC STARTUP
// ============================================

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initSettingsPage,
        { once: true }
    );
} else {
    initSettingsPage();
}

window.addEventListener("beforeunload", destroySettingsPage);
