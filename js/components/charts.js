
/**
 * AQUASENSE
 * Charts Component
 *
 * Chart.js based visualization for water quality monitoring.
 * Designed to receive real sensor data from Firebase services.
 */

const CHART_COLORS = {
    temperature: "#f59e0b",
    tds: "#22d3ee",
    ec: "#a78bfa",
    turbidity: "#34d399",
    grid: "rgba(148, 163, 184, 0.12)",
    text: "#94a3b8"
};

const MAX_LIVE_POINTS = 30;

const chartInstances = new Map();

const chartHistory = {
    labels: [],
    temperature: [],
    tds: [],
    ec: [],
    turbidity: []
};

/**
 * Checks whether Chart.js is available.
 */
function isChartJsAvailable() {
    if (typeof Chart === "undefined") {
        console.error(
            "AquaSense: Chart.js is not loaded. Check the Chart.js script tag."
        );
        return false;
    }

    return true;
}

/**
 * Gets the current theme text color.
 */
function getThemeTextColor() {
    return getComputedStyle(document.documentElement)
        .getPropertyValue("--text-secondary")
        .trim() || CHART_COLORS.text;
}

/**
 * Gets the current theme grid color.
 */
function getThemeGridColor() {
    return CHART_COLORS.grid;
}

/**
 * Creates a gradient for line charts.
 */
function createGradient(context, color) {
    const chart = context.chart;
    const { ctx, chartArea } = chart;

    if (!chartArea) return color;

    const gradient = ctx.createLinearGradient(
        0,
        chartArea.top,
        0,
        chartArea.bottom
    );

    gradient.addColorStop(0, `${color}40`);
    gradient.addColorStop(1, `${color}00`);

    return gradient;
}

/**
 * Common chart options.
 */
function getCommonOptions(unit = "") {
    return {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
            mode: "index",
            intersect: false
        },
        plugins: {
            legend: {
                display: true,
                position: "top",
                align: "end",
                labels: {
                    usePointStyle: true,
                    pointStyle: "circle",
                    boxWidth: 7,
                    boxHeight: 7,
                    padding: 18,
                    color: getThemeTextColor(),
                    font: {
                        family: "DM Sans",
                        size: 11,
                        weight: "500"
                    }
                }
            },
            tooltip: {
                enabled: true,
                backgroundColor: "#111827",
                titleColor: "#f8fafc",
                bodyColor: "#cbd5e1",
                borderColor: "rgba(148, 163, 184, 0.2)",
                borderWidth: 1,
                padding: 12,
                cornerRadius: 10,
                displayColors: true,
                callbacks: {
                    label(context) {
                        const value = context.parsed.y;

                        if (value === null || value === undefined) {
                            return `${context.dataset.label}: No data`;
                        }

                        return `${context.dataset.label}: ${value} ${unit}`;
                    }
                }
            }
        },
        scales: {
            x: {
                grid: {
                    display: false
                },
                border: {
                    display: false
                },
                ticks: {
                    color: getThemeTextColor(),
                    maxRotation: 0,
                    autoSkip: true,
                    maxTicksLimit: 8,
                    font: {
                        family: "DM Sans",
                        size: 10
                    }
                }
            },
            y: {
                beginAtZero: false,
                grid: {
                    color: getThemeGridColor(),
                    drawTicks: false
                },
                border: {
                    display: false,
                    dash: [4, 4]
                },
                ticks: {
                    color: getThemeTextColor(),
                    padding: 10,
                    font: {
                        family: "DM Sans",
                        size: 10
                    }
                },
                title: {
                    display: Boolean(unit),
                    text: unit,
                    color: getThemeTextColor(),
                    font: {
                        family: "DM Sans",
                        size: 10
                    }
                }
            }
        },
        elements: {
            line: {
                tension: 0.35,
                borderWidth: 2
            },
            point: {
                radius: 0,
                hoverRadius: 5,
                hitRadius: 12
            }
        }
    };
}

/**
 * Destroys an existing chart before replacing it.
 */
function destroyChart(chartId) {
    const existingChart = chartInstances.get(chartId);

    if (existingChart) {
        existingChart.destroy();
        chartInstances.delete(chartId);
    }
}

