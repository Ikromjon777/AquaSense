
/* =========================================================
   AQUASENSE — HEADER COMPONENT
   Shared top navigation for all AquaSense pages
   ========================================================= */

/* ---------------------------------------------------------
   1. PAGE CONFIGURATION
   --------------------------------------------------------- */

const headerPages = {
    "overview.html": {
        title: "Overview",
        description: "Monitor your water quality system"
    },

    "live-monitoring.html": {
        title: "Live Monitoring",
        description: "Real-time sensor measurements"
    },

    "analytics.html": {
        title: "Analytics",
        description: "Advanced water quality data analysis"
    },

    "history.html": {
        title: "Historical Data",
        description: "Explore previous water measurements"
    },

    "water-quality.html": {
        title: "Water Quality",
        description: "Water quality assessment and indicators"
    },
"reports.html": {
        title: "Reports",
        description: "Water monitoring reports and summaries"
    },

    "devices.html": {
        title: "Device Management",
        description: "Manage connected monitoring devices"
    },

    "settings.html": {
        title: "Settings",
        description: "Configure your AquaSense platform"
    }
};

/* ---------------------------------------------------------
   2. HEADER ICONS
   --------------------------------------------------------- */

const headerIcons = {

    menu: `
        <path d="M4 6h16M4 12h16M4 18h16"/>
    `,

    bell: `
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/>
        <path d="M10 21h4"/>
    `,

    calendar: `
        <rect x="3" y="5" width="18" height="16" rx="2"/>
        <path d="M16 3v4M8 3v4M3 11h18"/>
    `,

    clock: `
        <circle cx="12" cy="12" r="9"/>
        <path d="M12 7v5l3 2"/>
    `,

    chevron: `
        <path d="m7 10 5 5 5-5"/>
    `,

    close: `
        <path d="m18 6-12 12M6 6l12 12"/>
    `,

    check: `
        <path d="m5 12 4 4L19 6"/>
    `,

    info: `
        <circle cx="12" cy="12" r="10"/>
        <path d="M12 16v-4M12 8h.01"/>
    `,

    water: `
        <path d="M12 2.5S5 10 5 14a7 7 0 0 0 14 0c0-4-7-11.5-7-11.5Z"/>
        <path d="M9 15a3 3 0 0 0 3 3"/>
    `
};

/* ---------------------------------------------------------
   3. ICON GENERATOR
   --------------------------------------------------------- */

function createHeaderIcon(name, className = "") {

    const content = headerIcons[name] || "";

    return `
        <svg
            class="header-icon ${className}"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            ${content}
        </svg>
    `;
}

/* ---------------------------------------------------------
   4. CURRENT PAGE INFORMATION
   --------------------------------------------------------- */

function getHeaderPageInfo() {

    const filename = window.location.pathname
        .split("/")
        .pop();

    const page = filename || "overview.html";

    return headerPages[page] || {
        title: "AquaSense",
        description: "Intelligent Water Monitoring Platform"
    };
}

/* ---------------------------------------------------------
   5. DATE AND TIME FORMATTERS
   --------------------------------------------------------- */

function getFormattedDate() {

    const locale = localStorage.getItem("aquasense-language") === "uz" ? "uz-UZ" : "en-US";
    return new Intl.DateTimeFormat(locale, {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric"
    }).format(new Date());

}

function getFormattedTime() {

    const locale = localStorage.getItem("aquasense-language") === "uz" ? "uz-UZ" : "en-US";
    return new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
    }).format(new Date());

}

/* ---------------------------------------------------------
   6. HEADER HTML GENERATOR
   --------------------------------------------------------- */

