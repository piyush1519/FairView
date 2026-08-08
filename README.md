# FairView — ML Model Audit & Mitigation Engine

> Upload any trained model + dataset → auto-detect, bias analysis, risk flags, and mitigation plan.

**Tech Stack:** FastAPI (Python) · Express.js (Node) · MongoDB · React + Vite · Tailwind CSS · Recharts

---

## 🌍 Live Demo

| Service | URL |
|---------|-----|
| 🌐 App | https://fair-view-eosin.vercel.app |
| ⚙️ Node API | https://fairview-server.onrender.com |
| 🐍 Python API | https://fairview-python-api.onrender.com |

---

## 👨‍💻 Developer

<div align="center">

### Piyush Nimbalkar
**Student Developer · Vidyalankar Institute of Technology, Mumbai**

Built FairView as a full-stack ML audit platform — covering everything from model detection
and bias analysis to automated mitigation and reporting.

> 🎓 Building tools that make machine learning more transparent, fair, and production-ready.

</div>

---

## 🩺 Health Checks

Check if services are running:

```bash
# Node server health
curl https://fairview-server.onrender.com/api/health

# Python API health (via Node)
curl https://fairview-server.onrender.com/api/python-health

# Python API docs (also wakes it up if sleeping)
open https://fairview-python-api.onrender.com/docs
```

> ⚠️ **Note:** Render's free tier sleeps after 15 minutes of inactivity. If the audit fails, open the Python API docs URL above, wait for it to load, then try again.

---

## 🗂️ Project Structure

```
fairview/
├── python-api/          # FastAPI ML audit engine
│   ├── main.py          # Core audit engine (model detection → metrics → bias → risk → mitigation)
│   ├── requirements.txt
│   └── Dockerfile
│
├── server/              # Node.js Express API gateway + MongoDB
│   ├── index.js         # Routes: /api/audit, /api/reports
│   ├── package.json
│   └── Dockerfile
│
├── client/              # React + Vite + Tailwind frontend
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Home.jsx       # Landing page
│   │   │   ├── Audit.jsx      # Upload + run audit
│   │   │   ├── Results.jsx    # Full 7-section results dashboard
│   │   │   └── Reports.jsx    # MongoDB report history
│   │   ├── components/
│   │   │   ├── layout/        # Sidebar layout
│   │   │   ├── ui/            # StatCard, Badge, Section, Tag, ProgressBar
│   │   │   └── charts/        # Recharts: confusion matrix, scatter, bar, pie, donut
│   │   ├── context/           # AuditContext global state
│   │   └── utils/api.js       # Axios API calls
│   ├── Dockerfile
│   └── nginx.conf
│
└── docker-compose.yml   # One-command full stack
```

---

## 🚀 Quick Start

### Option A — Docker (Recommended, one command)

```bash
git clone <repo>
cd fairview
docker-compose up --build
```

Open → http://localhost:3000

---

### Option B — Manual (3 terminals)

#### Terminal 1 — Python API
```bash
cd python-api
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

#### Terminal 2 — Node Server
```bash
cd server
npm install
cp .env.example .env          # edit if needed
npm run dev
```

#### Terminal 3 — React Client
```bash
cd client
npm install
npm run dev
```

Open → http://localhost:3000

---

## 📋 Environment Variables

### server/.env
```
PORT=5000
PYTHON_API=http://localhost:8000
MONGODB_URI=mongodb://localhost:27017/fairview
CLIENT_URL=http://localhost:3000
```

---

## 🧪 Test Files

Use the provided test files:

| File | Type | Use for |
|------|------|---------|
| `random_forest_churn_model.pkl` | Classification | Customer churn (with class imbalance) |
| `customer_churn_dataset.csv` | Dataset | 1,020 rows, 9 cols, missing values, duplicates |
| `gradient_boosting_house_model.pkl` | Regression | House price prediction |
| `house_price_dataset.csv` | Dataset | 800 rows, 7 cols |

**Config for churn test:**
- Target Column: `target`
- Sensitive Attributes: `gender`

---

## 🔌 API Reference

### `POST /api/audit`
```
Content-Type: multipart/form-data
model_file:      <.pkl or .joblib>
dataset_file:    <.csv, .xlsx, or .json>
target_column:   "target"
sensitive_attrs: "gender,age_group"
```

**Returns:** Full audit JSON with sections:
`model_info · data_quality · performance · feature_importances · bias · risk · mitigation · summary`

### `GET /api/reports`
Returns list of saved audit reports from MongoDB.

### `GET /api/reports/:id`
Returns full report by ID.

### `DELETE /api/reports/:id`
Deletes a report.

---

## ✅ Audit Sections

| Section | What It Checks |
|---------|----------------|
| Model Detection | Model class, family, type, complexity, interpretability, hyperparameters |
| Data Quality | Missing values, duplicates, outliers (IQR), class imbalance, constant cols, high cardinality |
| Performance | Accuracy/F1/AUC-ROC (classification) or R²/MAE/RMSE (regression) + 5-fold CV |
| Feature Importances | Top 20 features, dominance % |
| Bias & Fairness | Group disparity across sensitive attributes, prediction skew |
| Risk & Compliance | Overfitting, explainability, regulatory (EU AI Act), CV stability |
| Mitigation Plan | Prioritized, actionable fixes for every issue |

---

## 🛠️ Supported Models (40+)

**Regression:** LinearRegression, Ridge, Lasso, ElasticNet, BayesianRidge, SVR, KNN, DecisionTree, RandomForest, GradientBoosting, XGBoost, MLPRegressor, AdaBoost, ExtraTrees

**Classification:** LogisticRegression, LDA, QDA, GaussianNB, SVC, KNN, DecisionTree, RandomForest, GradientBoosting, XGBoost, MLPClassifier, AdaBoost, ExtraTrees, Perceptron, BernoulliNB

---

<div align="center">

Made with ❤️ by 
<table>
  <tr>
    <td align="center"><b>Piyush Nimbalkar</b></td>
    <td align="center"><b>Siddharth Metkari</b></td>
  </tr>
</table>
· VIT Mumbai

</div>
