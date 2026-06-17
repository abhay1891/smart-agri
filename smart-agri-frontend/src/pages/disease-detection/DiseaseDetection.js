import { useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
    FaSeedling, FaChartBar, FaArrowLeft, FaBug,
    FaUpload, FaCamera, FaTimes, FaLeaf,
    FaExclamationTriangle, FaCheckCircle, FaInfoCircle, FaCloudSun
} from "react-icons/fa";
import axios from "axios";

const SEVERITY_CONFIG = {
    healthy: { color: "#10b981", bg: "#10b98115", label: "Healthy", icon: <FaCheckCircle /> },
    mild: { color: "#f59e0b", bg: "#f59e0b15", label: "Mild", icon: <FaInfoCircle /> },
    moderate: { color: "#f97316", bg: "#f9731615", label: "Moderate", icon: <FaExclamationTriangle /> },
    severe: { color: "#ef4444", bg: "#ef444415", label: "Severe", icon: <FaExclamationTriangle /> },
};

function DiseaseDetection() {
    const navigate = useNavigate();
    const fileRef = useRef();
    const [dragOver, setDragOver] = useState(false);
    const [image, setImage] = useState(null);       // { file, preview }
    const [analyzing, setAnalyzing] = useState(false);
    const [progress, setProgress] = useState(0);
    const [result, setResult] = useState(null);
    const [error, setError] = useState("");

    // ── File handling ────────────────────────────────────────────────
    const loadFile = (file) => {
        if (!file || !file.type.startsWith("image/")) {
            setError("Please upload a valid image file (JPG, PNG, etc.).");
            return;
        }
        setError("");
        setResult(null);
        const reader = new FileReader();
        reader.onloadend = () => setImage({ file, preview: reader.result });
        reader.readAsDataURL(file);
    };

    const onDrop = useCallback((e) => {
        e.preventDefault();
        setDragOver(false);
        loadFile(e.dataTransfer.files[0]);
    }, []);

    const onDragOver = (e) => { e.preventDefault(); setDragOver(true); };
    const onDragLeave = () => setDragOver(false);
    const clearImage = () => { setImage(null); setResult(null); setError(""); };

    // ── Analysis ─────────────────────────────────────────────────────
    const analyze = async () => {
        if (!image) return;
        setAnalyzing(true);
        setProgress(0);
        setResult(null);
        setError("");

        // Animate progress bar
        const ticker = setInterval(() => {
            setProgress(p => (p < 85 ? p + Math.random() * 12 : p));
        }, 350);

        try {
            const formData = new FormData();
            formData.append("image", image.file);
            // Send user email so scans are tracked per user
            const stored = sessionStorage.getItem("user");
            if (stored) {
                const u = JSON.parse(stored);
                formData.append("user_email", u.email || "");
            }
            const apiBase = process.env.REACT_APP_API_URL || "http://127.0.0.1:8000";
            const res = await axios.post(`${apiBase}/detect-disease/`, formData, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            setProgress(100);
            setTimeout(() => setResult(res.data), 400);
        } catch (err) {
            setError(err.response?.data?.error || "Analysis failed. Make sure the backend is running.");
        } finally {
            clearInterval(ticker);
            setAnalyzing(false);
        }
    };

    const sev = result ? SEVERITY_CONFIG[result.severity] || SEVERITY_CONFIG.mild : null;

    return (
        <div style={styles.page}>
            {/* ── Sidebar ───────────────────────────────────────────── */}
            <aside style={styles.sidebar}>
                <div style={styles.sidebarLogo}>
                    <div style={styles.logoIcon}><FaSeedling /></div>
                    <span style={styles.logoText}>Smart Agri</span>
                </div>
                <nav style={styles.nav}>
                    {[
                        { icon: <FaChartBar />, label: "Dashboard", path: "/dashboard" },
                        { icon: <FaSeedling />, label: "Crops", path: "/crop-recommendation" },
                        { icon: <FaBug />, label: "Diseases", path: "/disease-detection", active: true },
                        { icon: <FaCloudSun />, label: "Weather", path: "/dashboard" },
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

            {/* ── Main ──────────────────────────────────────────────── */}
            <main style={styles.main}>
                {/* Header */}
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
                    <div style={styles.headerRow}>
                        <div style={styles.headerIcon}><FaBug /></div>
                        <div>
                            <h1 style={styles.title}>Plant Disease Detection</h1>
                            <p style={styles.subtitle}>Upload a clear photo of your plant leaf — our AI will detect diseases and suggest treatments.</p>
                        </div>
                    </div>
                </motion.div>

                <div style={styles.layout}>
                    {/* ── Upload Panel ── */}
                    <motion.div className="glass-card" style={styles.uploadPanel}
                        initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
                        <h2 style={styles.panelTitle}>📸 Upload Plant Image</h2>

                        {/* Drop Zone */}
                        {!image ? (
                            <div
                                style={{ ...styles.dropZone, ...(dragOver ? styles.dropZoneActive : {}) }}
                                onDrop={onDrop}
                                onDragOver={onDragOver}
                                onDragLeave={onDragLeave}
                                onClick={() => fileRef.current.click()}
                            >
                                <div style={styles.dropIcon}>
                                    {dragOver ? <FaLeaf style={{ color: "#34d399" }} /> : <FaUpload style={{ color: "#6b7280" }} />}
                                </div>
                                <p style={styles.dropText}>
                                    {dragOver ? "Drop the image here" : "Drag & drop or click to upload"}
                                </p>
                                <p style={styles.dropSub}>Supports JPG, PNG · Max 10 MB</p>
                                <input ref={fileRef} type="file" accept="image/*"
                                    style={{ display: "none" }}
                                    onChange={e => loadFile(e.target.files[0])} />
                            </div>
                        ) : (
                            <div style={styles.previewWrap}>
                                <img src={image.preview} alt="Preview" style={styles.previewImg} />
                                <button onClick={clearImage} style={styles.clearBtn} title="Remove">
                                    <FaTimes />
                                </button>
                            </div>
                        )}

                        {/* Tips */}
                        <div style={styles.tips}>
                            <p style={styles.tipTitle}>📌 Tips for best results</p>
                            <ul style={styles.tipList}>
                                <li>Use a close-up shot of a single affected leaf</li>
                                <li>Ensure good lighting — avoid shadows</li>
                                <li>Keep the leaf flat and in focus</li>
                                <li>Include both healthy and affected areas</li>
                            </ul>
                        </div>


                        {error && <div style={styles.errorBox}>{error}</div>}

                        {/* Analyze Button */}
                        <motion.button
                            className="btn btn-primary"
                            style={{ width: "100%", marginTop: "12px", opacity: image ? 1 : 0.45 }}
                            onClick={analyze}
                            disabled={!image || analyzing}
                            whileHover={image ? { scale: 1.02 } : {}}
                            whileTap={image ? { scale: 0.97 } : {}}
                        >
                            {analyzing ? "Analyzing…" : "🔬 Analyze Disease"}
                        </motion.button>

                        {/* Progress Bar */}
                        {analyzing && (
                            <div style={styles.progressBar}>
                                <motion.div style={styles.progressFill}
                                    animate={{ width: `${progress}%` }}
                                    transition={{ duration: 0.3, ease: "easeOut" }}
                                />
                            </div>
                        )}
                    </motion.div>

                    {/* ── Results Panel ── */}
                    <div style={styles.resultsPanel}>
                        <AnimatePresence>
                            {!result && !analyzing && (
                                <motion.div className="glass-card" style={styles.placeholder}
                                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                    <div style={styles.placeholderIcon}>🌿</div>
                                    <p style={styles.placeholderText}>
                                        Upload a photo of your plant leaf and click<br />
                                        <strong>Analyze Disease</strong> to get an instant diagnosis.
                                    </p>
                                </motion.div>
                            )}

                            {analyzing && (
                                <motion.div className="glass-card" style={styles.placeholder}
                                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                    <div style={{ ...styles.placeholderIcon, animation: "pulse 1.5s infinite" }}>🔬</div>
                                    <p style={styles.placeholderText}>AI is analyzing your plant image…</p>
                                    <p style={{ color: "#34d399", fontSize: "0.85rem" }}>Processing: {Math.round(progress)}%</p>
                                </motion.div>
                            )}

                            {result && (
                                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                                    {/* Detection Banner */}
                                    <div className="glass-card" style={{ ...styles.detectionBanner, borderColor: sev.color + "44" }}>
                                        <div style={{ ...styles.detectionLeft, color: sev.color }}>
                                            <span style={{ fontSize: "2.8rem" }}>{result.plant_icon}</span>
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
                                                <h2 style={{ ...styles.diseaseName, color: "#f9fafb" }}>{result.disease}</h2>
                                                <span style={{ ...styles.severityBadge, background: sev.bg, color: sev.color }}>
                                                    {sev.icon} {sev.label}
                                                </span>
                                            </div>
                                            <p style={styles.plantLabel}>🌿 Plant: <strong style={{ color: "#f3f4f6" }}>{result.plant}</strong></p>
                                            {/* Confidence bar */}
                                            <div style={styles.confidenceRow}>
                                                <span style={styles.confidenceLabel}>Confidence</span>
                                                <div style={styles.confBar}>
                                                    <motion.div
                                                        style={{ ...styles.confFill, width: `${result.confidence}%`, background: sev.color }}
                                                        initial={{ width: 0 }}
                                                        animate={{ width: `${result.confidence}%` }}
                                                        transition={{ duration: 1, delay: 0.3 }}
                                                    />
                                                </div>
                                                <span style={{ ...styles.confidenceLabel, color: sev.color, fontWeight: 700 }}>
                                                    {result.confidence}%
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Details */}
                                    {[
                                        { title: "📋 Description", content: result.description, delay: 0.1 },
                                        { title: "🔍 Symptoms", content: result.symptoms, delay: 0.2 },
                                        { title: "💊 Treatment & Control", content: result.treatment, delay: 0.3 },
                                        { title: "🛡️ Prevention Tips", content: result.prevention, delay: 0.4 },
                                    ].map((section, i) => (
                                        <motion.div key={i} className="glass-card" style={styles.infoCard}
                                            initial={{ opacity: 0, y: 16 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: section.delay }}>
                                            <h3 style={styles.infoTitle}>{section.title}</h3>
                                            <p style={styles.infoText}>{section.content}</p>
                                        </motion.div>
                                    ))}

                                    {/* Other Possibilities */}
                                    {result.alternatives?.length > 0 && (
                                        <motion.div className="glass-card" style={styles.infoCard}
                                            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 0.5 }}>
                                            <h3 style={styles.infoTitle}>🔄 Other Possibilities</h3>
                                            <div style={styles.altRow}>
                                                {result.alternatives.map((a, i) => (
                                                    <span key={i} style={styles.altTag}>{a.name} — {a.confidence}%</span>
                                                ))}
                                            </div>
                                        </motion.div>
                                    )}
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
    main: { flex: 1, padding: "40px 36px", overflowY: "auto" },
    headerRow: { display: "flex", alignItems: "center", gap: "18px", marginBottom: "32px" },
    headerIcon: {
        width: "52px", height: "52px", borderRadius: "14px",
        background: "rgba(245,158,11,.15)", color: "#f59e0b",
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.4rem",
    },
    title: { fontSize: "1.7rem", fontWeight: 700, color: "#f9fafb", marginBottom: "4px" },
    subtitle: { fontSize: "0.9rem", color: "#9ca3af" },
    layout: { display: "grid", gridTemplateColumns: "360px 1fr", gap: "28px", alignItems: "start" },
    uploadPanel: { padding: "28px", display: "flex", flexDirection: "column", gap: "16px" },
    panelTitle: { fontSize: "1rem", fontWeight: 600, color: "#f3f4f6", marginBottom: "4px" },
    dropZone: {
        border: "2px dashed rgba(255,255,255,.15)", borderRadius: "14px",
        padding: "40px 20px", textAlign: "center", cursor: "pointer",
        transition: "all 0.25s",
    },
    dropZoneActive: {
        border: "2px dashed #34d399",
        background: "rgba(16,185,129,.07)",
    },
    dropIcon: { fontSize: "2.2rem", marginBottom: "12px" },
    dropText: { color: "#d1d5db", fontSize: "0.95rem", fontWeight: 500, marginBottom: "4px" },
    dropSub: { color: "#6b7280", fontSize: "0.8rem" },
    previewWrap: { position: "relative", borderRadius: "12px", overflow: "hidden" },
    previewImg: { width: "100%", maxHeight: "260px", objectFit: "cover", borderRadius: "12px", display: "block" },
    clearBtn: {
        position: "absolute", top: "10px", right: "10px",
        width: "30px", height: "30px", borderRadius: "50%",
        background: "rgba(0,0,0,.6)", color: "white", border: "none",
        cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.8rem",
    },
    tips: {
        background: "rgba(16,185,129,.07)", borderRadius: "10px",
        border: "1px solid rgba(16,185,129,.15)", padding: "14px 16px",
    },
    tipTitle: { fontSize: "0.82rem", fontWeight: 600, color: "#34d399", marginBottom: "8px" },
    tipList: { fontSize: "0.8rem", color: "#9ca3af", paddingLeft: "16px", lineHeight: "1.8", margin: 0 },
    cameraBtn: {
        display: "flex", alignItems: "center", gap: "8px", justifyContent: "center",
        padding: "10px", borderRadius: "10px",
        background: "rgba(255,255,255,.05)", color: "#d1d5db",
        border: "1px solid rgba(255,255,255,.1)", fontSize: "0.88rem",
        cursor: "pointer", transition: "all 0.2s",
    },
    errorBox: {
        background: "rgba(239,68,68,.1)", border: "1px solid rgba(239,68,68,.25)",
        borderRadius: "10px", padding: "10px 14px",
        fontSize: "0.85rem", color: "#fca5a5",
    },
    progressBar: {
        height: "5px", borderRadius: "3px",
        background: "rgba(255,255,255,.08)", overflow: "hidden", marginTop: "8px",
    },
    progressFill: {
        height: "100%", borderRadius: "3px",
        background: "linear-gradient(90deg, #10b981, #f59e0b)",
    },
    resultsPanel: { minHeight: "320px" },
    placeholder: { padding: "70px 28px", textAlign: "center" },
    placeholderIcon: { fontSize: "3rem", marginBottom: "16px" },
    placeholderText: { color: "#9ca3af", fontSize: "0.95rem", lineHeight: 1.7 },
    detectionBanner: {
        padding: "20px 22px", display: "flex", gap: "16px",
        alignItems: "flex-start", marginBottom: "16px",
        border: "1px solid rgba(255,255,255,.08)",
    },
    detectionLeft: { fontSize: "2.2rem", flexShrink: 0 },
    diseaseName: { fontSize: "1.2rem", fontWeight: 700, marginBottom: "2px" },
    plantLabel: { fontSize: "0.82rem", color: "#9ca3af", marginBottom: "10px" },
    severityBadge: {
        display: "inline-flex", alignItems: "center", gap: "5px",
        padding: "3px 10px", borderRadius: "100px", fontSize: "0.75rem", fontWeight: 600,
    },
    confidenceRow: { display: "flex", alignItems: "center", gap: "10px" },
    confBar: {
        flex: 1, height: "6px", borderRadius: "3px",
        background: "rgba(255,255,255,.08)", overflow: "hidden",
    },
    confFill: { height: "100%", borderRadius: "3px" },
    confidenceLabel: { fontSize: "0.75rem", color: "#9ca3af", whiteSpace: "nowrap" },
    infoCard: { padding: "18px 20px", marginBottom: "12px" },
    infoTitle: { fontSize: "0.9rem", fontWeight: 600, color: "#f3f4f6", marginBottom: "8px" },
    infoText: { fontSize: "0.85rem", color: "#9ca3af", lineHeight: 1.7 },
    altRow: { display: "flex", flexWrap: "wrap", gap: "8px" },
    altTag: {
        fontSize: "0.78rem", padding: "4px 12px", borderRadius: "100px",
        background: "rgba(255,255,255,.07)", color: "#9ca3af",
        border: "1px solid rgba(255,255,255,.1)",
    },
};

export default DiseaseDetection;
