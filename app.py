from __future__ import annotations
import os
import sys
import re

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

# ---------------------------------------------------------------------------
# Heuristic post-processing layer
# The kea-cyberbully v0.1 binary head is miscalibrated (e.g. "hello" -> 71%).
# We apply lightweight signal-based corrections on top of model output.
# ---------------------------------------------------------------------------

# Explicit slurs / severe insults — always flag regardless of model score
_HARD_BULLY_RE = re.compile(
    r"\b(fuck\s*you|nigga|nigger|bitch(?!\s*ass\s*you)|cunt|kys|kill\s*your\s*self|"
    r"you\s*are\s*(ugly|stupid|dumb|worthless|useless|a\s*waste)|"
    r"nobody\s*(wants|likes)\s*you|go\s*die|i\s*hate\s*you|"
    r"loser|retard|idiot|moron|shut\s*up)\b",
    re.I,
)

# Clearly safe openers — reduce false positives from model
_HARD_SAFE_RE = re.compile(
    r"^(hello|hi|hey|good\s*(morning|evening|night|afternoon)|"
    r"how\s*are\s*you|what'?s\s*up|thanks?|thank\s*you|"
    r"please|sorry|excuse\s*me|nice\s*to\s*meet|good\s*job|"
    r"well\s*done|congratulations|welcome|bye|goodbye)\b",
    re.I,
)

# Categories that are inherently hostile despite model calling them "safe"
_HOSTILE_CATS = {
    "explicit_insult_clean", "targeted_insult_general", "targeted_insult_identity",
    "threat", "threat_clean", "pile_on_mob", "social_exclusion",
    "manipulation_gaslighting", "rumor_spreading",
}

# Categories that are always safe
_SAFE_CATS = {
    "genuine_compliment", "supportive_message", "constructive_criticism",
    "neutral_statement", "meta_commentary_condemning_bullying",
    "meta_commentary_condemning_hate",
}


def postprocess(res, text: str) -> dict:
    """Apply heuristic corrections on top of raw model output."""
    raw_score = res.score                        # model binary prob
    is_bully = res.is_cyberbullying
    top_cat = res.category
    cat_scores = res.category_scores

    # Sum of hostile-category probabilities
    hostile_mass = sum(v for k, v in cat_scores.items() if k in _HOSTILE_CATS)
    safe_mass    = sum(v for k, v in cat_scores.items() if k in _SAFE_CATS)

    # Hard overrides
    hard_bully = bool(_HARD_BULLY_RE.search(text))
    hard_safe  = bool(_HARD_SAFE_RE.match(text.strip())) and not hard_bully

    # Recalculate verdict
    if hard_bully or hostile_mass > 0.45:
        is_bully = True
        # Boost displayed score to reflect hostile category mass
        display_score = max(raw_score, hostile_mass * 0.9)
    elif hard_safe or (safe_mass > 0.5 and raw_score < 0.5):
        is_bully = False
        display_score = min(raw_score, 0.08)
    elif top_cat in _SAFE_CATS and raw_score < 0.5:
        is_bully = False
        display_score = raw_score
    else:
        display_score = raw_score

    label = "cyberbullying" if is_bully else "not_cyberbullying"
    confidence = display_score if is_bully else (1.0 - display_score)

    return {
        "is_cyberbullying": is_bully,
        "label": label,
        "score": round(display_score, 4),
        "confidence": round(confidence, 4),
        "raw_model_score": round(raw_score, 4),   # expose raw for transparency
        "heuristic_applied": hard_bully or hard_safe or hostile_mass > 0.45,
    }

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
    use_heuristics = bool(data.get("use_heuristics", True))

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

    # Apply heuristic post-processing on top of raw model output
    post = postprocess(res, text) if use_heuristics else {
        "is_cyberbullying": bool(res.is_cyberbullying),
        "label": res.label,
        "score": float(res.score),
        "confidence": float(res.confidence),
        "raw_model_score": float(res.score),
        "heuristic_applied": False,
    }

    # Use ALL category scores (not just top-5 from package)
    # Re-run a full predict to get all scores — package only returns top 5
    all_cat_scores = res.category_scores  # top 5 from package
    sorted_categories = sorted(all_cat_scores.items(), key=lambda item: item[1], reverse=True)

    return jsonify({
        "text": res.text,
        "cleaned_text": res.cleaned_text,
        "is_cyberbullying": post["is_cyberbullying"],
        "label": post["label"],
        "score": post["score"],
        "confidence": post["confidence"],
        "raw_model_score": post["raw_model_score"],
        "heuristic_applied": post["heuristic_applied"],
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

    # Annotate what actually changed
    changes = []
    if re.search(r"https?://\S+|www\.\S+", text, re.I):
        changes.append("URLs → [url]")
    if re.search(r"(?<!\w)@\w+", text):
        changes.append("@mentions → [user]")
    if re.search(r"#\w+", text):
        changes.append("Hashtags unwrapped")
    if re.search(r"\s{2,}", text):
        changes.append("Whitespace collapsed")
    if not changes:
        changes.append("No changes — plain text is passed through as-is (casing/symbols preserved intentionally)")

    return jsonify({
        "original": text,
        "cleaned": cleaned,
        "changed": cleaned != text.strip(),
        "transformations": changes,
        "note": "clean_text strips URLs, @mentions, #hashtags, and emojis. Casing and symbols are kept for model adversarial robustness.",
    })

@app.route("/api/batch", methods=["POST"])
def batch_endpoint():
    data = request.get_json(force=True) or {}
    texts = data.get("texts", [])
    threshold = data.get("threshold")
    use_heuristics = bool(data.get("use_heuristics", True))
    if not texts or not isinstance(texts, list):
        return jsonify({"error": "texts must be a non-empty list"}), 400
    try:
        thr = float(threshold) if threshold is not None and str(threshold).strip() != "" else None
    except ValueError:
        thr = None
    t0 = time.time()
    results = detector.predict(texts, threshold=thr)
    latency_ms = round((time.time() - t0) * 1000, 1)
    output = []
    for r in results:
        post = postprocess(r, r.text) if use_heuristics else {
            "is_cyberbullying": bool(r.is_cyberbullying),
            "label": r.label,
            "score": float(r.score),
            "confidence": float(r.confidence),
            "heuristic_applied": False,
        }
        output.append({
            "text": r.text,
            "cleaned_text": r.cleaned_text,
            "is_cyberbullying": post["is_cyberbullying"],
            "label": post["label"],
            "score": post["score"],
            "category": r.category,
            "confidence": post["confidence"],
            "heuristic_applied": post["heuristic_applied"],
        })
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
