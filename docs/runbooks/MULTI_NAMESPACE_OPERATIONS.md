# Multi-Namespace Operations Runbook

Operational procedures for deploying, verifying, and promoting workloads across `devsecops-dev`, `devsecops-staging`, `devsecops-prod`, `devsecops-security`, and `observability`.

---

## 1. Pre-Flight Validation (Before Pushing Changes)

```powershell
# Windows PowerShell
.\scripts\validate-gitops.ps1
```

```bash
# Linux / macOS
./scripts/validate-gitops.sh
```

---

## 2. Bootstrap Cluster with ArgoCD App-of-Apps

```bash
# 1. Install Kyverno & External Secrets Operator (Helm)
helm repo add kyverno https://kyverno.github.io/kyverno/
helm repo add external-secrets https://charts.external-secrets.io
helm repo update
helm upgrade --install kyverno kyverno/kyverno -n kyverno --create-namespace
helm upgrade --install external-secrets external-secrets/external-secrets -n devsecops-security --create-namespace

# 2. Bootstrap all platform Apps & Multi-Namespace ApplicationSet
kubectl apply -f gitops/argocd/root-app.yaml

# 3. Inspect ArgoCD applications across all namespaces
kubectl get applications -n argocd
```

---

## 3. Verify Multi-Namespace Isolation & Security Guardrails

```bash
# Check Pod Security Standard labels across namespaces
kubectl get ns -L environment,pod-security.kubernetes.io/enforce

# Verify ResourceQuotas and LimitRanges
kubectl get resourcequota,limitrange -A

# Verify Zero-Trust NetworkPolicies across all app namespaces
for ns in devsecops-dev devsecops-staging devsecops-prod; do
  echo "=== $ns ==="
  kubectl get networkpolicy -n "$ns"
done

# Verify Kyverno ClusterPolicies are Ready
kubectl get clusterpolicy

# Test Kyverno enforcement (must be REJECTED in devsecops-prod)
kubectl run bad-root-pod --image=nginx:latest -n devsecops-prod
```

---

## 4. Promote a Release (`dev` -> `staging` -> `prod`)

1. Copy the verified immutable tag (e.g., `sha-a1b2c3d` or `v1.1.0`) from the `ci-services` workflow summary.
2. Update `images[*].newTag` in `gitops/apps/overlays/staging/kustomization.yaml` and open a PR.
3. Verify staging pods, metrics in Grafana (`namespace=devsecops-staging`), and run `devsecops-dast-zap` workflow against staging.
4. Update `images[*].newTag` in `gitops/apps/overlays/prod/kustomization.yaml`, obtain CODEOWNERS approval, and merge.
5. Watch rolling deployment & PDB protection in production:
```bash
kubectl rollout status deployment/api-gateway -n devsecops-prod
kubectl get hpa,pdb -n devsecops-prod
```

---

## 5. Observability & Alert Troubleshooting

```bash
# Port-forward Grafana, Prometheus, and Alertmanager locally
kubectl port-forward svc/grafana 3001:3000 -n observability
kubectl port-forward svc/prometheus 9090:9090 -n observability
kubectl port-forward svc/alertmanager 9093:9093 -n observability

# Check active Prometheus scrape targets across all 3 app namespaces
curl -s http://localhost:9090/api/v1/targets | jq '.data.activeTargets[] | {job: .labels.job, ns: .labels.namespace, svc: .labels.service, health: .health}'
```
