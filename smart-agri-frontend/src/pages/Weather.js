import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
    FaSeedling, FaBug, FaCloudSun, FaThermometerHalf,
    FaTint, FaWind, FaSignOutAlt, FaChartBar,
    FaArrowUp, FaArrowDown, FaCloudRain, FaSun,
    FaEye, FaCompass, FaMapMarkerAlt,
    FaCalendarAlt, FaSearch, FaUmbrella
} from "react-icons/fa";
import axios from "axios";

const WEATHER_API_KEY = "5156d2d70132113a4c49731370df2bcc";

const fadeUp = {
    hidden: { opacity: 0, y: 30 },
    visible: (i) => ({
        opacity: 1, y: 0,
        transition: { delay: i * 0.1, duration: 0.6, ease: [0.22, 1, 0.36, 1] }
    }),
};

function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
}

function getWeatherGradient(weatherMain) {
    switch (weatherMain?.toLowerCase()) {
        case "clear": return "linear-gradient(135deg, #f59e0b, #f97316, #ea580c)";
        case "clouds": return "linear-gradient(135deg, #64748b, #475569, #334155)";
        case "rain":
        case "drizzle": return "linear-gradient(135deg, #3b82f6, #2563eb, #1d4ed8)";
        case "thunderstorm": return "linear-gradient(135deg, #7c3aed, #6d28d9, #4c1d95)";
        case "snow": return "linear-gradient(135deg, #e0f2fe, #bae6fd, #7dd3fc)";
        case "mist":
        case "fog":
        case "haze": return "linear-gradient(135deg, #94a3b8, #64748b, #475569)";
        default: return "linear-gradient(135deg, #38bdf8, #0ea5e9, #0284c7)";
    }
}

function getWeatherEmoji(weatherMain) {
    switch (weatherMain?.toLowerCase()) {
        case "clear": return "☀️";
        case "clouds": return "☁️";
        case "rain":
        case "drizzle": return "🌧️";
        case "thunderstorm": return "⛈️";
        case "snow": return "❄️";
        case "mist":
        case "fog":
        case "haze": return "🌫️";
        default: return "🌤️";
    }
}

function getWindDirection(deg) {
    const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
    return dirs[Math.round(deg / 22.5) % 16];
}

function formatTime(timestamp, timezone) {
    const date = new Date((timestamp + timezone) * 1000);
    return date.toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "UTC" });
}

function getQuickSummary(weather, forecast) {
    if (!weather || !forecast.length) return null;
    const currentTemp = Math.round(weather.main.temp);
    const currentDesc = weather.weather[0].description;
    const weekTemps = forecast.map(d => d.maxTemp);
    const maxWeekTemp = Math.max(...weekTemps);
    const minWeekTemp = Math.min(...weekTemps);
    const rainDays = forecast.filter(d => d.rainfall > 0.5);
    const rainDay = rainDays.length > 0 ? rainDays[0].dayName : null;
    const avgHumidity = Math.round(forecast.reduce((s, d) => s + d.avgHumidity, 0) / forecast.length);

    let trend = "Mostly sunny and dry conditions";
    if (rainDays.length > 3) trend = "Frequent rain expected this week";
    else if (rainDays.length > 1) trend = "Some rainy days ahead";
    else if (maxWeekTemp > 35) trend = "Very hot weather expected";
    else if (maxWeekTemp < 15) trend = "Cool weather ahead";

    return {
        current: `${currentDesc.charAt(0).toUpperCase() + currentDesc.slice(1)} (~${currentTemp}°C)`,
        weekRange: `${minWeekTemp}–${maxWeekTemp}°C daily highs`,
        rain: rainDay ? `Chance of rain around ${rainDay}` : "No significant rain expected",
        trend,
        avgHumidity,
    };
}

