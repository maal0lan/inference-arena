# 🛡️ Inference Arena — Cyberbullying Detection Web App

A sleek, dark-themed web console for testing the [`kea-cyberbully`](https://pypi.org/project/kea-cyberbully/) package — a multi-task DistilBERT model that classifies text into **20 fine-grained intent categories** in real time.

---

## ✨ Features

| Tab | What it does |
|-----|-------------|
| 💬 **Chat Feed** | Type or pick a sample message → live cyberbullying verdict + confidence score |
| 🧹 **Text Preprocessor** | Run `cyberbully.clean_text()` to see normalized output |
| 📦 **Batch Playground** | Paste multiple lines → evaluate all at once |

**Right panel — Inference Inspector:**
- Binary verdict (`cyberbullying` / `not_cyberbullying`)
- 20-category intent bar chart
- Adjustable confidence threshold slider
- Latency readout

---

## 🚀 Quick Start

> **One click install:** double-click `install.bat` — it installs everything and downloads the model automatically.

Then start the app:

```bash
python app.py
```

Open your browser at **http://127.0.0.1:5000**

---

## 📋 Manual Setup

### 1. Prerequisites
- Python 3.9+
- pip
- [Miniconda](https://docs.conda.io/en/latest/miniconda.html) or virtualenv (recommended)

### 2. Install dependencies

```bash
pip install flask kea-cyberbully gdown
```

> PyTorch is installed automatically with `kea-cyberbully`. For GPU support install the CUDA build manually from [pytorch.org](https://pytorch.org).

### 3. Download the model

```bash
gdown --folder "https://drive.google.com/drive/folders/13Vzw6JFH7RKT3vyrAsansqrux-wo3Z6Z?usp=sharing" -O model_download
```

Then move the downloaded files so the `model/` folder looks like:

```
model/
  best_model.pt
  run_config.json
  encoder_config/
    config.json
  tokenizer/
    tokenizer.json
    tokenizer_config.json
    vocab.txt
    special_tokens_map.json
```

### 4. Run

```bash
python app.py
```

---

## 🗂️ Project Structure

```
cyberbully/
├── app.py                  # Flask backend + REST API
├── install.bat             # One-click Windows installer
├── README.md
├── static/
│   ├── main.js             # Frontend logic
│   └── style.css           # Dark theme styles
├── templates/
│   └── index.html          # 3-tab UI
└── model/                  # ← created by install.bat (not in repo)
    ├── best_model.pt
    ├── run_config.json
    ├── encoder_config/
    └── tokenizer/
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/` | Web UI |
| `POST` | `/api/analyze` | `{"text": "...", "threshold": 0.23}` → verdict + intents |
| `POST` | `/api/clean` | `{"text": "..."}` → cleaned text |
| `POST` | `/api/batch` | `{"texts": [...], "threshold": 0.23}` → batch results |
| `GET` | `/api/categories` | List of 20 intent categories |

---

## 🧠 Model Details

| Property | Value |
|----------|-------|
| Base encoder | `distilbert-base-uncased` |
| Task | Multi-task: binary + 20-class intent |
| Threshold | 0.23 (adjustable in UI) |
| Max length | 128 tokens |
| Tokenizer | `BertTokenizer` (do_lower_case=True) |
| Package | `kea-cyberbully==0.1.0` |

**20 Intent Categories:**
`backhanded_compliment` · `constructive_criticism` · `explicit_insult_clean` · `genuine_compliment` · `implicit_mockery` · `manipulation_gaslighting` · `meta_commentary_condemning_bullying` · `meta_commentary_condemning_hate` · `neutral_statement` · `pile_on_mob` · `rumor_spreading` · `sarcasm_among_friends` · `social_exclusion` · `supportive_message` · `targeted_insult_general` · `targeted_insult_identity` · `threat` · `threat_clean` · `topic_opinion_negative` · `venting_no_target`

---

## 👤 Author

Made with 💙 by **Maalolan** — [github.com/maal0lan](https://github.com/maal0lan)