function createHeaderHTML() {

    const pageInfo = getHeaderPageInfo();

    return `

        <div class="header-left">

            <button
                type="button"
                class="header-menu-button"
                id="sidebarToggle"
                data-sidebar-toggle
                aria-label="Open navigation menu"
                aria-expanded="false"
                aria-controls="appSidebar"
            >
                ${createHeaderIcon("menu")}
            </button>

            <div class="header-page-info">

                <div class="header-breadcrumb">
                    <span>AquaSense</span>
                    <span class="header-breadcrumb-separator">/</span>
                    <span class="header-breadcrumb-current">
                        ${pageInfo.title}
                    </span>
                </div>

                <div class="header-page-title">
                    ${pageInfo.title}
                </div>

            </div>

        </div>

        <div class="header-right">

            <button type="button" class="header-language-toggle" id="languageToggle" aria-label="Change language" title="Change language">EN <span>/</span> UZ</button>

            <div class="header-datetime">

                <div class="header-date">
                    ${createHeaderIcon("calendar")}

                    <span id="headerDate">
                        ${getFormattedDate()}
                    </span>
                </div>

                <div class="header-time">
                    ${createHeaderIcon("clock")}

                    <span id="headerTime">
                        ${getFormattedTime()}
                    </span>
                </div>

            </div>

            <div class="header-device-status">

                <span
                    class="header-device-dot"
                    id="headerDeviceDot"
                ></span>

                <span id="headerDeviceStatus">
                    Not connected
                </span>

            </div>

            <div class="header-notifications">

                <button
                    type="button"
                    class="header-notification-button"
                    id="notificationToggle"
                    aria-label="Open notifications"
                    aria-expanded="false"
                    aria-controls="notificationPanel"
                >
                    ${createHeaderIcon("bell")}

                    <span
                        class="header-notification-indicator"
                        id="notificationIndicator"
                        hidden
                    ></span>
                </button>

                <div
                    class="notification-panel"
                    id="notificationPanel"
                    hidden
                >

                    <div class="notification-panel-header">

                        <div>
                            <div class="notification-panel-title">
                                Notifications
                            </div>

                            <div class="notification-panel-subtitle">
                                System updates and alerts
                            </div>
                        </div>

                        <button
                            type="button"
                            class="notification-close-button"
                            id="notificationClose"
                            aria-label="Close notifications"
                        >
                            ${createHeaderIcon("close")}
                        </button>

                    </div>

                    <div
                        class="notification-list"
                        id="notificationList"
                    >

                        <div class="notification-empty">

                            <div class="notification-empty-icon">
                                ${createHeaderIcon("bell")}
                            </div>

                            <div class="notification-empty-title">
                                No notifications yet
                            </div>

                            <div class="notification-empty-description">
                                System alerts and water quality
                                notifications will appear here.
                            </div>

                        </div>

                    </div>

                    <div class="notification-panel-footer">
                        <span>
                            AquaSense Notification Center
                        </span>
                    </div>

                </div>

            </div>

        </div>

    `;

}

/* ---------------------------------------------------------
   7. HEADER INITIALIZATION
   --------------------------------------------------------- */

export function initHeader() {

    // Prevent duplicate initialization
    if (document.getElementById("appHeader")) {
        return;
    }

    // Find the main application content area
    const mainContent = document.querySelector(
        ".main-content"
    );

    if (!mainContent) {

        console.error(
            "AquaSense Header: .main-content element not found."
        );

        return;
    }

    // Create header
    const header = document.createElement("header");

    header.id = "appHeader";
    header.className = "header topbar";

    header.setAttribute(
        "aria-label",
        "Application top navigation"
    );

    header.innerHTML = createHeaderHTML();

    // Insert header at the beginning of main content
    mainContent.prepend(header);

    // Initialize header features
    initHeaderClock();
    initNotificationPanel();
    initHeaderEvents();

    console.info("AquaSense header initialized.");

}

/* ---------------------------------------------------------
   8. LIVE DATE AND TIME
   --------------------------------------------------------- */

function initHeaderClock() {

    const dateElement = document.getElementById(
        "headerDate"
    );

    const timeElement = document.getElementById(
        "headerTime"
    );

    if (!dateElement || !timeElement) {
        return;
    }

    function updateClock() {

        const now = new Date();

        dateElement.textContent =
            new Intl.DateTimeFormat("en-US", {
                weekday: "short",
                day: "2-digit",
                month: "short",
                year: "numeric"
            }).format(now);

        timeElement.textContent =
            new Intl.DateTimeFormat("en-US", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false
            }).format(now);

    }

    updateClock();

    // Update every second
    window.setInterval(updateClock, 1000);

}

/* ---------------------------------------------------------
   9. NOTIFICATION PANEL
   --------------------------------------------------------- */

function initNotificationPanel() {

    const toggle = document.getElementById(
        "notificationToggle"
    );

    const panel = document.getElementById(
        "notificationPanel"
    );

    const closeButton = document.getElementById(
        "notificationClose"
    );

    if (!toggle || !panel) {
        return;
    }

    function openPanel() {

        panel.hidden = false;

        toggle.setAttribute(
            "aria-expanded",
            "true"
        );

        toggle.setAttribute(
            "aria-label",
            "Close notifications"
        );

    }

    function closePanel() {

        panel.hidden = true;

        toggle.setAttribute(
            "aria-expanded",
            "false"
        );

        toggle.setAttribute(
            "aria-label",
            "Open notifications"
        );

    }

    toggle.addEventListener("click", event => {

        event.stopPropagation();

        if (panel.hidden) {
            openPanel();
        } else {
            closePanel();
        }

    });

    closeButton?.addEventListener("click", closePanel);

    // Close when clicking outside
    document.addEventListener("click", event => {

        if (
            !panel.hidden &&
            !panel.contains(event.target) &&
            !toggle.contains(event.target)
        ) {
            closePanel();
        }

    });

    // Close with Escape key
    document.addEventListener("keydown", event => {

        if (event.key === "Escape" && !panel.hidden) {

            closePanel();

            toggle.focus();

        }

    });

}

