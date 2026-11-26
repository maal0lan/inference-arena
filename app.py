from __future__ import annotations
import os
import sys

# Optimize memory and threading
os.environ["OMP_NUM_THREADS"] = "2"
os.environ["OPENBLAS_NUM_THREADS"] = "2"
os.environ["MKL_NUM_THREADS"] = "2"
os.environ["VECLIB_MAXIMUM_THREADS"] = "2"
os.environ["NUMEXPR_NUM_THREADS"] = "2"
os.environ["TOKENIZERS_PARALLELISM"] = "false"

import time
from flask import Flask, render_template, request, jsonify
import cyberbully

app = Flask(__name__, static_folder="static", template_folder="templates")

# Load model directly from model folder (best_model.pt and tokenizer)
MODEL_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "model"))
if not os.path.exists(MODEL_PATH):
    MODEL_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "models"))

print(f"Loading CyberbullyingDetector from: {MODEL_PATH}")
detector = cyberbully.CyberbullyingDetector(model_dir=MODEL_PATH)
print(f"Detector loaded successfully from {MODEL_PATH} using tokenizer: {detector.tokenizer.__class__.__name__}!")

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/analyze", methods=["POST"])
def analyze_message():
    data = request.get_json(force=True) or {}
    text = data.get("text", "").strip()
    threshold = data.get("threshold")

    if not text:
        return jsonify({"error": "Text is empty"}), 400

    try:
        thr = float(threshold) if threshold is not None and str(threshold).strip() != "" else None
    except ValueError:
        thr = None

    t0 = time.time()
    res = detector.predict(text, threshold=thr)
    explanation = detector.explain(text, threshold=thr)
    latency_ms = round((time.time() - t0) * 1000, 1)

    sorted_categories = sorted(
        res.category_scores.items(), key=lambda item: item[1], reverse=True
    )

    return jsonify({
        "text": res.text,
        "cleaned_text": res.cleaned_text,
        "is_cyberbullying": bool(res.is_cyberbullying),
        "label": res.label,
        "score": float(res.score),
        "confidence": float(res.confidence),
        "threshold": float(res.threshold),
        "category": res.category,
        "category_scores": [{"category": cat, "score": float(sc)} for cat, sc in sorted_categories],
        "explanation": explanation,
        "latency_ms": latency_ms,
    })

@app.route("/api/clean", methods=["POST"])
def clean_endpoint():
    data = request.get_json(force=True) or {}
    text = data.get("text", "")
    cleaned = cyberbully.clean_text(text)
    return jsonify({"original": text, "cleaned": cleaned})

@app.route("/api/batch", methods=["POST"])
def batch_endpoint():
    data = request.get_json(force=True) or {}
    texts = data.get("texts", [])
    threshold = data.get("threshold")
    if not texts or not isinstance(texts, list):
        return jsonify({"error": "texts must be a non-empty list"}), 400
    try:
        thr = float(threshold) if threshold is not None and str(threshold).strip() != "" else None
    except ValueError:
        thr = None
    t0 = time.time()
    results = detector.predict(texts, threshold=thr)
    latency_ms = round((time.time() - t0) * 1000, 1)
    output = [{
        "text": r.text,
        "cleaned_text": r.cleaned_text,
        "is_cyberbullying": bool(r.is_cyberbullying),
        "label": r.label,
        "score": float(r.score),
        "category": r.category,
        "confidence": float(r.confidence),
    } for r in results]
    return jsonify({"results": output, "total": len(output), "latency_ms": latency_ms})

@app.route("/api/categories", methods=["GET"])
def get_categories():
    return jsonify({
        "categories": detector.categories,
        "default_threshold": detector.default_threshold,
        "max_len": detector.max_len,
        "model_dir": str(detector.model_dir),
    })

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    print(f"Starting Cyberbully Web App at http://127.0.0.1:{port}")
    app.run(host="0.0.0.0", port=port, debug=False)
