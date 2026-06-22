# ClaimX — Kubernetes Deployment

## Deliverable #3: Kubernetes Configurations

---

## 1. Overview

ClaimX is deployed on **Amazon EKS** (Elastic Kubernetes Service) with the following configuration:

| Component | Count | Purpose |
|-----------|-------|---------|
| Namespace | 1 | `claimx` — resource isolation |
| Deployments | 3 | Backend, Frontend, PostgreSQL |
| Services | 3 | ClusterIP for internal routing |
| Ingress | 1 | Nginx Ingress Controller |
| ConfigMaps | 1 | Application configuration |
| Secrets | 1 | Sensitive credentials |
| HPA | 1 | Horizontal Pod Autoscaler |
| PDB | 1 | Pod Disruption Budget |
| NetworkPolicy | 1 | Pod-to-pod security |

---

## 2. Namespace

**File:** `kubernetes/base/namespace.yaml`

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: claimx
  labels:
    app: claimx
    environment: production
```

All ClaimX resources are deployed in the `claimx` namespace for isolation.

---

## 3. Deployments

### 3.1 Backend Deployment

**File:** `kubernetes/base/backend-deployment.yaml`

| Setting | Value |
|---------|-------|
| Image | `<ecr-url>/claimx-backend:latest` |
| Replicas | 3 |
| CPU Request | 250m |
| CPU Limit | 500m |
| Memory Request | 256Mi |
| Memory Limit | 512Mi |
| Liveness Probe | HTTP GET `/health` every 30s |
| Readiness Probe | HTTP GET `/health` every 10s |
| Startup Probe | HTTP GET `/health` (30 failures allowed) |

```yaml
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxUnavailable: 1
      maxSurge: 1
  template:
    spec:
      containers:
      - name: backend
        resources:
          requests:
            cpu: 250m
            memory: 256Mi
          limits:
            cpu: 500m
            memory: 512Mi
        livenessProbe:
          httpGet:
            path: /health
            port: 8000
          initialDelaySeconds: 30
          periodSeconds: 30
        readinessProbe:
          httpGet:
            path: /health
            port: 8000
          initialDelaySeconds: 10
          periodSeconds: 10
```

### 3.2 Frontend Deployment

**File:** `kubernetes/base/frontend-deployment.yaml`

| Setting | Value |
|---------|-------|
| Image | `<ecr-url>/claimx-frontend:latest` |
| Replicas | 2 |
| CPU Request | 100m |
| CPU Limit | 200m |
| Memory Request | 128Mi |
| Memory Limit | 256Mi |

### 3.3 PostgreSQL Deployment

**File:** `kubernetes/base/postgres-deployment.yaml`

| Setting | Value |
|---------|-------|
| Image | `postgres:16-alpine` |
| Replicas | 1 |
| CPU Request | 250m |
| Memory Request | 256Mi |
| Volume | PVC — 20Gi (ReadWriteOnce) |

---

## 4. Services

**File:** `kubernetes/base/services.yaml`

```yaml
# Backend Service
apiVersion: v1
kind: Service
metadata:
  name: claimx-backend
  namespace: claimx
spec:
  type: ClusterIP
  ports:
    - port: 8000
      targetPort: 8000
  selector:
    app: claimx-backend

---
# Frontend Service
apiVersion: v1
kind: Service
metadata:
  name: claimx-frontend
  namespace: claimx
spec:
  type: ClusterIP
  ports:
    - port: 3000
      targetPort: 3000
  selector:
    app: claimx-frontend

---
# PostgreSQL Service
apiVersion: v1
kind: Service
metadata:
  name: claimx-postgres
  namespace: claimx
spec:
  type: ClusterIP
  ports:
    - port: 5432
      targetPort: 5432
  selector:
    app: claimx-postgres
```

---

## 5. Ingress

**File:** `kubernetes/base/ingress.yaml`

```
Internet → ALB → Nginx Ingress Controller → Services

