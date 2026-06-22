# ClaimX — Centralized Logging

## Deliverable #6: Centralized Logging (ELK Stack)

---

## 1. Overview

ClaimX implements the **ELK Stack** (Elasticsearch, Logstash, Kibana) with **Filebeat** for centralized log management.

```
┌──────────┐   ┌──────────┐   ┌───────────────┐   ┌──────────┐
│ Backend  │   │ Filebeat │   │   Logstash    │   │  Elastic │
│ Frontend │──►│  (ship)  │──►│  (process)    │──►│  search  │
│ Postgres │   │          │   │  (transform)  │   │  (store) │
└──────────┘   └──────────┘   └───────────────┘   └────┬─────┘
                                                        │
                                                        ▼
                                                  ┌──────────┐
                                                  │  Kibana  │
                                                  │ (search) │
                                                  │ (visual) │
                                                  └──────────┘
```

---

## 2. Component Configuration

### 2.1 Filebeat (Log Shipper)

**Location:** `logging/filebeat/filebeat.yml`

| Setting | Value |
|---------|-------|
| Input Type | Container logs |
| Log Path | `/var/log/containers/*.log` |
| Output | Logstash (port 5044) |
| Multiline | Java/Python stack traces |

```yaml
filebeat.inputs:
  - type: container
    paths:
      - /var/log/containers/claimx-*.log
    processors:
      - add_kubernetes_metadata:
          host: ${NODE_NAME}
      - decode_json_fields:
          fields: ["message"]
          target: "json"

output.logstash:
  hosts: ["logstash:5044"]
```

### 2.2 Logstash (Log Processor)

**Location:** `logging/logstash/pipeline/claimx.conf`

```
Input (Beats:5044) → Filter (Parse/Transform) → Output (Elasticsearch)
```

| Filter | Purpose |
|--------|---------|
| `grok` | Parse log format patterns |
| `date` | Extract timestamp |
| `mutate` | Add/remove/rename fields |
| `geoip` | GeoIP lookup for IPs |
| `json` | Parse JSON structured logs |

```conf
input {
  beats {
    port => 5044
  }
}

filter {
  # Parse JSON logs from FastAPI
  if [json] {
    mutate {
      rename => { "[json][level]" => "log_level" }
      rename => { "[json][message]" => "log_message" }
      rename => { "[json][request_id]" => "request_id" }
    }
  }

  # Parse HTTP access logs
  if [log_message] =~ /^(GET|POST|PUT|DELETE)/ {
    grok {
      match => { "log_message" => "%{WORD:http_method} %{URIPATH:uri} %{NUMBER:status_code}" }
    }
  }

  # Add environment metadata
  mutate {
    add_field => { "environment" => "production" }
    add_field => { "application" => "claimx" }
  }
}

output {
  elasticsearch {
    hosts => ["elasticsearch:9200"]
    index => "claimx-logs-%{+YYYY.MM.dd}"
  }
}
```

### 2.3 Elasticsearch (Log Storage)

**Location:** `logging/elasticsearch/`

| Setting | Value |
|---------|-------|
| Version | 8.x |
| Heap Size | 1GB |
| Data Directory | `/usr/share/elasticsearch/data` |
| Cluster Name | `claimx-logging` |

### Index Management:

| Index Pattern | Retention | Purpose |
|---------------|-----------|---------|
| `claimx-logs-*` | 30 days | Application logs |
| `claimx-audit-*` | 90 days | Audit trail |
| `claimx-metrics-*` | 7 days | Metric logs |

### 2.4 Kibana (Visualization)

**Location:** `logging/kibana/`

| Setting | Value |
|---------|-------|
| Port | 5601 |
| Elasticsearch URL | `http://elasticsearch:9200` |
| Default Index | `claimx-logs-*` |

---

## 3. Log Format

### FastAPI Backend Logs (JSON Structured):

```json
{
  "timestamp": "2026-06-21T12:00:00Z",
  "level": "INFO",
  "message": "Claim submitted successfully",
  "request_id": "abc123-def456",
  "user_id": "uuid-here",
  "claim_id": "CLM-20260621-XYZ",
  "method": "POST",
  "path": "/api/v1/claims",
  "status_code": 201,
  "duration_ms": 45,
  "ip": "192.168.1.1"
}
```

### Log Levels:

| Level | Usage | Color in Kibana |
|-------|-------|----------------|
| `ERROR` | Exceptions, failures | 🔴 Red |
| `WARNING` | Suspicious activity, fraud flags | 🟡 Yellow |
| `INFO` | Normal operations, claim events | 🔵 Blue |
| `DEBUG` | Detailed debugging (dev only) | ⚪ Gray |

---

## 4. Kibana Dashboards

### 4.1 Operations Dashboard

| Panel | Query | Type |
|-------|-------|------|
| Request Volume | `*` grouped by minute | Line Chart |
| Error Rate | `level: ERROR` | Gauge |
| Top Endpoints | `path.keyword` | Pie Chart |
| Response Times | `duration_ms` | Histogram |

### 4.2 Security Dashboard

| Panel | Query | Type |
|-------|-------|------|
| Failed Logins | `message: "login failed"` | Counter |
| Fraud Flags | `message: "fraud"` | Timeline |
| IP Analysis | `ip.keyword` | Map |
| Suspicious Activity | `level: WARNING` | Table |

### 4.3 Claims Dashboard

| Panel | Query | Type |
|-------|-------|------|
| Claims Submitted | `message: "Claim submitted"` | Counter |
| Claims by Type | `claim_type.keyword` | Pie Chart |
| Status Changes | `message: "status"` | Timeline |
| Processing Time | `path: "/claims/*/status"` | Line Chart |

---

## 5. Log Queries (Kibana KQL)

```
# Find all errors in last hour
level: "ERROR" AND @timestamp > now-1h

# Find claim submission events
message: "Claim submitted" AND claim_id: "CLM-*"

# Find fraud detection events
message: "fraud" AND level: "WARNING"

# Find specific user activity
user_id: "specific-uuid-here"

# Find slow API calls (>1 second)
duration_ms > 1000

# Find all 500 errors
status_code: 500
```

---

## 6. Deployment Commands

```bash
# Start ELK stack
docker compose -f docker-compose.logging.yml up -d

# Check Elasticsearch cluster health
curl http://localhost:9200/_cluster/health?pretty

# Check indices
curl http://localhost:9200/_cat/indices?v

# View Logstash pipeline status
curl http://localhost:9600/_node/stats/pipelines?pretty

# Open Kibana
open http://localhost:5601
```
