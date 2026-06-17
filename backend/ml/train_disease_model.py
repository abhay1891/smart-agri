"""
Smart Agri - Plant Disease Detection Model (PyTorch)
=====================================================
Uses MobileNetV2 (pre-trained on ImageNet) with transfer learning
trained on the PlantVillage dataset (38 disease classes).

HOW TO USE:
-----------
1. Download & extract PlantVillage dataset into backend/ml/
2. Install: pip install torch torchvision pillow
3. Run:     python train_disease_model.py
4. Output:  disease_model.pth + class_labels.json
"""

import torch
import torch.nn as nn
import torch.optim as optim
from torchvision import datasets, transforms, models
from torch.utils.data import DataLoader, random_split
import os
import json
import time

# -- Configuration --------------------------------------------------------
SCRIPT_DIR   = os.path.dirname(os.path.abspath(__file__))
# Try known dataset structures from the Kaggle PlantVillage download
_candidates = [
    os.path.join(SCRIPT_DIR, "New Plant Diseases Dataset(Augmented)", "New Plant Diseases Dataset(Augmented)", "train"),
    os.path.join(SCRIPT_DIR, "New Plant Diseases Dataset(Augmented)", "train"),
    os.path.join(SCRIPT_DIR, "new plant diseases dataset", "New Plant Diseases Dataset(Augmented)", "train"),
    os.path.join(SCRIPT_DIR, "new plant diseases dataset", "train"),
    os.path.join(SCRIPT_DIR, "PlantVillage"),
    os.path.join(SCRIPT_DIR, "train"),
]
DATASET_PATH = None
for c in _candidates:
    if os.path.isdir(c):
        DATASET_PATH = c
        break

if DATASET_PATH is None:
    print("=" * 60)
    print("  ERROR: Dataset folder not found!")
    print("=" * 60)
    print("  Checked:")
    for c in _candidates:
        print(f"    - {c}")
    print()
    print("  Please extract the PlantVillage dataset into backend/ml/")
    exit(1)

# Windows: Use long-path bypass to prevent PyTorch FileNotFoundError
if os.name == 'nt' and not DATASET_PATH.startswith(r"\\?"):
    DATASET_PATH = "\\\\?\\" + os.path.abspath(DATASET_PATH)

MODEL_SAVE  = os.path.join(SCRIPT_DIR, "disease_model.pth")
LABELS_SAVE = os.path.join(SCRIPT_DIR, "class_labels.json")
IMG_SIZE    = 224
BATCH_SIZE  = 32
EPOCHS      = 15
LR          = 0.001

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

print("=" * 60)
print("  Smart Agri - Plant Disease CNN Model Training (PyTorch)")
print("=" * 60)
print(f"  Dataset : {DATASET_PATH}")
print(f"  Image   : {IMG_SIZE}x{IMG_SIZE}")
print(f"  Batch   : {BATCH_SIZE}")
print(f"  Epochs  : {EPOCHS}")
print(f"  Device  : {device}")
print("=" * 60)

# -- Data Transforms ------------------------------------------------------
train_transform = transforms.Compose([
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomRotation(15),
    transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.2),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])

val_transform = transforms.Compose([
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])

# -- Load Dataset ----------------------------------------------------------
full_dataset = datasets.ImageFolder(DATASET_PATH, transform=train_transform)
NUM_CLASSES  = len(full_dataset.classes)

# 80/20 train/val split
train_size = int(0.8 * len(full_dataset))
val_size   = len(full_dataset) - train_size
train_dataset, val_dataset = random_split(full_dataset, [train_size, val_size])

# Apply val transforms to val split
val_dataset.dataset = datasets.ImageFolder(DATASET_PATH, transform=val_transform)

train_loader = DataLoader(train_dataset, batch_size=BATCH_SIZE, shuffle=True,  num_workers=0)
val_loader   = DataLoader(val_dataset,   batch_size=BATCH_SIZE, shuffle=False, num_workers=0)

print(f"\n[OK] Found {NUM_CLASSES} classes")
print(f"     Training samples  : {train_size}")
print(f"     Validation samples: {val_size}")

