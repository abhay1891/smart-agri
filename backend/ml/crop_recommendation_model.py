# Smart Agri - Crop Recommendation ML Model (Train & Save)
# Uses the Crop Recommendation Dataset (N, P, K, temperature, humidity, pH, rainfall).
# Trains a Random Forest classifier and saves the model + label encoder.
#
# USAGE:
#   cd backend
#   venv/Scripts/python ml/crop_recommendation_model.py

import os
import json
import pickle
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.metrics import accuracy_score, classification_report

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(SCRIPT_DIR, "crop_model.pkl")
ENCODER_PATH = os.path.join(SCRIPT_DIR, "crop_label_encoder.pkl")
SCALER_PATH = os.path.join(SCRIPT_DIR, "crop_scaler.pkl")
META_PATH = os.path.join(SCRIPT_DIR, "crop_model_meta.json")

# ── Crop knowledge base (rich metadata for each crop) ──────────────────
CROP_INFO = {
    "rice": {
        "icon": "🌾",
        "season": "Kharif (Monsoon)",
        "duration": "120-150 days",
        "water_need": "High",
        "tip": "Requires waterlogged conditions. Best grown in monsoon season with standing water.",
        "market_demand": "Very High",
        "ideal_soil": "Clay / Loamy"
    },
    "maize": {
        "icon": "🌽",
        "season": "Kharif / Rabi",
        "duration": "80-110 days",
        "water_need": "Moderate",
        "tip": "Well-drained soil is key. Highly responsive to fertilizers and irrigation.",
        "market_demand": "High",
        "ideal_soil": "Loamy / Sandy Loam"
    },
    "chickpea": {
        "icon": "🫘",
        "season": "Rabi (Winter)",
        "duration": "90-120 days",
        "water_need": "Low",
        "tip": "Drought-tolerant pulse crop. Fixes nitrogen in soil, improving fertility.",
        "market_demand": "High",
        "ideal_soil": "Loamy / Sandy"
    },
    "kidneybeans": {
        "icon": "🫘",
        "season": "Kharif",
        "duration": "90-120 days",
        "water_need": "Moderate",
        "tip": "Needs well-drained fertile soil. Sensitive to waterlogging.",
        "market_demand": "Moderate",
        "ideal_soil": "Loamy"
    },
    "pigeonpeas": {
        "icon": "🫛",
        "season": "Kharif",
        "duration": "150-180 days",
        "water_need": "Low",
        "tip": "Deep-rooted crop, excellent for intercropping. Fixes atmospheric nitrogen.",
        "market_demand": "High",
        "ideal_soil": "Loamy / Sandy Loam"
    },
    "mothbeans": {
        "icon": "🫘",
        "season": "Kharif",
        "duration": "60-90 days",
        "water_need": "Very Low",
        "tip": "Extremely drought-tolerant. Thrives in arid regions with minimal water.",
        "market_demand": "Moderate",
        "ideal_soil": "Sandy / Sandy Loam"
    },
    "mungbean": {
        "icon": "🫛",
        "season": "Kharif / Summer",
        "duration": "60-75 days",
        "water_need": "Low",
        "tip": "Short duration crop, ideal for crop rotation. Enriches soil with nitrogen.",
        "market_demand": "High",
        "ideal_soil": "Loamy / Sandy Loam"
    },
    "blackgram": {
        "icon": "🫘",
        "season": "Kharif",
        "duration": "70-90 days",
        "water_need": "Low",
        "tip": "Versatile pulse crop. Can tolerate partial shade and varied soil types.",
        "market_demand": "High",
        "ideal_soil": "Loamy / Clay Loam"
    },
    "lentil": {
        "icon": "🫘",
        "season": "Rabi (Winter)",
        "duration": "100-120 days",
        "water_need": "Low",
        "tip": "Cool-season crop that fixes nitrogen. Excellent source of plant protein.",
        "market_demand": "High",
        "ideal_soil": "Loamy / Sandy Loam"
    },
    "pomegranate": {
        "icon": "🍎",
        "season": "Perennial",
        "duration": "5-7 months (fruit)",
        "water_need": "Moderate",
        "tip": "Drought-tolerant once established. Can produce fruit for 25+ years.",
        "market_demand": "High",
        "ideal_soil": "Well-drained Loamy"
    },
    "banana": {
        "icon": "🍌",
        "season": "Year-round",
        "duration": "10-12 months",
        "water_need": "High",
        "tip": "Requires consistent moisture and warm temperatures. Very profitable crop.",
        "market_demand": "Very High",
        "ideal_soil": "Rich Loamy"
    },
    "mango": {
        "icon": "🥭",
        "season": "Perennial (Summer fruit)",
        "duration": "3-6 months (fruit)",
        "water_need": "Moderate",
        "tip": "King of fruits. Trees can live 100+ years and produce fruit annually.",
        "market_demand": "Very High",
        "ideal_soil": "Deep Loamy"
    },
    "grapes": {
        "icon": "🍇",
        "season": "Perennial",
        "duration": "4-5 months (harvest)",
        "water_need": "Moderate",
        "tip": "Needs trellising. Excellent for wine, juice, raisins, and fresh consumption.",
        "market_demand": "High",
        "ideal_soil": "Well-drained Sandy Loam"
    },
    "watermelon": {
        "icon": "🍉",
        "season": "Summer",
        "duration": "80-110 days",
        "water_need": "Moderate",
        "tip": "Needs warm weather and plenty of space. Sandy loam gives best sweetness.",
        "market_demand": "High",
        "ideal_soil": "Sandy Loam"
    },
    "muskmelon": {
        "icon": "🍈",
        "season": "Summer",
        "duration": "70-90 days",
        "water_need": "Moderate",
        "tip": "Warm-season crop. Reduce watering near harvest for sweeter fruit.",
        "market_demand": "Moderate",
        "ideal_soil": "Sandy Loam"
    },
    "apple": {
        "icon": "🍎",
        "season": "Perennial (Autumn)",
        "duration": "5-8 months",
        "water_need": "Moderate",
        "tip": "Requires chilling hours. Best in cool mountainous regions.",
        "market_demand": "Very High",
        "ideal_soil": "Well-drained Loamy"
    },
    "orange": {
        "icon": "🍊",
        "season": "Perennial",
        "duration": "7-12 months",
        "water_need": "Moderate",
        "tip": "Citrus fruit that needs warm subtropical climate. Rich in Vitamin C.",
        "market_demand": "Very High",
        "ideal_soil": "Sandy Loam"
    },
    "papaya": {
        "icon": "🍈",
        "season": "Year-round",
        "duration": "9-11 months",
        "water_need": "Moderate",
        "tip": "Fast-growing tropical fruit. Cannot tolerate frost or waterlogging.",
        "market_demand": "Moderate",
        "ideal_soil": "Rich Loamy"
    },
    "coconut": {
        "icon": "🥥",
        "season": "Perennial",
        "duration": "Year-round harvest",
        "water_need": "High",
        "tip": "Tree of life — every part is useful. Needs coastal/tropical climate.",
        "market_demand": "Very High",
        "ideal_soil": "Sandy / Laterite"
    },
    "cotton": {
        "icon": "☁️",
        "season": "Kharif",
        "duration": "150-180 days",
        "water_need": "Moderate",
        "tip": "Cash crop. Needs long frost-free season with dry conditions at maturity.",
        "market_demand": "Very High",
        "ideal_soil": "Black / Loamy"
    },
    "jute": {
        "icon": "🌿",
        "season": "Kharif (Monsoon)",
        "duration": "100-120 days",
        "water_need": "High",
        "tip": "Golden fibre. Requires warm, humid climate with plenty of rainfall.",
        "market_demand": "Moderate",
        "ideal_soil": "Alluvial / Loamy"
    },
    "coffee": {
        "icon": "☕",
        "season": "Perennial",
        "duration": "8-11 months (cherry)",
        "water_need": "Moderate",
        "tip": "Shade-grown coffee produces premium quality. Needs altitude and rainfall.",
        "market_demand": "Very High",
        "ideal_soil": "Volcanic / Red Loamy"
    },
}

