# ClaimX — Fraud Detection System

## Feature: AI-Driven Fraud Detection

---

## 1. Overview

ClaimX implements a **rule-based fraud detection engine** that analyzes incoming claims and assigns risk scores. The system is architecturally designed for seamless upgrade to ML-based detection.

```
┌─────────────────┐     ┌──────────────────────────────────────┐
│  Claim Submitted │────►│        FRAUD DETECTION ENGINE         │
│                  │     │                                      │
│  • Amount        │     │  ┌──── Rule Engine ──────────────┐   │
│  • Description   │     │  │                               │   │
│  • Incident Date │     │  │  Rule 1: High Amount Check    │   │
│  • Customer Info │     │  │  Rule 2: New Account Flag     │   │
│                  │     │  │  Rule 3: Multiple Claims      │   │
│                  │     │  │  Rule 4: Weekend Incident     │   │
│                  │     │  │  Rule 5: Missing Documents    │   │
│                  │     │  │  Rule 6: Round Numbers        │   │
│                  │     │  │                               │   │
│                  │     │  └───────────┬───────────────────┘   │
│                  │     │              │                       │
│                  │     │         Score 0-100                  │
│                  │     │              │                       │
│                  │     │  ┌───────────▼───────────────────┐   │
│                  │     │  │  Risk Classification          │   │
│                  │     │  │  LOW (0-30) │ MED (31-60)     │   │
│                  │     │  │  HIGH (61-100)                │   │
│                  │     │  └───────────────────────────────┘   │
│                  │     └──────────────────────────────────────┘
└─────────────────┘
```

---

## 2. Fraud Detection Rules

**File:** `backend/app/services/fraud_service.py`

### Rule 1: High Claim Amount

| Parameter | Value |
|-----------|-------|
| Threshold | > $50,000 |
| Weight | 25 points |
| Rationale | Unusually high claims often indicate fraud |

```python
if claim.claim_amount > 50000:
    score += 25
    triggered_rules.append("Claim amount exceeds $50,000 threshold")
```

### Rule 2: New Account Detection

| Parameter | Value |
|-----------|-------|
| Threshold | Account < 30 days old |
| Weight | 20 points |
| Rationale | Newly created accounts filing claims may be fraudulent |

```python
account_age = (datetime.utcnow() - customer.created_at).days
if account_age < 30:
    score += 20
    triggered_rules.append("Account created less than 30 days ago")
```

### Rule 3: Multiple Recent Claims

| Parameter | Value |
|-----------|-------|
| Threshold | > 3 claims in last 90 days |
| Weight | 20 points |
| Rationale | Frequent claims from same customer is suspicious |

```python
recent_claims = count_claims(customer_id, last_90_days)
if recent_claims > 3:
    score += 20
    triggered_rules.append(f"Customer has {recent_claims} claims in past 90 days")
```

### Rule 4: Weekend Incident

| Parameter | Value |
|-----------|-------|
| Check | Incident occurred on Saturday/Sunday |
| Weight | 10 points |
| Rationale | Weekend incidents are harder to verify |

### Rule 5: Missing Documents

| Parameter | Value |
|-----------|-------|
| Check | No supporting documents uploaded |
| Weight | 15 points |
| Rationale | Legitimate claims usually have documentation |

### Rule 6: Round Number Amounts

| Parameter | Value |
|-----------|-------|
| Check | Amount is exact multiple of $1,000 |
| Weight | 10 points |
| Rationale | Genuine claims rarely have perfectly round amounts |

---

## 3. Risk Classification

| Score Range | Risk Level | Color | Action |
|-------------|-----------|-------|--------|
| 0 – 30 | 🟢 LOW | Green | Standard processing |
| 31 – 60 | 🟡 MEDIUM | Amber | Enhanced review recommended |
| 61 – 100 | 🔴 HIGH | Red | Manual investigation required |

---

## 4. Integration Points

### 4.1 Claim Submission

When a customer submits a claim:
1. Claim data saved to database
2. `FraudService.analyze()` called automatically
3. Risk score calculated from all 6 rules
4. Score + triggered rules stored in claim record
5. Priority adjusted based on risk (HIGH risk → HIGH priority)

### 4.2 Officer Review

When an officer reviews a claim:
- Fraud risk badge displayed prominently (color-coded)
- Triggered rules listed individually
- Risk score visualized with progress bar
- Score helps officer make informed approve/reject decision

### 4.3 Admin Monitoring

The admin dashboard tracks:
- Total fraud checks performed
- Percentage of high-risk claims
- Trend of fraud detections over time

---

## 5. Frontend Display

### Risk Badge

```
LOW risk:     🟢 Green badge — "LOW"
MEDIUM risk:  🟡 Amber badge — "MEDIUM"
HIGH risk:    🔴 Red badge — "HIGH"
```

### Fraud Analysis Panel (on Claim Detail page):

```
┌─── Fraud Analysis ──────────────────────────┐
│                                              │
│  Risk Score:                     42/100      │
│  ████████████████░░░░░░░░░░░░░░ 42%         │
│                                              │
│  ⚠ Account created less than 30 days ago    │
│  ⚠ Claim amount is a round number ($10,000) │
│  ⚠ Incident occurred on a weekend           │
│                                              │
└──────────────────────────────────────────────┘
```

---

## 6. Data Model

```python
# Stored in the Claim model
fraud_risk_score: str     # "LOW", "MEDIUM", "HIGH", "UNKNOWN"
fraud_risk_details: dict  # JSON object:
{
    "score": 42,              # Numeric score (0-100)
    "risk_level": "MEDIUM",   # Classification
    "triggered_rules": [      # Array of triggered rule descriptions
        "Account created less than 30 days ago",
        "Claim amount is a round number"
    ],
    "analyzed_at": "2026-06-21T12:00:00Z"
}
```

---

## 7. Future Scope: ML Upgrade Path

The current rule-based system is architecturally designed for upgrade to machine learning:

```python
# Current implementation (rule-based):
class FraudService:
    async def analyze(self, claim, db):
        score, rules = await self._run_rules(claim, db)
        return self._classify(score, rules)

# Future ML implementation (drop-in replacement):
class FraudService:
    async def analyze(self, claim, db):
        features = self._extract_features(claim, db)
        score = await self._ml_predict(features)  # ML model call
        return self._classify(score)
```

### ML Enhancement Plan:

| Enhancement | Description |
|-------------|-------------|
| Feature engineering | Extract 50+ features from claim data |
| Training data | Historical claims with fraud labels |
| Model | XGBoost / Random Forest classifier |
| Serving | TensorFlow Serving or SageMaker endpoint |
| A/B testing | Run ML alongside rules, compare accuracy |
| Monitoring | Model drift detection via Prometheus |

> **Note:** For a DevOps course, the rule-based implementation is architecturally sound and demonstrates the fraud detection capability. The ML upgrade path shows forward-thinking design.
