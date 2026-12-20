from __future__ import annotations
import json, os, threading
from pathlib import Path
from typing import List, Optional
import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier
from sklearn.neural_network import MLPClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score, confusion_matrix
from xgboost import XGBClassifier

BASE = Path(__file__).resolve().parent.parent
DATA_PATH = BASE / "data" / "water_quality_dataset_12000.csv"
MODEL_DIR = BASE / "models"
MODEL_DIR.mkdir(exist_ok=True)
TARGET = "Potability"
FEATURES = ["Temperature_C", "TDS_ppm", "EC_uScm", "Turbidity_raw", "pH", "Hardness_mgL", "Chlorine_mgL", "Nitrate_mgL"]
FEATURE_LABELS = {
    "Temperature_C": {"en":"Temperature", "uz":"Harorat", "unit":"°C"},
    "TDS_ppm": {"en":"Total dissolved solids (TDS)", "uz":"Umumiy erigan moddalar (TDS)", "unit":"ppm"},
    "EC_uScm": {"en":"Electrical conductivity (EC)", "uz":"Elektr o'tkazuvchanligi (EC)", "unit":"µS/cm"},
    "Turbidity_raw": {"en":"Turbidity sensor value", "uz":"Loyqalik sensori qiymati", "unit":"sensor units"},
    "pH": {"en":"pH", "uz":"pH", "unit":"pH"},
    "Hardness_mgL": {"en":"Total hardness", "uz":"Umumiy qattiqlik", "unit":"mg/L"},
    "Chlorine_mgL": {"en":"Chlorine", "uz":"Xlor", "unit":"mg/L"},
    "Nitrate_mgL": {"en":"Nitrate", "uz":"Nitrat", "unit":"mg/L"},
}
MODEL_LABELS = {"decision_tree":"Decision Tree", "xgboost":"XGBoost", "neural_network":"Neural Network"}
app = FastAPI(title="AquaSense AI Service", version="2.0.0", description="Water quality classification service")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
LOCK = threading.RLock()
TRAINED = {}
LAST_TRAINING = None

def load_dataset():
    if not DATA_PATH.exists():
        raise RuntimeError(f"Dataset not found: {DATA_PATH}")
    df = pd.read_csv(DATA_PATH)
    missing = [c for c in FEATURES + [TARGET] if c not in df.columns]
    if missing: raise RuntimeError(f"Dataset columns missing: {missing}")
    return df

def make_models():
    return {
      "decision_tree": Pipeline([("imputer", SimpleImputer(strategy="median")), ("model", DecisionTreeClassifier(max_depth=8, min_samples_leaf=4, class_weight="balanced", random_state=42))]),
      "xgboost": Pipeline([("imputer", SimpleImputer(strategy="median")), ("model", XGBClassifier(n_estimators=180, max_depth=4, learning_rate=0.045, subsample=0.88, colsample_bytree=0.9, reg_lambda=1.5, objective="binary:logistic", eval_metric="logloss", random_state=42, n_jobs=4, verbosity=0))]),
      "neural_network": Pipeline([("imputer", SimpleImputer(strategy="median")), ("scale", StandardScaler()), ("model", MLPClassifier(hidden_layer_sizes=(64, 32), activation="relu", solver="adam", alpha=0.001, learning_rate_init=0.001, max_iter=320, early_stopping=True, validation_fraction=0.15, n_iter_no_change=25, random_state=42))])
    }

def train_all(features: List[str], persist=True):
    global LAST_TRAINING
    if not features or len(features) > 8 or len(set(features)) != len(features):
        raise ValueError("Select between 1 and 8 distinct parameters.")
    invalid = [f for f in features if f not in FEATURES]
    if invalid: raise ValueError(f"Unsupported features: {invalid}")
    df = load_dataset()
    X, y = df[features].copy(), df[TARGET].astype(int)
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.20, random_state=42, stratify=y)
    trained, metrics = {}, {}
    for key, pipeline in make_models().items():
        pipeline.fit(X_train, y_train)
        pred = pipeline.predict(X_test)
        try: auc = float(roc_auc_score(y_test, pipeline.predict_proba(X_test)[:,1]))
        except Exception: auc = None
        cm = confusion_matrix(y_test, pred, labels=[0,1]).tolist()
        metrics[key] = {
            "name": MODEL_LABELS[key],
            "accuracy": round(float(accuracy_score(y_test,pred))*100,2),
            "precision": round(float(precision_score(y_test,pred,zero_division=0))*100,2),
            "recall": round(float(recall_score(y_test,pred,zero_division=0))*100,2),
            "f1": round(float(f1_score(y_test,pred,zero_division=0))*100,2),
            "roc_auc": round(auc*100,2) if auc is not None else None,
            "confusion_matrix": cm
        }
        trained[key] = pipeline
    stamp = {"features":features, "metrics":metrics, "rows":len(df), "train_rows":len(X_train), "test_rows":len(X_test), "trained_at":pd.Timestamp.utcnow().isoformat()}
    with LOCK:
        TRAINED.clear(); TRAINED.update(trained); LAST_TRAINING = stamp
        if persist:
            joblib.dump({"models":trained,"metadata":stamp}, MODEL_DIR/"trained_models.joblib")
            (MODEL_DIR/"training_summary.json").write_text(json.dumps(stamp, indent=2), encoding="utf-8")
    return stamp

