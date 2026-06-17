import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
    FaSeedling, FaBug, FaWifi, FaCloudSun, FaThermometerHalf,
    FaTint, FaWind, FaSignOutAlt, FaLeaf, FaChartBar,
    FaExclamationTriangle, FaCheckCircle, FaInfoCircle,
    FaArrowUp, FaArrowDown, FaClock, FaSun, FaCloudRain
} from "react-icons/fa";
import axios from "axios";

const WEATHER_API_KEY = "5156d2d70132113a4c49731370df2bcc";
const API_BASE = process.env.REACT_APP_API_URL || "http://127.0.0.1:8000";

const fadeUp = {
    hidden: { opacity: 0, y: 30 },
    visible: (i) => ({
        opacity: 1, y: 0,
        transition: { delay: i * 0.1, duration: 0.6, ease: [0.22, 1, 0.36, 1] }
    }),
};

const SEVERITY_CONFIG = {
    healthy: { color: "#10b981", bg: "rgba(16,185,129,.12)", label: "Healthy", icon: <FaCheckCircle /> },
    mild: { color: "#f59e0b", bg: "rgba(245,158,11,.12)", label: "Mild", icon: <FaInfoCircle /> },
    moderate: { color: "#f97316", bg: "rgba(249,115,22,.12)", label: "Moderate", icon: <FaExclamationTriangle /> },
    severe: { color: "#ef4444", bg: "rgba(239,68,68,.12)", label: "Severe", icon: <FaExclamationTriangle /> },
};

function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
}

function timeAgo(dateStr) {
    if (!dateStr) return "";
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
}

