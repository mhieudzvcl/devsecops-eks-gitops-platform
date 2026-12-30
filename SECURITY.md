# Security Policy

## Supported Environments

| Environment | Namespace | Pod Security Standard | Security Support |
| --- | --- | --- | --- |
| Production | `devsecops-prod` | `restricted` | Active |
| Staging | `devsecops-staging` | `restricted` | Active |
| Development | `devsecops-dev` | `baseline` | Active |
| Security Control Plane | `devsecops-security` | `restricted` | Active |
| Observability | `observability` | `baseline` | Active |

## Security Controls Implemented

1. **Pre-Commit & Repository Hygiene**: Gitleaks secret scanning, Dependabot automated updates, CODEOWNERS enforcement.
2. **Application Security (SAST & Hardening)**: Semgrep, SonarQube, HTTP security headers, API Gateway rate limiting, strict DTO validation, graceful shutdown.
3. **Software Composition Analysis (SCA) & Supply Chain**: `npm audit`, Trivy filesystem & image scanning, CycloneDX SBOM generation via Syft, Cosign OIDC keyless image signing.
4. **Infrastructure as Code (IaC) Security**: Terraform `fmt`/`validate`, TFLint, Trivy Config, Checkov, KMS secret encryption with rotation, VPC Flow Logs, private EKS subnets, IMDSv2 enforcement.
5. **Kubernetes & GitOps Security**: Multi-namespace isolation, Pod Security Standards, Zero-Trust default-deny NetworkPolicies, Kyverno Policy-as-Code admission guardrails, least-privilege RBAC, ArgoCD AppProject scoping, External Secrets Operator templates.
6. **Dynamic Testing (DAST) & Observability**: OWASP ZAP baseline scans, Prometheus multi-namespace metrics discovery, Alertmanager SLO alerts, Loki/Promtail centralized structured logging.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.
Instead, use GitHub Private Vulnerability Reporting (Security Advisories) or contact the maintainers directly with:

- Affected component, namespace, or workflow
- Reproduction steps or proof-of-concept
- Potential impact assessment and suggested remediation

We aim to acknowledge reports within 48 hours and release a remediation patch promptly.
