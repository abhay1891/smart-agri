import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { FaEnvelope, FaLock, FaEye, FaEyeSlash, FaSeedling, FaKey } from "react-icons/fa";
import axios from "axios";

function ForgotPassword() {
    // Steps: 1 (Enter Email), 2 (Verify OTP), 3 (Set New Password)
    const [step, setStep] = useState(1);
    
    // Form fields
    const [email, setEmail] = useState("");
    const [otp, setOtp] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    
    // Status
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [successMsg, setSuccessMsg] = useState("");
    const navigate = useNavigate();

    const handleSendOtp = async (e) => {
        e.preventDefault();
        setError("");
        setSuccessMsg("");
        setLoading(true);
        try {
            const apiBase = process.env.REACT_APP_API_URL || "http://127.0.0.1:8000";
            await axios.post(`${apiBase}/forgot-password/`, { email });
            setStep(2);
            setSuccessMsg("OTP sent to your email.");
        } catch (err) {
            setError(err.response?.data?.error || "Failed to send OTP. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        setError("");
        setSuccessMsg("");
        setLoading(true);
        try {
            const apiBase = process.env.REACT_APP_API_URL || "http://127.0.0.1:8000";
            await axios.post(`${apiBase}/verify-otp/`, { email, otp });
            setStep(3);
            setSuccessMsg("OTP verified. Please enter your new password.");
        } catch (err) {
            setError(err.response?.data?.error || "Invalid OTP. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async (e) => {
        e.preventDefault();
        setError("");
        setSuccessMsg("");
        setLoading(true);
        try {
            const apiBase = process.env.REACT_APP_API_URL || "http://127.0.0.1:8000";
            await axios.post(`${apiBase}/reset-password/`, { email, otp, new_password: newPassword });
            setSuccessMsg("Password reset successfully. Redirecting to login...");
            setTimeout(() => {
                navigate("/login");
            }, 2000);
        } catch (err) {
            setError(err.response?.data?.error || "Failed to reset password. Please try again.");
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
                <div style={styles.logoWrap}>
                    <div style={styles.logo}>
                        <FaSeedling />
                    </div>
                    <h1 style={styles.title}>Forgot Password</h1>
                    <p style={styles.subtitle}>
                        {step === 1 && "Enter your email to receive an OTP"}
                        {step === 2 && "Enter the OTP sent to your email"}
                        {step === 3 && "Set your new password"}
                    </p>
                </div>

                {error && <div style={styles.errorBanner}>{error}</div>}
                {successMsg && <div style={styles.successBanner}>{successMsg}</div>}

                {step === 1 && (
                    <form onSubmit={handleSendOtp} style={styles.form}>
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
                        <motion.button
                            type="submit"
                            className="btn btn-primary"
                            style={{ width: "100%", marginTop: "4px" }}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.97 }}
                            disabled={loading}
                        >
                            {loading ? <span style={styles.spinner} /> : "Send OTP"}
                        </motion.button>
                    </form>
                )}

                {step === 2 && (
                    <form onSubmit={handleVerifyOtp} style={styles.form}>
                        <div className="input-group">
                            <label>Enter OTP</label>
                            <div className="input-wrapper">
                                <FaKey className="input-icon" />
                                <input
                                    className="input-field"
                                    type="text"
                                    placeholder="6-digit OTP"
                                    value={otp}
                                    onChange={(e) => setOtp(e.target.value)}
                                    required
                                />
                            </div>
                        </div>
                        <motion.button
                            type="submit"
                            className="btn btn-primary"
                            style={{ width: "100%", marginTop: "4px" }}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.97 }}
                            disabled={loading}
                        >
                            {loading ? <span style={styles.spinner} /> : "Verify OTP"}
                        </motion.button>
                    </form>
                )}

                {step === 3 && (
                    <form onSubmit={handleResetPassword} style={styles.form}>
                        <div className="input-group">
                            <label>New Password</label>
                            <div className="input-wrapper">
                                <FaLock className="input-icon" />
                                <input
                                    className="input-field"
                                    type={showPassword ? "text" : "password"}
                                    placeholder="Enter new password"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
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
                        <motion.button
                            type="submit"
                            className="btn btn-primary"
                            style={{ width: "100%", marginTop: "4px" }}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.97 }}
                            disabled={loading}
                        >
                            {loading ? <span style={styles.spinner} /> : "Reset Password"}
                        </motion.button>
                    </form>
                )}

                <p style={styles.switchText}>
                    Remember your password?{" "}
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
    successBanner: {
        background: "rgba(16,185,129,.12)",
        border: "1px solid rgba(16,185,129,.3)",
        borderRadius: "10px",
        padding: "12px 16px",
        fontSize: "0.88rem",
        color: "#10b981",
        marginBottom: "16px",
        textAlign: "center",
    },
    form: { display: "flex", flexDirection: "column", gap: "18px" },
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

export default ForgotPassword;
