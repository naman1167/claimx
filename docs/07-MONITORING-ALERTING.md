# ClaimX — Monitoring & Alerting

## Deliverable #5: Monitoring Dashboards

---

## 1. Overview

ClaimX implements a full **Prometheus + Grafana + AlertManager** monitoring stack.

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Application │────►│  Prometheus  │────►│   Grafana    │
│  /metrics    │     │  (scrape)    │     │  (visualize) │
└──────────────┘     └──────┬───────┘     └──────────────┘
                            │
                            ▼
                     ┌──────────────┐     ┌──────────────┐
                     │ Alert Rules  │────►│ AlertManager │
                     │              │     │ (Slack/Email)│
                     └──────────────┘     └──────────────┘
```

---

## 2. Prometheus Configuration

**File:** `monitoring/prometheus/config/prometheus.yml`

### Scrape Targets:

| Target | Endpoint | Interval |
|--------|----------|----------|
| Backend API | `claimx-backend:8000/metrics` | 15s |
| PostgreSQL | `postgres-exporter:9187/metrics` | 30s |
| Node Exporter | `node-exporter:9100/metrics` | 30s |
| Nginx | `nginx-exporter:9113/metrics` | 15s |

### Data Retention:

| Setting | Value |
|---------|-------|
| Retention Period | 30 days |
| Storage | 50GB volume |
| Scrape Interval | 15 seconds (default) |

---

## 3. Alert Rules

**File:** `monitoring/prometheus/rules/claimx-alerts.yaml`

### Critical Alerts:

| Alert | Condition | Severity |
|-------|-----------|----------|
| `HighErrorRate` | Error rate > 5% for 5min | 🔴 Critical |
| `APIDown` | Backend unreachable for 1min | 🔴 Critical |
| `DatabaseDown` | PostgreSQL unreachable for 1min | 🔴 Critical |
| `DiskSpaceLow` | Disk usage > 90% | 🔴 Critical |

### Warning Alerts:

| Alert | Condition | Severity |
|-------|-----------|----------|
| `HighLatency` | P95 latency > 2s for 5min | 🟡 Warning |
| `HighCPU` | CPU usage > 80% for 10min | 🟡 Warning |
| `HighMemory` | Memory usage > 85% for 10min | 🟡 Warning |
| `HighClaimVolume` | Claims/min > 100 | 🟡 Warning |
| `FraudSpike` | High-risk claims > 20% | 🟡 Warning |

### Recording Rules:

**File:** `monitoring/prometheus/rules/recording-rules.yaml`

| Rule | Description |
|------|-------------|
| `claimx:http_requests:rate5m` | Request rate over 5 minutes |
| `claimx:http_errors:rate5m` | Error rate over 5 minutes |
| `claimx:http_latency:p95` | P95 response time |
| `claimx:claims:total_by_status` | Claims count by status |
| `claimx:fraud:high_risk_rate` | High-risk fraud percentage |

---

## 4. Grafana Dashboards

### 4.1 Application Dashboard

**File:** `monitoring/grafana/dashboards/claimx-application.json`

| Panel | Metric | Visualization |
|-------|--------|---------------|
| Request Rate | `http_requests_total` | Line Graph |
| Error Rate | `http_errors_total / http_requests_total` | Gauge |
| Response Time (P50/P95/P99) | `http_request_duration_seconds` | Line Graph |
| Active Claims by Status | `claims_by_status` | Pie Chart |
| Claims Submission Rate | `claims_submitted_total` | Counter |
| Fraud Detection Rate | `fraud_checks_total` | Bar Chart |
| Active Users | `active_sessions` | Stat Panel |

### 4.2 Database Dashboard

**File:** `monitoring/grafana/dashboards/claimx-database.json`

| Panel | Metric | Visualization |
|-------|--------|---------------|
| Active Connections | `pg_stat_activity_count` | Gauge |
| Query Duration | `pg_stat_statements_mean_time` | Line Graph |
| Rows Read/Written | `pg_stat_user_tables` | Line Graph |
| Cache Hit Ratio | `pg_stat_database_blks_hit` | Percentage |
| Database Size | `pg_database_size_bytes` | Stat Panel |
| Dead Tuples | `pg_stat_user_tables_n_dead_tup` | Table |
| Replication Lag | `pg_replication_lag` | Gauge |

### 4.3 Infrastructure Dashboard

**File:** `monitoring/grafana/dashboards/claimx-infrastructure.json`

| Panel | Metric | Visualization |
|-------|--------|---------------|
| CPU Usage per Pod | `container_cpu_usage` | Line Graph |
| Memory Usage per Pod | `container_memory_usage` | Line Graph |
| Network I/O | `container_network_*` | Line Graph |
| Pod Restart Count | `kube_pod_container_status_restarts` | Counter |
| Node CPU/Memory | `node_cpu_seconds_total` | Gauge |
| Disk I/O | `node_disk_io_time_seconds` | Line Graph |
| HPA Status | `kube_hpa_*` | Table |

---

## 5. AlertManager Configuration

**File:** `monitoring/alertmanager/alertmanager.yml`

### Routing:

```yaml
route:
  receiver: 'slack-critical'
  group_by: ['alertname', 'severity']
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h

  routes:
    - match:
        severity: critical
      receiver: 'slack-critical'
      repeat_interval: 1h

    - match:
        severity: warning
      receiver: 'slack-warning'
      repeat_interval: 4h
```

### Notification Channels:

| Channel | Severity | Purpose |
|---------|----------|---------|
| `#claimx-critical` | 🔴 Critical | Immediate response needed |
| `#claimx-alerts` | 🟡 Warning | Awareness, non-urgent |
| Email | All | Audit trail |

---

## 6. Custom Application Metrics

The FastAPI backend exposes custom Prometheus metrics:

| Metric | Type | Description |
|--------|------|-------------|
| `claimx_claims_submitted_total` | Counter | Total claims submitted |
| `claimx_claims_by_status` | Gauge | Claims count per status |
| `claimx_fraud_checks_total` | Counter | Fraud checks performed |
| `claimx_fraud_high_risk_total` | Counter | High-risk claims detected |
| `claimx_http_request_duration` | Histogram | API response times |
| `claimx_active_users` | Gauge | Currently logged-in users |
| `claimx_document_uploads_total` | Counter | Documents uploaded |

---

## 7. Monitoring Commands

```bash
# Check Prometheus targets
curl http://prometheus:9090/api/v1/targets

# Query a metric
curl 'http://prometheus:9090/api/v1/query?query=claimx_claims_by_status'

# List active alerts
curl http://prometheus:9090/api/v1/alerts

# Check AlertManager status
curl http://alertmanager:9093/api/v2/status

# Reload Prometheus config
curl -X POST http://prometheus:9090/-/reload
```
