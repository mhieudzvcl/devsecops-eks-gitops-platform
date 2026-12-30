#!/usr/bin/env bash
set -euo pipefail

echo "=== Validating Multi-Namespace Kustomize Targets ==="
for target in \
  gitops/apps/overlays/dev \
  gitops/apps/overlays/staging \
  gitops/apps/overlays/prod \
  gitops/security \
  gitops/observability \
  gitops/argocd; do
  kubectl kustomize "$target" > /dev/null
  echo "[OK] $target"
done

echo ""
echo "=== Checking Terraform Formatting ==="
terraform fmt -check -recursive infra/terraform
echo "[OK] Terraform fmt clean"

echo ""
echo "All GitOps & IaC validations passed!"