function Weather() {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [weather, setWeather] = useState(null);
    const [forecast, setForecast] = useState([]);
    const [weatherLoading, setWeatherLoading] = useState(true);
    const [city, setCity] = useState("");
    const [cityInput, setCityInput] = useState("");
    const [weatherError, setWeatherError] = useState("");
    const [activeTab, setActiveTab] = useState("overview");
    const [hoveredDay, setHoveredDay] = useState(null);

    useEffect(() => {
        const stored = sessionStorage.getItem("user");
        if (!stored) { navigate("/login"); return; }
        const parsed = JSON.parse(stored);
        setUser(parsed);
        if (parsed.city) { setCity(parsed.city); setCityInput(parsed.city); }
    }, [navigate]);

    useEffect(() => {
        if (!city) return;
        setWeatherLoading(true);
        setWeatherError("");
        axios.get(`https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${WEATHER_API_KEY}&units=metric`)
            .then(res => { setWeather(res.data); setWeatherLoading(false); })
            .catch(() => { setWeatherError("City not found. Try another city."); setWeatherLoading(false); });
    }, [city]);

    useEffect(() => {
        if (!city) return;
        axios.get(`https://api.openweathermap.org/data/2.5/forecast?q=${city}&appid=${WEATHER_API_KEY}&units=metric`)
            .then(res => {
                const list = res.data.list;
                const dayMap = {};
                list.forEach(item => {
                    const date = item.dt_txt.split(" ")[0];
                    if (!dayMap[date]) dayMap[date] = [];
                    dayMap[date].push(item);
                });
                const days = Object.entries(dayMap).slice(0, 7).map(([date, items]) => {
                    const avgTemp = items.reduce((s, i) => s + i.main.temp, 0) / items.length;
                    const avgHumidity = items.reduce((s, i) => s + i.main.humidity, 0) / items.length;
                    const avgWind = items.reduce((s, i) => s + i.wind.speed, 0) / items.length;
                    const maxTemp = Math.max(...items.map(i => i.main.temp_max));
                    const minTemp = Math.min(...items.map(i => i.main.temp_min));
                    const rainfall = items.reduce((s, i) => s + (i.rain?.["3h"] || 0), 0);
                    const iconCounts = {};
                    items.forEach(i => {
                        const ic = i.weather[0].icon.replace("n", "d");
                        iconCounts[ic] = (iconCounts[ic] || 0) + 1;
                    });
                    const icon = Object.entries(iconCounts).sort((a, b) => b[1] - a[1])[0][0];
                    const desc = items[Math.floor(items.length / 2)].weather[0].description;
                    const dayName = new Date(date).toLocaleDateString("en", { weekday: "short" });
                    const fullDayName = new Date(date).toLocaleDateString("en", { weekday: "long" });
                    const dateLabel = new Date(date).toLocaleDateString("en", { month: "short", day: "numeric" });
                    return {
                        date, dayName, fullDayName, dateLabel, icon, desc,
                        avgTemp: Math.round(avgTemp * 10) / 10,
                        maxTemp: Math.round(maxTemp),
                        minTemp: Math.round(minTemp),
                        avgHumidity: Math.round(avgHumidity),
                        avgWind: Math.round(avgWind * 10) / 10,
                        rainfall: Math.round(rainfall * 10) / 10,
                    };
                });
                setForecast(days);
            })
            .catch(() => setForecast([]));
    }, [city]);

    const weeklyAvg = useMemo(() => {
        if (!forecast.length) return null;
        const avgTemp = forecast.reduce((s, d) => s + d.avgTemp, 0) / forecast.length;
        const avgHumidity = forecast.reduce((s, d) => s + d.avgHumidity, 0) / forecast.length;
        const avgWind = forecast.reduce((s, d) => s + d.avgWind, 0) / forecast.length;
        const totalRain = forecast.reduce((s, d) => s + d.rainfall, 0);
        return {
            temp: Math.round(avgTemp * 10) / 10,
            humidity: Math.round(avgHumidity),
            wind: Math.round(avgWind * 10) / 10,
            rain: Math.round(totalRain * 10) / 10,
        };
    }, [forecast]);

    const quickSummary = useMemo(() => getQuickSummary(weather, forecast), [weather, forecast]);

    const handleLogout = () => { sessionStorage.removeItem("user"); navigate("/login"); };
    const handleCitySearch = (e) => { e.preventDefault(); if (cityInput.trim()) setCity(cityInput.trim()); };

    // SVG Temperature + Rain Chart
    const WeatherChart = () => {
        if (!forecast.length) return null;
        const W = 600, H = 180, PAD = 40;
        const temps = forecast.map(d => d.avgTemp);
        const rains = forecast.map(d => d.rainfall);
        const minT = Math.min(...temps) - 3;
        const maxT = Math.max(...temps) + 3;
        const maxR = Math.max(...rains, 1);
        const rangeT = maxT - minT || 1;
        const stepX = (W - PAD * 2) / (temps.length - 1 || 1);

        const tempPoints = temps.map((t, i) => ({
            x: PAD + i * stepX,
            y: PAD + (1 - (t - minT) / rangeT) * (H - PAD * 2),
        }));

        const linePath = tempPoints.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
        const areaPath = `${linePath} L ${tempPoints[tempPoints.length - 1].x} ${H - PAD} L ${tempPoints[0].x} ${H - PAD} Z`;

        return (
            <svg width="100%" height={H + 40} viewBox={`0 0 ${W} ${H + 40}`} style={{ overflow: "visible" }}>
                <defs>
                    <linearGradient id="tempAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f97316" stopOpacity="0.25" />
                        <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="rainGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.7" />
                        <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.2" />
                    </linearGradient>
                    <filter id="glow">
                        <feGaussianBlur stdDeviation="3" result="coloredBlur" />
                        <feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge>
                    </filter>
                </defs>

                {/* Grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac, i) => (
                    <line key={i} x1={PAD} y1={PAD + frac * (H - PAD * 2)} x2={W - PAD} y2={PAD + frac * (H - PAD * 2)}
                        stroke="rgba(255,255,255,0.05)" strokeDasharray="4,4" />
                ))}

                {/* Rain bars */}
                {rains.map((r, i) => {
                    const barH = (r / maxR) * (H - PAD * 2) * 0.4;
                    const x = PAD + i * stepX;
                    return (
                        <rect key={i} x={x - 8} y={H - PAD - barH} width={16} height={barH}
                            rx={4} fill="url(#rainGrad)" opacity={0.6} />
                    );
                })}

                {/* Temp area + line */}
                <path d={areaPath} fill="url(#tempAreaGrad)" />
                <path d={linePath} fill="none" stroke="#f97316" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" filter="url(#glow)" />

                {/* Points + labels */}
                {tempPoints.map((p, i) => (
                    <g key={i}>
                        <circle cx={p.x} cy={p.y} r="5" fill="#111827" stroke="#f97316" strokeWidth="2.5" />
                        <text x={p.x} y={p.y - 14} textAnchor="middle" fill="#f9fafb" fontSize="11" fontWeight="700">
                            {temps[i]}°
                        </text>
                        {rains[i] > 0 && (
                            <text x={p.x} y={H - PAD + 16} textAnchor="middle" fill="#60a5fa" fontSize="9" fontWeight="600">
                                {rains[i]}mm
                            </text>
                        )}
                        <text x={p.x} y={H + 10} textAnchor="middle" fill="#9ca3af" fontSize="10" fontWeight="500">
                            {forecast[i].dayName}
                        </text>
                    </g>
                ))}
            </svg>
        );
    };

    if (!user) return null;

    const sidebarNavItems = [
        { icon: <FaChartBar />, label: "Dashboard", path: "/dashboard" },
        { icon: <FaSeedling />, label: "Crops", path: "/crop-recommendation" },
        { icon: <FaBug />, label: "Diseases", path: "/disease-detection" },
        { icon: <FaCloudSun />, label: "Weather", path: "/weather", active: true },
    ];

    return (
        <div style={styles.page}>
            {/* ===== Sidebar ===== */}
            <aside style={styles.sidebar}>
                <div style={styles.sidebarLogo}>
                    <div style={styles.logoIcon}><FaSeedling /></div>
                    <span style={styles.logoText}>Smart Agri</span>
                </div>
                <nav style={styles.nav}>
                    {sidebarNavItems.map((item, i) => (
                        <div key={i}
                            style={{ ...styles.navItem, ...(item.active ? styles.navItemActive : {}) }}
                            onClick={() => navigate(item.path)}
                        >
                            <span style={styles.navIcon}>{item.icon}</span>
                            <span>{item.label}</span>
                        </div>
                    ))}
                </nav>
                <button onClick={handleLogout} style={styles.logoutBtn}>
                    <FaSignOutAlt /> Logout
                </button>
            </aside>

            {/* ===== Main Content ===== */}
            <main style={styles.main}>
                {/* Header */}
                <motion.div style={styles.header}
                    initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}>
                    <div>
                        <h1 style={styles.headerTitle}>🌤️ Weather Dashboard</h1>
                        <p style={styles.headerSub}>Real-time weather data for smarter farming decisions</p>
                    </div>
                    <form onSubmit={handleCitySearch} style={styles.searchForm}>
                        <div style={styles.searchWrapper}>
                            <FaSearch style={styles.searchIcon} />
                            <input
                                style={styles.searchInput}
                                value={cityInput}
                                onChange={e => setCityInput(e.target.value)}
                                placeholder="Search city..."
                            />
                        </div>
                        <button type="submit" style={styles.searchBtn}>Search</button>
                    </form>
                </motion.div>

                {weatherError && (
                    <motion.div style={styles.errorBanner}
                        initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
                        ⚠️ {weatherError}
                    </motion.div>
                )}

                {/* ===== Quick Weather Summary ===== */}
                {quickSummary && (
                    <motion.div style={styles.summaryCard}
                        initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1, duration: 0.6 }}>
                        <div style={styles.summaryHeader}>
                            <div style={styles.summaryEmoji}>🌤️</div>
                            <div>
                                <h2 style={styles.summaryTitle}>Quick Weather Summary for You</h2>
                                <p style={styles.summaryLocation}>
                                    <FaMapMarkerAlt style={{ fontSize: "0.75rem" }} />
                                    {weather?.name}, {weather?.sys?.country}
                                </p>
                            </div>
                        </div>
                        <div style={styles.summaryGrid}>
                            <div style={styles.summaryItem}>
                                <div style={styles.summaryItemIcon}>
                                    <FaThermometerHalf style={{ color: "#f97316" }} />
                                </div>
                                <div>
                                    <div style={styles.summaryItemLabel}>Current</div>
                                    <div style={styles.summaryItemValue}>{quickSummary.current}</div>
                                </div>
                            </div>
                            <div style={styles.summaryItem}>
                                <div style={styles.summaryItemIcon}>
                                    <FaSun style={{ color: "#facc15" }} />
                                </div>
                                <div>
                                    <div style={styles.summaryItemLabel}>This Week</div>
                                    <div style={styles.summaryItemValue}>{quickSummary.weekRange}</div>
                                </div>
                            </div>
                            <div style={styles.summaryItem}>
                                <div style={styles.summaryItemIcon}>
                                    <FaUmbrella style={{ color: "#60a5fa" }} />
                                </div>
                                <div>
                                    <div style={styles.summaryItemLabel}>Rain Chances</div>
                                    <div style={styles.summaryItemValue}>{quickSummary.rain}</div>
                                </div>
                            </div>
                            <div style={styles.summaryItem}>
                                <div style={styles.summaryItemIcon}>
                                    <FaCompass style={{ color: "#a78bfa" }} />
                                </div>
                                <div>
                                    <div style={styles.summaryItemLabel}>Trend</div>
                                    <div style={styles.summaryItemValue}>{quickSummary.trend}</div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}

                {/* ===== Current Weather Hero ===== */}
                {weather && !weatherLoading && (
                    <motion.div style={{
                        ...styles.heroCard,
                        background: getWeatherGradient(weather.weather[0].main),
                    }}
                        initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.2, duration: 0.6 }}>
                        <div style={styles.heroOverlay} />
                        <div style={styles.heroContent}>
                            <div style={styles.heroLeft}>
                                <div style={styles.heroLocation}>
                                    <FaMapMarkerAlt /> {weather.name}, {weather.sys.country}
                                </div>
                                <div style={styles.heroTemp}>
                                    {Math.round(weather.main.temp)}°C
                                </div>
                                <div style={styles.heroDesc}>
                                    {getWeatherEmoji(weather.weather[0].main)} {weather.weather[0].description}
                                </div>
                                <div style={styles.heroFeelsLike}>
                                    Feels like {Math.round(weather.main.feels_like)}°C
                                </div>
                            </div>
                            <div style={styles.heroRight}>
                                <img
                                    src={`https://openweathermap.org/img/wn/${weather.weather[0].icon}@4x.png`}
                                    alt="weather" style={styles.heroWeatherIcon}
                                />
                            </div>
                        </div>

                        {/* Weather details strip */}
                        <div style={styles.heroStrip}>
                            <div style={styles.heroStripItem}>
                                <FaTint style={{ color: "#93c5fd" }} />
                                <span>Humidity</span>
                                <strong>{weather.main.humidity}%</strong>
                            </div>
                            <div style={styles.heroStripDivider} />
                            <div style={styles.heroStripItem}>
                                <FaWind style={{ color: "#c4b5fd" }} />
                                <span>Wind</span>
                                <strong>{weather.wind.speed} m/s {getWindDirection(weather.wind.deg)}</strong>
                            </div>
                            <div style={styles.heroStripDivider} />
                            <div style={styles.heroStripItem}>
                                <FaEye style={{ color: "#a5f3fc" }} />
                                <span>Visibility</span>
                                <strong>{(weather.visibility / 1000).toFixed(1)} km</strong>
                            </div>
                            <div style={styles.heroStripDivider} />
                            <div style={styles.heroStripItem}>
                                <FaCompass style={{ color: "#fbbf24" }} />
                                <span>Pressure</span>
                                <strong>{weather.main.pressure} hPa</strong>
                            </div>
                            {weather.sys.sunrise && (
                                <>
                                    <div style={styles.heroStripDivider} />
                                    <div style={styles.heroStripItem}>
                                        <FaSun style={{ color: "#fbbf24" }} />
                                        <span>Sunrise</span>
                                        <strong>{formatTime(weather.sys.sunrise, weather.timezone)}</strong>
                                    </div>
                                    <div style={styles.heroStripDivider} />
                                    <div style={styles.heroStripItem}>
                                        <FaCloudSun style={{ color: "#fb923c" }} />
                                        <span>Sunset</span>
                                        <strong>{formatTime(weather.sys.sunset, weather.timezone)}</strong>
                                    </div>
                                </>
                            )}
                        </div>
                    </motion.div>
                )}

                {/* Loading state */}
                {weatherLoading && city && (
                    <motion.div style={styles.loadingCard}
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                        <div style={styles.loadingSpinner} />
                        <p style={{ color: "#9ca3af", marginTop: "16px" }}>Fetching weather data...</p>
                    </motion.div>
                )}

                {/* ===== Temperature & Rain Trend Chart ===== */}
                {forecast.length > 0 && (
                    <motion.div className="glass-card" style={styles.chartSection}
                        initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3, duration: 0.6 }}>
                        <div style={styles.chartHeader}>
                            <div style={styles.chartHeaderLeft}>
                                <div style={{ ...styles.sectionIcon, background: "rgba(249,115,22,.12)", color: "#f97316" }}>
                                    <FaThermometerHalf />
                                </div>
                                <div>
                                    <h3 style={styles.sectionTitle}>Temperature & Rain Trend</h3>
                                    <p style={styles.sectionSub}>Next 5 days forecast</p>
                                </div>
                            </div>
                            <div style={styles.chartLegend}>
                                <div style={styles.legendItem}>
                                    <div style={{ ...styles.legendDot, background: "#f97316" }} />
                                    <span>Temperature</span>
                                </div>
                                <div style={styles.legendItem}>
                                    <div style={{ ...styles.legendDot, background: "#3b82f6" }} />
                                    <span>Rainfall</span>
                                </div>
                            </div>
                        </div>
                        <div style={styles.chartWrap}>
                            <WeatherChart />
                        </div>
                    </motion.div>
                )}

                {/* ===== Daily Forecast Cards ===== */}
                {forecast.length > 0 && (
                    <motion.div className="glass-card" style={styles.forecastSection}
                        initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4, duration: 0.6 }}>
                        <div style={styles.forecastHeader}>
                            <div style={styles.chartHeaderLeft}>
                                <div style={{ ...styles.sectionIcon, background: "rgba(56,189,248,.12)", color: "#38bdf8" }}>
                                    <FaCalendarAlt />
                                </div>
                                <div>
                                    <h3 style={styles.sectionTitle}>Daily Forecast</h3>
                                    <p style={styles.sectionSub}>Detailed day-by-day breakdown</p>
                                </div>
                            </div>
                        </div>
                        <div style={styles.forecastGrid}>
                            {forecast.map((day, i) => (
                                <motion.div
                                    key={day.date}
                                    style={{
                                        ...styles.dayCard,
                                        ...(i === 0 ? styles.dayCardToday : {}),
                                        ...(hoveredDay === i ? styles.dayCardHover : {}),
                                    }}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.4 + i * 0.08 }}
                                    onMouseEnter={() => setHoveredDay(i)}
                                    onMouseLeave={() => setHoveredDay(null)}
                                    whileHover={{ y: -6, scale: 1.02 }}
                                >
                                    <div style={styles.dayName}>{i === 0 ? "Today" : day.dayName}</div>
                                    <div style={styles.dayDate}>{day.dateLabel}</div>
                                    <img
                                        src={`https://openweathermap.org/img/wn/${day.icon}@2x.png`}
                                        alt={day.desc} style={{ width: 56, height: 56, margin: "8px 0" }}
                                    />
                                    <div style={styles.dayTemps}>
                                        <span style={styles.dayHigh}>
                                            <FaArrowUp style={{ fontSize: "0.55rem" }} /> {day.maxTemp}°
                                        </span>
                                        <span style={styles.dayLow}>
                                            <FaArrowDown style={{ fontSize: "0.55rem" }} /> {day.minTemp}°
                                        </span>
                                    </div>
                                    <div style={styles.dayDetailRow}>
                                        <FaTint style={{ fontSize: "0.6rem", color: "#60a5fa" }} />
                                        <span>{day.avgHumidity}%</span>
                                    </div>
                                    <div style={styles.dayDetailRow}>
                                        <FaWind style={{ fontSize: "0.6rem", color: "#a78bfa" }} />
                                        <span>{day.avgWind} m/s</span>
                                    </div>
                                    {day.rainfall > 0 && (
                                        <div style={styles.dayRainBadge}>
                                            <FaCloudRain style={{ fontSize: "0.6rem" }} />
                                            {day.rainfall} mm
                                        </div>
                                    )}
                                    <div style={styles.dayDesc}>{day.desc}</div>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>
                )}

                {/* ===== Weekly Averages ===== */}
                {weeklyAvg && (
                    <motion.div style={styles.avgRow}
                        initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5, duration: 0.6 }}>
                        {[
                            { icon: <FaThermometerHalf />, label: "Avg Temperature", value: `${weeklyAvg.temp}°C`, color: "#f97316", gradient: "linear-gradient(135deg, rgba(249,115,22,.15), rgba(249,115,22,.05))" },
                            { icon: <FaTint />, label: "Avg Humidity", value: `${weeklyAvg.humidity}%`, color: "#3b82f6", gradient: "linear-gradient(135deg, rgba(59,130,246,.15), rgba(59,130,246,.05))" },
                            { icon: <FaWind />, label: "Avg Wind", value: `${weeklyAvg.wind} m/s`, color: "#a78bfa", gradient: "linear-gradient(135deg, rgba(167,139,250,.15), rgba(167,139,250,.05))" },
                            { icon: <FaCloudRain />, label: "Total Rainfall", value: `${weeklyAvg.rain} mm`, color: "#38bdf8", gradient: "linear-gradient(135deg, rgba(56,189,248,.15), rgba(56,189,248,.05))" },
                        ].map((item, i) => (
                            <motion.div key={i} style={{ ...styles.avgCard, background: item.gradient, borderColor: `${item.color}22` }}
                                custom={i} initial="hidden" animate="visible" variants={fadeUp}
                                whileHover={{ y: -4, boxShadow: `0 12px 40px ${item.color}15` }}>
                                <div style={{ ...styles.avgIcon, color: item.color }}>{item.icon}</div>
                                <div style={styles.avgValue}>{item.value}</div>
                                <div style={styles.avgLabel}>{item.label}</div>
                            </motion.div>
                        ))}
                    </motion.div>
                )}

                {/* ===== Agriculture Weather Insights ===== */}
                {weather && forecast.length > 0 && (
                    <motion.div className="glass-card" style={styles.insightsSection}
                        initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.6, duration: 0.6 }}>
                        <div style={styles.insightsHeader}>
                            <div style={{ ...styles.sectionIcon, background: "rgba(16,185,129,.12)", color: "#10b981" }}>
                                <FaSeedling />
                            </div>
                            <div>
                                <h3 style={styles.sectionTitle}>🌾 Agriculture Insights</h3>
                                <p style={styles.sectionSub}>Weather-based recommendations for your farm</p>
                            </div>
                        </div>
                        <div style={styles.insightsGrid}>
                            {getAgriInsights(weather, weeklyAvg).map((insight, i) => (
                                <motion.div key={i} style={styles.insightCard}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.7 + i * 0.1 }}>
                                    <div style={{ ...styles.insightDot, background: insight.color }} />
                                    <div>
                                        <div style={styles.insightTitle}>{insight.title}</div>
                                        <div style={styles.insightText}>{insight.text}</div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>
                )}
            </main>
        </div>
    );
}

