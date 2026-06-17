"""
Smart Agri — PlantVillage Dataset Downloader
=============================================
Downloads and extracts the PlantVillage dataset from Kaggle.

BEFORE RUNNING:
---------------
1. Go to: https://www.kaggle.com/settings/account
2. Scroll to "API" section → click "Create New Token"
3. This downloads "kaggle.json"
4. Place "kaggle.json" in: C:\\Users\\abhay\\.kaggle\\kaggle.json
   (create the .kaggle folder if it doesn't exist)

THEN RUN:
---------
cd "c:\\Users\\abhay\\OneDrive\\Desktop\\Smart Agri\\backend"
.\\venv\\Scripts\\python ml\\download_dataset.py
"""

import os
import sys
import zipfile

# ── Check for kaggle.json ─────────────────────────────────────────────
KAGGLE_JSON = os.path.join(os.path.expanduser("~"), ".kaggle", "kaggle.json")

if not os.path.exists(KAGGLE_JSON):
    print("=" * 60)
    print("  ❌ Kaggle API key not found!")
    print("=" * 60)
    print()
    print("  STEPS TO FIX:")
    print("  1. Go to: https://www.kaggle.com/settings/account")
    print("  2. Scroll to 'API' section")
    print("  3. Click 'Create New Token' → downloads kaggle.json")
    print(f"  4. Place kaggle.json in: {os.path.dirname(KAGGLE_JSON)}")
    print()
    sys.exit(1)

print("✅ Kaggle API key found:", KAGGLE_JSON)

# ── Set download destination ──────────────────────────────────────────
THIS_DIR  = os.path.dirname(os.path.abspath(__file__))
DEST_DIR  = THIS_DIR                          # backend/ml/
DATA_DIR  = os.path.join(DEST_DIR, "PlantVillage")
ZIP_FILE  = os.path.join(DEST_DIR, "new-plant-diseases-dataset.zip")

# ── Download dataset ──────────────────────────────────────────────────
# Dataset: vipoooool/new-plant-diseases-dataset
# Contains: 87,000 images, 38 disease classes (PlantVillage)
DATASET = "vipoooool/new-plant-diseases-dataset"

print(f"\n📥 Downloading PlantVillage dataset from Kaggle...")
print(f"   Dataset : {DATASET}")
print(f"   Dest    : {DEST_DIR}")
print(f"   Size    : ~1.4 GB (87,000 images)\n")

import subprocess

# Find kaggle executable in the same venv as this Python
venv_scripts = os.path.join(sys.prefix, "Scripts")
kaggle_exe   = os.path.join(venv_scripts, "kaggle.exe")

if not os.path.exists(kaggle_exe):
    # Try plain kaggle on PATH
    kaggle_exe = "kaggle"

print(f"   Using Kaggle CLI: {kaggle_exe}\n")

result = subprocess.run(
    [kaggle_exe, "datasets", "download",
     "-d", DATASET,
     "-p", DEST_DIR,
     "--unzip"],
    check=False
)

if result.returncode != 0:
    # Retry without --unzip (some versions don't support it)
    print("Retrying without --unzip flag...")
    result2 = subprocess.run(
        [kaggle_exe, "datasets", "download",
         "-d", DATASET,
         "-p", DEST_DIR],
        check=False
    )
    if result2.returncode != 0:
        print("\n❌ Download failed. Check your Kaggle credentials and internet connection.")
        sys.exit(1)

    # Manually extract zip
    for f in os.listdir(DEST_DIR):
        if f.endswith(".zip"):
            zip_path = os.path.join(DEST_DIR, f)
            print(f"\n📦 Extracting {f}...")
            
            # Windows MAX_PATH (260 chars) fix
            extract_dir = os.path.abspath(DEST_DIR)
            if os.name == 'nt' and not extract_dir.startswith(r"\\?"):
                extract_dir = "\\\\?\\" + extract_dir
                
            with zipfile.ZipFile(zip_path, 'r') as z:
                z.extractall(extract_dir)
            os.remove(zip_path)
            print("✅ Extraction complete.")
            break

print("\n" + "=" * 60)
print("  🎉 Dataset ready!")
print("=" * 60)

# ── Find and show the actual PlantVillage folder ──────────────────────
# The dataset may extract to: new plant diseases dataset/train/  or similar
for root, dirs, files in os.walk(DEST_DIR):
    # Look for a folder that contains many class subdirectories
    if len(dirs) >= 30:
        print(f"\n  ✅ Dataset folder found:")
        print(f"     {root}")
        print(f"     Classes found: {len(dirs)}")
        print()
        print("  Next step — update DATASET_PATH in train_disease_model.py:")
        print(f'     DATASET_PATH = r"{root}"')
        break

print("\n  Now run the training script:")
print("  .\\venv\\Scripts\\python ml\\train_disease_model.py")
print()