# ── Default fallback for crops not in the knowledge base ───────────────
DEFAULT_CROP_INFO = {
    "icon": "🌱",
    "season": "Seasonal",
    "duration": "90-120 days",
    "water_need": "Moderate",
    "tip": "Consult local agricultural extension services for best practices.",
    "market_demand": "Moderate",
    "ideal_soil": "Loamy"
}


def create_synthetic_dataset():
    """
    Create a comprehensive synthetic crop recommendation dataset
    based on real agricultural data ranges.
    Features: N, P, K (soil nutrients), Temperature, Humidity, pH, Rainfall
    """
    np.random.seed(42)
    
    # Crop parameters: (N, P, K, Temp, Humidity, pH, Rainfall) — mean and std for each
    crop_params = {
        "rice":        {"N": (80, 12), "P": (42, 8), "K": (42, 8), "temp": (24, 3), "humidity": (82, 5), "ph": (6.4, 0.4), "rainfall": (230, 40)},
        "maize":       {"N": (75, 12), "P": (50, 10), "K": (20, 5), "temp": (23, 3), "humidity": (65, 8), "ph": (6.2, 0.4), "rainfall": (85, 20)},
        "chickpea":    {"N": (40, 15), "P": (65, 10), "K": (80, 8), "temp": (19, 3), "humidity": (17, 5), "ph": (7.0, 0.3), "rainfall": (75, 15)},
        "kidneybeans": {"N": (20, 6), "P": (65, 8), "K": (20, 5), "temp": (20, 3), "humidity": (22, 5), "ph": (5.8, 0.4), "rainfall": (110, 25)},
        "pigeonpeas":  {"N": (20, 6), "P": (65, 8), "K": (20, 5), "temp": (28, 4), "humidity": (50, 10), "ph": (6.0, 0.5), "rainfall": (140, 30)},
        "mothbeans":   {"N": (20, 6), "P": (45, 8), "K": (20, 5), "temp": (28, 4), "humidity": (48, 8), "ph": (6.8, 0.4), "rainfall": (50, 15)},
        "mungbean":    {"N": (20, 6), "P": (45, 8), "K": (20, 5), "temp": (28, 3), "humidity": (85, 5), "ph": (6.7, 0.3), "rainfall": (50, 15)},
        "blackgram":   {"N": (40, 8), "P": (65, 8), "K": (20, 5), "temp": (28, 3), "humidity": (65, 5), "ph": (7.0, 0.4), "rainfall": (65, 15)},
        "lentil":      {"N": (20, 6), "P": (65, 8), "K": (20, 5), "temp": (22, 4), "humidity": (50, 10), "ph": (6.5, 0.5), "rainfall": (45, 15)},
        "pomegranate": {"N": (20, 6), "P": (10, 4), "K": (40, 6), "temp": (22, 4), "humidity": (90, 4), "ph": (6.8, 0.3), "rainfall": (110, 20)},
        "banana":      {"N": (100, 12), "P": (75, 8), "K": (50, 8), "temp": (27, 2), "humidity": (80, 5), "ph": (6.0, 0.3), "rainfall": (105, 20)},
        "mango":       {"N": (20, 5), "P": (20, 5), "K": (30, 5), "temp": (32, 3), "humidity": (50, 8), "ph": (5.8, 0.4), "rainfall": (95, 20)},
        "grapes":      {"N": (20, 6), "P": (125, 10), "K": (200, 10), "temp": (24, 4), "humidity": (82, 5), "ph": (6.0, 0.4), "rainfall": (70, 15)},
        "watermelon":  {"N": (100, 10), "P": (10, 4), "K": (50, 6), "temp": (26, 3), "humidity": (85, 4), "ph": (6.5, 0.3), "rainfall": (50, 15)},
        "muskmelon":   {"N": (100, 10), "P": (10, 4), "K": (50, 6), "temp": (29, 3), "humidity": (92, 3), "ph": (6.3, 0.3), "rainfall": (25, 10)},
        "apple":       {"N": (20, 6), "P": (125, 10), "K": (200, 10), "temp": (23, 3), "humidity": (92, 3), "ph": (6.0, 0.4), "rainfall": (112, 15)},
        "orange":      {"N": (20, 5), "P": (10, 4), "K": (10, 4), "temp": (24, 4), "humidity": (92, 3), "ph": (7.0, 0.3), "rainfall": (110, 15)},
        "papaya":      {"N": (50, 10), "P": (55, 8), "K": (50, 8), "temp": (34, 3), "humidity": (65, 8), "ph": (6.7, 0.3), "rainfall": (145, 25)},
        "coconut":     {"N": (20, 5), "P": (10, 4), "K": (30, 5), "temp": (27, 2), "humidity": (95, 2), "ph": (6.0, 0.3), "rainfall": (160, 30)},
        "cotton":      {"N": (115, 15), "P": (45, 8), "K": (20, 5), "temp": (24, 3), "humidity": (80, 5), "ph": (7.0, 0.3), "rainfall": (80, 15)},
        "jute":        {"N": (75, 10), "P": (45, 8), "K": (40, 6), "temp": (25, 3), "humidity": (80, 5), "ph": (6.7, 0.3), "rainfall": (175, 25)},
        "coffee":      {"N": (100, 12), "P": (20, 5), "K": (30, 5), "temp": (25, 3), "humidity": (58, 8), "ph": (6.5, 0.4), "rainfall": (155, 25)},
    }
    
    samples_per_crop = 100
    data = []
    
    for crop_name, params in crop_params.items():
        for _ in range(samples_per_crop):
            row = {
                "N": max(0, np.random.normal(params["N"][0], params["N"][1])),
                "P": max(0, np.random.normal(params["P"][0], params["P"][1])),
                "K": max(0, np.random.normal(params["K"][0], params["K"][1])),
                "temperature": max(5, np.random.normal(params["temp"][0], params["temp"][1])),
                "humidity": np.clip(np.random.normal(params["humidity"][0], params["humidity"][1]), 10, 100),
                "ph": np.clip(np.random.normal(params["ph"][0], params["ph"][1]), 3.5, 9.5),
                "rainfall": max(10, np.random.normal(params["rainfall"][0], params["rainfall"][1])),
                "label": crop_name,
            }
            data.append(row)
    
    df = pd.DataFrame(data)
    return df


