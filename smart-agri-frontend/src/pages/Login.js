import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { FaEnvelope, FaLock, FaEye, FaEyeSlash, FaSeedling } from "react-icons/fa";
import axios from "axios";

function Login() {
    const [showPassword, setShowPassword] = useState(false);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            const apiBase = process.env.REACT_APP_API_URL || "http://127.0.0.1:8000";
            const res = await axios.post(`${apiBase}/login/`, { email, password });
            // Store user info in sessionStorage
            sessionStorage.setItem("user", JSON.stringify(res.data.user));
            navigate("/dashboard");
        } catch (err) {
            setError(err.response?.data?.error || "Login failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <motion.div
                initial={{ opacity: 0, y: 30, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="glass-card"
                style={styles.card}
            >
                {/* Logo */}
                <div style={styles.logoWrap}>
                    <div style={styles.logo}>
                        <FaSeedling />
                    </div>
                    <h1 style={styles.title}>Welcome Back</h1>
                    <p style={styles.subtitle}>Sign in to your Smart Agri account</p>
                </div>

                {/* Error Banner */}
                {error && (
                    <div style={styles.errorBanner}>
                        {error}
                    </div>
                )}

                {/* Form */}
                <form onSubmit={handleSubmit} style={styles.form}>
                    <div className="input-group">
                        <label>Email</label>
                        <div className="input-wrapper">
                            <FaEnvelope className="input-icon" />
                            <input
                                className="input-field"
                                type="email"
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    <div className="input-group">
                        <label>Password</label>
                        <div className="input-wrapper">
                            <FaLock className="input-icon" />
                            <input
                                className="input-field"
                                type={showPassword ? "text" : "password"}
                                placeholder="Enter your password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                            <button
                                type="button"
                                className="input-toggle"
                                onClick={() => setShowPassword(!showPassword)}
                                tabIndex={-1}
                            >
                                {showPassword ? <FaEyeSlash /> : <FaEye />}
                            </button>
                        </div>
                    </div>

                    <div style={styles.forgotRow}>
                        <Link to="/forgot-password" style={styles.forgotLink}>Forgot password?</Link>
                    </div>

                    <motion.button
                        type="submit"
                        className="btn btn-primary"
                        style={{ width: "100%", marginTop: "4px" }}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        disabled={loading}
                    >
                        {loading ? <span style={styles.spinner} /> : "Sign In"}
                    </motion.button>
                </form>

                {/* Register Link */}
                <p style={styles.switchText}>
                    Don't have an account?{" "}
                    <Link to="/register" style={styles.switchLink}>Create one</Link>
                </p>
            </motion.div>
        </div>
    );
}

const styles = {
    card: {
        width: "100%",
        maxWidth: "440px",
        padding: "44px 36px",
        position: "relative",
        zIndex: 1,
    },
    logoWrap: { textAlign: "center", marginBottom: "28px" },
    logo: {
        width: "56px",
        height: "56px",
        borderRadius: "16px",
        background: "linear-gradient(135deg, #10b981, #059669)",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "1.5rem",
        color: "white",
        marginBottom: "16px",
        boxShadow: "0 4px 20px rgba(16,185,129,.35)",
    },
    title: { fontSize: "1.6rem", fontWeight: 700, color: "#f9fafb", marginBottom: "6px" },
    subtitle: { fontSize: "0.9rem", color: "#9ca3af" },
    errorBanner: {
        background: "rgba(239,68,68,.12)",
        border: "1px solid rgba(239,68,68,.3)",
        borderRadius: "10px",
        padding: "12px 16px",
        fontSize: "0.88rem",
        color: "#fca5a5",
        marginBottom: "16px",
        textAlign: "center",
    },
    form: { display: "flex", flexDirection: "column", gap: "18px" },
    forgotRow: { textAlign: "right" },
    forgotLink: { fontSize: "0.82rem", color: "#34d399", fontWeight: 500 },
    spinner: {
        width: "20px",
        height: "20px",
        border: "2.5px solid rgba(255,255,255,.3)",
        borderTopColor: "white",
        borderRadius: "50%",
        display: "inline-block",
        animation: "spin 0.7s linear infinite",
    },
    switchText: { textAlign: "center", fontSize: "0.88rem", color: "#9ca3af", marginTop: "24px" },
    switchLink: { color: "#34d399", fontWeight: 600 },
};

const styleSheet = document.createElement("style");
styleSheet.textContent = `@keyframes spin { to { transform: rotate(360deg); } }`;
document.head.appendChild(styleSheet);

export default Login;