function getAgriInsights(weather, weeklyAvg) {
    const insights = [];
    const temp = weather.main.temp;
    const humidity = weather.main.humidity;

    if (temp > 35) {
        insights.push({ title: "🔥 Heat Alert", text: "High temperatures detected. Ensure adequate irrigation and consider shade nets for sensitive crops.", color: "#ef4444" });
    } else if (temp > 28) {
        insights.push({ title: "☀️ Warm Conditions", text: "Good conditions for tropical crops. Monitor soil moisture levels closely.", color: "#f59e0b" });
    } else if (temp < 10) {
        insights.push({ title: "❄️ Cold Warning", text: "Low temperatures may affect crop growth. Consider frost protection measures.", color: "#3b82f6" });
    } else {
        insights.push({ title: "🌡️ Ideal Temperature", text: "Temperature is in the optimal range for most crops. Great conditions for planting.", color: "#10b981" });
    }

    if (humidity > 80) {
        insights.push({ title: "💧 High Humidity", text: "Elevated humidity increases fungal disease risk. Apply preventive fungicides and ensure good air circulation.", color: "#f97316" });
    } else if (humidity < 30) {
        insights.push({ title: "🏜️ Low Humidity", text: "Dry air conditions. Increase irrigation frequency and consider mulching to retain moisture.", color: "#eab308" });
    } else {
        insights.push({ title: "💨 Optimal Humidity", text: "Humidity levels are balanced. Good conditions for crop health and growth.", color: "#10b981" });
    }

    if (weeklyAvg) {
        if (weeklyAvg.rain > 10) {
            insights.push({ title: "🌧️ Rain Expected", text: "Significant rainfall forecasted. Delay fertilizer application and ensure proper drainage.", color: "#3b82f6" });
        } else if (weeklyAvg.rain === 0) {
            insights.push({ title: "☀️ Dry Week", text: "No rain expected this week. Plan your irrigation schedule accordingly.", color: "#f59e0b" });
        }

        if (weeklyAvg.wind > 6) {
            insights.push({ title: "💨 Windy Conditions", text: "Strong winds expected. Secure young plants and delay pesticide spraying.", color: "#8b5cf6" });
        }
    }

    return insights;
}