def train_and_save():
    """Train Random Forest on crop recommendation data and save artifacts."""
    print("=" * 60)
    print("  🌾 Smart Agri — Crop Recommendation Model Training")
    print("=" * 60)
    
    # 1. Create / Load dataset
    csv_path = os.path.join(SCRIPT_DIR, "Crop_recommendation.csv")
    
    if os.path.exists(csv_path):
        print(f"\n📄 Loading dataset from: {csv_path}")
        df = pd.read_csv(csv_path)
        # Ensure column names match
        df.columns = [c.strip().lower() for c in df.columns]
        if 'label' not in df.columns:
            # Try to find the target column
            for c in df.columns:
                if c in ('crop', 'class', 'target'):
                    df.rename(columns={c: 'label'}, inplace=True)
                    break
    else:
        print(f"\n📄 No CSV found at {csv_path}")
        print("   Generating comprehensive synthetic dataset...")
        df = create_synthetic_dataset()
        df.to_csv(csv_path, index=False)
        print(f"   ✅ Saved synthetic dataset to: {csv_path}")
    
    print(f"\n   Samples : {len(df)}")
    print(f"   Crops   : {df['label'].nunique()}")
    print(f"   Features: N, P, K, temperature, humidity, ph, rainfall")
    
    # 2. Prepare features
    feature_cols = ["n", "p", "k", "temperature", "humidity", "ph", "rainfall"]
    df.columns = [c.strip().lower() for c in df.columns]
    
    X = df[feature_cols].values
    y = df["label"].values
    
    # Encode labels
    le = LabelEncoder()
    y_encoded = le.fit_transform(y)
    
    # Scale features
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    
    # 3. Split and train
    X_train, X_test, y_train, y_test = train_test_split(
        X_scaled, y_encoded, test_size=0.2, random_state=42, stratify=y_encoded
    )
    
    print("\n🔧 Training Random Forest classifier...")
    model = RandomForestClassifier(
        n_estimators=200,
        max_depth=20,
        min_samples_split=5,
        min_samples_leaf=2,
        random_state=42,
        n_jobs=-1,
    )
    model.fit(X_train, y_train)
    
    # 4. Evaluate
    y_pred = model.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    print(f"\n📊 Test Accuracy: {accuracy * 100:.1f}%")
    
    report = classification_report(y_test, y_pred, target_names=le.classes_, output_dict=True)
    print(f"   Macro F1 Score: {report['macro avg']['f1-score'] * 100:.1f}%")
    
    # 5. Save artifacts
    with open(MODEL_PATH, "wb") as f:
        pickle.dump(model, f)
    print(f"\n💾 Model saved: {MODEL_PATH}")
    
    with open(ENCODER_PATH, "wb") as f:
        pickle.dump(le, f)
    print(f"   Encoder saved: {ENCODER_PATH}")
    
    with open(SCALER_PATH, "wb") as f:
        pickle.dump(scaler, f)
    print(f"   Scaler saved: {SCALER_PATH}")
    
    # 6. Save metadata
    meta = {
        "accuracy": round(accuracy * 100, 1),
        "n_classes": len(le.classes_),
        "classes": le.classes_.tolist(),
        "features": feature_cols,
        "n_samples": len(df),
        "crop_info": CROP_INFO,
    }
    with open(META_PATH, "w") as f:
        json.dump(meta, f, indent=2)
    print(f"   Metadata saved: {META_PATH}")
    
    # 7. Feature importance
    importances = model.feature_importances_
    print("\n📈 Feature Importance:")
    for feat, imp in sorted(zip(feature_cols, importances), key=lambda x: -x[1]):
        bar = "█" * int(imp * 50)
        print(f"   {feat:>12s}: {bar} {imp:.3f}")
    
    print("\n" + "=" * 60)
    print("  ✅ Model training complete! API is ready.")
    print("=" * 60)
    print()
    
    return model, le, scaler


if __name__ == "__main__":
    train_and_save()
