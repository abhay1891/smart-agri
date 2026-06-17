import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
    FaUserShield, FaUsers, FaChartLine, FaServer, FaBug,
    FaSeedling, FaArrowLeft, FaExclamationTriangle, FaCheckCircle,
    FaTrash, FaBan, FaUnlock,
    FaCloudSun, FaThermometerHalf, FaTint, FaMapMarkerAlt, FaClock
} from "react-icons/fa";
import axios from "axios";

const API_BASE = process.env.REACT_APP_API_URL || "http://127.0.0.1:8000";

const fadeUp = {
    hidden: { opacity: 0, y: 20 },
    visible: (i) => ({
        opacity: 1, y: 0,
        transition: { delay: i * 0.1, duration: 0.5 }
    }),
};

function AdminDashboard() {
    const navigate = useNavigate();
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchStats = () => {
        axios.get(`${API_BASE}/admin-stats/`)
            .then(res => {
                setStats(res.data);
                setLoading(false);
            })
            .catch(err => {
                setError("Failed to load admin analytics. Is the backend running?");
                setLoading(false);
            });
    };

    useEffect(() => {
        fetchStats();
    }, []);

    const handleDelete = async (email) => {
        if (!window.confirm(`Are you sure you want to delete farmer ${email}? This action cannot be undone.`)) return;
        try {
            await axios.delete(`${API_BASE}/manage-farmers/${email}/`);
            fetchStats();
        } catch (err) {
            alert("Failed to delete farmer.");
        }
    };

    const handleToggleBlock = async (email, currentStatus) => {
        const action = currentStatus === "blocked" ? "unblock" : "block";
        if (!window.confirm(`Are you sure you want to ${action} ${email}?`)) return;
        try {
            await axios.post(`${API_BASE}/manage-farmers/${email}/toggle-block/`);
            fetchStats();
        } catch (err) {
            alert(`Failed to ${action} farmer.`);
        }
    };

    const SEVERITY_COLOR = {
        healthy: "#10b981", mild: "#f59e0b", moderate: "#f97316", severe: "#ef4444"
    };

    if (loading) {
        return (
            <div style={{ ...styles.page, justifyContent: "center", alignItems: "center" }}>
                <div className="spinner"></div>
                <p style={{ marginTop: 20, color: "#9ca3af" }}>Loading Platform Analytics...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div style={{ ...styles.page, justifyContent: "center", alignItems: "center" }}>
                <div style={{ color: "#ef4444", fontSize: "1.2rem" }}>{error}</div>
                <button className="btn btn-secondary" onClick={() => navigate("/dashboard")} style={{ marginTop: 20 }}>
                    <FaArrowLeft /> Back to Dashboard
                </button>
            </div>
        );
    }

    const { metrics, users, recent_global_activity } = stats;

    return (
        <div style={styles.page}>
            {/* Sidebar */}
            <aside style={styles.sidebar}>
                <div style={styles.sidebarLogo}>
                    <div style={styles.logoIcon}><FaUserShield /></div>
                    <span style={styles.logoText}>Admin Portal</span>
                </div>
                <nav style={styles.nav}>
                    <div style={{ ...styles.navItem, ...styles.navItemActive }}>
                        <span style={styles.navIcon}><FaChartLine /></span>
                        <span>Analytics</span>
                    </div>
                </nav>


                <button onClick={() => navigate("/dashboard")} style={styles.backBtn}>
                    <FaArrowLeft /> Exit Admin
                </button>
            </aside>

            {/* Main Content */}
            <main style={styles.main}>
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
                    <div style={styles.header}>
                        <div>
                            <h1 style={styles.headerTitle}>Platform Analytics 🔐</h1>
                            <p style={styles.headerSub}>Monitor overall user activity and server health.</p>
                        </div>
                        <div style={styles.serverBadge}>
                            <span style={styles.serverDot} /> {metrics.server_status}
                        </div>
                    </div>
                </motion.div>

                {/* Top KPI Cards */}
                <div style={styles.kpiGrid}>
                    {[
                        { title: "Total Farmers", value: metrics.total_users, icon: <FaUsers />, color: "#6366f1" },
                        { title: "Total Crop Recommendations", value: metrics.total_crop_predictions, icon: <FaSeedling />, color: "#10b981" },
                        { title: "Total Disease Predictions", value: metrics.total_disease_scans, icon: <FaBug />, color: "#f59e0b" },
                        { title: "Platform Health", value: "99.9%", icon: <FaServer />, color: "#38bdf8" },
                    ].map((kpi, i) => (
                        <motion.div key={i} className="glass-card" style={styles.kpiCard} custom={i} variants={fadeUp} initial="hidden" animate="visible">
                            <div style={{ ...styles.kpiIcon, color: kpi.color, background: `${kpi.color}15` }}>{kpi.icon}</div>
                            <div>
                                <div style={styles.kpiValue}>{kpi.value}</div>
                                <div style={styles.kpiTitle}>{kpi.title}</div>
                            </div>
                        </motion.div>
                    ))}
                </div>

                <div style={styles.layout}>
                    {/* User Table */}
                    <motion.div className="glass-card" style={styles.tablePanel} custom={4} variants={fadeUp} initial="hidden" animate="visible">
                        <h2 style={styles.panelTitle}>Registered Farmers</h2>
                        <div style={styles.tableContainer}>
                            <table style={styles.table}>
                                <thead>
                                    <tr>
                                        <th style={styles.th}>Farmer Name</th>
                                        <th style={styles.th}>Email</th>
                                        <th style={styles.th}>City</th>
                                        <th style={styles.th}>Scans</th>
                                        <th style={styles.th}>Crops</th>
                                        <th style={styles.th}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.map((u, i) => (
                                        <tr key={i} style={styles.tr}>
                                            <td style={styles.td}>
                                                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                                    <div style={styles.avatarMini}>{u.name[0].toUpperCase()}</div>
                                                    <span style={styles.userName}>{u.name}</span>
                                                </div>
                                            </td>
                                            <td style={styles.td}>{u.email}</td>
                                            <td style={styles.td}>{u.city || "—"}</td>
                                            <td style={styles.td}>{u.total_scans}</td>
                                            <td style={styles.td}>{u.total_crops}</td>
                                            <td style={styles.td}>
                                                <div style={{ display: "flex", gap: "10px" }}>
                                                    <button 
                                                        onClick={() => handleToggleBlock(u.email, u.status)}
                                                        style={{ ...styles.actionBtn, background: u.status === "blocked" ? "rgba(16, 185, 129, 0.2)" : "rgba(245, 158, 11, 0.2)", color: u.status === "blocked" ? "#10b981" : "#f59e0b" }}
                                                        title={u.status === "blocked" ? "Unblock Farmer" : "Block Farmer"}
                                                    >
                                                        {u.status === "blocked" ? <FaUnlock /> : <FaBan />}
                                                    </button>
                                                    <button 
                                                        onClick={() => handleDelete(u.email)}
                                                        style={{ ...styles.actionBtn, background: "rgba(239, 68, 68, 0.2)", color: "#ef4444" }}
                                                        title="Delete Farmer"
                                                    >
                                                        <FaTrash />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {users.length === 0 && (
                                        <tr><td colSpan="6" style={{ textAlign: "center", padding: "20px", color: "#6b7280" }}>No users registered yet.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </motion.div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                        {/* Weather API Status */}
                        {metrics?.weather && (
                            <motion.div className="glass-card" style={styles.weatherPanel} custom={5} variants={fadeUp} initial="hidden" animate="visible">
                                <h2 style={styles.panelTitle}>Weather API Status</h2>
                                <div style={styles.weatherBodyMain}>
                                    <div style={styles.weatherStatusMain}>
                                        <span style={{ fontSize: "1.2rem", fontWeight: 700 }}>API Status:</span>
                                        <span style={{ 
                                            padding: "4px 12px", borderRadius: "20px",
                                            background: metrics.weather.status === "Active" ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)",
                                            color: metrics.weather.status === "Active" ? "#10b981" : "#ef4444", 
                                            fontWeight: 700 
                                        }}>
                                            {metrics.weather.status === "Active" ? "✅ Active" : "❌ Down"}
                                        </span>
                                    </div>
                                    
                                    <div style={styles.weatherRowMain}>
                                        <div style={styles.weatherItemMain}>
                                            <FaClock /> <strong>Last Update:</strong> {new Date(metrics.weather.last_update).toLocaleTimeString()}
                                        </div>
                                        <div style={styles.weatherItemMain}>
                                            <FaMapMarkerAlt /> <strong>Location:</strong> {metrics.weather.location}
                                        </div>
                                    </div>

                                    <div style={styles.weatherStatsMain}>
                                        <div style={styles.weatherStatCardMain}>
                                            <FaThermometerHalf size={24} color="#f87171" />
                                            <div>
                                                <div style={styles.weatherStatLabel}>Temperature</div>
                                                <div style={styles.weatherStatValue}>{metrics.weather.temperature}</div>
                                            </div>
                                        </div>
                                        <div style={styles.weatherStatCardMain}>
                                            <FaTint size={24} color="#60a5fa" />
                                            <div>
                                                <div style={styles.weatherStatLabel}>Humidity</div>
                                                <div style={styles.weatherStatValue}>{metrics.weather.humidity}</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Recent Global Scans */}
                        <motion.div className="glass-card" style={styles.activityPanel} custom={6} variants={fadeUp} initial="hidden" animate="visible">
                            <h2 style={styles.panelTitle}>Recent Farmer Activity</h2>
                        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                            {recent_global_activity.map((act, i) => (
                                <div key={i} style={styles.activityRow}>
                                    <div style={{ ...styles.activityIndicator, background: SEVERITY_COLOR[act.severity] || "#9ca3af" }} />
                                    <div style={{ flex: 1 }}>
                                        <div style={styles.activityDisease}>{act.disease}</div>
                                        <div style={styles.activityMeta}>{act.user_email} • {new Date(act.scanned_at).toLocaleString()}</div>
                                    </div>
                                    <div style={styles.activityPlant}>{act.plant}</div>
                                </div>
                            ))}
                            {recent_global_activity.length === 0 && (
                                <p style={{ color: "#6b7280", textAlign: "center", marginTop: 20 }}>No scans in the database.</p>
                            )}
                        </div>
                    </motion.div>
                </div>
            </div>
        </main>
    </div>
);
}

const styles = {
    page: { display: "flex", minHeight: "100vh", background: "#030712", color: "#f9fafb" },
    sidebar: {
        width: "240px", flexShrink: 0, background: "rgba(0,0,0,.35)", backdropFilter: "blur(20px)",
        borderRight: "1px solid rgba(255,255,255,.07)", display: "flex", flexDirection: "column",
        padding: "28px 0", position: "sticky", top: 0, height: "100vh"
    },
    sidebarLogo: {
        display: "flex", alignItems: "center", gap: "10px", padding: "0 24px 28px",
        borderBottom: "1px solid rgba(255,255,255,.07)", marginBottom: "16px",
    },
    logoIcon: {
        width: "36px", height: "36px", borderRadius: "10px", background: "linear-gradient(135deg, #6366f1, #4f46e5)",
        display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: "1rem",
    },
    logoText: { fontSize: "1.1rem", fontWeight: 700, color: "#f9fafb" },
    nav: { flex: 1, padding: "0 12px", display: "flex", flexDirection: "column", gap: "4px" },
    navItem: {
        display: "flex", alignItems: "center", gap: "10px", padding: "10px 14px", borderRadius: "10px",
        color: "#9ca3af", fontSize: "0.9rem", fontWeight: 500, cursor: "pointer", transition: "0.2s"
    },
    navItemActive: { background: "rgba(99, 102, 241, 0.15)", color: "#818cf8" },
    navIcon: { fontSize: "1.1rem" },
    backBtn: {
        margin: "0 20px 20px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
        background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#f3f4f6",
        padding: "10px", borderRadius: "8px", cursor: "pointer", transition: "0.2s"
    },
    main: { flex: 1, padding: "32px 40px", overflowY: "auto" },
    header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "32px" },
    headerTitle: { fontSize: "2rem", fontWeight: 700, margin: 0 },
    headerSub: { color: "#9ca3af", marginTop: "6px" },
    serverBadge: {
        background: "rgba(16,185,129,0.1)", color: "#10b981", padding: "8px 14px",
        borderRadius: "20px", fontSize: "0.85rem", fontWeight: 600, display: "flex", alignItems: "center", gap: 8
    },
    serverDot: { width: 8, height: 8, borderRadius: "50%", background: "#10b981", boxShadow: "0 0 10px #10b981" },
    kpiGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "20px", marginBottom: "32px" },
    kpiCard: { display: "flex", alignItems: "center", gap: 16, padding: "24px", cursor: "default" },
    kpiIcon: { width: 48, height: 48, borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.3rem" },
    kpiValue: { fontSize: "1.8rem", fontWeight: 700, color: "#f9fafb" },
    kpiTitle: { fontSize: "0.9rem", color: "#9ca3af" },
    layout: { display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px" },
    panelTitle: { fontSize: "1.2rem", fontWeight: 600, borderBottom: "1px solid rgba(255,255,255,0.1)", paddingBottom: "14px", marginBottom: "16px" },
    tablePanel: { padding: "24px" },
    tableContainer: { overflowX: "auto" },
    table: { width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.9rem" },
    th: { color: "#9ca3af", fontWeight: 600, padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)" },
    tr: { borderBottom: "1px solid rgba(255,255,255,0.05)" },
    td: { padding: "14px 16px", color: "#d1d5db" },
    avatarMini: { width: 28, height: 28, borderRadius: "50%", background: "linear-gradient(135deg, #3b82f6, #8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.8rem", fontWeight: 600, color: "white" },
    userName: { fontWeight: 500, color: "#f9fafb" },
    activityPanel: { padding: "24px" },
    activityRow: { display: "flex", alignItems: "center", gap: 12, padding: "10px", borderRadius: 8, background: "rgba(0,0,0,0.2)" },
    activityIndicator: { width: 10, height: 10, borderRadius: "50%" },
    activityDisease: { fontSize: "0.95rem", fontWeight: 600, color: "#f9fafb" },
    activityMeta: { fontSize: "0.75rem", color: "#9ca3af", marginTop: 4 },
    activityPlant: { fontSize: "0.8rem", padding: "4px 8px", background: "rgba(255,255,255,0.05)", borderRadius: 12, color: "#d1d5db" },
    actionBtn: { padding: "8px", borderRadius: "6px", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", transition: "0.2s" },
    weatherSection: { margin: "0 12px 20px", padding: "16px", background: "rgba(255,255,255,0.03)", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.05)" },
    weatherHeader: { display: "flex", alignItems: "center", gap: "8px", fontSize: "0.85rem", fontWeight: 600, color: "#9ca3af", marginBottom: "12px" },
    weatherBody: { display: "flex", flexDirection: "column", gap: "8px" },
    weatherStatus: { fontSize: "0.8rem", display: "flex", justifyContent: "space-between", color: "#d1d5db" },
    weatherMeta: { display: "flex", gap: "10px", color: "#6b7280", fontSize: "0.7rem", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: "8px" },
    weatherItem: { display: "flex", alignItems: "center", gap: "4px" },
    weatherStats: { display: "flex", gap: "8px", marginTop: "4px" },
    weatherStatCard: { flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "6px", background: "rgba(0,0,0,0.2)", borderRadius: "8px", fontSize: "0.8rem", color: "#f9fafb" },
    weatherPanel: { padding: "24px" },
    weatherBodyMain: { display: "flex", flexDirection: "column", gap: "20px" },
    weatherStatusMain: { display: "flex", justifyContent: "space-between", alignItems: "center" },
    weatherRowMain: { display: "flex", flexDirection: "column", gap: "8px", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: "16px" },
    weatherItemMain: { display: "flex", alignItems: "center", gap: "8px", fontSize: "0.9rem", color: "#9ca3af" },
    weatherStatsMain: { display: "flex", gap: "16px" },
    weatherStatCardMain: { flex: 1, padding: "16px", background: "rgba(255,255,255,0.03)", borderRadius: "12px", display: "flex", alignItems: "center", gap: "12px", border: "1px solid rgba(255,255,255,0.05)" },
    weatherStatLabel: { fontSize: "0.75rem", color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.5px" },
    weatherStatValue: { fontSize: "1.2rem", fontWeight: 700, color: "#f9fafb" }
};

export default AdminDashboard;
