
/* =========================================================
   AQUASENSE — SIDEBAR COMPONENT
   Shared navigation for all AquaSense pages
   ========================================================= */

/* ---------------------------------------------------------
   1. NAVIGATION CONFIGURATION
   --------------------------------------------------------- */

const navigationGroups = [
    {
        title: "MAIN MENU",
        items: [
            {
                label: "Overview",
                href: "overview.html",
                icon: "overview",
                page: "overview.html"
            },
            {
                label: "Live Monitoring",
                href: "live-monitoring.html",
                icon: "monitor",
                page: "live-monitoring.html"
            },
            {
                label: "Analytics",
                href: "analytics.html",
                icon: "analytics",
                page: "analytics.html"
            },
            {
                label: "Historical Data",
                href: "history.html",
                icon: "history",
                page: "history.html"
            }
        ]
    },
    {
        title: "ANALYSIS",
        items: [
            {
                label: "Water Quality",
                href: "water-quality.html",
                icon: "water",
                page: "water-quality.html"
            },
            {
                label: "Reports",
                href: "reports.html",
                icon: "reports",
                page: "reports.html"
            }
        ]
    },
    {
        title: "SYSTEM",
        items: [
            {
                label: "Devices",
                href: "devices.html",
                icon: "devices",
                page: "devices.html"
            },
            {
                label: "Settings",
                href: "settings.html",
                icon: "settings",
                page: "settings.html"
            }
        ]
    }
];

/* ---------------------------------------------------------
   2. SVG ICON LIBRARY
   No external icon library required
   --------------------------------------------------------- */

const sidebarIcons = {
    overview: `
        <rect x="3" y="3" width="7" height="7" rx="1.5"/>
        <rect x="14" y="3" width="7" height="7" rx="1.5"/>
        <rect x="3" y="14" width="7" height="7" rx="1.5"/>
        <rect x="14" y="14" width="7" height="7" rx="1.5"/>
    `,

    monitor: `
        <rect x="3" y="4" width="18" height="14" rx="2"/>
        <path d="M8 22h8"/>
        <path d="M12 18v4"/>
        <path d="m7 11 3 3 3-5 3 3 2-2"/>
    `,

    analytics: `
        <path d="M3 3v18h18"/>
        <path d="m7 14 4-4 4 3 6-7"/>
        <path d="M17 6h4v4"/>
    `,

    history: `
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8"/>
        <path d="M3 3v5h5"/>
        <path d="M12 7v5l3 2"/>
    `,

    water: `
        <path d="M12 2.5S5 10 5 14a7 7 0 0 0 14 0c0-4-7-11.5-7-11.5Z"/>
        <path d="M9 15a3 3 0 0 0 3 3"/>
    `,

    ai: `
        <rect x="4" y="4" width="16" height="16" rx="4"/>
        <path d="M9 9h.01M15 9h.01"/>
        <path d="M9 14c1.5 2 4.5 2 6 0"/>
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>
    `,

    reports: `
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/>
        <path d="M14 2v6h6"/>
        <path d="M8 13h8M8 17h8M8 9h2"/>
    `,

    devices: `
        <rect x="5" y="2" width="14" height="20" rx="2"/>
        <path d="M9 6h6M9 18h6"/>
        <path d="M10 10h4"/>
    `,

    settings: `
        <circle cx="12" cy="12" r="3"/>
        <path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 0 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 0 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 0 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z"/>
    `,

    chevron: `
        <path d="m9 18 6-6-6-6"/>
    `,

    collapse: `
        <path d="m15 18-6-6 6-6"/>
        <path d="M20 4v16"/>
    `,

    menu: `
        <path d="M4 6h16M4 12h16M4 18h16"/>
    `,

    close: `
        <path d="m18 6-12 12M6 6l12 12"/>
    `,

    external: `
        <path d="M15 3h6v6"/>
        <path d="M10 14 21 3"/>
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
    `
};

/* ---------------------------------------------------------
   3. ICON GENERATOR
   --------------------------------------------------------- */

function createIcon(name, className = "") {
    const iconContent = sidebarIcons[name] || "";

    return `
        <svg
            class="sidebar-icon ${className}"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            ${iconContent}
        </svg>
    `;
}

/* ---------------------------------------------------------
   4. CURRENT PAGE DETECTION
   --------------------------------------------------------- */

function getCurrentPage() {
    const pathname = window.location.pathname;
    const filename = pathname.split("/").pop();

    if (!filename || filename === "index.html") {
        return "overview.html";
    }

    return filename;
}

/* ---------------------------------------------------------
   5. NAVIGATION HTML GENERATOR
   --------------------------------------------------------- */