Routing:
  claimx.example.com/        → claimx-frontend:3000
  claimx.example.com/api/*   → claimx-backend:8000
```

| Feature | Configuration |
|---------|--------------|
| Controller | Nginx Ingress |
| TLS | Let's Encrypt (cert-manager) |
| Rate Limiting | 10 req/sec |
| Body Size | 10MB max |
| Proxy Timeout | 60s |

---

## 6. ConfigMaps & Secrets

### ConfigMap (`kubernetes/base/configmaps.yaml`)

| Key | Value |
|-----|-------|
| `APP_ENV` | `production` |
| `LOG_LEVEL` | `INFO` |
| `CORS_ORIGINS` | `https://claimx.example.com` |

### Secrets (`kubernetes/base/secrets.yaml`)

| Key | Description |
|-----|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET_KEY` | JWT token signing key |
| `ADMIN_EMAIL` | Default admin email |
| `ADMIN_PASSWORD` | Default admin password |

> **⚠️ Note:** In production, secrets are managed via HashiCorp Vault, not K8s Secrets directly.

---

## 7. Horizontal Pod Autoscaler (HPA)

**File:** `kubernetes/autoscaling/hpa.yaml`

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: claimx-backend-hpa
  namespace: claimx
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: claimx-backend
  minReplicas: 3
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
    - type: Resource
      resource:
        name: memory
        target:
          type: Utilization
          averageUtilization: 80
```

| Metric | Threshold | Action |
|--------|-----------|--------|
| CPU > 70% | Scale Up | Add pods (max 10) |
| CPU < 30% | Scale Down | Remove pods (min 3) |
| Memory > 80% | Scale Up | Add pods |

---

## 8. Pod Disruption Budget

**File:** `kubernetes/base/poddisruptionbudget.yaml`

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: claimx-backend-pdb
  namespace: claimx
spec:
  minAvailable: 2
  selector:
    matchLabels:
      app: claimx-backend
```

Ensures **minimum 2 backend pods** are always available during:
- Node maintenance
- Cluster upgrades
- Voluntary disruptions

---

## 9. Network Policies

**File:** `kubernetes/base/network-policy.yaml`

```
Access Rules:
┌─────────────────────────────────────────────┐
│  Frontend pods                               │
│  ├── Can access: Backend (port 8000)        │
│  └── Cannot access: PostgreSQL              │
│                                              │
│  Backend pods                                │
│  ├── Can access: PostgreSQL (port 5432)     │
│  └── Can receive: Frontend, Ingress         │
│                                              │
│  PostgreSQL pods                             │
│  ├── Can receive: Backend only (port 5432)  │
│  └── Cannot access: anything                │
└─────────────────────────────────────────────┘
```

---

## 10. Deployment Scripts

### Bootstrap Cluster (`scripts/bootstrap-cluster.sh`)

```bash
#!/bin/bash
# 1. Create namespace
kubectl apply -f base/namespace.yaml

# 2. Apply secrets and configmaps
kubectl apply -f base/secrets.yaml
kubectl apply -f base/configmaps.yaml

# 3. Deploy PostgreSQL
kubectl apply -f base/postgres-deployment.yaml

# 4. Wait for PostgreSQL to be ready
kubectl rollout status deployment/claimx-postgres -n claimx

# 5. Deploy Backend
kubectl apply -f base/backend-deployment.yaml

# 6. Deploy Frontend
kubectl apply -f base/frontend-deployment.yaml

# 7. Apply services, ingress, policies
kubectl apply -f base/services.yaml
kubectl apply -f base/ingress.yaml
kubectl apply -f base/network-policy.yaml
kubectl apply -f base/poddisruptionbudget.yaml
kubectl apply -f autoscaling/hpa.yaml
```

### Useful kubectl Commands

```bash
# View all resources in claimx namespace
kubectl get all -n claimx

# Check pod status
kubectl get pods -n claimx -o wide

# View pod logs
kubectl logs -f deployment/claimx-backend -n claimx

# Describe a pod (for debugging)
kubectl describe pod <pod-name> -n claimx

# Check HPA status
kubectl get hpa -n claimx

# View ingress
kubectl get ingress -n claimx

# Scale deployment manually
kubectl scale deployment claimx-backend --replicas=5 -n claimx

# Rolling restart
kubectl rollout restart deployment/claimx-backend -n claimx

# View rollout history
kubectl rollout history deployment/claimx-backend -n claimx
```
