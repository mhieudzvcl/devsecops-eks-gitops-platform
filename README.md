# DevSecOps EKS GitOps Platform (Cartify Microservices)

[![CI Services & Supply Chain](https://github.com/mhieudzvcl/devsecops-eks-gitops-platform/actions/workflows/ci-services.yml/badge.svg)](https://github.com/mhieudzvcl/devsecops-eks-gitops-platform/actions/workflows/ci-services.yml)
[![IaC Security](https://github.com/mhieudzvcl/devsecops-eks-gitops-platform/actions/workflows/iac-security.yml/badge.svg)](https://github.com/mhieudzvcl/devsecops-eks-gitops-platform/actions/workflows/iac-security.yml)
[![GitOps & Kyverno Policy Gate](https://github.com/mhieudzvcl/devsecops-eks-gitops-platform/actions/workflows/gitops-security.yml/badge.svg)](https://github.com/mhieudzvcl/devsecops-eks-gitops-platform/actions/workflows/gitops-security.yml)
[![DAST OWASP ZAP](https://github.com/mhieudzvcl/devsecops-eks-gitops-platform/actions/workflows/dast-scan.yml/badge.svg)](https://github.com/mhieudzvcl/devsecops-eks-gitops-platform/actions/workflows/dast-scan.yml)

Production-grade **DevSecOps + GitOps Microservices Platform** on **AWS EKS**, featuring multi-namespace isolation (`dev` / `staging` / `prod` / `security` / `observability` / `argocd`), Zero-Trust NetworkPolicies, Kyverno Policy-as-Code, Shift-Left SAST/SCA/SBOM/Cosign/DAST pipelines, hardened Terraform IaC, and full-stack observability.

---

## High-Level Architecture

```mermaid
flowchart LR
    Dev[Developer Push / PR] --> CI[GitHub Actions DevSecOps CI]
    CI --> |Gitleaks + Semgrep + Sonar + npm audit| Build[Multi-Stage Non-Root Docker Build]
    Build --> |Syft SBOM + Trivy Scan + Cosign Sign| Reg[(Container Registry)]
    CI --> |Kustomize + kubeconform + Kyverno CLI| Git[(GitOps Repo)]
    Git --> Argo[ArgoCD App-of-Apps & ApplicationSet]

    subgraph EKS[AWS EKS Cluster - Private Subnets + KMS + IRSA]
        Argo --> NS_SEC[devsecops-security\nKyverno + RBAC + ESO]
        Argo --> NS_OBS[observability\nPrometheus + Alertmanager + Grafana + Loki]
        Argo --> NS_DEV[devsecops-dev\nPSS: baseline]
        Argo --> NS_STG[devsecops-staging\nPSS: restricted]
        Argo --> NS_PRD[devsecops-prod\nPSS: restricted + HA]
    end
```

---

## Multi-Namespace Kubernetes Topology

| Namespace | Purpose | Pod Security Standard | Quota & Isolation | Secret Source |
| --- | --- | --- | --- | --- |
| `devsecops-dev` | Development workloads (`dev.cartify.local`) | `enforce: baseline`, `warn: restricted` | ResourceQuota + LimitRange + Zero-Trust NetworkPolicies | Dev Secret / ESO |
| `devsecops-staging` | Pre-production validation (`staging.cartify.local`) | `enforce: restricted` | ResourceQuota + LimitRange + Zero-Trust NetworkPolicies + Kyverno | AWS Secrets Manager (ESO) |
| `devsecops-prod` | High-Availability Production (`cartify.local`) | `enforce: restricted` | Strict ResourceQuota + HA HPA (3-10) + PDB + TLS + Kyverno | AWS Secrets Manager (ESO) |
| `devsecops-security` | Security Control Plane (Kyverno policies, RBAC, ESO IRSA) | `enforce: restricted` | Scoped `platform-security` ArgoCD AppProject | AWS IRSA |
| `observability` | Prometheus (multi-NS SD), Alertmanager, Grafana, Loki, Promtail | `enforce: baseline` | Dedicated least-privilege `prometheus` & `promtail` ServiceAccounts | Kubernetes Secret |
| `argocd` | GitOps Control Plane (`root-app`, `AppProjects`, `ApplicationSet`) | Platform managed | Scoped `AppProjects` with repo & namespace whitelists | ArgoCD |

---

## Microservices & Ports

| Service | Stack | Port | Probes | Security Hardening |
| --- | --- | --- | --- | --- |
| `frontend-web` | React 18 + Vite + Unprivileged Nginx 1.27 | `3000` (Svc `80`) | `/healthz` | Non-root (`101`), RO rootfs, CSP & Security Headers |
| `api-gateway` | NestJS 10 + Swagger + JWT/RBAC | `8080` | `/api/v1/health`, `/api/v1/ready` | Edge Rate Limiter, Security Headers, `x-request-id` tracing |
| `auth-service` | NestJS 10 + MongoDB (`auth_db`) | `8081` | `/api/v1/health`, `/api/v1/ready` | Non-root (`1000`), RO rootfs, `dumb-init`, drop `ALL` caps |
| `user-service` | NestJS 10 + MongoDB (`user_db`) | `8082` | `/api/v1/health`, `/api/v1/ready` | Non-root (`1000`), RO rootfs, `dumb-init`, drop `ALL` caps |
| `product-service` | NestJS 10 + MongoDB (`product_db`) | `8083` | `/api/v1/health`, `/api/v1/ready` | Non-root (`1000`), RO rootfs, `dumb-init`, drop `ALL` caps |
| `order-service` | NestJS 10 + MongoDB (`order_db`) | `8084` | `/api/v1/health`, `/api/v1/ready` | Non-root (`1000`), RO rootfs, `dumb-init`, drop `ALL` caps |
| `notification-service` | NestJS 10 + MongoDB (`notification_db`) | `8085` | `/api/v1/health`, `/api/v1/ready` | Non-root (`1000`), RO rootfs, `dumb-init`, drop `ALL` caps |
| `mongo` | MongoDB 7.0 StatefulSet + PVC | `27017` | `mongosh ping` | Non-root (`999`), backend-only NetworkPolicy isolation |

---

## End-to-End DevSecOps Pipeline Matrix

| Stage | Tooling | Workflow | Security Gate |
| --- | --- | --- | --- |
| **1. Secret Detection** | Gitleaks (`.gitleaks.toml`) | `ci-services.yml` | Blocks/flags leaked JWTs, keys, and DB credentials |
| **2. SAST** | Semgrep (OWASP/Node/TS/Docker) + SonarQube | `ci-services.yml` | SARIF upload to GitHub Security tab |
| **3. SCA & Supply Chain** | `npm audit`, Syft CycloneDX SBOM, Trivy Image, Cosign OIDC | `ci-services.yml` | SBOM artifact per image + keyless Cosign signing |
| **4. IaC Security** | Terraform `fmt`/`validate`, TFLint, Trivy Config, Checkov | `iac-security.yml` | Validates `dev`, `staging`, `prod` AWS EKS & VPC |
| **5. GitOps Policy Gate** | `kubectl kustomize`, `kubeconform`, Kyverno CLI, Trivy K8s | `gitops-security.yml` | Enforces PSS, no `:latest`, RO rootfs, resource limits |
| **6. Runtime Guardrails** | Kyverno ClusterPolicies, Zero-Trust NetworkPolicies, RBAC | `gitops/security/` | Default-deny traffic + admission control enforcement |
| **7. DAST & Observability** | OWASP ZAP Baseline, Prometheus Alerts, Alertmanager, Loki | `dast-scan.yml`, `gitops/observability/` | Scheduled DAST + real-time 5xx/latency/rate-limit alerts |

---

## Quick Start

### 1. Run Locally with Hardened Docker Compose
```bash
cp .env.example .env
docker compose up -d --build
```
- **Frontend**: `http://localhost:3000`
- **API Gateway Health / Ready**: `http://localhost:8080/api/v1/health` & `/api/v1/ready`
- **Swagger Docs**: `http://localhost:<port>/docs`
- **Seed Demo Data**: `npm run seed:demo`
- **API E2E Tests**: `npm run test:api`

### 2. Validate All Multi-Namespace Kustomize & Terraform Configs Locally
```powershell
# Windows PowerShell
.\scripts\validate-gitops.ps1
```
```bash
# Linux / macOS
./scripts/validate-gitops.sh
```

### 3. Provision AWS EKS Infrastructure (Multi-Environment Terraform)
```bash
cd infra/terraform/environments/dev   # or staging / prod
terraform init
terraform plan
terraform apply
```

### 4. Bootstrap Multi-Namespace GitOps via ArgoCD App-of-Apps
```bash
kubectl apply -f gitops/argocd/root-app.yaml
```
Sync waves automatically orchestrate:
- Wave `-2`: Scoped `AppProjects` (`platform-apps`, `platform-security`, `platform-observability`)
- Wave `-1`: `devsecops-security` (Kyverno policies, RBAC, External Secrets `ClusterSecretStore`)
- Wave `0`: `observability` (Prometheus multi-NS SD, Alertmanager, Grafana, Loki, Promtail)
- Wave `1`: `ApplicationSet` deploying `devsecops-dev`, `devsecops-staging`, and `devsecops-prod`

---

## Observability & Load Testing

- **Grafana**: `http://grafana.cartify.local` — includes `DevSecOps Multi-Namespace & Security Overview` dashboard with namespace selector (`devsecops-dev`, `devsecops-staging`, `devsecops-prod`).
- **Prometheus**: `http://prometheus.cartify.local` — dynamic `kubernetes_sd_configs` scraping all annotated pods across all 3 app namespaces.
- **Alertmanager**: `http://alertmanager.cartify.local` — routes `critical` prod SLO alerts & `security` rate-limit spike alerts.
- **k6 Performance Suite**:
  - Load test: `npm run load:test` (`tests/load/k6-load-test.js`)
  - Spike test: `npm run load:spike` (`tests/load/k6-spike-test.js`)
  - Stress test: `npm run load:stress` (`tests/load/k6-stress-test.js`)

---

## Deep-Dive Documentation

- [DevSecOps Architecture & Zero-Trust Matrix](docs/architecture/DEVSECOPS_ARCHITECTURE.md)
- [Multi-Namespace Operations & Promotion Runbook](docs/runbooks/MULTI_NAMESPACE_OPERATIONS.md)
- [API Contract](docs/api-contract/API_CONTRACT.md)
- [Entity Relationship Diagram](docs/architecture/ERD.md)
- [Security Policy](SECURITY.md)