function createNavigation() {
    const currentPage = getCurrentPage();

    return navigationGroups.map(group => {
        const links = group.items.map(item => {
            const isActive = currentPage === item.page;

            return `
                <a
                    href="./${item.href}"
                    class="sidebar-link ${isActive ? "active" : ""}"
                    ${isActive ? 'aria-current="page"' : ""}
                    data-page="${item.page}"
                    title="${item.label}"
                >
                    <span class="sidebar-link-icon">
                        ${createIcon(item.icon)}
                    </span>

                    <span class="sidebar-link-text">
                        ${item.label}
                    </span>

                    ${isActive
                        ? '<span class="sidebar-active-indicator"></span>'
                        : ""
                    }
                </a>
            `;
        }).join("");

        return `
            <div class="sidebar-section">
                <div class="sidebar-section-title">
                    ${group.title}
                </div>

                <nav class="sidebar-navigation" aria-label="${group.title}">
                    ${links}
                </nav>
            </div>
        `;
    }).join("");
}

/* ---------------------------------------------------------
   6. SIDEBAR HTML
   --------------------------------------------------------- */

function createSidebarHTML() {
    return `
        <div class="sidebar-brand">

            <a href="./overview.html" class="sidebar-brand-link">

                <div class="sidebar-logo">
                    ${createIcon("water")}
                </div>

                <div class="sidebar-brand-text">
                    <span class="sidebar-brand-name">
                        AQUA<span>SENSE</span>
                    </span>

                    <span class="sidebar-brand-caption">
                        INTELLIGENT MONITORING
                    </span>
                </div>

            </a>

            <button
                class="sidebar-mobile-close"
                type="button"
                data-sidebar-close
                aria-label="Close navigation menu"
            >
                ${createIcon("close")}
            </button>

        </div>

        <div class="sidebar-divider"></div>

        <div class="sidebar-navigation-area">

            ${createNavigation()}

        </div>

        <div class="sidebar-bottom">

            <div class="sidebar-system-status">

                <span class="status-dot online"></span>

                <div class="sidebar-system-info">
                    <span class="sidebar-system-title">
                        System status
                    </span>

                    <span class="sidebar-system-caption">
                        Monitoring platform
                    </span>
                </div>

                <span class="sidebar-status-label">
                    Ready
                </span>

            </div>

        </div>

        <button
            class="sidebar-collapse-btn"
            type="button"
            data-sidebar-collapse
            aria-label="Collapse sidebar"
            aria-expanded="true"
            title="Collapse sidebar"
        >
            ${createIcon("collapse")}
            <span class="sidebar-link-text">
                Collapse menu
            </span>
        </button>
    `;
}

/* ---------------------------------------------------------
   7. SIDEBAR INITIALIZATION
   --------------------------------------------------------- */

export function initSidebar() {

    // Avoid duplicate initialization
    if (document.getElementById("appSidebar")) {
        return;
    }

    const appRoot =
        document.querySelector(".app") ||
        document.querySelector(".app-shell") ||
        document.body;

    // Create sidebar
    const sidebar = document.createElement("aside");

    sidebar.id = "appSidebar";
    sidebar.className = "sidebar";
    sidebar.setAttribute("aria-label", "Main navigation");

    sidebar.innerHTML = createSidebarHTML();

    appRoot.prepend(sidebar);

    // Create mobile overlay
    const overlay = document.createElement("div");

    overlay.className = "sidebar-overlay";
    overlay.id = "sidebarOverlay";

    overlay.setAttribute("aria-hidden", "true");

    document.body.appendChild(overlay);

    // Initialize interactions
    setupSidebarEvents(sidebar, overlay);

    // Mark active navigation link
    setActiveNavigation(sidebar);

    // Initial responsive state
    handleResponsiveSidebar(sidebar, appRoot);

    console.info("AquaSense sidebar initialized.");
}

/* ---------------------------------------------------------
   8. ACTIVE NAVIGATION
   --------------------------------------------------------- */

function setActiveNavigation(sidebar) {

    const currentPage = getCurrentPage();

    const links = sidebar.querySelectorAll(".sidebar-link");

    links.forEach(link => {

        const isActive = link.dataset.page === currentPage;

        link.classList.toggle("active", isActive);

        if (isActive) {
            link.setAttribute("aria-current", "page");
        } else {
            link.removeAttribute("aria-current");
        }

    });
}

/* ---------------------------------------------------------
   9. MOBILE MENU OPEN / CLOSE
   --------------------------------------------------------- */

function openMobileSidebar(sidebar, overlay) {

    sidebar.classList.add("mobile-open");
    overlay.classList.add("active");

    overlay.setAttribute("aria-hidden", "false");

    document.body.classList.add("sidebar-mobile-visible");

    const toggleButton = document.querySelector(
        "[data-sidebar-toggle], #sidebarToggle"
    );

    if (toggleButton) {
        toggleButton.setAttribute("aria-expanded", "true");
    }

    document.body.style.overflow = "hidden";

    sidebar.querySelector("[data-sidebar-close]")?.focus();
}