const styles = {
    page: {
        display: "flex", minHeight: "100vh", position: "relative", zIndex: 1,
    },
    sidebar: {
        width: "240px", flexShrink: 0,
        background: "rgba(0,0,0,.35)",
        backdropFilter: "blur(20px)",
        borderRight: "1px solid rgba(255,255,255,.07)",
        display: "flex", flexDirection: "column",
        padding: "28px 0",
        position: "sticky", top: 0, height: "100vh",
    },
    sidebarLogo: {
        display: "flex", alignItems: "center", gap: "10px",
        padding: "0 24px 28px",
        borderBottom: "1px solid rgba(255,255,255,.07)",
        marginBottom: "16px",
    },
    logoIcon: {
        width: "36px", height: "36px", borderRadius: "10px",
        background: "linear-gradient(135deg, #10b981, #059669)",
        display: "flex", alignItems: "center", justifyContent: "center",
        color: "white", fontSize: "1rem",
    },
    logoText: { fontSize: "1.1rem", fontWeight: 700, color: "#f9fafb" },
    nav: { flex: 1, padding: "0 12px", display: "flex", flexDirection: "column", gap: "4px" },
    navItem: {
        display: "flex", alignItems: "center", gap: "10px",
        padding: "10px 14px", borderRadius: "10px",
        color: "#9ca3af", fontSize: "0.9rem", fontWeight: 500,
        cursor: "pointer", transition: "all 0.2s",
    },
    navItemActive: {
        background: "rgba(56,189,248,.12)", color: "#38bdf8",
        border: "1px solid rgba(56,189,248,.2)",
    },
    navIcon: { fontSize: "1rem" },
    logoutBtn: {
        margin: "0 12px",
        display: "flex", alignItems: "center", gap: "8px",
        padding: "10px 14px", borderRadius: "10px",
        background: "rgba(239,68,68,.1)", color: "#fca5a5",
        border: "1px solid rgba(239,68,68,.2)",
        fontSize: "0.9rem", fontWeight: 500, cursor: "pointer",
        transition: "all 0.2s",
    },
    main: { flex: 1, padding: "36px", overflowY: "auto", maxWidth: "100%" },

    // Header
    header: {
        display: "flex", alignItems: "center", justifyContent: "space-between",
        marginBottom: "28px", flexWrap: "wrap", gap: "16px",
    },
    headerTitle: { fontSize: "1.6rem", fontWeight: 700, color: "#f9fafb", marginBottom: "4px", margin: 0 },
    headerSub: { fontSize: "0.9rem", color: "#9ca3af", margin: 0, marginTop: "4px" },
    searchForm: { display: "flex", gap: "8px" },
    searchWrapper: { position: "relative", display: "flex", alignItems: "center" },
    searchIcon: {
        position: "absolute", left: "14px", color: "#6b7280", fontSize: "0.85rem",
    },
    searchInput: {
        padding: "10px 12px 10px 38px", borderRadius: "12px",
        background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.1)",
        color: "#f9fafb", fontSize: "0.88rem", outline: "none", width: "200px",
        transition: "all 0.3s",
    },
    searchBtn: {
        padding: "10px 20px", borderRadius: "12px",
        background: "linear-gradient(135deg, #38bdf8, #0ea5e9)",
        color: "white", fontSize: "0.88rem", fontWeight: 600,
        border: "none", cursor: "pointer", transition: "all 0.2s",
    },
    errorBanner: {
        background: "rgba(239,68,68,.1)", border: "1px solid rgba(239,68,68,.2)",
        borderRadius: "12px", padding: "14px 20px", marginBottom: "20px",
        color: "#fca5a5", fontSize: "0.9rem", fontWeight: 500,
    },

    // Quick Summary
    summaryCard: {
        background: "rgba(255,255,255,.04)", backdropFilter: "blur(16px)",
        borderRadius: "20px", padding: "28px",
        border: "1px solid rgba(255,255,255,.08)",
        marginBottom: "24px",
    },
    summaryHeader: {
        display: "flex", alignItems: "center", gap: "14px", marginBottom: "24px",
    },
    summaryEmoji: { fontSize: "2.4rem" },
    summaryTitle: { fontSize: "1.15rem", fontWeight: 700, color: "#f9fafb", margin: 0 },
    summaryLocation: {
        display: "flex", alignItems: "center", gap: "6px",
        fontSize: "0.82rem", color: "#9ca3af", marginTop: "4px",
    },
    summaryGrid: {
        display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
        gap: "14px",
    },
    summaryItem: {
        display: "flex", alignItems: "center", gap: "14px",
        background: "rgba(255,255,255,.04)", borderRadius: "14px",
        padding: "16px 18px", border: "1px solid rgba(255,255,255,.06)",
        transition: "all 0.3s",
    },
    summaryItemIcon: {
        width: "42px", height: "42px", borderRadius: "12px",
        background: "rgba(255,255,255,.06)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "1.1rem", flexShrink: 0,
    },
    summaryItemLabel: { fontSize: "0.75rem", color: "#9ca3af", fontWeight: 500, marginBottom: "2px" },
    summaryItemValue: { fontSize: "0.9rem", color: "#f3f4f6", fontWeight: 600 },

    // Hero Card
    heroCard: {
        borderRadius: "24px", padding: "0",
        marginBottom: "24px", overflow: "hidden",
        position: "relative",
    },
    heroOverlay: {
        position: "absolute", inset: 0,
        background: "linear-gradient(135deg, rgba(0,0,0,.2), transparent)",
        pointerEvents: "none",
    },
    heroContent: {
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "36px 40px 20px",
        position: "relative", zIndex: 1,
    },
    heroLeft: {},
    heroLocation: {
        display: "flex", alignItems: "center", gap: "6px",
        fontSize: "0.9rem", color: "rgba(255,255,255,.8)", marginBottom: "8px",
    },
    heroTemp: {
        fontSize: "4.5rem", fontWeight: 800, color: "white", lineHeight: 1,
        textShadow: "0 4px 20px rgba(0,0,0,.2)",
    },
    heroDesc: {
        fontSize: "1.15rem", color: "rgba(255,255,255,.9)",
        textTransform: "capitalize", marginTop: "8px", fontWeight: 500,
    },
    heroFeelsLike: {
        fontSize: "0.88rem", color: "rgba(255,255,255,.6)", marginTop: "4px",
    },
    heroRight: {},
    heroWeatherIcon: {
        width: "140px", height: "140px",
        filter: "drop-shadow(0 8px 20px rgba(0,0,0,.2))",
    },
    heroStrip: {
        display: "flex", alignItems: "center", justifyContent: "center",
        gap: "0", padding: "16px 20px",
        background: "rgba(0,0,0,.15)", backdropFilter: "blur(10px)",
        position: "relative", zIndex: 1, flexWrap: "wrap",
    },
    heroStripItem: {
        display: "flex", alignItems: "center", gap: "8px",
        fontSize: "0.82rem", color: "rgba(255,255,255,.85)",
        padding: "4px 16px",
    },
    heroStripDivider: {
        width: "1px", height: "20px", background: "rgba(255,255,255,.15)",
    },

    // Chart
    chartSection: { padding: "24px", marginBottom: "24px" },
    chartHeader: {
        display: "flex", alignItems: "center", justifyContent: "space-between",
        flexWrap: "wrap", gap: "16px", marginBottom: "20px",
    },
    chartHeaderLeft: { display: "flex", alignItems: "center", gap: "12px" },
    sectionIcon: {
        width: "42px", height: "42px", borderRadius: "12px",
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.1rem",
    },
    sectionTitle: { fontSize: "1.05rem", fontWeight: 600, color: "#f3f4f6", margin: 0, marginBottom: "2px" },
    sectionSub: { fontSize: "0.8rem", color: "#9ca3af", margin: 0 },
    chartLegend: { display: "flex", gap: "16px" },
    legendItem: { display: "flex", alignItems: "center", gap: "6px", fontSize: "0.78rem", color: "#9ca3af" },
    legendDot: { width: "8px", height: "8px", borderRadius: "50%" },
    chartWrap: {
        background: "rgba(255,255,255,.02)", borderRadius: "14px",
        padding: "20px", border: "1px solid rgba(255,255,255,.04)",
    },

    // Forecast
    forecastSection: { padding: "24px", marginBottom: "24px" },
    forecastHeader: {
        display: "flex", alignItems: "center", justifyContent: "space-between",
        marginBottom: "20px",
    },
    forecastGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
        gap: "14px",
    },
    dayCard: {
        background: "rgba(255,255,255,.04)", borderRadius: "16px",
        padding: "18px 14px", textAlign: "center",
        border: "1px solid rgba(255,255,255,.06)",
        transition: "all 0.3s", cursor: "default",
    },
    dayCardToday: {
        background: "rgba(56,189,248,.08)",
        border: "1px solid rgba(56,189,248,.2)",
        boxShadow: "0 0 20px rgba(56,189,248,.08)",
    },
    dayCardHover: {
        background: "rgba(255,255,255,.06)",
    },
    dayName: { fontSize: "0.88rem", fontWeight: 700, color: "#f3f4f6", marginBottom: "2px" },
    dayDate: { fontSize: "0.72rem", color: "#6b7280" },
    dayTemps: { display: "flex", justifyContent: "center", gap: "8px", marginBottom: "6px" },
    dayHigh: { fontSize: "0.82rem", fontWeight: 700, color: "#f9fafb", display: "flex", alignItems: "center", gap: "2px" },
    dayLow: { fontSize: "0.82rem", color: "#6b7280", display: "flex", alignItems: "center", gap: "2px" },
    dayDetailRow: {
        display: "flex", justifyContent: "center", alignItems: "center", gap: "4px",
        fontSize: "0.72rem", color: "#9ca3af", marginBottom: "2px",
    },
    dayRainBadge: {
        display: "inline-flex", alignItems: "center", gap: "4px",
        fontSize: "0.68rem", color: "#60a5fa", fontWeight: 600,
        background: "rgba(59,130,246,.12)", borderRadius: "100px",
        padding: "3px 10px", marginTop: "4px",
    },
    dayDesc: {
        fontSize: "0.68rem", color: "#6b7280", textTransform: "capitalize",
        marginTop: "6px", lineHeight: 1.3,
    },

    // Weekly Average Row
    avgRow: {
        display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
        gap: "14px", marginBottom: "24px",
    },
    avgCard: {
        borderRadius: "16px", padding: "22px 18px",
        border: "1px solid rgba(255,255,255,.06)",
        textAlign: "center", transition: "all 0.3s",
        backdropFilter: "blur(10px)",
    },
    avgIcon: { fontSize: "1.5rem", marginBottom: "10px" },
    avgValue: { fontSize: "1.5rem", fontWeight: 800, color: "#f9fafb", marginBottom: "4px" },
    avgLabel: { fontSize: "0.78rem", color: "#9ca3af", fontWeight: 500 },

    // Insights
    insightsSection: { padding: "24px", marginBottom: "24px" },
    insightsHeader: { display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" },
    insightsGrid: { display: "flex", flexDirection: "column", gap: "10px" },
    insightCard: {
        display: "flex", alignItems: "flex-start", gap: "14px",
        padding: "16px 18px", borderRadius: "14px",
        background: "rgba(255,255,255,.03)", border: "1px solid rgba(255,255,255,.05)",
        transition: "all 0.2s",
    },
    insightDot: {
        width: "10px", height: "10px", borderRadius: "50%", flexShrink: 0, marginTop: "5px",
    },
    insightTitle: { fontSize: "0.9rem", fontWeight: 600, color: "#f3f4f6", marginBottom: "4px" },
    insightText: { fontSize: "0.82rem", color: "#9ca3af", lineHeight: 1.5 },

    // Loading
    loadingCard: {
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        padding: "60px 20px", marginBottom: "24px",
        background: "rgba(255,255,255,.03)", borderRadius: "20px",
        border: "1px solid rgba(255,255,255,.06)",
    },
    loadingSpinner: {
        width: "40px", height: "40px",
        border: "3px solid rgba(255,255,255,.1)", borderTopColor: "#38bdf8",
        borderRadius: "50%", animation: "spin 0.8s linear infinite",
    },
};

export default Weather;
