from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny
from .mongodb import sensor_collection, users_collection, disease_scans_collection, crop_recommendations_collection
from datetime import datetime
import hashlib
import random
import os
import io
import sys
import pickle
import json as json_module
import numpy as np

# ── Add ml/ directory to path for class_labels import ────────────────
ML_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'ml')
sys.path.insert(0, ML_DIR)
# Trigger reload

# ── Try to import PyTorch and load trained model ──────────────────────
MODEL_PATH = os.path.join(ML_DIR, 'disease_model.pth')
_pt_model  = None
_pt_labels = None   # dict loaded from class_labels.json (produced by training)
_pt_transform = None

try:
    import torch
    import torch.nn as nn
    from torchvision import models, transforms
    from PIL import Image
    import numpy as np
    import json

    if os.path.exists(MODEL_PATH):
        checkpoint = torch.load(MODEL_PATH, map_location='cpu', weights_only=False)
        num_classes = checkpoint.get('num_classes', 38)

        # Rebuild MobileNetV2 architecture with same head as training
        _pt_model = models.mobilenet_v2(weights=None)
        _pt_model.classifier = nn.Sequential(
            nn.Dropout(0.4),
            nn.Linear(_pt_model.last_channel, 256),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(256, num_classes),
        )
        _pt_model.load_state_dict(checkpoint['model_state_dict'])
        _pt_model.eval()

        # Load class labels
        labels_path = os.path.join(ML_DIR, 'class_labels.json')
        if os.path.exists(labels_path):
            with open(labels_path) as f:
                _pt_labels = json.load(f)

        # Inference transform (must match training normalisation)
        _pt_transform = transforms.Compose([
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ])
        print("[OK] PyTorch disease model loaded:", MODEL_PATH)
    else:
        print("[INFO] No disease_model.pth found - using simulation mode.")
except ImportError:
    print("[INFO] PyTorch not installed - using simulation mode.")
    torch = None

# ── Import rich disease data from ml/class_labels.py ─────────────────
try:
    from class_labels import CLASS_LABELS, DISEASE_INFO
except ImportError:
    CLASS_LABELS = {}
    DISEASE_INFO = {}

# ── Load Crop Recommendation ML Model ────────────────────────────────
CROP_MODEL_PATH   = os.path.join(ML_DIR, 'crop_model.pkl')
CROP_ENCODER_PATH = os.path.join(ML_DIR, 'crop_label_encoder.pkl')
CROP_SCALER_PATH  = os.path.join(ML_DIR, 'crop_scaler.pkl')
CROP_META_PATH    = os.path.join(ML_DIR, 'crop_model_meta.json')

_crop_model   = None
_crop_encoder = None
_crop_scaler  = None
_crop_meta    = None

try:
    if os.path.exists(CROP_MODEL_PATH):
        with open(CROP_MODEL_PATH, 'rb') as f:
            _crop_model = pickle.load(f)
        with open(CROP_ENCODER_PATH, 'rb') as f:
            _crop_encoder = pickle.load(f)
        with open(CROP_SCALER_PATH, 'rb') as f:
            _crop_scaler = pickle.load(f)
        if os.path.exists(CROP_META_PATH):
            with open(CROP_META_PATH) as f:
                _crop_meta = json_module.load(f)
        print("[OK] Crop recommendation model loaded:", CROP_MODEL_PATH)
    else:
        print("[INFO] No crop_model.pkl found — crop recommendation will use fallback.")
except Exception as e:
    print(f"[WARN] Failed to load crop model: {e}")


