import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { FaUser, FaEnvelope, FaLock, FaEye, FaEyeSlash, FaSeedling, FaMapMarkerAlt, FaLocationArrow } from "react-icons/fa";
import axios from "axios";

function Register() {
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [agreed, setAgreed] = useState(false);
    const [loading, setLoading] = useState(false);

    const [form, setForm] = useState({
        name: "",
        email: "",
        password: "",
        confirm: "",
        city: "",
    });

    const update = (field) => (e) =>
        setForm((prev) => ({ ...prev, [field]: e.target.value }));

    const navigate = useNavigate();
    const [locLoading, setLocLoading] = useState(false);

    const detectLocation = () => {
        if (!navigator.geolocation) { alert("Geolocation not supported by your browser."); return; }
        setLocLoading(true);
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                try {
                    const { latitude, longitude } = pos.coords;
                    const res = await fetch(
                        `https://api.openweathermap.org/data/2.5/weather?lat=${latitude}&lon=${longitude}&appid=5156d2d70132113a4c49731370df2bcc`
                    );
                    const data = await res.json();
                    setForm(prev => ({ ...prev, city: data.name || "" }));
                } catch { alert("Could not fetch city name."); }
                setLocLoading(false);
            },
            () => { alert("Location access denied."); setLocLoading(false); }
        );
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (form.password !== form.confirm) {
            alert("Passwords do not match!");
            return;
        }
        setLoading(true);
        try {
            const apiBase = process.env.REACT_APP_API_URL || "http://127.0.0.1:8000";
            await axios.post(`${apiBase}/register/`, {
                name: form.name,
                email: form.email,
                password: form.password,
                city: form.city || "Delhi",
            });
            alert("Registration successful! Please login.");
            navigate("/login");
        } catch (err) {
            const msg = err.response?.data?.error || "Registration failed. Try again.";
            alert(msg);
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
                    <h1 style={styles.title}>Create Account</h1>
                    <p style={styles.subtitle}>Join Smart Agri and start farming smarter</p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} style={styles.form}>
                    <div className="input-group">
                        <label>Full Name</label>
                        <div className="input-wrapper">
                            <FaUser className="input-icon" />
                            <input
                                className="input-field"
                                type="text"
                                placeholder="John Doe"
                                value={form.name}
                                onChange={update("name")}
                                required
                            />
                        </div>
                    </div>

                    <div className="input-group">
                        <label>Email</label>
                        <div className="input-wrapper">
                            <FaEnvelope className="input-icon" />
                            <input
                                className="input-field"
                                type="email"
                                placeholder="you@example.com"
                                value={form.email}
                                onChange={update("email")}
                                required
                            />
                        </div>
                    </div>

                    <div className="input-group">
                        <label>City / Location</label>
                        <div style={{ display: "flex", gap: "8px", alignItems: "stretch" }}>
                            <div className="input-wrapper" style={{ flex: 1 }}>
                                <FaMapMarkerAlt className="input-icon" />
                                <input
                                    className="input-field"
                                    type="text"
                                    placeholder="e.g. Mumbai"
                                    value={form.city}
                                    onChange={update("city")}
                                    required
                                />
                            </div>
                            <button
                                type="button"
                                onClick={detectLocation}
                                disabled={locLoading}
                                title="Auto-detect my location"
                                style={styles.detectBtn}
                            >
                                {locLoading ? "…" : <FaLocationArrow />}
                            </button>
                        </div>
                    </div>

                    <div className="input-group">
                        <label>Password</label>
                        <div className="input-wrapper">
                            <FaLock className="input-icon" />
                            <input
                                className="input-field"
                                type={showPassword ? "text" : "password"}
                                placeholder="Create a password"
                                value={form.password}
                                onChange={update("password")}
                                required
                                minLength={6}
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

                    <div className="input-group">
                        <label>Confirm Password</label>
                        <div className="input-wrapper">
                            <FaLock className="input-icon" />
                            <input
                                className="input-field"
                                type={showConfirm ? "text" : "password"}
                                placeholder="Re-enter your password"
                                value={form.confirm}
                                onChange={update("confirm")}
                                required
                            />
                            <button
                                type="button"
                                className="input-toggle"
                                onClick={() => setShowConfirm(!showConfirm)}
                                tabIndex={-1}
                            >
                                {showConfirm ? <FaEyeSlash /> : <FaEye />}
                            </button>
                        </div>
                    </div>

                    {/* Terms */}
                    <label style={styles.checkRow}>
                        <input
                            type="checkbox"
                            checked={agreed}
                            onChange={(e) => setAgreed(e.target.checked)}
                            style={styles.checkbox}
                            required
                        />
                        <span style={styles.checkLabel}>
                            I agree to the{" "}
                            <span style={styles.link}>Terms of Service</span> and{" "}
                            <span style={styles.link}>Privacy Policy</span>
                        </span>
                    </label>

                    <motion.button
                        type="submit"
                        className="btn btn-primary"
                        style={{ width: "100%", marginTop: "4px" }}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        disabled={loading}
                    >
                        {loading ? <span style={styles.spinner} /> : "Create Account"}
                    </motion.button>
                </form>

                {/* Login Link */}
                <p style={styles.switchText}>
                    Already have an account?{" "}
                    <Link to="/login" style={styles.switchLink}>Sign in</Link>
                </p>
            </motion.div>
        </div>
    );
}

const styles = {
    card: {
        width: "100%",
        maxWidth: "440px",
        padding: "40px 36px",
        position: "relative",
        zIndex: 1,
    },
    logoWrap: {
        textAlign: "center",
        marginBottom: "28px",
    },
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
    title: {
        fontSize: "1.6rem",
        fontWeight: 700,
        color: "#f9fafb",
        marginBottom: "6px",
    },
    subtitle: {
        fontSize: "0.9rem",
        color: "#9ca3af",
    },
    form: {
        display: "flex",
        flexDirection: "column",
        gap: "16px",
    },
    checkRow: {
        display: "flex",
        alignItems: "flex-start",
        gap: "10px",
        cursor: "pointer",
    },
    checkbox: {
        marginTop: "3px",
        accentColor: "#10b981",
        width: "16px",
        height: "16px",
    },
    checkLabel: {
        fontSize: "0.84rem",
        color: "#9ca3af",
        lineHeight: 1.5,
    },
    link: {
        color: "#34d399",
        fontWeight: 500,
        cursor: "pointer",
    },
    spinner: {
        width: "20px",
        height: "20px",
        border: "2.5px solid rgba(255,255,255,.3)",
        borderTopColor: "white",
        borderRadius: "50%",
        display: "inline-block",
        animation: "spin 0.7s linear infinite",
    },
    switchText: {
        textAlign: "center",
        fontSize: "0.88rem",
        color: "#9ca3af",
        marginTop: "24px",
    },
    switchLink: {
        color: "#34d399",
        fontWeight: 600,
    },
    detectBtn: {
        padding: "0 16px",
        borderRadius: "10px",
        background: "rgba(16,185,129,.15)",
        color: "#34d399",
        border: "1.5px solid rgba(16,185,129,.3)",
        fontSize: "1rem",
        cursor: "pointer",
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transition: "all 0.2s",
    },
};

export default Register;