/**
 * Creates a line chart.
 */
export function createLineChart({
    canvasId,
    labels = [],
    datasets = [],
    unit = "",
    beginAtZero = false,
    showLegend = true
}) {
    if (!isChartJsAvailable()) return null;

    const canvas = document.getElementById(canvasId);

    if (!canvas) {
        console.warn(`AquaSense: Canvas #${canvasId} was not found.`);
        return null;
    }

    destroyChart(canvasId);

    const chart = new Chart(canvas, {
        type: "line",
        data: {
            labels,
            datasets: datasets.map((dataset) => ({
                label: dataset.label,
                data: dataset.data || [],
                borderColor: dataset.color || CHART_COLORS.temperature,
                backgroundColor: (context) => {
                    return createGradient(
                        context,
                        dataset.color || CHART_COLORS.temperature
                    );
                },
                fill: dataset.fill !== false,
                tension: 0.35,
                borderWidth: 2,
                pointRadius: 0,
                pointHoverRadius: 5,
                spanGaps: false
            }))
        },
        options: {
            ...getCommonOptions(unit),
            scales: {
                ...getCommonOptions(unit).scales,
                y: {
                    ...getCommonOptions(unit).scales.y,
                    beginAtZero
                }
            },
            plugins: {
                ...getCommonOptions(unit).plugins,
                legend: {
                    ...getCommonOptions(unit).plugins.legend,
                    display: showLegend
                }
            }
        }
    });

    chartInstances.set(canvasId, chart);

    return chart;
}

/**
 * Creates the main live monitoring chart.
 *
 * Each sensor has its own axis because the units and
 * numerical ranges are different.
 */
export function createLiveSensorChart(canvasId = "liveSensorChart") {
    if (!isChartJsAvailable()) return null;

    const canvas = document.getElementById(canvasId);

    if (!canvas) {
        console.warn(`AquaSense: Canvas #${canvasId} was not found.`);
        return null;
    }

    destroyChart(canvasId);

    const chart = new Chart(canvas, {
        type: "line",
        data: {
            labels: chartHistory.labels,
            datasets: [
                {
                    label: "Temperature (°C)",
                    data: chartHistory.temperature,
                    borderColor: CHART_COLORS.temperature,
                    backgroundColor: CHART_COLORS.temperature,
                    yAxisID: "yTemperature",
                    tension: 0.35,
                    borderWidth: 2,
                    pointRadius: 0
                },
                {
                    label: "TDS (ppm)",
                    data: chartHistory.tds,
                    borderColor: CHART_COLORS.tds,
                    backgroundColor: CHART_COLORS.tds,
                    yAxisID: "yTds",
                    tension: 0.35,
                    borderWidth: 2,
                    pointRadius: 0
                },
                {
                    label: "Turbidity",
                    data: chartHistory.turbidity,
                    borderColor: CHART_COLORS.turbidity,
                    backgroundColor: CHART_COLORS.turbidity,
                    yAxisID: "yTurbidity",
                    tension: 0.35,
                    borderWidth: 2,
                    pointRadius: 0
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: "index",
                intersect: false
            },
            plugins: {
                legend: {
                    position: "top",
                    align: "end",
                    labels: {
                        color: getThemeTextColor(),
                        usePointStyle: true,
                        boxWidth: 7,
                        padding: 16
                    }
                },
                tooltip: {
                    backgroundColor: "#111827",
                    titleColor: "#fff",
                    bodyColor: "#cbd5e1",
                    padding: 12,
                    cornerRadius: 10
                }
            },
            scales: {
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        color: getThemeTextColor(),
                        maxTicksLimit: 8
                    }
                },
                yTemperature: {
                    type: "linear",
                    position: "left",
                    title: {
                        display: true,
                        text: "°C"
                    },
                    grid: {
                        color: getThemeGridColor()
                    },
                    ticks: {
                        color: CHART_COLORS.temperature
                    }
                },
                yTds: {
                    type: "linear",
                    position: "right",
                    title: {
                        display: true,
                        text: "ppm"
                    },
                    grid: {
                        drawOnChartArea: false
                    },
                    ticks: {
                        color: CHART_COLORS.tds
                    }
                },
                yTurbidity: {
                    type: "linear",
                    position: "right",
                    display: false,
                    title: {
                        display: true,
                        text: "value"
                    },
                    grid: {
                        drawOnChartArea: false
                    }
                }
            }
        }
    });

    chartInstances.set(canvasId, chart);

    return chart;
}