class TrainRequest(BaseModel):
    features: List[str] = Field(default_factory=lambda: FEATURES)
class PredictRequest(BaseModel):
    model: str
    features: List[str]
    values: dict

@app.on_event("startup")
def startup_train():
    global LAST_TRAINING
    saved = MODEL_DIR/"trained_models.joblib"
    if saved.exists():
        try:
            bundle = joblib.load(saved)
            with LOCK:
                TRAINED.update(bundle["models"])
                LAST_TRAINING = bundle["metadata"]
            return
        except Exception:
            pass
    try: train_all(FEATURES, persist=True)
    except Exception as exc: print("Initial model training failed:", exc)

@app.get("/api/health")
def health():
    return {"status":"ok","service":"AquaSense AI","dataset":DATA_PATH.name,"models_ready":list(TRAINED.keys())}

@app.get("/api/dataset")
def dataset_info():
    df = load_dataset()
    stats = {}
    for col in FEATURES:
        s=df[col]
        stats[col]={"mean":round(float(s.mean()),3),"median":round(float(s.median()),3),"min":round(float(s.min()),3),"max":round(float(s.max()),3),"std":round(float(s.std()),3)}
    counts=df[TARGET].value_counts().to_dict()
    return {"name":DATA_PATH.name,"rows":len(df),"columns":len(df.columns),"features":FEATURES,"target":TARGET,"missing_values":int(df.isna().sum().sum()),"class_balance":{"not_potable":int(counts.get(0,0)),"potable":int(counts.get(1,0))},"statistics":stats,"training":LAST_TRAINING}

@app.post("/api/train")
def train(req: TrainRequest):
    try: return train_all(req.features)
    except Exception as exc: raise HTTPException(status_code=400, detail=str(exc))

@app.post("/api/predict")
def predict(req: PredictRequest):
    if req.model not in MODEL_LABELS: raise HTTPException(400, "Unknown model.")
    with LOCK:
        model=TRAINED.get(req.model)
        metadata=LAST_TRAINING
    if model is None or metadata is None: raise HTTPException(409, "Train the models before prediction.")
    if req.features != metadata["features"]: raise HTTPException(409, "The selected parameters differ from the trained configuration. Train again.")
    missing=[f for f in req.features if f not in req.values or req.values[f] is None]
    if missing: raise HTTPException(400, detail="Missing values: "+", ".join(missing))
    try:
        row=pd.DataFrame([{f:float(req.values[f]) for f in req.features}], columns=req.features)
        prediction=int(model.predict(row)[0])
        probabilities=model.predict_proba(row)[0]
        confidence=float(np.max(probabilities))*100
        return {"prediction":prediction,"label":"Potable" if prediction==1 else "Not Potable","confidence":round(confidence,2),"model":MODEL_LABELS[req.model],"features":req.features,"probabilities":{"not_potable":round(float(probabilities[0])*100,2),"potable":round(float(probabilities[1])*100,2)},"training_metrics":metadata["metrics"][req.model]}
    except Exception as exc: raise HTTPException(400, detail=f"Prediction failed: {exc}")

@app.get("/api/training-summary")
def training_summary():
    return LAST_TRAINING or {"status":"not_trained"}

# Serve only frontend assets; keep datasets and trained model artifacts private to the local API.
@app.get("/", include_in_schema=False)
def home():
    return RedirectResponse(url="/pages/overview.html")

app.mount("/pages", StaticFiles(directory=str(BASE / "pages"), html=True), name="pages")
app.mount("/css", StaticFiles(directory=str(BASE / "css")), name="css")
app.mount("/js", StaticFiles(directory=str(BASE / "js")), name="js")
app.mount("/assets", StaticFiles(directory=str(BASE / "assets")), name="assets")