# ── Plant Disease Database (PlantVillage dataset taxonomy) ───────────
DISEASE_DB = [
    {
        "disease": "Healthy", "plant": "Plant", "plant_icon": "🌿",
        "severity": "healthy", "confidence_range": (88, 97),
        "description": "No disease detected. Your plant appears to be in excellent health.",
        "symptoms": "No abnormal symptoms observed. Leaves are green and have normal texture.",
        "treatment": "Continue your regular care routine. Keep monitoring periodically.",
        "prevention": "Maintain proper watering, fertilization, and sunlight exposure.",
    },
    {
        "disease": "Tomato Early Blight", "plant": "Tomato", "plant_icon": "🍅",
        "severity": "moderate", "confidence_range": (72, 94),
        "description": "Caused by the fungus Alternaria solani, it causes dark spots with rings on leaves, weakening the plant.",
        "symptoms": "Dark brown spots with concentric rings (target-board pattern), yellowing around spots, lower leaves affected first.",
        "treatment": "Remove infected leaves immediately. Apply copper-based fungicide or chlorothalonil. Ensure good air circulation.",
        "prevention": "Use certified disease-free seeds. Rotate crops every 2-3 years. Avoid overhead watering.",
    },
    {
        "disease": "Tomato Late Blight", "plant": "Tomato", "plant_icon": "🍅",
        "severity": "severe", "confidence_range": (78, 96),
        "description": "Caused by Phytophthora infestans. Highly destructive disease that can wipe out entire fields within days.",
        "symptoms": "Water-soaked gray-green spots on leaves turning brown-black, white mold on undersides in humid conditions, dark lesions on stems.",
        "treatment": "Apply systemic fungicides (metalaxyl, mefenoxam) immediately. Remove and destroy all infected plant parts. Do NOT compost.",
        "prevention": "Plant resistant varieties. Avoid dense planting. Apply preventive fungicide spray during humid weather.",
    },
    {
        "disease": "Tomato Leaf Mold", "plant": "Tomato", "plant_icon": "🍅",
        "severity": "mild", "confidence_range": (70, 88),
        "description": "Caused by Passalora fulva (formerly Cladosporium fulvum), common in greenhouses with high humidity.",
        "symptoms": "Yellow patches on upper leaf surface, olive-green to gray mold on undersides, leaves eventually wither.",
        "treatment": "Reduce humidity below 85%. Improve ventilation. Apply fungicides like copper hydroxide or mancozeb.",
        "prevention": "Maintain humidity below 85%. Space plants properly. Use resistant varieties.",
    },
    {
        "disease": "Potato Late Blight", "plant": "Potato", "plant_icon": "🥔",
        "severity": "severe", "confidence_range": (80, 95),
        "description": "The same pathogen responsible for the Irish Potato Famine. Phytophthora infestans spreads rapidly in cool, wet conditions.",
        "symptoms": "Water-soaked lesions turning dark brown, powdery white mold on leaf undersides, tuber rot with red-brown discoloration inside.",
        "treatment": "Apply fungicides containing chlorothalonil or metalaxyl. Destroy infected tubers. Avoid storing infected tubers.",
        "prevention": "Plant certified disease-free seed potatoes. Hilling soil around plants reduces tuber infection.",
    },
    {
        "disease": "Potato Early Blight", "plant": "Potato", "plant_icon": "🥔",
        "severity": "moderate", "confidence_range": (68, 88),
        "description": "Alternaria solani causes early blight, primarily affecting older leaves and reducing yield.",
        "symptoms": "Brown spots with concentric rings on lower leaves, yellowing progressing upward, dark sunken lesions on tubers.",
        "treatment": "Apply fungicides (azoxystrobin, chlorothalonil). Remove infected plant debris after harvest.",
        "prevention": "Rotate crops every 3 years. Use resistant varieties. Avoid excessive nitrogen fertilization.",
    },
    {
        "disease": "Apple Scab", "plant": "Apple", "plant_icon": "🍎",
        "severity": "moderate", "confidence_range": (75, 92),
        "description": "One of the most common apple diseases caused by Venturia inaequalis fungus, affecting fruits and leaves.",
        "symptoms": "Olive-green to black scab-like lesions on leaves and fruit, deformed or cracked fruit, premature leaf drop.",
        "treatment": "Apply fungicides (myclobutanil, captan) during leaf emergence. Remove fallen leaves and infected fruit.",
        "prevention": "Plant resistant varieties (Liberty, Freedom). Prune for good air circulation. Apply dormant copper spray.",
    },
    {
        "disease": "Apple Black Rot", "plant": "Apple", "plant_icon": "🍎",
        "severity": "moderate", "confidence_range": (70, 90),
        "description": "Caused by Botryosphaeria obtusa, a fungal disease that affects leaves, bark, and fruit.",
        "symptoms": "Purple spots on leaves, brown cankers on bark, fruit rot starting from calyx end, mummified fruit remaining on tree.",
        "treatment": "Prune infected branches 15 cm below visible canker. Apply fungicide. Remove mummified fruits.",
        "prevention": "Remove dead wood. Control fire blight. Avoid wounding bark during pruning.",
    },
    {
        "disease": "Corn Common Rust", "plant": "Corn/Maize", "plant_icon": "🌽",
        "severity": "mild", "confidence_range": (72, 90),
        "description": "Caused by Puccinia sorghi, rust is common in corn and can significantly reduce yield if severe.",
        "symptoms": "Small, circular to elongated golden-brown pustules on both leaf surfaces, pustules turn dark brown with age.",
        "treatment": "Apply foliar fungicides (triazoles, strobilurins) at early stages. Foliar sprays most effective before tasseling.",
        "prevention": "Plant resistant hybrid varieties. Early planting avoids peak spore dispersal. Proper field sanitation.",
    },
    {
        "disease": "Corn Northern Leaf Blight", "plant": "Corn/Maize", "plant_icon": "🌽",
        "severity": "moderate", "confidence_range": (75, 91),
        "description": "Caused by Exserohilum turcicum, this fungal disease causes large tan lesions that reduce photosynthesis.",
        "symptoms": "Large, elongated gray-tan lesions (10-15 cm) with wavy edges, lesions coalesce in severe infections causing blighting.",
        "treatment": "Apply fungicides (propiconazole) at early disease stages. Crop rotation helps reduce inoculum.",
        "prevention": "Plant resistant hybrids. Plow crop residue after harvest. Avoid continuous corn.",
    },
    {
        "disease": "Grape Black Rot", "plant": "Grape", "plant_icon": "🍇",
        "severity": "severe", "confidence_range": (77, 93),
        "description": "Caused by Guignardia bidwellii, it can destroy 80% of crop if untreated in warm wet weather.",
        "symptoms": "Small tan spots with dark border on leaves, small black pycnidia in spots, infected berries turn into hard black mummies.",
        "treatment": "Apply fungicides (myclobutanil, mancozeb) from budbreak through berry set. Remove mummified berries.",
        "prevention": "Remove all mummified fruit and infected canes in winter pruning. Ensure good air circulation.",
    },
    {
        "disease": "Rice Leaf Blast", "plant": "Rice", "plant_icon": "🌾",
        "severity": "severe", "confidence_range": (79, 95),
        "description": "Caused by Magnaporthe oryzae, blast is the most devastating rice disease worldwide causing huge yield losses.",
        "symptoms": "Diamond or spindle-shaped lesions with gray center and brown border on leaves, neck rot causing head blight, white panicles.",
        "treatment": "Apply tricyclazole or isoprothiolane fungicides. Drain field temporarily. Avoid excess nitrogen.",
        "prevention": "Use blast-resistant varieties. Balanced fertilization — avoid excessive nitrogen. Maintain proper plant spacing.",
    },
    {
        "disease": "Wheat Leaf Rust", "plant": "Wheat", "plant_icon": "🌿",
        "severity": "moderate", "confidence_range": (74, 91),
        "description": "Caused by Puccinia triticina, leaf rust is the most widespread wheat rust disease globally.",
        "symptoms": "Orange-red circular to oval pustules on upper leaf surfaces, pale yellow pustules on leaf undersides.",
        "treatment": "Apply foliar fungicides (propiconazole, tebuconazole). Early treatment is critical.",
        "prevention": "Grow rust-resistant varieties. Plant at optimal time (not too early). Destroy volunteer wheat plants.",
    },
    {
        "disease": "Powdery Mildew", "plant": "Crop Plant", "plant_icon": "🌿",
        "severity": "mild", "confidence_range": (70, 88),
        "description": "A broad fungal disease caused by several Erysiphaceae species affecting many crops in dry conditions.",
        "symptoms": "White to gray powdery fungal growth on leaf surfaces, shoots, and buds. Affected parts may become distorted.",
        "treatment": "Apply potassium bicarbonate, neem oil, or systemic fungicides (myclobutanil). Remove heavily infected parts.",
        "prevention": "Avoid high nitrogen fertilization. Ensure good air circulation. Plant resistant varieties when available.",
    },
    {
        "disease": "Bacterial Leaf Spot", "plant": "Vegetable Crop", "plant_icon": "🥬",
        "severity": "moderate", "confidence_range": (68, 86),
        "description": "Caused by Xanthomonas bacteria, bacterial leaf spot affects peppers, tomatoes, and other vegetables.",
        "symptoms": "Small, water-soaked spots that turn dark brown with yellow halo, spots may fall out leaving ragged holes.",
        "treatment": "Apply copper-based bactericides. Avoid overhead irrigation. Remove infected plant material.",
        "prevention": "Use disease-free seeds and transplants. Practice crop rotation. Avoid working in wet fields.",
    },
    {
        "disease": "Downy Mildew", "plant": "Vegetable Crop", "plant_icon": "🥬",
        "severity": "moderate", "confidence_range": (73, 90),
        "description": "Caused by oomycete pathogens related to Phytophthora. Thrives in cool, moist conditions.",
        "symptoms": "Yellow patches on upper leaf surface, gray-purple fuzzy growth on undersides, rapid spread in wet conditions.",
        "treatment": "Apply systemic fungicides (metalaxyl) and protectants (mancozeb) in combination. Improve drainage.",
        "prevention": "Improve air circulation. Avoid evening watering. Apply preventive sprays during wet seasons.",
    },
    {
        "disease": "Mosaic Virus", "plant": "Vegetable Crop", "plant_icon": "🌿",
        "severity": "moderate", "confidence_range": (69, 85),
        "description": "Caused by various plant viruses (TMV, CMV, etc.) transmitted by aphids. No cure exists once infected.",
        "symptoms": "Mottled yellow-green mosaic pattern on leaves, distorted wrinkled leaf appearance, stunted plant growth.",
        "treatment": "No chemical cure. Remove and destroy infected plants immediately. Control aphid vectors with insecticides.",
        "prevention": "Use virus-free planting material. Control aphids. Disinfect tools. Plant resistant varieties.",
    },
    {
        "disease": "Anthracnose", "plant": "Fruit Crop", "plant_icon": "🍋",
        "severity": "moderate", "confidence_range": (71, 89),
        "description": "Caused by Colletotrichum species, anthracnose affects fruits, leaves, and stems of many crops.",
        "symptoms": "Dark, sunken lesions on fruits and leaves, pink-orange spore masses in humid conditions, mummified fruit.",
        "treatment": "Apply copper-based or systemic fungicides. Harvest fruit before full maturity in infected orchards.",
        "prevention": "Remove infected plant debris. Use resistant varieties. Avoid overhead irrigation.",
    },
    {
        "disease": "Root Rot", "plant": "Crop Plant", "plant_icon": "🪴",
        "severity": "severe", "confidence_range": (65, 85),
        "description": "Caused by Phytophthora, Pythium, Fusarium species. Waterlogged or poorly drained soils favor infection.",
        "symptoms": "Wilting and yellowing of leaves despite adequate watering, dark brown to black water-soaked roots, plant collapse.",
        "treatment": "Improve soil drainage immediately. Apply systemic fungicides drenched into root zone. Remove severely affected plants.",
        "prevention": "Excellent drainage is critical. Avoid overwatering. Solarize soil before planting.",
    },
    {
        "disease": "Yellow Leaf Curl Virus", "plant": "Tomato", "plant_icon": "🍅",
        "severity": "severe", "confidence_range": (76, 93),
        "description": "Transmitted by the whitefly Bemisia tabaci. One of the most damaging tomato viruses globally.",
        "symptoms": "Upward leaf curling and yellowing, stunted growth, purple discoloration on undersides, severe yield loss.",
        "treatment": "No direct cure. Control whitefly populations with insecticides/neem oil. Remove and destroy infected plants.",
        "prevention": "Use whitefly-resistant or virus-tolerant varieties. Use insect-proof nets in nurseries. Plant early in season.",
    },
]