/**
 * Adds one new live measurement.
 *
 * Missing sensor values are stored as null.
 * No synthetic measurements are generated.
 */
export function addLiveMeasurement(reading = {}) {
    const timestamp = reading.timestamp || Date.now();

    const date = timestamp instanceof Date
        ? timestamp
        : new Date(timestamp);

    if (Number.isNaN(date.getTime())) {
        console.warn("AquaSense: Invalid measurement timestamp.");
        return;
    }

    const label = date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });

    chartHistory.labels.push(label);

    ["temperature", "tds", "ec", "turbidity"].forEach((key) => {
        const value = reading[key];

        chartHistory[key].push(
            value === null ||
            value === undefined ||
            value === "" ||
            !Number.isFinite(Number(value))
                ? null
                : Number(value)
        );
    });

    while (chartHistory.labels.length > MAX_LIVE_POINTS) {
        chartHistory.labels.shift();

        Object.keys(chartHistory).forEach((key) => {
            if (key !== "labels") {
                chartHistory[key].shift();
            }
        });
    }

    chartInstances.forEach((chart) => {
        if (chart.canvas.id === "liveSensorChart") {
            chart.data.labels = [...chartHistory.labels];

            chart.data.datasets[0].data = [...chartHistory.temperature];
            chart.data.datasets[1].data = [...chartHistory.tds];
            chart.data.datasets[2].data = [...chartHistory.turbidity];

            chart.update("none");
        }
    });
}

/**
 * Updates a chart with historical measurements.
 *
 * Expected format:
 * [
 *   {
 *     timestamp: 1730000000000,
 *     temperature: 24.5,
 *     tds: 314,
 *     turbidity: 2.4
 *   }
 * ]
 */
export function updateHistoricalChart({
    canvasId,
    readings = [],
    sensor = "temperature"
}) {
    const config = {
        temperature: {
            label: "Temperature",
            unit: "°C",
            color: CHART_COLORS.temperature
        },
        tds: {
            label: "TDS",
            unit: "ppm",
            color: CHART_COLORS.tds
        },
        ec: {
            label: "EC",
            unit: "µS/cm",
            color: CHART_COLORS.ec
        },
        turbidity: {
            label: "Turbidity",
            unit: "value",
            color: CHART_COLORS.turbidity
        }
    }[sensor];

    if (!config) {
        console.warn(`AquaSense: Unknown historical sensor "${sensor}".`);
        return null;
    }

    const validReadings = readings
        .filter((item) => {
            const value = item[sensor];

            return value !== null &&
                value !== undefined &&
                value !== "" &&
                Number.isFinite(Number(value));
        })
        .sort((a, b) => {
            return new Date(a.timestamp) - new Date(b.timestamp);
        });

    const labels = validReadings.map((item) => {
        const date = new Date(item.timestamp);

        return Number.isNaN(date.getTime())
            ? "Unknown"
            : date.toLocaleString([], {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit"
            });
    });

    const values = validReadings.map((item) => Number(item[sensor]));

    return createLineChart({
        canvasId,
        labels,
        datasets: [{
            label: config.label,
            data: values,
            color: config.color
        }],
        unit: config.unit
    });
}

/**
 * Clears all stored live chart points.
 */
export function clearLiveChartHistory() {
    chartHistory.labels = [];
    chartHistory.temperature = [];
    chartHistory.tds = [];
    chartHistory.ec = [];
    chartHistory.turbidity = [];

    chartInstances.forEach((chart) => {
        if (chart.canvas.id === "liveSensorChart") {
            chart.data.labels = [];
            chart.data.datasets.forEach((dataset) => {
                dataset.data = [];
            });
            chart.update();
        }
    });
}

/**
 * Destroys all chart instances.
 */
export function destroyAllCharts() {
    chartInstances.forEach((chart) => chart.destroy());
    chartInstances.clear();
}