function closeMobileSidebar(sidebar, overlay) {

    sidebar.classList.remove("mobile-open");
    overlay.classList.remove("active");

    overlay.setAttribute("aria-hidden", "true");

    document.body.classList.remove("sidebar-mobile-visible");

    const toggleButton = document.querySelector(
        "[data-sidebar-toggle], #sidebarToggle"
    );

    if (toggleButton) {
        toggleButton.setAttribute("aria-expanded", "false");

        if (window.matchMedia("(max-width: 991px)").matches) {
            toggleButton.focus();
        }
    }

    document.body.style.overflow = "";
}

/* ---------------------------------------------------------
   10. DESKTOP COLLAPSE
   --------------------------------------------------------- */

function toggleDesktopSidebar(appRoot, sidebar, button) {

    if (window.matchMedia("(max-width: 991px)").matches) {
        return;
    }

    appRoot.classList.toggle("sidebar-collapsed");

    const isExpanded = !appRoot.classList.contains(
        "sidebar-collapsed"
    );

    if (button) {
        button.setAttribute("aria-expanded", String(isExpanded));

        button.setAttribute(
            "aria-label",
            isExpanded ? "Collapse sidebar" : "Expand sidebar"
        );

        button.setAttribute(
            "title",
            isExpanded ? "Collapse sidebar" : "Expand sidebar"
        );
    }

    sidebar.classList.toggle("collapsed", !isExpanded);
}

/* ---------------------------------------------------------
   11. EVENT LISTENERS
   --------------------------------------------------------- */

function setupSidebarEvents(sidebar, overlay) {

    const appRoot = sidebar.closest(".app") ||
        sidebar.closest(".app-shell") ||
        document.body;

    // Mobile open button
    document.addEventListener("click", event => {

        const toggleButton = event.target.closest(
            "[data-sidebar-toggle], #sidebarToggle"
        );

        if (toggleButton) {

            event.preventDefault();

            if (sidebar.classList.contains("mobile-open")) {
                closeMobileSidebar(sidebar, overlay);
            } else {
                openMobileSidebar(sidebar, overlay);
            }
        }

    });

    // Mobile close button
    sidebar.querySelector("[data-sidebar-close]")
        ?.addEventListener("click", () => {
            closeMobileSidebar(sidebar, overlay);
        });

    // Close when clicking overlay
    overlay.addEventListener("click", () => {
        closeMobileSidebar(sidebar, overlay);
    });

    // Desktop collapse button
    const collapseButton = sidebar.querySelector(
        "[data-sidebar-collapse]"
    );

    collapseButton?.addEventListener("click", () => {
        toggleDesktopSidebar(appRoot, sidebar, collapseButton);
    });

    // Close mobile sidebar after navigation
    sidebar.querySelectorAll(".sidebar-link").forEach(link => {

        link.addEventListener("click", () => {

            if (window.matchMedia("(max-width: 991px)").matches) {
                closeMobileSidebar(sidebar, overlay);
            }

        });

    });

    // Close with Escape key
    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {

            if (sidebar.classList.contains("mobile-open")) {
                closeMobileSidebar(sidebar, overlay);
            }

        }

    });

    // Handle screen resizing
    window.addEventListener("resize", () => {
        handleResponsiveSidebar(sidebar, appRoot);
    });

}

/* ---------------------------------------------------------
   12. RESPONSIVE SIDEBAR STATE
   --------------------------------------------------------- */

function handleResponsiveSidebar(sidebar, appRoot) {

    const isMobile = window.matchMedia(
        "(max-width: 991px)"
    ).matches;

    const overlay = document.getElementById("sidebarOverlay");

    if (isMobile) {

        // Reset desktop collapse state
        appRoot.classList.remove("sidebar-collapsed");
        sidebar.classList.remove("collapsed");

        if (!sidebar.classList.contains("mobile-open")) {
            sidebar.style.transform = "";
        }

    } else {

        // Reset mobile menu state
        sidebar.classList.remove("mobile-open");

        overlay?.classList.remove("active");

        overlay?.setAttribute("aria-hidden", "true");

        document.body.classList.remove("sidebar-mobile-visible");

        document.body.style.overflow = "";

        // Remove mobile toggle expanded state
        const toggleButton = document.querySelector(
            "[data-sidebar-toggle], #sidebarToggle"
        );

        toggleButton?.setAttribute("aria-expanded", "false");
    }

}

/* ---------------------------------------------------------
   13. AUTOMATIC INITIALIZATION
   --------------------------------------------------------- */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initSidebar,
        { once: true }
    );

} else {

    initSidebar();

}

/* =========================================================
   END OF AQUASENSE SIDEBAR COMPONENT
   ========================================================= */
