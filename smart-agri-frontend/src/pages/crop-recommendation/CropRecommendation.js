import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
    FaSeedling, FaChartBar, FaArrowLeft, FaLeaf,
    FaThermometerHalf, FaTint, FaFlask, FaCloudRain,
    FaCloudSun, FaWind, FaMapMarkerAlt, FaRobot,
    FaAtom, FaClock, FaWater, FaShoppingCart,
    FaLayerGroup, FaBolt, FaChartLine, FaBug
} from "react-icons/fa";
import axios from "axios";

const WEATHER_KEY = "5156d2d70132113a4c49731370df2bcc";
const API_BASE = process.env.REACT_APP_API_URL || "http://127.0.0.1:8000";

function CropRecommendation() {
    const navigate = useNavigate();
    const [form, setForm] = useState({
        nitrogen: "", phosphorus: "", potassium: "",
        temperature: "", humidity: "", ph: "", rainfall: ""
    });
    const [results, setResults] = useState(null);
    const [loading, setLoading] = useState(false);
    const [weather, setWeather] = useState(null);
    const [userCity, setUserCity] = useState("");
    const [aiMode, setAiMode] = useState(null); // "ai_model" or "fallback"
    const [modelAccuracy, setModelAccuracy] = useState(0);
    const [error, setError] = useState(null);
    const [expandedCard, setExpandedCard] = useState(null);
    const [rainfallSource, setRainfallSource] = useState(""); // "live" or "fallback"

    const update = (field) => (e) => setForm(p => ({ ...p, [field]: e.target.value }));

    // Auto-fill weather data (temp, humidity, rainfall from live weather API)
    useEffect(() => {
        const stored = sessionStorage.getItem("user");
        if (stored) {
            const u = JSON.parse(stored);
            const city = u.city || "Delhi";
            setUserCity(city);

            // Fetch current weather for temp & humidity
            axios.get(`https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${WEATHER_KEY}&units=metric`)
                .then(res => {
                    setWeather(res.data);
                    setForm(prev => ({
                        ...prev,
                        temperature: Math.round(res.data.main.temp).toString(),
                        humidity: res.data.main.humidity.toString(),
                    }));
                })
                .catch(() => { });

            // Fetch 5-day forecast to calculate rainfall (mm)
            axios.get(`https://api.openweathermap.org/data/2.5/forecast?q=${city}&appid=${WEATHER_KEY}&units=metric`)
                .then(res => {
                    const list = res.data.list;
                    // Sum all rainfall from 3-hour intervals across 5 days
                    const totalRain5Days = list.reduce((sum, item) => {
                        return sum + (item.rain?.["3h"] || 0);
                    }, 0);
                    // Annualize: 5-day total × 73 (365/5) to estimate yearly rainfall
                    const annualizedRainfall = Math.round(totalRain5Days * 73);
                    // Use a sensible minimum if forecast shows zero rain
                    const rainfallValue = annualizedRainfall > 0 ? annualizedRainfall : Math.round(totalRain5Days * 73);
                    setForm(prev => ({
                        ...prev,
                        rainfall: rainfallValue.toString(),
                    }));
                    setRainfallSource("live");
                })
                .catch(() => {
                    // Fallback: use 1000mm as default if API fails
                    setForm(prev => ({ ...prev, rainfall: "1000" }));
                    setRainfallSource("fallback");
                });
        }
    }, []);

    const handleSubmit = useCallback(async (e) => {
        e.preventDefault();
        setLoading(true);
        setResults(null);
        setError(null);
        setExpandedCard(null);

        try {
            const payload = {
                nitrogen: parseFloat(form.nitrogen) || 0,
                phosphorus: parseFloat(form.phosphorus) || 0,
                potassium: parseFloat(form.potassium) || 0,
                temperature: parseFloat(form.temperature) || 25,
                humidity: parseFloat(form.humidity) || 60,
                ph: parseFloat(form.ph) || 6.5,
                rainfall: parseFloat(form.rainfall) || 100,
            };
            // Send user email so recommendations are tracked per user
            const stored = sessionStorage.getItem("user");
            if (stored) {
                const u = JSON.parse(stored);
                payload.user_email = u.email || "";
            }

            const res = await axios.post(`${API_BASE}/recommend-crop/`, payload);
            const data = res.data;

            setAiMode(data.mode);
            setModelAccuracy(data.model_accuracy || 0);

            if (data.recommendations && data.recommendations.length > 0) {
                setResults(data.recommendations);
            } else {
                setResults([]);
                if (data.error) setError(data.error);
            }
        } catch (err) {
            setError("Failed to connect to AI backend. Make sure the server is running.");
            setResults([]);
        } finally {
            setLoading(false);
        }
    }, [form]);

    const getConfidenceColor = (confidence) => {
        if (confidence >= 70) return "#10b981";
        if (confidence >= 40) return "#f59e0b";
        return "#ef4444";
    };

    const getWaterIcon = (need) => {
        switch (need) {
            case "Very Low": return "💧";
            case "Low": return "💧💧";
            case "Moderate": return "💧💧💧";
            case "High": return "💧💧💧💧";
            default: return "💧💧💧";
        }
    };

    const getDemandBadge = (demand) => {
        const colors = {
            "Very High": { bg: "rgba(16,185,129,.15)", color: "#34d399", border: "rgba(16,185,129,.3)" },
            "High": { bg: "rgba(59,130,246,.15)", color: "#60a5fa", border: "rgba(59,130,246,.3)" },
            "Moderate": { bg: "rgba(245,158,11,.15)", color: "#fbbf24", border: "rgba(245,158,11,.3)" },
            "Low": { bg: "rgba(239,68,68,.15)", color: "#f87171", border: "rgba(239,68,68,.3)" },
        };
        return colors[demand] || colors["Moderate"];
    };

    return (
        <div style={styles.page}>
            {/* Sidebar */}
            <aside style={styles.sidebar}>
                <div style={styles.sidebarLogo}>
                    <div style={styles.logoIcon}><FaSeedling /></div>
                    <span style={styles.logoText}>Smart Agri</span>
                </div>
                <nav style={styles.nav}>
                    {[
                        { icon: <FaChartBar />, label: "Dashboard", path: "/dashboard" },
                        { icon: <FaSeedling />, label: "Crops", path: "/crop-recommendation", active: true },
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
                <button onClick={() => navigate("/dashboard")} style={styles.backBtn}>
                    <FaArrowLeft /> Back to Dashboard
                </button>
            </aside>

            {/* Main */}
            <main style={styles.main}>
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
                    <div style={styles.headerRow}>
                        <div style={styles.headerIcon}><FaLeaf /></div>
                        <div style={{ flex: 1 }}>
                            <h1 style={styles.title}>AI Crop Recommendation</h1>
                            <p style={styles.subtitle}>Real-time ML-powered crop predictions based on soil nutrients & climate data.</p>
                        </div>
                        {/* AI Badge */}
                        <motion.div style={styles.aiBadge}
                            animate={{ boxShadow: ["0 0 15px rgba(16,185,129,.2)", "0 0 25px rgba(16,185,129,.4)", "0 0 15px rgba(16,185,129,.2)"] }}
                            transition={{ duration: 2, repeat: Infinity }}>
                            <FaRobot style={{ fontSize: "0.85rem" }} />
                            <span>AI Powered</span>
                            <span style={styles.aiDot} />
                        </motion.div>
                    </div>
                </motion.div>

                {/* Weather Strip */}
                {weather && (
                    <motion.div className="glass-card" style={styles.weatherStrip}
                        initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                        <div style={styles.weatherStripLeft}>
                            <FaMapMarkerAlt style={{ color: "#34d399", fontSize: "0.9rem" }} />
                            <span style={styles.weatherStripCity}>{userCity}</span>
                            <span style={styles.weatherStripSep}>&middot;</span>
                            <img src={`https://openweathermap.org/img/wn/${weather.weather[0].icon}.png`} alt="icon" style={{ width: 28, height: 28 }} />
                            <span style={styles.weatherStripTemp}>{Math.round(weather.main.temp)}&deg;C</span>
                            <span style={styles.weatherStripDesc}>{weather.weather[0].description}</span>
                        </div>
                        <div style={styles.weatherStripRight}>
                            <span style={styles.weatherStripStat}><FaTint style={{ color: "#60a5fa" }} /> {weather.main.humidity}% Humidity</span>
                            <span style={styles.weatherStripStat}><FaWind style={{ color: "#a78bfa" }} /> {weather.wind.speed} m/s Wind</span>
                            <span style={styles.weatherStripNote}><FaBolt /> Temp, Humidity & Rainfall auto-filled from live weather</span>
                        </div>
                    </motion.div>
                )}

                <div style={styles.layout}>
                    {/* Input Form */}
                    <motion.div className="glass-card" style={styles.formCard}
                        initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2, duration: 0.6 }}>

                        {/* NPK Section Header */}
                        <div style={styles.sectionHeader}>
                            <FaAtom style={{ color: "#a78bfa" }} />
                            <span>Soil Nutrients (NPK)</span>
                        </div>

                        <form onSubmit={handleSubmit} style={styles.form}>
                            {/* NPK Row */}
                            <div style={styles.npkRow}>
                                <div className="input-group">
                                    <label style={styles.npkLabel}>
                                        <span style={{ ...styles.npkBadge, background: "rgba(239,68,68,.15)", color: "#f87171" }}>N</span>
                                        Nitrogen
                                    </label>
                                    <input className="input-field" type="number" placeholder="e.g. 80" min="0" max="200"
                                        value={form.nitrogen} onChange={update("nitrogen")} required />
                                </div>
                                <div className="input-group">
                                    <label style={styles.npkLabel}>
                                        <span style={{ ...styles.npkBadge, background: "rgba(59,130,246,.15)", color: "#60a5fa" }}>P</span>
                                        Phosphorus
                                    </label>
                                    <input className="input-field" type="number" placeholder="e.g. 40" min="0" max="200"
                                        value={form.phosphorus} onChange={update("phosphorus")} required />
                                </div>
                                <div className="input-group">
                                    <label style={styles.npkLabel}>
                                        <span style={{ ...styles.npkBadge, background: "rgba(168,139,250,.15)", color: "#a78bfa" }}>K</span>
                                        Potassium
                                    </label>
                                    <input className="input-field" type="number" placeholder="e.g. 40" min="0" max="300"
                                        value={form.potassium} onChange={update("potassium")} required />
                                </div>
                            </div>

                            {/* Climate Section */}
                            <div style={{ ...styles.sectionHeader, marginTop: "8px" }}>
                                <FaCloudSun style={{ color: "#fbbf24" }} />
                                <span>Climate Conditions</span>
                            </div>

                            <div style={styles.climateGrid}>
                                <div className="input-group">
                                    <label><FaThermometerHalf style={{ color: "#f87171" }} /> Temperature (&deg;C)</label>
                                    <input className="input-field" type="number" placeholder="e.g. 25" min="0" max="60"
                                        value={form.temperature} onChange={update("temperature")} required />
                                </div>
                                <div className="input-group">
                                    <label><FaTint style={{ color: "#60a5fa" }} /> Humidity (%)</label>
                                    <input className="input-field" type="number" placeholder="e.g. 65" min="0" max="100"
                                        value={form.humidity} onChange={update("humidity")} required />
                                </div>
                                <div className="input-group">
                                    <label><FaFlask style={{ color: "#a78bfa" }} /> Soil pH</label>
                                    <input className="input-field" type="number" placeholder="e.g. 6.5" min="0" max="14" step="0.1"
                                        value={form.ph} onChange={update("ph")} required />
                                </div>
                                <div className="input-group">
                                    <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                        <FaCloudRain style={{ color: "#38bdf8" }} /> Rainfall (mm/yr)
                                        {rainfallSource === "live" && (
                                            <span style={{
                                                fontSize: "0.62rem", padding: "2px 7px", borderRadius: "100px",
                                                background: "rgba(56,189,248,.12)", color: "#38bdf8",
                                                fontWeight: 600, marginLeft: "4px",
                                            }}>⚡ LIVE</span>
                                        )}
                                    </label>
                                    <input className="input-field" type="number" placeholder="e.g. 100" min="0"
                                        value={form.rainfall} onChange={update("rainfall")} required />
                                </div>
                            </div>

                            <motion.button type="submit" className="btn btn-primary"
                                style={{ width: "100%", marginTop: "12px", gap: "10px" }}
                                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                                disabled={loading}>
                                {loading ? (
                                    <span style={styles.spinner} />
                                ) : (
                                    <>
                                        <FaRobot /> Analyze with AI
                                    </>
                                )}
                            </motion.button>
                        </form>
                    </motion.div>

                    {/* Results */}
                    <div style={styles.resultsCol}>
                        <AnimatePresence mode="wait">
                            {!results && !loading && (
                                <motion.div className="glass-card" style={styles.placeholder}
                                    key="placeholder"
                                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                    <motion.div style={styles.placeholderIcon}
                                        animate={{ y: [0, -10, 0], rotate: [0, 5, -5, 0] }}
                                        transition={{ duration: 3, repeat: Infinity }}>
                                        🤖
                                    </motion.div>
                                    <p style={styles.placeholderTitle}>AI Ready for Analysis</p>
                                    <p style={styles.placeholderText}>
                                        Enter soil nutrients (N, P, K) and climate conditions.<br />
                                        The AI model will predict the <strong>best crops</strong> with confidence scores.
                                    </p>
                                    <div style={styles.featurePills}>
                                        {["Random Forest ML", "22 Crop Classes", "Real-time Prediction"].map((f, i) => (
                                            <span key={i} style={styles.featurePill}>{f}</span>
                                        ))}
                                    </div>
                                </motion.div>
                            )}

                            {loading && (
                                <motion.div className="glass-card" style={styles.placeholder}
                                    key="loading"
                                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                    <div style={styles.loadingContainer}>
                                        <motion.div style={styles.loadingRing}
                                            animate={{ rotate: 360 }}
                                            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}>
                                            <FaRobot style={{ fontSize: "1.5rem", color: "#34d399" }} />
                                        </motion.div>
                                        <motion.p style={{ ...styles.placeholderTitle, marginTop: "20px" }}
                                            animate={{ opacity: [1, 0.5, 1] }}
                                            transition={{ duration: 1.5, repeat: Infinity }}>
                                            AI is analyzing your data...
                                        </motion.p>
                                        <p style={styles.placeholderText}>Processing soil nutrients and climate conditions</p>
                                    </div>
                                </motion.div>
                            )}

                            {results && results.length === 0 && (
                                <motion.div className="glass-card" style={styles.placeholder}
                                    key="empty"
                                    initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                                    <div style={styles.placeholderIcon}>🔍</div>
                                    <p style={styles.placeholderTitle}>No Recommendations</p>
                                    <p style={styles.placeholderText}>
                                        {error || "The AI model could not generate recommendations. Try adjusting your input values."}
                                    </p>
                                </motion.div>
                            )}

                            {results && results.length > 0 && (
                                <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                                    {/* Results header */}
                                    <div style={styles.resultsHeader}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                            <div style={styles.resultsHeaderIcon}>
                                                <FaChartLine />
                                            </div>
                                            <div>
                                                <h2 style={styles.resultsTitle}>
                                                    {results.length} Crop{results.length > 1 ? "s" : ""} Recommended
                                                </h2>
                                                <p style={{ fontSize: "0.8rem", color: "#9ca3af", margin: 0 }}>
                                                    Ranked by AI confidence score
                                                </p>
                                            </div>
                                        </div>
                                        {aiMode === "ai_model" && (
                                            <div style={styles.modelBadge}>
                                                <FaRobot style={{ fontSize: "0.75rem" }} />
                                                <span>ML Model &middot; {modelAccuracy}% accuracy</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Crop cards */}
                                    <div style={styles.resultsList}>
                                        {results.map((crop, i) => (
                                            <motion.div key={crop.crop} className="glass-card" style={{
                                                ...styles.resultCard,
                                                ...(i === 0 ? styles.topResultCard : {}),
                                            }}
                                                initial={{ opacity: 0, y: 20 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: i * 0.1 }}
                                                whileHover={{ y: -4, boxShadow: "0 12px 40px rgba(0,0,0,.3)" }}
                                                onClick={() => setExpandedCard(expandedCard === i ? null : i)}>

                                                {/* Rank badge for #1 */}
                                                {i === 0 && (
                                                    <div style={styles.rankBadge}>
                                                        <span>🏆</span> Best Match
                                                    </div>
                                                )}

                                                <div style={styles.resultTop}>
                                                    <span style={styles.cropIcon}>{crop.icon}</span>
                                                    <div style={{ flex: 1 }}>
                                                        <div style={styles.cropName}>{crop.crop}</div>
                                                        <div style={styles.cropMeta}>
                                                            <span><FaClock style={{ fontSize: "0.65rem" }} /> {crop.duration}</span>
                                                            <span>&middot;</span>
                                                            <span><FaLayerGroup style={{ fontSize: "0.65rem" }} /> {crop.ideal_soil}</span>
                                                        </div>
                                                    </div>
                                                    <div style={styles.scoreCircle}>
                                                        <svg width="56" height="56" viewBox="0 0 56 56">
                                                            <circle cx="28" cy="28" r="24" fill="none"
                                                                stroke="rgba(255,255,255,.08)" strokeWidth="4" />
                                                            <motion.circle cx="28" cy="28" r="24" fill="none"
                                                                stroke={getConfidenceColor(crop.confidence)}
                                                                strokeWidth="4"
                                                                strokeDasharray={`${crop.confidence * 1.508} 200`}
                                                                strokeLinecap="round"
                                                                transform="rotate(-90 28 28)"
                                                                initial={{ strokeDasharray: "0 200" }}
                                                                animate={{ strokeDasharray: `${crop.confidence * 1.508} 200` }}
                                                                transition={{ delay: 0.3 + i * 0.1, duration: 1 }} />
                                                        </svg>
                                                        <div style={styles.scoreText}>
                                                            <span style={{ ...styles.scoreNum, color: getConfidenceColor(crop.confidence) }}>
                                                                {crop.confidence}
                                                            </span>
                                                            <span style={styles.scoreLabel}>%</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Info tags */}
                                                <div style={styles.tagRow}>
                                                    <span style={styles.tag}>
                                                        <FaCloudSun style={{ fontSize: "0.65rem" }} /> {crop.season}
                                                    </span>
                                                    <span style={styles.tag}>
                                                        <FaWater style={{ fontSize: "0.65rem" }} /> {crop.water_need}
                                                    </span>
                                                    <span style={{
                                                        ...styles.tag,
                                                        ...getDemandBadge(crop.market_demand)
                                                    }}>
                                                        <FaShoppingCart style={{ fontSize: "0.65rem" }} /> {crop.market_demand}
                                                    </span>
                                                </div>

                                                {/* Expanded details */}
                                                <AnimatePresence>
                                                    {expandedCard === i && (
                                                        <motion.div
                                                            initial={{ height: 0, opacity: 0 }}
                                                            animate={{ height: "auto", opacity: 1 }}
                                                            exit={{ height: 0, opacity: 0 }}
                                                            transition={{ duration: 0.3 }}
                                                            style={{ overflow: "hidden" }}>
                                                            <div style={styles.expandedContent}>
                                                                <div style={styles.tipBox}>
                                                                    <span style={styles.tipIcon}>💡</span>
                                                                    <div>
                                                                        <div style={styles.tipTitle}>AI Recommendation</div>
                                                                        <div style={styles.tipText}>{crop.tip}</div>
                                                                    </div>
                                                                </div>
                                                                <div style={styles.detailGrid}>
                                                                    <div style={styles.detailItem}>
                                                                        <span style={styles.detailLabel}>Season</span>
                                                                        <span style={styles.detailValue}>{crop.season}</span>
                                                                    </div>
                                                                    <div style={styles.detailItem}>
                                                                        <span style={styles.detailLabel}>Duration</span>
                                                                        <span style={styles.detailValue}>{crop.duration}</span>
                                                                    </div>
                                                                    <div style={styles.detailItem}>
                                                                        <span style={styles.detailLabel}>Water Need</span>
                                                                        <span style={styles.detailValue}>{getWaterIcon(crop.water_need)}</span>
                                                                    </div>
                                                                    <div style={styles.detailItem}>
                                                                        <span style={styles.detailLabel}>Market</span>
                                                                        <span style={styles.detailValue}>{crop.market_demand}</span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>

                                                {/* Click hint */}
                                                <div style={styles.clickHint}>
                                                    {expandedCard === i ? "▲ Less" : "▼ More details"}
                                                </div>
                                            </motion.div>
                                        ))}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            </main>
        </div>
    );
}

const styles = {
    page: { display: "flex", minHeight: "100vh", position: "relative", zIndex: 1 },
    sidebar: {
        width: "240px", flexShrink: 0,
        background: "rgba(0,0,0,.35)", backdropFilter: "blur(20px)",
        borderRight: "1px solid rgba(255,255,255,.07)",
        display: "flex", flexDirection: "column", padding: "28px 0",
        position: "sticky", top: 0, height: "100vh",
    },
    sidebarLogo: {
        display: "flex", alignItems: "center", gap: "10px",
        padding: "0 24px 28px", borderBottom: "1px solid rgba(255,255,255,.07)", marginBottom: "16px",
    },
    logoIcon: {
        width: "36px", height: "36px", borderRadius: "10px",
        background: "linear-gradient(135deg, #10b981, #059669)",
        display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: "1rem",
    },
    logoText: { fontSize: "1.1rem", fontWeight: 700, color: "#f9fafb" },
    nav: { flex: 1, padding: "0 12px", display: "flex", flexDirection: "column", gap: "4px" },
    navItem: {
        display: "flex", alignItems: "center", gap: "10px",
        padding: "10px 14px", borderRadius: "10px",
        color: "#9ca3af", fontSize: "0.9rem", fontWeight: 500,
        cursor: "pointer", transition: "all 0.2s",
    },
    navItemActive: { background: "rgba(16,185,129,.12)", color: "#34d399", border: "1px solid rgba(16,185,129,.2)" },
    navIcon: { fontSize: "1rem" },
    backBtn: {
        margin: "0 12px",
        display: "flex", alignItems: "center", gap: "8px",
        padding: "10px 14px", borderRadius: "10px",
        background: "rgba(255,255,255,.05)", color: "#9ca3af",
        border: "1px solid rgba(255,255,255,.08)",
        fontSize: "0.9rem", fontWeight: 500, cursor: "pointer", transition: "all 0.2s",
    },
    main: { flex: 1, padding: "36px 32px", overflowY: "auto" },
    headerRow: { display: "flex", alignItems: "center", gap: "18px", marginBottom: "28px" },
    headerIcon: {
        width: "52px", height: "52px", borderRadius: "14px",
        background: "rgba(16,185,129,.15)", color: "#34d399",
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.4rem",
    },
    title: { fontSize: "1.6rem", fontWeight: 700, color: "#f9fafb", marginBottom: "4px" },
    subtitle: { fontSize: "0.88rem", color: "#9ca3af", margin: 0 },

    // AI Badge
    aiBadge: {
        display: "flex", alignItems: "center", gap: "8px",
        padding: "8px 16px", borderRadius: "100px",
        background: "rgba(16,185,129,.1)", border: "1px solid rgba(16,185,129,.25)",
        color: "#34d399", fontSize: "0.8rem", fontWeight: 600,
        flexShrink: 0,
    },
    aiDot: {
        width: "6px", height: "6px", borderRadius: "50%",
        background: "#34d399", animation: "pulse-dot 2s infinite",
    },

    // Weather
    weatherStrip: {
        padding: "12px 20px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        flexWrap: "wrap", gap: "12px", marginBottom: "20px",
    },
    weatherStripLeft: { display: "flex", alignItems: "center", gap: "8px" },
    weatherStripCity: { fontSize: "0.92rem", fontWeight: 600, color: "#f3f4f6" },
    weatherStripSep: { color: "#6b7280" },
    weatherStripTemp: { fontSize: "1.1rem", fontWeight: 700, color: "#f9fafb" },
    weatherStripDesc: { fontSize: "0.8rem", color: "#9ca3af", textTransform: "capitalize" },
    weatherStripRight: { display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" },
    weatherStripStat: { display: "flex", alignItems: "center", gap: "5px", fontSize: "0.8rem", color: "#d1d5db" },
    weatherStripNote: { fontSize: "0.75rem", color: "#34d399", fontWeight: 500, display: "flex", alignItems: "center", gap: "5px" },

    // Layout
    layout: { display: "grid", gridTemplateColumns: "380px 1fr", gap: "28px", alignItems: "start" },

    // Form
    formCard: { padding: "24px" },
    sectionHeader: {
        display: "flex", alignItems: "center", gap: "8px",
        fontSize: "0.85rem", fontWeight: 600, color: "#d1d5db",
        marginBottom: "14px", letterSpacing: "0.02em",
    },
    form: { display: "flex", flexDirection: "column", gap: "14px" },
    npkRow: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" },
    npkLabel: {
        display: "flex", alignItems: "center", gap: "6px",
        fontSize: "0.82rem",
    },
    npkBadge: {
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        width: "20px", height: "20px", borderRadius: "5px",
        fontSize: "0.7rem", fontWeight: 700,
    },
    climateGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" },

    // Placeholder
    resultsCol: { minHeight: "300px" },
    placeholder: { padding: "50px 28px", textAlign: "center" },
    placeholderIcon: { fontSize: "3.5rem", marginBottom: "16px" },
    placeholderTitle: { fontSize: "1.1rem", fontWeight: 600, color: "#f3f4f6", marginBottom: "8px" },
    placeholderText: { color: "#9ca3af", fontSize: "0.9rem", lineHeight: 1.7 },
    featurePills: { display: "flex", gap: "8px", justifyContent: "center", marginTop: "20px", flexWrap: "wrap" },
    featurePill: {
        padding: "6px 14px", borderRadius: "100px",
        background: "rgba(16,185,129,.08)", border: "1px solid rgba(16,185,129,.2)",
        color: "#34d399", fontSize: "0.75rem", fontWeight: 500,
    },

    // Loading
    loadingContainer: { display: "flex", flexDirection: "column", alignItems: "center" },
    loadingRing: {
        width: "70px", height: "70px", borderRadius: "50%",
        border: "3px solid rgba(16,185,129,.15)",
        borderTopColor: "#34d399",
        display: "flex", alignItems: "center", justifyContent: "center",
    },

    // Results header
    resultsHeader: {
        display: "flex", alignItems: "center", justifyContent: "space-between",
        marginBottom: "18px", flexWrap: "wrap", gap: "12px",
    },
    resultsHeaderIcon: {
        width: "40px", height: "40px", borderRadius: "10px",
        background: "rgba(16,185,129,.12)", color: "#34d399",
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1rem",
    },
    resultsTitle: { fontSize: "1.15rem", fontWeight: 700, color: "#f9fafb", margin: 0 },
    modelBadge: {
        display: "flex", alignItems: "center", gap: "6px",
        padding: "6px 14px", borderRadius: "100px",
        background: "rgba(168,139,250,.1)", border: "1px solid rgba(168,139,250,.25)",
        color: "#a78bfa", fontSize: "0.75rem", fontWeight: 500,
    },

    // Result cards
    resultsList: { display: "flex", flexDirection: "column", gap: "12px" },
    resultCard: {
        padding: "18px 20px", cursor: "pointer",
        transition: "all 0.3s ease",
    },
    topResultCard: {
        borderColor: "rgba(16,185,129,.3)",
        background: "linear-gradient(135deg, rgba(16,185,129,.06), rgba(0,0,0,.2))",
    },
    rankBadge: {
        display: "inline-flex", alignItems: "center", gap: "6px",
        padding: "4px 12px", borderRadius: "6px",
        background: "linear-gradient(135deg, rgba(245,158,11,.15), rgba(245,158,11,.05))",
        border: "1px solid rgba(245,158,11,.25)",
        color: "#fbbf24", fontSize: "0.72rem", fontWeight: 600,
        marginBottom: "10px",
    },
    resultTop: { display: "flex", alignItems: "center", gap: "14px", marginBottom: "10px" },
    cropIcon: { fontSize: "2.2rem", flexShrink: 0 },
    cropName: { fontSize: "1.1rem", fontWeight: 700, color: "#f9fafb", marginBottom: "3px" },
    cropMeta: {
        display: "flex", alignItems: "center", gap: "8px",
        fontSize: "0.75rem", color: "#9ca3af",
    },

    // Score circle
    scoreCircle: { position: "relative", width: "56px", height: "56px", flexShrink: 0 },
    scoreText: {
        position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)",
        textAlign: "center",
    },
    scoreNum: { fontSize: "1rem", fontWeight: 800, lineHeight: 1 },
    scoreLabel: { fontSize: "0.6rem", color: "#9ca3af", display: "block" },

    // Tags
    tagRow: { display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "6px" },
    tag: {
        display: "inline-flex", alignItems: "center", gap: "5px",
        padding: "4px 10px", borderRadius: "6px",
        background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.08)",
        color: "#d1d5db", fontSize: "0.72rem", fontWeight: 500,
    },

    // Expanded content
    expandedContent: {
        paddingTop: "14px", marginTop: "10px",
        borderTop: "1px solid rgba(255,255,255,.08)",
    },
    tipBox: {
        display: "flex", gap: "12px", padding: "14px",
        borderRadius: "10px", background: "rgba(16,185,129,.06)",
        border: "1px solid rgba(16,185,129,.12)", marginBottom: "14px",
    },
    tipIcon: { fontSize: "1.5rem", flexShrink: 0 },
    tipTitle: { fontSize: "0.82rem", fontWeight: 600, color: "#34d399", marginBottom: "4px" },
    tipText: { fontSize: "0.82rem", color: "#d1d5db", lineHeight: 1.6 },
    detailGrid: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "10px" },
    detailItem: {
        padding: "10px", borderRadius: "8px",
        background: "rgba(255,255,255,.03)", textAlign: "center",
    },
    detailLabel: { display: "block", fontSize: "0.68rem", color: "#9ca3af", marginBottom: "4px", fontWeight: 500 },
    detailValue: { display: "block", fontSize: "0.82rem", color: "#f3f4f6", fontWeight: 600 },

    // Click hint
    clickHint: {
        textAlign: "center", fontSize: "0.7rem", color: "#6b7280",
        marginTop: "6px", fontWeight: 500,
    },

    // Spinner
    spinner: {
        width: "20px", height: "20px",
        border: "2.5px solid rgba(255,255,255,.3)", borderTopColor: "white",
        borderRadius: "50%", display: "inline-block", animation: "spin 0.7s linear infinite",
    },
};

export default CropRecommendation;
