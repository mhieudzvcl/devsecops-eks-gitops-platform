$ErrorActionPreference = "Stop"

Write-Host "=== Validating Multi-Namespace Kustomize Targets ===" -ForegroundColor Cyan
$kustomizeTargets = @(
  "gitops/apps/overlays/dev",
  "gitops/apps/overlays/staging",
  "gitops/apps/overlays/prod",
  "gitops/security",
  "gitops/observability",
  "gitops/argocd"
)

foreach ($target in $kustomizeTargets) {
  kubectl kustomize $target > $null
  if ($LASTEXITCODE -ne 0) {
    throw "Kustomize validation failed for $target"
  }
  Write-Host "[OK] $target" -ForegroundColor Green
}

Write-Host "`n=== Checking Terraform Formatting ===" -ForegroundColor Cyan
terraform fmt -check -recursive infra/terraform
if ($LASTEXITCODE -ne 0) {
  throw "Terraform formatting check failed. Run: terraform fmt -recursive infra/terraform"
}
Write-Host "[OK] Terraform fmt clean" -ForegroundColor Green

Write-Host "`nAll GitOps & IaC validations passed!" -ForegroundColor Green
