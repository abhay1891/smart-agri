# Smart Agri 🌱

An AI-powered Smart Agriculture Platform for crop disease detection, crop recommendation, and farm monitoring.

## 🚀 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, React Router, Framer Motion, Axios |
| Backend | Django 6, Django REST Framework |
| Database | MongoDB (Atlas for prod) |
| ML | PyTorch (Disease Detection), scikit-learn (Crop Recommendation) |
| Email | SendGrid |

## 📁 Project Structure

```
Smart Agri/
├── backend/               # Django REST API + ML models
│   ├── api/               # API views, URLs, MongoDB client
│   ├── config/            # Django settings, URLs, WSGI
│   ├── ml/                # Trained ML models (.pth, .pkl)
│   └── requirements.txt
└── smart-agri-frontend/   # React CRA frontend
    └── src/pages/         # All page components
```

## 🛠️ Local Development

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate       # Windows
pip install -r requirements.txt
cp .env.example .env        # Fill in your values
python manage.py runserver
```

### Frontend
```bash
cd smart-agri-frontend
npm install
cp .env.development .env.local   # Already configured for localhost
npm start
```

## 🌐 Deployment

- **Frontend** → [Vercel](https://vercel.com) — set root to `smart-agri-frontend/`
- **Backend** → [Railway](https://railway.app) or [Render](https://render.com) — set root to `backend/`
- **Database** → [MongoDB Atlas](https://www.mongodb.com/atlas)

### Required Environment Variables

#### Backend
| Variable | Description |
|----------|-------------|
| `SECRET_KEY` | Django secret key |
| `MONGO_URI` | MongoDB Atlas connection string |
| `SENDGRID_API_KEY` | SendGrid API key |
| `SENDGRID_FROM_EMAIL` | Verified sender email |
| `DEBUG` | `False` in production |
| `ALLOWED_HOSTS` | Your Railway/Render domain |
| `CORS_ALLOWED_ORIGINS` | Your Vercel frontend URL |

#### Frontend
| Variable | Description |
|----------|-------------|
| `REACT_APP_API_URL` | Backend API URL |

## ✨ Features

- 🔬 **Disease Detection** — Upload plant leaf image → AI identifies disease + treatment
- 🌾 **Crop Recommendation** — Enter soil/climate data → ML recommends best crops
- 📊 **Dashboard** — Personal scan history and recommendations
- 🌤️ **Weather** — Live weather data for your location
- 👤 **Auth** — Register, Login, Forgot Password (OTP via email)
- 🛡️ **Admin Panel** — User management, platform analytics