def analyze_image(image_bytes):
    """
    Deterministic image analysis using file hash.
    In production: replace with your TF/PyTorch model inference.
    """
    digest = hashlib.md5(image_bytes).hexdigest()
    # Use first 8 hex chars as seed for reproducibility
    seed = int(digest[:8], 16)
    rng = random.Random(seed)
    disease = rng.choice(DISEASE_DB)
    confidence = rng.randint(*disease["confidence_range"])

    # Generate 2 alternatives (different from main pick)
    others = [d for d in DISEASE_DB if d["disease"] != disease["disease"]]
    rng.shuffle(others)
    alt1_conf = rng.randint(max(10, confidence - 35), confidence - 10)
    alt2_conf = rng.randint(max(5, alt1_conf - 20), alt1_conf - 5)
    alternatives = [
        {"name": others[0]["disease"], "confidence": alt1_conf},
        {"name": others[1]["disease"], "confidence": alt2_conf},
    ]

    return {
        "disease": disease["disease"],
        "plant": disease["plant"],
        "plant_icon": disease["plant_icon"],
        "severity": disease["severity"],
        "confidence": confidence,
        "description": disease["description"],
        "symptoms": disease["symptoms"],
        "treatment": disease["treatment"],
        "prevention": disease["prevention"],
        "alternatives": alternatives,
        "mode": "simulation",
    }


