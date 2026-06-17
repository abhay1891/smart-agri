import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import Dashboard from "./pages/Dashboard";
import CropRecommendation from "./pages/crop-recommendation/CropRecommendation";
import DiseaseDetection from "./pages/disease-detection/DiseaseDetection";
import AdminDashboard from "./pages/AdminDashboard";
import Weather from "./pages/Weather";
import "./App.css";

function App() {
  return (
    <Router>
      {/* Background orbs */}
      <div className="floating-orb orb-1" />
      <div className="floating-orb orb-2" />
      <div className="floating-orb orb-3" />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/crop-recommendation" element={<CropRecommendation />} />
        <Route path="/disease-detection" element={<DiseaseDetection />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/weather" element={<Weather />} />
      </Routes>
    </Router>
  );
}

export default App;