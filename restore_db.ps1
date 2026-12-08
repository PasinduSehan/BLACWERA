param([Parameter(Mandatory=$true)][string]$FilePath)
if (-not (Test-Path $FilePath)) { Write-Host "Backup file not found: $FilePath" -ForegroundColor Red; exit 1 }
Write-Host "Restoring BLACWERA ERP Database from $FilePath ..." -ForegroundColor Yellow
Get-Content $FilePath | docker compose exec -T db psql -U erp_admin -d blacwera_erp
Write-Host "Database restore finished!" -ForegroundColor Green