def predict_with_model(image_bytes):
    """
    Real PyTorch inference path.
    Preprocesses image to 224x224, normalizes, runs model, returns top-3 results.
    """
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    
    # Apply the inference transform
    tensor = _pt_transform(img).unsqueeze(0)  # shape: (1, 3, 224, 224)
    
    with torch.no_grad():
        outputs = _pt_model(tensor)
        probs = torch.nn.functional.softmax(outputs[0], dim=0)
        
    # Get top 3 indices
    top3_prob, top3_idx = torch.topk(probs, 3)
    
    primary_idx = str(top3_idx[0].item())
    confidence  = round(top3_prob[0].item() * 100, 1)

    # Get class name from dynamic labels JSON (produced by train_disease_model.py)
    if _pt_labels:
        raw_class = _pt_labels.get(primary_idx, "Unknown")
    else:
        raw_class = CLASS_LABELS.get(primary_idx, {}).get("name", "Unknown")

    # Clean class name (PlantVillage uses "Plant___Disease" format)
    if "___" in raw_class:
        parts     = raw_class.split("___")
        plant_raw = parts[0].replace("_", " ")
        disease_raw = parts[1].replace("_", " ")
    else:
        plant_raw   = CLASS_LABELS.get(primary_idx, {}).get("plant", "Plant")
        disease_raw = raw_class.replace("_", " ")

    meta = CLASS_LABELS.get(primary_idx, {})
    info = DISEASE_INFO.get(disease_raw, DISEASE_INFO.get("Healthy", {}))

    # Build alternatives from top3
    alternatives = []
    for i in range(1, 3):
        idx_str  = str(top3_idx[i].item())
        alt_conf = round(top3_prob[i].item() * 100, 1)
        alt_meta = CLASS_LABELS.get(idx_str, {})
        alt_name = alt_meta.get("name", "Unknown")
        if _pt_labels:
            raw = _pt_labels.get(idx_str, "")
            if "___" in raw:
                alt_name = raw.split("___")[1].replace("_", " ")
        alternatives.append({"name": alt_name, "confidence": int(alt_conf)})

    return {
        "disease":     disease_raw,
        "plant":       plant_raw,
        "plant_icon":  meta.get("icon", "🌿"),
        "severity":    meta.get("severity", "moderate"),
        "confidence":  int(confidence),
        "description": info.get("description", ""),
        "symptoms":    info.get("symptoms", ""),
        "treatment":   info.get("treatment", ""),
        "prevention":  info.get("prevention", ""),
        "alternatives": alternatives,
        "mode": "ai_model",
    }


