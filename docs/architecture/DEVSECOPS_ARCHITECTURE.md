# DevSecOps Platform Architecture & Security Controls

This document details the defense-in-depth architecture of **devsecops-eks-gitops-platform**.

---

## 1. Zero-Trust NetworkPolicy Traffic Matrix

Every application namespace (`devsecops-dev`, `devsecops-staging`, `devsecops-prod`) starts with `default-deny-all` (blocking all Ingress and Egress) and explicitly allows only the minimum required flows:

| Source | Destination | Allowed Port(s) | Purpose |
| --- | --- | --- | --- |
| `ingress-nginx` namespace | `tier: frontend`, `tier: edge` | `3000`, `8080` | External HTTP/HTTPS traffic via NGINX Ingress |
| `app: api-gateway` | `tier: backend` | `8081-8085` | Authenticated API routing from Gateway to microservices |
| `app: order-service` | `app: notification-service` | `8085` | Asynchronous order notification trigger |
| `tier: backend` | `app: mongo` | `27017` | Database access (strictly blocked for `frontend-web` and `api-gateway`) |
| `observability` (`app: prometheus`) | `tier: edge`, `tier: backend` | `8080-8085` | Prometheus `/metrics` scraping |
| All pods | `kube-system` (`k8s-app: kube-dns`) | `53/UDP`, `53/TCP` | CoreDNS service discovery |

---

## 2. Policy-as-Code Guardrails (Kyverno)

Managed in `gitops/security/kyverno-policies.yaml` and enforced both in CI (`gitops-security.yml`) and at Kubernetes admission time:

1. **`require-run-as-nonroot`**: Blocks pods without `spec.securityContext.runAsNonRoot: true`.
2. **`disallow-privilege-escalation`**: Requires `allowPrivilegeEscalation: false` and `capabilities.drop: ["ALL"]`.
3. **`require-readonly-rootfs`**: Enforces immutable root filesystems in `devsecops-staging` and `devsecops-prod`.
4. **`disallow-latest-tag-in-prod-staging`**: Blocks mutable `:latest` tags in staging and prod to guarantee reproducible rollbacks.
5. **`require-resource-requests-limits`**: Prevents noisy-neighbor DoS and ensures HPA/ResourceQuota accuracy.
6. **`restrict-image-registries`**: Allows only approved container image prefixes (`humhieu/*`, `ghcr.io/mhieudzvcl/*`, `mongo:*`).

---

## 3. Cloud Infrastructure Security (AWS EKS Terraform)

```mermaid
flowchart TD
    Internet((Internet)) --> IGW[Internet Gateway]
    IGW --> PUB[Public Subnets\nALB + NAT Gateway\nmap_public_ip_on_launch=false]
    PUB --> PRIV[Private Subnets\nEKS Bottlerocket Worker Nodes\nIMDSv2 Required + Encrypted gp3 EBS]
    PRIV --> KMS[AWS KMS Key\nAuto-Rotation Enabled\nEKS Secrets Encryption]
    PRIV --> CW[CloudWatch Logs\nVPC Flow Logs + EKS Audit Logs]
    PRIV --> IRSA[OIDC Provider / IRSA\nScoped Role for External Secrets Operator]
    IRSA --> SM[AWS Secrets Manager\ndevsecops/env/*]
```

---

## 4. Multi-Namespace Promotion Workflow

1. **Feature PR**: Triggers Gitleaks, Semgrep SAST, `npm audit`, Trivy, Terraform validation, and Kyverno CLI manifest checks.
2. **Merge to `main`**: Builds hardened multi-stage images, generates CycloneDX SBOMs, pushes immutable `sha-<short>` and `dev-latest` tags, and signs digests with Cosign keyless OIDC.
3. **Dev Auto-Sync (`devsecops-dev`)**: ArgoCD automatically reconciles `gitops/apps/overlays/dev`.
4. **Staging Promotion (`devsecops-staging`)**: Update pinned image tag in `gitops/apps/overlays/staging/kustomization.yaml` via PR -> verified by Kyverno CLI & OWASP ZAP DAST.
5. **Production Release (`devsecops-prod`)**: Update pinned release tag in `gitops/apps/overlays/prod/kustomization.yaml` via CODEOWNERS-reviewed PR -> ArgoCD syncs HA workloads (3-10 replicas, PDB `minAvailable: 2`, TLS Ingress).
