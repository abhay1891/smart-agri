from pymongo import MongoClient
import os

# In production, set MONGO_URI to your MongoDB Atlas connection string.
# Example: mongodb+srv://user:password@cluster.mongodb.net/smart_agri_db?retryWrites=true&w=majority
MONGO_URI = os.environ.get('MONGO_URI', 'mongodb://localhost:27017/')

client = MongoClient(MONGO_URI)
db = client["smart_agri_db"]

sensor_collection = db["sensor_data"]
users_collection = db["users"]
disease_scans_collection = db["disease_scans"]
crop_recommendations_collection = db["crop_recommendations"]