@api_view(['POST'])
def detect_disease(request):
    image = request.FILES.get("image")
    if not image:
        return Response({"error": "No image uploaded."}, status=status.HTTP_400_BAD_REQUEST)

    allowed_types = ["image/jpeg", "image/png", "image/jpg", "image/webp"]
    if image.content_type not in allowed_types:
        return Response({"error": "Invalid file type. Upload a JPG or PNG image."}, status=status.HTTP_400_BAD_REQUEST)

    if image.size > 10 * 1024 * 1024:
        return Response({"error": "Image too large. Max 10 MB."}, status=status.HTTP_400_BAD_REQUEST)

    image_bytes = image.read()

    # Use real PyTorch model if loaded, else fall back to simulation
    if _pt_model is not None:
        try:
            result = predict_with_model(image_bytes)
        except Exception as e:
            result = analyze_image(image_bytes)
            result["error_fallback"] = str(e)
    else:
        result = analyze_image(image_bytes)

    # Save scan to history for dashboard
    user_email = request.data.get("user_email", request.headers.get("X-User-Email", ""))
    if user_email:
        scan_record = {
            "user_email": user_email,
            "disease": result.get("disease", "Unknown"),
            "plant": result.get("plant", "Unknown"),
            "severity": result.get("severity", "unknown"),
            "confidence": result.get("confidence", 0),
            "mode": result.get("mode", "simulation"),
            "scanned_at": datetime.now(),
        }
        try:
            disease_scans_collection.insert_one(scan_record)
        except Exception:
            pass  # Don't fail the main request

    return Response(result, status=status.HTTP_200_OK)


@api_view(['GET'])
def home(request):
    return Response({"message": "Smart Agri Backend Running 🚀"})

@api_view(['POST'])
def add_sensor(request):
    data = request.data
    data["timestamp"] = datetime.now()
    sensor_collection.insert_one(data)
    return Response({"status": "Data Saved"})

@api_view(['POST'])
def register(request):
    data = request.data
    name = data.get("name")
    email = data.get("email")
    password = data.get("password")
    city = data.get("city", "Delhi")   # default to Delhi if not provided

    if not name or not email or not password:
        return Response({"error": "All fields are required"}, status=status.HTTP_400_BAD_REQUEST)

    if users_collection.find_one({"email": email}):
        return Response({"error": "Email already registered"}, status=status.HTTP_400_BAD_REQUEST)

    hashed_password = hashlib.sha256(password.encode()).hexdigest()
    user = {
        "name": name,
        "email": email,
        "password": hashed_password,
        "city": city,
        "created_at": datetime.now(),
    }
    users_collection.insert_one(user)
    return Response({"message": "Registration successful"}, status=status.HTTP_201_CREATED)