function Dashboard() {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [weather, setWeather] = useState(null);
    const [forecast, setForecast] = useState([]);
    const [weatherLoading, setWeatherLoading] = useState(true);
    const [city, setCity] = useState("");
    const [cityInput, setCityInput] = useState("");
    const [weatherError, setWeatherError] = useState("");
    const [dashStats, setDashStats] = useState(null);
    const [statsLoading, setStatsLoading] = useState(true);


    // Auth guard + set city from user's registered location
    useEffect(() => {
        const stored = sessionStorage.getItem("user");
        if (!stored) {
            navigate("/login");
            return;
        }
        const parsed = JSON.parse(stored);
        setUser(parsed);
        if (parsed.city) {
            setCity(parsed.city);
            setCityInput(parsed.city);
        }
    }, [navigate]);

    // Fetch current weather
    useEffect(() => {
        if (!city) return;
        setWeatherLoading(true);
        setWeatherError("");
        axios.get(
            `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${WEATHER_API_KEY}&units=metric`
        )
            .then(res => { setWeather(res.data); setWeatherLoading(false); })
            .catch(() => { setWeatherError("City not found."); setWeatherLoading(false); });
    }, [city]);

    // Fetch 7-day forecast (5-day/3-hour API → average per day)
    useEffect(() => {
        if (!city) return;
        axios.get(
            `https://api.openweathermap.org/data/2.5/forecast?q=${city}&appid=${WEATHER_API_KEY}&units=metric`
        )
            .then(res => {
                const list = res.data.list;
                // Group by date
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
                    // Most frequent icon
                    const iconCounts = {};
                    items.forEach(i => {
                        const ic = i.weather[0].icon.replace("n", "d");
                        iconCounts[ic] = (iconCounts[ic] || 0) + 1;
                    });
                    const icon = Object.entries(iconCounts).sort((a, b) => b[1] - a[1])[0][0];
                    const desc = items[Math.floor(items.length / 2)].weather[0].description;
                    const dayName = new Date(date).toLocaleDateString("en", { weekday: "short" });
                    const dateLabel = new Date(date).toLocaleDateString("en", { month: "short", day: "numeric" });
                    return {
                        date, dayName, dateLabel, icon, desc,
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

    // Fetch dashboard stats from backend
    useEffect(() => {
        if (!user) return;
        setStatsLoading(true);
        axios.post(`${API_BASE}/dashboard-stats/`, { email: user.email })
            .then(res => { setDashStats(res.data); setStatsLoading(false); })
            .catch(() => { setDashStats(null); setStatsLoading(false); });
    }, [user]);

    const handleLogout = () => {
        sessionStorage.removeItem("user");
        navigate("/login");
    };

    const handleCitySearch = (e) => {
        e.preventDefault();
        if (cityInput.trim()) setCity(cityInput.trim());
    };

    // 7-day average computations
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

    if (!user) return null;

    const cropsMonitored = dashStats?.crops_monitored ?? 0;
    const diseaseAlerts = dashStats?.disease_alerts_count ?? 0;
    const totalScans = dashStats?.total_scans ?? 0;
    const totalRecs = dashStats?.total_recommendations ?? 0;

    const stats = [
        { label: "Crops Monitored", value: cropsMonitored, icon: <FaLeaf />, color: "#10b981", sub: dashStats?.crops_list?.slice(0, 3).join(", ") || "No crops yet" },
        { label: "Disease Alerts", value: diseaseAlerts, icon: <FaBug />, color: "#f59e0b", sub: diseaseAlerts > 0 ? "Requires attention" : "All healthy" },
        { label: "Total Scans", value: totalScans, icon: <FaWifi />, color: "#6366f1", sub: `${totalRecs} recommendations` },
        { label: "Weather Forecast", value: weeklyAvg ? `${weeklyAvg.temp}°` : "—", icon: <FaCloudSun />, color: "#38bdf8", sub: weeklyAvg ? `7-day avg • ${weeklyAvg.humidity}% hum` : "Loading..." },
    ];

    const features = [
        {
            icon: <FaSeedling />, color: "#10b981", title: "Crop Recommendation",
            desc: "Get AI-powered crop suggestions tailored to your soil and climate conditions.",
            badge: "AI Powered", path: "/crop-recommendation",
        },
        {
            icon: <FaBug />, color: "#f59e0b", title: "Disease Detection",
            desc: "Upload a photo of your crop and detect diseases with 95% accuracy.",
            badge: "Image AI", path: "/disease-detection",
        },
    ];

    // SVG Mini Chart for 7-day forecast
    const TempChart = () => {
        if (!forecast.length) return null;
        const W = 360, H = 100, PAD = 20;
        const temps = forecast.map(d => d.avgTemp);
        const minT = Math.min(...temps) - 2;
        const maxT = Math.max(...temps) + 2;
        const range = maxT - minT || 1;
        const stepX = (W - PAD * 2) / (temps.length - 1 || 1);
        const points = temps.map((t, i) => ({
            x: PAD + i * stepX,
            y: PAD + (1 - (t - minT) / range) * (H - PAD * 2),
        }));
        const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
        const areaPath = `${linePath} L ${points[points.length - 1].x} ${H} L ${points[0].x} ${H} Z`;
        return (
            <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} style={{ overflow: "visible" }}>
                <defs>
                    <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                    </linearGradient>
                </defs>
                <path d={areaPath} fill="url(#tempGrad)" />
                <path d={linePath} fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                {points.map((p, i) => (
                    <g key={i}>
                        <circle cx={p.x} cy={p.y} r="4" fill="#111827" stroke="#34d399" strokeWidth="2" />
                        <text x={p.x} y={p.y - 10} textAnchor="middle" fill="#d1d5db" fontSize="10" fontWeight="600">
                            {temps[i]}°
                        </text>
                        <text x={p.x} y={H + 14} textAnchor="middle" fill="#6b7280" fontSize="9">
                            {forecast[i].dayName}
                        </text>
                    </g>
                ))}
            </svg>
        );
    };

    return (
        <div style={styles.page}>
            {/* ===== Sidebar ===== */}
            <aside style={styles.sidebar}>
                <div style={styles.sidebarLogo}>
                    <div style={styles.logoIcon}><FaSeedling /></div>
                    <span style={styles.logoText}>Smart Agri</span>
                </div>
                <nav style={styles.nav}>
                    {[
                        { icon: <FaChartBar />, label: "Dashboard", path: "/dashboard", active: true },
                        { icon: <FaSeedling />, label: "Crops", path: "/crop-recommendation" },
                        { icon: <FaBug />, label: "Diseases", path: "/disease-detection" },
                        { icon: <FaCloudSun />, label: "Weather", path: "/weather" },
                    ].map((item, i) => (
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
                <div style={styles.header}>
                    <div>
                        <h1 style={styles.headerTitle}>{getGreeting()}, {user.name.split(" ")[0]} 👋</h1>
                        <p style={styles.headerSub}>Here's what's happening on your farm today.</p>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <div style={styles.liveBadge}>
                            <span style={styles.liveDot} /> Live
                        </div>
                        <div style={styles.avatar}>{user.name[0].toUpperCase()}</div>
                    </div>
                </div>

                {/* Stats Row */}
                <div style={styles.statsGrid}>
                    {stats.map((s, i) => (
                        <motion.div
                            key={i} className="glass-card" style={styles.statCard}
                            custom={i} initial="hidden" animate="visible" variants={fadeUp}
                            whileHover={{ y: -4, boxShadow: "0 12px 40px rgba(0,0,0,.3)" }}
                        >
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
                                <div style={{ ...styles.statIcon, background: `${s.color}1a`, color: s.color }}>
                                    {s.icon}
                                </div>
                                {statsLoading && <span style={styles.miniSpinner} />}
                            </div>
                            <div style={styles.statValue}>{statsLoading ? "—" : s.value}</div>
                            <div style={styles.statLabel}>{s.label}</div>
                            <div style={styles.statSub}>{s.sub}</div>
                        </motion.div>
                    ))}
                </div>

                {/* ===== 7-Day Weather Forecast ===== */}
                <motion.div
                    className="glass-card" style={styles.forecastSection}
                    initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4, duration: 0.7 }}
                >
                    <div style={styles.sectionHeaderRow}>
                        <div style={styles.sectionHeaderLeft}>
                            <div style={{ ...styles.sectionIcon, background: "rgba(56,189,248,.12)", color: "#38bdf8" }}>
                                <FaCloudSun />
                            </div>
                            <div>
                                <h3 style={styles.sectionTitle}>7-Day Weather Forecast</h3>
                                <p style={styles.sectionSub}>{city ? `${city} • Last 7 days average` : "Enter your city"}</p>
                            </div>
                        </div>
                        <form onSubmit={handleCitySearch} style={styles.cityForm}>
                            <input
                                style={styles.cityInput}
                                value={cityInput}
                                onChange={e => setCityInput(e.target.value)}
                                placeholder="Search city..."
                            />
                            <button type="submit" style={styles.cityBtn}>Go</button>
                        </form>
                    </div>

                    {weatherError && city && (
                        <p style={{ color: "#fca5a5", fontSize: "0.88rem", padding: "0 24px 16px" }}>{weatherError}</p>
                    )}

                    {/* Current Weather + Weekly Average */}
                    <div style={styles.weatherRow}>
                        {/* Current */}
                        {weather && !weatherLoading && (
                            <motion.div style={styles.currentWeatherCard}
                                initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.5 }}>
                                <div style={styles.cwHeader}>
                                    <span style={styles.cwLabel}>Now</span>
                                    <span style={styles.cwCity}>{weather.name}, {weather.sys.country}</span>
                                </div>
                                <div style={styles.cwMain}>
                                    <img
                                        src={`https://openweathermap.org/img/wn/${weather.weather[0].icon}@2x.png`}
                                        alt="weather icon" style={{ width: 64, height: 64 }}
                                    />
                                    <div>
                                        <div style={styles.cwTemp}>{Math.round(weather.main.temp)}°C</div>
                                        <div style={styles.cwDesc}>{weather.weather[0].description}</div>
                                    </div>
                                </div>
                                <div style={styles.cwStats}>
                                    <div style={styles.cwStat}>
                                        <FaThermometerHalf style={{ color: "#f87171", fontSize: "0.85rem" }} />
                                        <span>Feels {Math.round(weather.main.feels_like)}°C</span>
                                    </div>
                                    <div style={styles.cwStat}>
                                        <FaTint style={{ color: "#60a5fa", fontSize: "0.85rem" }} />
                                        <span>{weather.main.humidity}%</span>
                                    </div>
                                    <div style={styles.cwStat}>
                                        <FaWind style={{ color: "#a78bfa", fontSize: "0.85rem" }} />
                                        <span>{weather.wind.speed} m/s</span>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Weekly Average Summary */}
                        {weeklyAvg && (
                            <motion.div style={styles.avgCard}
                                initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.6 }}>
                                <div style={styles.avgTitle}>📊 7-Day Average</div>
                                <div style={styles.avgGrid}>
                                    <div style={styles.avgItem}>
                                        <FaThermometerHalf style={{ color: "#f87171" }} />
                                        <div style={styles.avgValue}>{weeklyAvg.temp}°C</div>
                                        <div style={styles.avgLabel}>Avg Temp</div>
                                    </div>
                                    <div style={styles.avgItem}>
                                        <FaTint style={{ color: "#60a5fa" }} />
                                        <div style={styles.avgValue}>{weeklyAvg.humidity}%</div>
                                        <div style={styles.avgLabel}>Avg Humidity</div>
                                    </div>
                                    <div style={styles.avgItem}>
                                        <FaWind style={{ color: "#a78bfa" }} />
                                        <div style={styles.avgValue}>{weeklyAvg.wind} m/s</div>
                                        <div style={styles.avgLabel}>Avg Wind</div>
                                    </div>
                                    <div style={styles.avgItem}>
                                        <FaCloudRain style={{ color: "#38bdf8" }} />
                                        <div style={styles.avgValue}>{weeklyAvg.rain} mm</div>
                                        <div style={styles.avgLabel}>Total Rain</div>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </div>

                    {/* Temperature Trend Chart */}
                    {forecast.length > 0 && (
                        <div style={styles.chartWrap}>
                            <div style={styles.chartLabel}>🌡️ Temperature Trend</div>
                            <TempChart />
                        </div>
                    )}

                    {/* Daily Forecast Cards */}
                    {forecast.length > 0 && (
                        <div style={styles.forecastGrid}>
                            {forecast.map((day, i) => (
                                <motion.div key={day.date} style={{
                                    ...styles.dayCard,
                                    ...(i === 0 ? styles.dayCardToday : {}),
                                }}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.5 + i * 0.08 }}
                                >
                                    <div style={styles.dayName}>{i === 0 ? "Today" : day.dayName}</div>
                                    <div style={styles.dayDate}>{day.dateLabel}</div>
                                    <img
                                        src={`https://openweathermap.org/img/wn/${day.icon}@2x.png`}
                                        alt={day.desc} style={{ width: 44, height: 44, margin: "4px 0" }}
                                    />
                                    <div style={styles.dayTemps}>
                                        <span style={styles.dayHigh}><FaArrowUp style={{ fontSize: "0.55rem" }} /> {day.maxTemp}°</span>
                                        <span style={styles.dayLow}><FaArrowDown style={{ fontSize: "0.55rem" }} /> {day.minTemp}°</span>
                                    </div>
                                    <div style={styles.dayHumidity}>
                                        <FaTint style={{ fontSize: "0.6rem", color: "#60a5fa" }} /> {day.avgHumidity}%
                                    </div>
                                    <div style={styles.dayDesc}>{day.desc}</div>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </motion.div>

                {/* ===== Disease Alerts + Quick Actions Row ===== */}
                <div style={styles.twoCol}>
                    {/* Disease Alerts */}
                    <motion.div
                        className="glass-card" style={styles.alertsCard}
                        initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.6, duration: 0.7 }}
                    >
                        <div style={styles.alertsHeader}>
                            <div style={{ ...styles.sectionIcon, background: "rgba(245,158,11,.12)", color: "#f59e0b" }}>
                                <FaBug />
                            </div>
                            <div>
                                <h3 style={styles.sectionTitle}>Disease Alerts</h3>
                                <p style={styles.sectionSub}>
                                    {diseaseAlerts > 0 ? `${diseaseAlerts} issue${diseaseAlerts > 1 ? "s" : ""} detected` : "No issues detected"}
                                </p>
                            </div>
                        </div>

                        {dashStats?.disease_alerts?.length > 0 ? (
                            <div style={styles.alertsList}>
                                {dashStats.disease_alerts.map((alert, i) => {
                                    const sev = SEVERITY_CONFIG[alert.severity] || SEVERITY_CONFIG.mild;
                                    return (
                                        <motion.div key={i} style={styles.alertItem}
                                            initial={{ opacity: 0, x: -16 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            transition={{ delay: 0.7 + i * 0.08 }}>
                                            <div style={{ ...styles.alertDot, background: sev.color }} />
                                            <div style={{ flex: 1 }}>
                                                <div style={styles.alertName}>{alert.disease}</div>
                                                <div style={styles.alertMeta}>
                                                    <span>🌿 {alert.plant}</span>
                                                    <span>•</span>
                                                    <span style={{ color: sev.color }}>{sev.label}</span>
                                                    <span>•</span>
                                                    <span>{alert.confidence}% confidence</span>
                                                </div>
                                            </div>
                                            <div style={styles.alertTime}>
                                                <FaClock style={{ fontSize: "0.65rem" }} />
                                                {timeAgo(alert.scanned_at)}
                                            </div>
                                        </motion.div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div style={styles.emptyAlerts}>
                                <div style={{ fontSize: "2.5rem", marginBottom: "12px" }}>🛡️</div>
                                <p style={{ color: "#9ca3af", fontSize: "0.9rem" }}>No disease alerts yet.</p>
                                <p style={{ color: "#6b7280", fontSize: "0.8rem" }}>
                                    Upload a plant leaf image in <strong>Disease Detection</strong> to get started.
                                </p>
                                <button
                                    onClick={() => navigate("/disease-detection")}
                                    style={styles.scanBtn}
                                >
                                    <FaBug /> Scan Now
                                </button>
                            </div>
                        )}
                    </motion.div>

                    {/* Quick Features */}
                    <div style={styles.featuresList}>
                        <motion.div style={styles.featureSectionLabel}
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>
                            ⚡ Quick Actions
                        </motion.div>
                        {features.map((f, i) => (
                            <motion.div
                                key={i} className="glass-card" style={styles.featureRow}
                                custom={i + 4} initial="hidden" animate="visible" variants={fadeUp}
                                whileHover={{ x: 6, boxShadow: "0 8px 30px rgba(0,0,0,.25)" }}
                                onClick={() => f.path && navigate(f.path)}
                            >
                                <div style={{ ...styles.featureIcon, background: `${f.color}1a`, color: f.color }}>
                                    {f.icon}
                                </div>
                                <div style={{ flex: 1 }}>
                                    <div style={styles.featureTitle}>{f.title}</div>
                                    <div style={styles.featureDesc}>{f.desc}</div>
                                </div>
                                <span style={{ ...styles.featureBadge, background: `${f.color}1a`, color: f.color }}>
                                    {f.badge}
                                </span>
                            </motion.div>
                        ))}

                        {/* Recent Activity */}
                        {dashStats?.recent_scans?.length > 0 && (
                            <motion.div className="glass-card" style={styles.recentCard}
                                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.8 }}>
                                <div style={styles.recentTitle}>🕐 Recent Activity</div>
                                {dashStats.recent_scans.slice(0, 5).map((scan, i) => {
                                    const sev = SEVERITY_CONFIG[scan.severity] || SEVERITY_CONFIG.mild;
                                    return (
                                        <div key={i} style={styles.recentItem}>
                                            <div style={{
                                                ...styles.recentDot,
                                                background: sev.color,
                                            }} />
                                            <div style={{ flex: 1 }}>
                                                <div style={styles.recentName}>
                                                    {scan.disease}
                                                    <span style={{ ...styles.recentBadge, color: sev.color, background: sev.bg }}>
                                                        {sev.label}
                                                    </span>
                                                </div>
                                                <div style={styles.recentMeta}>{scan.plant} • {timeAgo(scan.scanned_at)}</div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </motion.div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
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
        background: "rgba(16,185,129,.12)", color: "#34d399",
        border: "1px solid rgba(16,185,129,.2)",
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
    header: {
        display: "flex", alignItems: "center", justifyContent: "space-between",
        marginBottom: "32px",
    },
    headerTitle: { fontSize: "1.6rem", fontWeight: 700, color: "#f9fafb", marginBottom: "4px" },
    headerSub: { fontSize: "0.9rem", color: "#9ca3af" },
    liveBadge: {
        display: "flex", alignItems: "center", gap: "6px",
        padding: "6px 14px", borderRadius: "100px",
        background: "rgba(16,185,129,.08)", border: "1px solid rgba(16,185,129,.2)",
        color: "#34d399", fontSize: "0.78rem", fontWeight: 600,
    },
    liveDot: {
        width: "7px", height: "7px", borderRadius: "50%",
        background: "#34d399", animation: "pulse-dot 2s infinite",
    },
    avatar: {
        width: "44px", height: "44px", borderRadius: "50%",
        background: "linear-gradient(135deg, #10b981, #059669)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontWeight: 700, fontSize: "1.1rem", color: "white",
    },
    statsGrid: {
        display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
        gap: "16px", marginBottom: "28px",
    },
    statCard: {
        padding: "22px 20px",
    },
    statIcon: {
        width: "44px", height: "44px", borderRadius: "12px",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "1.2rem",
    },
    statValue: { fontSize: "2rem", fontWeight: 800, color: "#f9fafb", marginBottom: "2px" },
    statLabel: { fontSize: "0.82rem", color: "#9ca3af", fontWeight: 500 },
    statSub: { fontSize: "0.72rem", color: "#6b7280", marginTop: "6px" },
    miniSpinner: {
        width: "14px", height: "14px",
        border: "2px solid rgba(255,255,255,.1)", borderTopColor: "#34d399",
        borderRadius: "50%", display: "inline-block", animation: "spin 0.7s linear infinite",
    },

    // Forecast Section
    forecastSection: { padding: "24px", marginBottom: "28px" },
    sectionHeaderRow: {
        display: "flex", alignItems: "center", justifyContent: "space-between",
        flexWrap: "wrap", gap: "16px", marginBottom: "20px",
    },
    sectionHeaderLeft: { display: "flex", alignItems: "center", gap: "12px" },
    sectionIcon: {
        width: "42px", height: "42px", borderRadius: "12px",
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.1rem",
    },
    sectionTitle: { fontSize: "1.05rem", fontWeight: 600, color: "#f3f4f6", margin: 0, marginBottom: "2px" },
    sectionSub: { fontSize: "0.8rem", color: "#9ca3af", margin: 0 },
    cityForm: { display: "flex", gap: "8px" },
    cityInput: {
        padding: "8px 12px", borderRadius: "8px",
        background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.1)",
        color: "#f9fafb", fontSize: "0.85rem", outline: "none", width: "160px",
    },
    cityBtn: {
        padding: "8px 14px", borderRadius: "8px",
        background: "linear-gradient(135deg, #10b981, #059669)",
        color: "white", fontSize: "0.85rem", fontWeight: 600,
        border: "none", cursor: "pointer",
    },

    // Current weather
    weatherRow: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "20px" },
    currentWeatherCard: {
        background: "rgba(255,255,255,.04)", borderRadius: "14px",
        padding: "18px 20px", border: "1px solid rgba(255,255,255,.06)",
    },
    cwHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" },
    cwLabel: {
        fontSize: "0.72rem", fontWeight: 600, padding: "3px 10px", borderRadius: "100px",
        background: "rgba(16,185,129,.12)", color: "#34d399",
    },
    cwCity: { fontSize: "0.8rem", color: "#9ca3af" },
    cwMain: { display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" },
    cwTemp: { fontSize: "2.2rem", fontWeight: 800, color: "#f9fafb", lineHeight: 1 },
    cwDesc: { fontSize: "0.85rem", color: "#9ca3af", textTransform: "capitalize", marginTop: "2px" },
    cwStats: { display: "flex", gap: "16px", flexWrap: "wrap" },
    cwStat: { display: "flex", alignItems: "center", gap: "6px", fontSize: "0.8rem", color: "#d1d5db" },

    // Weekly Average
    avgCard: {
        background: "rgba(255,255,255,.04)", borderRadius: "14px",
        padding: "18px 20px", border: "1px solid rgba(255,255,255,.06)",
    },
    avgTitle: { fontSize: "0.9rem", fontWeight: 600, color: "#f3f4f6", marginBottom: "14px" },
    avgGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" },
    avgItem: {
        display: "flex", flexDirection: "column", alignItems: "center", gap: "4px",
        padding: "10px", borderRadius: "10px", background: "rgba(255,255,255,.03)",
    },
    avgValue: { fontSize: "1.1rem", fontWeight: 700, color: "#f9fafb" },
    avgLabel: { fontSize: "0.68rem", color: "#9ca3af" },

    // Chart
    chartWrap: {
        background: "rgba(255,255,255,.03)", borderRadius: "12px",
        padding: "16px 20px", marginBottom: "20px", border: "1px solid rgba(255,255,255,.05)",
    },
    chartLabel: { fontSize: "0.82rem", fontWeight: 600, color: "#d1d5db", marginBottom: "12px" },

    // Daily forecast
    forecastGrid: {
        display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))",
        gap: "10px",
    },
    dayCard: {
        background: "rgba(255,255,255,.03)", borderRadius: "12px",
        padding: "14px 10px", textAlign: "center",
        border: "1px solid rgba(255,255,255,.04)", transition: "all 0.3s",
    },
    dayCardToday: {
        background: "rgba(16,185,129,.06)", border: "1px solid rgba(16,185,129,.15)",
    },
    dayName: { fontSize: "0.82rem", fontWeight: 600, color: "#f3f4f6", marginBottom: "2px" },
    dayDate: { fontSize: "0.68rem", color: "#6b7280" },
    dayTemps: { display: "flex", justifyContent: "center", gap: "8px", marginBottom: "2px" },
    dayHigh: { fontSize: "0.78rem", fontWeight: 600, color: "#f9fafb", display: "flex", alignItems: "center", gap: "2px" },
    dayLow: { fontSize: "0.78rem", color: "#6b7280", display: "flex", alignItems: "center", gap: "2px" },
    dayHumidity: { fontSize: "0.7rem", color: "#9ca3af", display: "flex", justifyContent: "center", alignItems: "center", gap: "3px" },
    dayDesc: {
        fontSize: "0.65rem", color: "#6b7280", textTransform: "capitalize",
        marginTop: "4px", lineHeight: 1.3,
    },

    // Two col
    twoCol: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", alignItems: "start" },

    // Alerts
    alertsCard: { padding: "24px" },
    alertsHeader: { display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" },
    alertsList: { display: "flex", flexDirection: "column", gap: "8px" },
    alertItem: {
        display: "flex", alignItems: "center", gap: "12px",
        padding: "12px 14px", borderRadius: "10px",
        background: "rgba(255,255,255,.03)", border: "1px solid rgba(255,255,255,.05)",
        transition: "all 0.2s",
    },
    alertDot: { width: "8px", height: "8px", borderRadius: "50%", flexShrink: 0 },
    alertName: { fontSize: "0.88rem", fontWeight: 600, color: "#f3f4f6", marginBottom: "3px" },
    alertMeta: {
        display: "flex", alignItems: "center", gap: "6px",
        fontSize: "0.72rem", color: "#9ca3af",
    },
    alertTime: {
        display: "flex", alignItems: "center", gap: "4px",
        fontSize: "0.7rem", color: "#6b7280", whiteSpace: "nowrap",
    },
    emptyAlerts: {
        textAlign: "center", padding: "20px 0",
    },
    scanBtn: {
        marginTop: "14px",
        display: "inline-flex", alignItems: "center", gap: "8px",
        padding: "10px 20px", borderRadius: "10px",
        background: "linear-gradient(135deg, #f59e0b, #d97706)",
        color: "white", fontSize: "0.85rem", fontWeight: 600,
        border: "none", cursor: "pointer", transition: "all 0.2s",
    },

    // Features
    featuresList: { display: "flex", flexDirection: "column", gap: "14px" },
    featureSectionLabel: {
        fontSize: "0.85rem", fontWeight: 600, color: "#d1d5db",
        marginBottom: "4px",
    },
    featureRow: {
        padding: "16px 18px",
        display: "flex", alignItems: "center", gap: "14px",
        cursor: "pointer", transition: "all 0.3s",
    },
    featureIcon: {
        width: "40px", height: "40px", borderRadius: "10px", flexShrink: 0,
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1rem",
    },
    featureTitle: { fontSize: "0.92rem", fontWeight: 600, color: "#f3f4f6", marginBottom: "2px" },
    featureDesc: { fontSize: "0.78rem", color: "#9ca3af", lineHeight: 1.4 },
    featureBadge: {
        fontSize: "0.7rem", fontWeight: 600, padding: "3px 9px",
        borderRadius: "100px", whiteSpace: "nowrap",
    },

    // Recent Activity
    recentCard: { padding: "18px 20px" },
    recentTitle: { fontSize: "0.9rem", fontWeight: 600, color: "#f3f4f6", marginBottom: "14px" },
    recentItem: {
        display: "flex", alignItems: "center", gap: "10px",
        padding: "8px 0",
        borderBottom: "1px solid rgba(255,255,255,.04)",
    },
    recentDot: { width: "6px", height: "6px", borderRadius: "50%", flexShrink: 0 },
    recentName: {
        fontSize: "0.82rem", fontWeight: 600, color: "#d1d5db",
        display: "flex", alignItems: "center", gap: "8px",
    },
    recentBadge: {
        fontSize: "0.62rem", fontWeight: 600, padding: "2px 7px",
        borderRadius: "100px",
    },
    recentMeta: { fontSize: "0.7rem", color: "#6b7280", marginTop: "2px" },
};

export default Dashboard;