# Save class index -> label mapping
idx_to_class = {str(v): k for k, v in full_dataset.class_to_idx.items()}
with open(LABELS_SAVE, "w") as f:
    json.dump(idx_to_class, f, indent=2)
print(f"[OK] Class labels saved to {LABELS_SAVE}\n")

# -- Build Model (MobileNetV2 + custom head) -------------------------------
model = models.mobilenet_v2(weights=models.MobileNet_V2_Weights.IMAGENET1K_V1)

# Freeze all base layers
for param in model.features.parameters():
    param.requires_grad = False

# Replace classifier head
model.classifier = nn.Sequential(
    nn.Dropout(0.4),
    nn.Linear(model.last_channel, 256),
    nn.ReLU(),
    nn.Dropout(0.3),
    nn.Linear(256, NUM_CLASSES),
)

model = model.to(device)
total_params = sum(p.numel() for p in model.parameters())
train_params = sum(p.numel() for p in model.parameters() if p.requires_grad)
print(f"[OK] Model built - {total_params:,} total params, {train_params:,} trainable\n")

# -- Training --------------------------------------------------------------
criterion = nn.CrossEntropyLoss()
optimizer = optim.Adam(model.classifier.parameters(), lr=LR)
scheduler = optim.lr_scheduler.ReduceLROnPlateau(optimizer, 'min', factor=0.5, patience=2)

best_val_acc = 0.0
best_epoch   = 0

for epoch in range(1, EPOCHS + 1):
    start = time.time()

    # --- Phase 2: Unfreeze top layers after epoch 5 ---
    if epoch == 6:
        print("\n--- Unfreezing top layers for fine-tuning ---\n")
        for param in model.features[-5:].parameters():
            param.requires_grad = True
        optimizer = optim.Adam(filter(lambda p: p.requires_grad, model.parameters()), lr=LR / 10)
        scheduler = optim.lr_scheduler.ReduceLROnPlateau(optimizer, 'min', factor=0.5, patience=2)

    # Train
    model.train()
    running_loss, correct, total = 0.0, 0, 0
    for batch_idx, (images, labels) in enumerate(train_loader):
        images, labels = images.to(device), labels.to(device)
        optimizer.zero_grad()
        outputs = model(images)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()

        running_loss += loss.item() * images.size(0)
        _, preds = torch.max(outputs, 1)
        correct += (preds == labels).sum().item()
        total   += labels.size(0)

        if (batch_idx + 1) % 50 == 0:
            print(f"  Epoch {epoch}/{EPOCHS} | Batch {batch_idx+1}/{len(train_loader)} | Loss: {loss.item():.4f}")

    train_loss = running_loss / total
    train_acc  = correct / total

    # Validate
    model.eval()
    val_loss, val_correct, val_total = 0.0, 0, 0
    with torch.no_grad():
        for images, labels in val_loader:
            images, labels = images.to(device), labels.to(device)
            outputs = model(images)
            loss    = criterion(outputs, labels)
            val_loss += loss.item() * images.size(0)
            _, preds  = torch.max(outputs, 1)
            val_correct += (preds == labels).sum().item()
            val_total   += labels.size(0)

    val_loss = val_loss / val_total
    val_acc  = val_correct / val_total
    elapsed  = time.time() - start

    scheduler.step(val_loss)

    print(f"Epoch {epoch}/{EPOCHS} | "
          f"Train Loss: {train_loss:.4f} Acc: {train_acc:.4f} | "
          f"Val Loss: {val_loss:.4f} Acc: {val_acc:.4f} | "
          f"Time: {elapsed:.0f}s")

    # Save best model
    if val_acc > best_val_acc:
        best_val_acc = val_acc
        best_epoch   = epoch
        torch.save({
            'model_state_dict': model.state_dict(),
            'num_classes': NUM_CLASSES,
            'class_names': list(full_dataset.classes),
            'val_accuracy': val_acc,
        }, MODEL_SAVE)
        print(f"  >> Best model saved (val_acc: {val_acc:.4f})")

print(f"\n{'=' * 60}")
print(f"  Training complete!")
print(f"  Best val accuracy: {best_val_acc:.4f} (epoch {best_epoch})")
print(f"  Model saved: {MODEL_SAVE}")
print(f"{'=' * 60}")