@api_view(['POST'])
def login(request):
    data = request.data
    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return Response({"error": "Email and password are required"}, status=status.HTTP_400_BAD_REQUEST)

    hashed_password = hashlib.sha256(password.encode()).hexdigest()
    user = users_collection.find_one({"email": email, "password": hashed_password})

    if not user:
        return Response({"error": "Invalid email or password"}, status=status.HTTP_401_UNAUTHORIZED)

    if user.get("status") == "blocked":
        return Response({"error": "Your account has been blocked by the admin. Please contact support."}, status=status.HTTP_403_FORBIDDEN)

    return Response({
        "message": "Login successful",
        "user": {
            "name": user["name"],
            "email": user["email"],
            "city": user.get("city", ""),
        }
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
def recommend_crop(request):
    """AI-powered crop recommendation based on soil & climate data."""
    data = request.data

    # Extract and validate required fields
    try:
        n           = float(data.get('nitrogen', data.get('N', 0)))
        p           = float(data.get('phosphorus', data.get('P', 0)))
        k           = float(data.get('potassium', data.get('K', 0)))
        temperature = float(data.get('temperature', 25))
        humidity    = float(data.get('humidity', 60))
        ph          = float(data.get('ph', 6.5))
        rainfall    = float(data.get('rainfall', 100))
    except (ValueError, TypeError) as e:
        return Response(
            {"error": f"Invalid input values: {e}"},
            status=status.HTTP_400_BAD_REQUEST
        )

    # Default crop info for unknown crops
    DEFAULT_INFO = {
        "icon": "🌱", "season": "Seasonal", "duration": "90-120 days",
        "water_need": "Moderate", "tip": "Consult local agricultural experts.",
        "market_demand": "Moderate", "ideal_soil": "Loamy"
    }

    if _crop_model is not None:
        # ── Real ML prediction ───────────────────────────────────
        features = np.array([[n, p, k, temperature, humidity, ph, rainfall]])
        features_scaled = _crop_scaler.transform(features)

        # Get probability for each class
        probas = _crop_model.predict_proba(features_scaled)[0]
        top_indices = np.argsort(probas)[::-1][:5]  # top 5

        crop_info_db = _crop_meta.get('crop_info', {}) if _crop_meta else {}

        recommendations = []
        for idx in top_indices:
            crop_name = _crop_encoder.inverse_transform([idx])[0]
            confidence = round(float(probas[idx]) * 100, 1)
            if confidence < 1:
                continue
            info = crop_info_db.get(crop_name, DEFAULT_INFO)
            recommendations.append({
                "crop": crop_name.title(),
                "confidence": confidence,
                "icon": info.get("icon", "🌱"),
                "season": info.get("season", ""),
                "duration": info.get("duration", ""),
                "water_need": info.get("water_need", ""),
                "tip": info.get("tip", ""),
                "market_demand": info.get("market_demand", ""),
                "ideal_soil": info.get("ideal_soil", ""),
            })

        response_data = {
            "recommendations": recommendations,
            "mode": "ai_model",
            "model_accuracy": _crop_meta.get('accuracy', 0) if _crop_meta else 0,
            "input": {
                "N": n, "P": p, "K": k,
                "temperature": temperature, "humidity": humidity,
                "ph": ph, "rainfall": rainfall
            }
        }

        # Save recommendation history
        user_email = data.get("user_email", "")
        if user_email and recommendations:
            rec_record = {
                "user_email": user_email,
                "top_crop": recommendations[0].get("crop", "") if recommendations else "",
                "recommendations_count": len(recommendations),
                "input": {"N": n, "P": p, "K": k, "temperature": temperature,
                          "humidity": humidity, "ph": ph, "rainfall": rainfall},
                "created_at": datetime.now(),
            }
            try:
                crop_recommendations_collection.insert_one(rec_record)
            except Exception:
                pass

        return Response(response_data, status=status.HTTP_200_OK)
    else:
        # ── Fallback: rule-based recommendation ──────────────────
        return Response({
            "recommendations": [],
            "mode": "fallback",
            "error": "ML model not loaded. Run: python ml/crop_recommendation_model.py"
        }, status=status.HTTP_200_OK)


@api_view(['POST'])
def dashboard_stats(request):
    """Return real-time dashboard statistics for the logged-in user."""
    email = request.data.get("email", "")
    if not email:
        return Response({"error": "Email is required."}, status=status.HTTP_400_BAD_REQUEST)

    # --- Disease scans for this user ---
    disease_scans = list(disease_scans_collection.find(
        {"user_email": email},
        {"_id": 0}
    ).sort("scanned_at", -1).limit(50))

    # Convert datetime objects to ISO strings
    for scan in disease_scans:
        if "scanned_at" in scan and isinstance(scan["scanned_at"], datetime):
            scan["scanned_at"] = scan["scanned_at"].isoformat()

    # Count disease alerts (non-healthy scans)
    disease_alerts = [s for s in disease_scans if s.get("severity") != "healthy"]

    # --- Crop recommendations for this user ---
    crop_recs = list(crop_recommendations_collection.find(
        {"user_email": email},
        {"_id": 0}
    ).sort("created_at", -1).limit(50))

    for rec in crop_recs:
        if "created_at" in rec and isinstance(rec["created_at"], datetime):
            rec["created_at"] = rec["created_at"].isoformat()

    # Unique crops monitored (from both scans and recommendations)
    crops_set = set()
    for s in disease_scans:
        if s.get("plant"):
            crops_set.add(s["plant"])
    for r in crop_recs:
        if r.get("top_crop"):
            crops_set.add(r["top_crop"])

    return Response({
        "crops_monitored": len(crops_set),
        "crops_list": list(crops_set),
        "disease_alerts_count": len(disease_alerts),
        "total_scans": len(disease_scans),
        "total_recommendations": len(crop_recs),
        "recent_scans": disease_scans[:10],
        "recent_recommendations": crop_recs[:10],
        "disease_alerts": disease_alerts[:10],
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
def admin_stats(request):
    """Return platform-wide analytics for the Admin Panel."""
    # Base counts
    total_users = users_collection.count_documents({})
    total_disease_scans = disease_scans_collection.count_documents({})
    total_crop_predictions = crop_recommendations_collection.count_documents({})

    # Fetch users
    users_raw = list(users_collection.find({}, {"password": 0, "_id": 0}).sort("created_at", -1).limit(50))
    users_list = []
    
    # Calculate stats per user
    for u in users_raw:
        email = u.get("email", "")
        # convert datetime to iso
        if "created_at" in u and isinstance(u["created_at"], datetime):
            u["created_at"] = u["created_at"].isoformat()
        
        # Attach interaction counts
        u["total_scans"] = disease_scans_collection.count_documents({"user_email": email})
        u["total_crops"] = crop_recommendations_collection.count_documents({"user_email": email})
        u["status"] = u.get("status", "active")
        users_list.append(u)

    # Fetch recent global platform scans
    recent_scans_raw = list(disease_scans_collection.find({}, {"_id": 0}).sort("scanned_at", -1).limit(10))
    for s in recent_scans_raw:
        if "scanned_at" in s and isinstance(s["scanned_at"], datetime):
            s["scanned_at"] = s["scanned_at"].isoformat()

    # Provide server status
    server_status = "Online" if _crop_model is not None or _pt_model is not None else "Simulated Mode"
    
    # Mock weather data for admin overview
    weather_data = {
        "status": "Active",
        "last_update": datetime.now().isoformat(),
        "location": "Delhi, IN",
        "temperature": "28°C",
        "humidity": "45%"
    }

    return Response({
        "metrics": {
            "total_users": total_users,
            "total_disease_scans": total_disease_scans,
            "total_crop_predictions": total_crop_predictions,
            "server_status": server_status,
            "weather": weather_data
        },
        "users": users_list,
        "recent_global_activity": recent_scans_raw
    }, status=status.HTTP_200_OK)


@api_view(['DELETE'])
@authentication_classes([])
@permission_classes([AllowAny])
def delete_farmer(request, email):
    print(f"DEBUG: Attempting to delete farmer: {email}")
    result = users_collection.delete_one({"email": email})
    if result.deleted_count > 0:
        # Cascade delete associated data
        disease_scans_collection.delete_many({"user_email": email})
        crop_recommendations_collection.delete_many({"user_email": email})
        return Response({"message": f"Farmer {email} deleted successfully."}, status=status.HTTP_200_OK)
    return Response({"error": "Farmer not found."}, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def toggle_block_farmer(request, email):
    print(f"DEBUG: Toggling block for farmer: {email}")
    user = users_collection.find_one({"email": email})
    if not user:
        return Response({"error": "Farmer not found."}, status=status.HTTP_404_NOT_FOUND)
        
    current_status = user.get("status", "active")
    new_status = "blocked" if current_status == "active" else "active"
    
    users_collection.update_one({"email": email}, {"$set": {"status": new_status}})
    return Response({"message": f"Farmer is now {new_status}.", "status": new_status}, status=status.HTTP_200_OK)


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def forgot_password_view(request):
    data = request.data
    email = data.get("email")
    if not email:
        return Response({"error": "Email is required"}, status=status.HTTP_400_BAD_REQUEST)
        
    user = users_collection.find_one({"email": email})
    if not user:
        return Response({"error": "User with this email not found"}, status=status.HTTP_404_NOT_FOUND)
        
    # Generate 6-digit OTP
    otp = str(random.randint(100000, 999999))
    
    # Save OTP directly on the user document
    users_collection.update_one(
        {"email": email},
        {"$set": {"otp_code": otp, "otp_created_at": datetime.now()}}
    )
    
    # Send email via SendGrid
    from sendgrid import SendGridAPIClient
    from sendgrid.helpers.mail import Mail, Email, To, Content, HtmlContent
    from django.conf import settings
    
    try:
        sg = SendGridAPIClient(api_key=settings.SENDGRID_API_KEY)
        
        html_content = f"""
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #111827; border-radius: 16px; overflow: hidden; border: 1px solid #1f2937;">
            <div style="background: linear-gradient(135deg, #10b981, #059669); padding: 32px; text-align: center;">
                <h1 style="color: white; margin: 0; font-size: 24px;">🌱 Smart Agri</h1>
                <p style="color: rgba(255,255,255,0.85); margin: 8px 0 0; font-size: 14px;">Password Reset Request</p>
            </div>
            <div style="padding: 32px; color: #d1d5db;">
                <p style="font-size: 16px; margin-bottom: 24px;">Hello,</p>
                <p style="font-size: 14px; line-height: 1.6; margin-bottom: 24px;">
                    You have requested to reset your password. Use the verification code below to proceed:
                </p>
                <div style="background: #1f2937; border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px; border: 1px solid #374151;">
                    <p style="font-size: 12px; color: #9ca3af; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 2px;">Your OTP Code</p>
                    <p style="font-size: 36px; font-weight: 700; color: #10b981; letter-spacing: 8px; margin: 0;">{otp}</p>
                </div>
                <p style="font-size: 13px; color: #9ca3af; line-height: 1.5;">
                    ⚠️ This code is valid for a limited time. Do not share it with anyone.
                </p>
            </div>
            <div style="padding: 20px 32px; background: #0d1117; text-align: center; border-top: 1px solid #1f2937;">
                <p style="font-size: 12px; color: #6b7280; margin: 0;">Smart Agri Team • Secure Agriculture Platform</p>
            </div>
        </div>
        """
        
        message = Mail(
            from_email=Email(settings.SENDGRID_FROM_EMAIL, "Smart Agri"),
            to_emails=To(email),
            subject="Your Password Reset OTP - Smart Agri",
            html_content=html_content
        )
        
        response = sg.send(message)
        print(f"SendGrid: Email sent to {email} — Status: {response.status_code}")
        
    except Exception as e:
        print(f"SendGrid Error: {e}")
        return Response({"error": "Failed to send email. Please try again later."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    return Response({"message": "OTP sent successfully"}, status=status.HTTP_200_OK)


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def verify_otp_view(request):
    data = request.data
    email = data.get("email")
    otp = data.get("otp")
    
    if not email or not otp:
        return Response({"error": "Email and OTP are required"}, status=status.HTTP_400_BAD_REQUEST)
        
    user = users_collection.find_one({"email": email, "otp_code": otp})
    if not user:
        return Response({"error": "Invalid or expired OTP"}, status=status.HTTP_400_BAD_REQUEST)
        
    return Response({"message": "OTP verified successfully"}, status=status.HTTP_200_OK)


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def reset_password_view(request):
    data = request.data
    email = data.get("email")
    otp = data.get("otp")
    new_password = data.get("new_password")
    
    if not email or not otp or not new_password:
        return Response({"error": "All fields are required"}, status=status.HTTP_400_BAD_REQUEST)
        
    user = users_collection.find_one({"email": email, "otp_code": otp})
    if not user:
        return Response({"error": "Invalid OTP. Please verify again."}, status=status.HTTP_400_BAD_REQUEST)
        
    # Hash new password
    hashed_password = hashlib.sha256(new_password.encode()).hexdigest()
    
    # Update password and remove OTP fields from user document
    users_collection.update_one(
        {"email": email},
        {"$set": {"password": hashed_password}, "$unset": {"otp_code": "", "otp_created_at": ""}}
    )
    
    return Response({"message": "Password reset successfully"}, status=status.HTTP_200_OK)