/* ---------------------------------------------------------
   10. HEADER EVENTS
   --------------------------------------------------------- */

function initHeaderEvents() {

    const header = document.getElementById("appHeader");

    if (!header) {
        return;
    }

    // Notification button visual feedback
    const notificationButton = header.querySelector(
        "#notificationToggle"
    );

    notificationButton?.addEventListener("mouseenter", () => {
        notificationButton.classList.add("is-hovered");
    });

    notificationButton?.addEventListener("mouseleave", () => {
        notificationButton.classList.remove("is-hovered");
    });

}

/* ---------------------------------------------------------
   11. UPDATE DEVICE CONNECTION STATUS
   --------------------------------------------------------- */

/*
    This function can be called from another JavaScript file.

    Examples:
    setHeaderDeviceStatus("online");
    setHeaderDeviceStatus("offline");
    setHeaderDeviceStatus("connecting");
*/

export function setHeaderDeviceStatus(status) {

    const statusElement = document.getElementById(
        "headerDeviceStatus"
    );

    const dotElement = document.getElementById(
        "headerDeviceDot"
    );

    if (!statusElement || !dotElement) {
        return;
    }

    const states = {

        online: {
            text: "Device online",
            className: "online"
        },

        offline: {
            text: "Device offline",
            className: "offline"
        },

        connecting: {
            text: "Connecting...",
            className: "connecting"
        },

        unknown: {
            text: "Not connected",
            className: "unknown"
        }

    };

    const currentState = states[status] || states.unknown;

    statusElement.textContent = currentState.text;

    dotElement.className =
        `header-device-dot ${currentState.className}`;

}

/* ---------------------------------------------------------
   12. ADD NOTIFICATION
   --------------------------------------------------------- */

/*
    Example usage:

    addHeaderNotification({
        title: "Device disconnected",
        message: "ESP32 connection was interrupted.",
        type: "warning",
        time: "10:30"
    });
*/

export function addHeaderNotification(notification) {

    const list = document.getElementById(
        "notificationList"
    );

    const indicator = document.getElementById(
        "notificationIndicator"
    );

    if (!list) {
        return;
    }

    // Remove empty state when first notification arrives
    const emptyState = list.querySelector(
        ".notification-empty"
    );

    emptyState?.remove();

    const notificationItem = document.createElement("div");

    notificationItem.className =
        `notification-item ${notification.type || "info"}`;

    const icon = document.createElement("div");

    icon.className = "notification-item-icon";

    icon.textContent =
        notification.type === "warning" ? "!" :
        notification.type === "danger" ? "!" :
        "i";

    const content = document.createElement("div");

    content.className = "notification-item-content";

    const title = document.createElement("div");

    title.className = "notification-item-title";

    title.textContent = notification.title || "System notification";

    const message = document.createElement("div");

    message.className = "notification-item-message";

    message.textContent = notification.message || "";

    const time = document.createElement("div");

    time.className = "notification-item-time";

    time.textContent = notification.time || "Just now";

    content.append(title, message, time);

    notificationItem.append(icon, content);

    list.prepend(notificationItem);

    // Show unread notification indicator
    if (indicator) {
        indicator.hidden = false;
    }

}

/* ---------------------------------------------------------
   13. CLEAR NOTIFICATIONS
   --------------------------------------------------------- */

export function clearHeaderNotifications() {

    const list = document.getElementById(
        "notificationList"
    );

    const indicator = document.getElementById(
        "notificationIndicator"
    );

    if (!list) {
        return;
    }

    list.innerHTML = `

        <div class="notification-empty">

            <div class="notification-empty-icon">
                ${createHeaderIcon("bell")}
            </div>

            <div class="notification-empty-title">
                No notifications yet
            </div>

            <div class="notification-empty-description">
                System alerts and water quality
                notifications will appear here.
            </div>

        </div>

    `;

    if (indicator) {
        indicator.hidden = true;
    }

}

/* ---------------------------------------------------------
   14. AUTOMATIC INITIALIZATION
   --------------------------------------------------------- */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initHeader,
        { once: true }
    );

} else {

    initHeader();

}

/* =========================================================
   END OF AQUASENSE HEADER COMPONENT
   ========================================================= */
