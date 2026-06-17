import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { FaSeedling, FaBug, FaWifi, FaArrowRight, FaCloudSun } from "react-icons/fa";
import axios from "axios";

const features = [
    {
        icon: <FaSeedling />,
        title: "Crop Recommendation",
        desc: "AI-powered suggestions based on soil type, weather, and season to maximize your yield.",
        color: "#10b981",
    },
    {
        icon: <FaBug />,
        title: "Disease Detection",
        desc: "Upload crop images and get instant diagnosis with treatment recommendations.",
        color: "#f59e0b",
    },
    {
        icon: <FaWifi />,
        title: "IoT Monitoring",
        desc: "Real-time sensor data tracking for soil moisture, temperature, and humidity.",
        color: "#6366f1",
    },
    {
        icon: <FaCloudSun />,
        title: "Real-Time Weather Report",
        desc: "Live weather updates — temperature, humidity, and wind speed for any city — so you can plan your farming activities with confidence.",
        color: "#38bdf8",
    },

];

const fadeUp = {
    hidden: { opacity: 0, y: 40 },
    visible: (i) => ({
        opacity: 1,
        y: 0,
        transition: { delay: i * 0.15, duration: 0.7, ease: [0.22, 1, 0.36, 1] },
    }),
};

function Home() {
    const [backendStatus, setBackendStatus] = useState(null);

    useEffect(() => {
        const apiBase = process.env.REACT_APP_API_URL || "http://127.0.0.1:8000";
        axios
            .get(`${apiBase}/`)
            .then((res) => setBackendStatus(res.data.message))
            .catch(() => setBackendStatus("Offline"));
    }, []);

    return (
        <div className="page-container" style={{ position: "relative", zIndex: 1 }}>
            {/* ===== Hero Section ===== */}
            <section style={styles.hero}>
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                    style={styles.heroContent}
                >
                    <div style={styles.badge}>
                        <span style={styles.badgeDot} />
                        🌱 AI-Powered Agriculture
                    </div>

                    <h1 style={styles.heroTitle}>
                        Smart Farming,
                        <br />
                        <span style={styles.heroGradient}>Smarter Decisions</span>
                    </h1>

                    <p style={styles.heroSub}>
                        Leverage artificial intelligence and IoT sensors to optimize crop
                        health, predict diseases, and boost agricultural productivity.
                    </p>

                    <div style={styles.heroActions}>
                        <Link to="/login">
                            <motion.button
                                className="btn btn-primary btn-lg"
                                whileHover={{ scale: 1.04 }}
                                whileTap={{ scale: 0.97 }}
                            >
                                Get Started <FaArrowRight />
                            </motion.button>
                        </Link>
                        <Link to="/register">
                            <motion.button
                                className="btn btn-secondary btn-lg"
                                whileHover={{ scale: 1.04 }}
                                whileTap={{ scale: 0.97 }}
                            >
                                Create Account
                            </motion.button>
                        </Link>
                    </div>
                </motion.div>
            </section>

            {/* ===== Features Section ===== */}
            <section style={styles.features}>
                <motion.h2
                    style={styles.sectionTitle}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6 }}
                >
                    What We Offer
                </motion.h2>

                <div style={styles.featureGrid}>
                    {features.map((f, i) => (
                        <motion.div
                            key={i}
                            className="glass-card"
                            style={styles.featureCard}
                            custom={i}
                            initial="hidden"
                            whileInView="visible"
                            viewport={{ once: true }}
                            variants={fadeUp}
                            whileHover={{ y: -8, boxShadow: `0 12px 40px ${f.color}22` }}
                        >
                            <div style={{ ...styles.featureIcon, background: `${f.color}18`, color: f.color }}>
                                {f.icon}
                            </div>
                            <h3 style={styles.featureTitle}>{f.title}</h3>
                            <p style={styles.featureDesc}>{f.desc}</p>
                        </motion.div>
                    ))}
                </div>
            </section>


            {/* ===== Footer ===== */}
            <footer style={styles.footer}>
                {backendStatus && (
                    <div className="status-badge">
                        <span className="status-dot" />
                        Backend: {backendStatus}
                    </div>
                )}
                <p style={styles.footerText}>
                    © 2026 Smart Agri AI — Built By Abhay
                </p>
            </footer>
        </div>
    );
}

/* ===== Inline Styles ===== */
const styles = {
    hero: {
        minHeight: "90vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "60px 24px",
        textAlign: "center",
    },
    heroContent: {
        maxWidth: "720px",
    },
    badge: {
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        padding: "8px 18px",
        background: "rgba(16, 185, 129, 0.1)",
        border: "1px solid rgba(16, 185, 129, 0.25)",
        borderRadius: "100px",
        fontSize: "0.85rem",
        fontWeight: 500,
        color: "#34d399",
        marginBottom: "28px",
    },
    badgeDot: {
        width: "6px",
        height: "6px",
        borderRadius: "50%",
        background: "#34d399",
    },
    heroTitle: {
        fontSize: "clamp(2.4rem, 6vw, 4rem)",
        fontWeight: 800,
        lineHeight: 1.1,
        letterSpacing: "-0.03em",
        color: "#f9fafb",
        marginBottom: "20px",
    },
    heroGradient: {
        background: "linear-gradient(135deg, #34d399, #10b981, #059669)",
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
    },
    heroSub: {
        fontSize: "1.15rem",
        lineHeight: 1.7,
        color: "#9ca3af",
        maxWidth: "560px",
        margin: "0 auto 36px",
    },
    heroActions: {
        display: "flex",
        gap: "16px",
        justifyContent: "center",
        flexWrap: "wrap",
    },
    features: {
        padding: "60px 24px 80px",
        maxWidth: "1100px",
        margin: "0 auto",
        textAlign: "center",
    },
    sectionTitle: {
        fontSize: "2rem",
        fontWeight: 700,
        marginBottom: "48px",
        color: "#f9fafb",
        letterSpacing: "-0.02em",
    },
    featureGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(2, 1fr)",
        gap: "24px",
    },
    featureCard: {
        padding: "36px 28px",
        textAlign: "left",
        cursor: "default",
        transition: "all 0.4s cubic-bezier(.22,1,.36,1)",
    },
    featureIcon: {
        width: "52px",
        height: "52px",
        borderRadius: "14px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "1.4rem",
        marginBottom: "20px",
    },
    featureTitle: {
        fontSize: "1.2rem",
        fontWeight: 600,
        marginBottom: "10px",
        color: "#f3f4f6",
    },
    featureDesc: {
        fontSize: "0.92rem",
        lineHeight: 1.65,
        color: "#9ca3af",
    },

    footer: {
        padding: "28px 24px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "12px",
        borderTop: "1px solid rgba(255,255,255,0.06)",
        marginTop: "auto",
    },
    footerText: {
        fontSize: "0.82rem",
        color: "#6b7280",
    },
};

export default Home;