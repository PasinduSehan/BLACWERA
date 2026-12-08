$timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss"
$backupFile = ".\backups\blacwera_erp_$timestamp.sql"
Write-Host "Creating BLACWERA ERP Database Backup -> $backupFile ..." -ForegroundColor Cyan
docker compose exec -T db pg_dump -U erp_admin -d blacwera_erp --clean --if-exists > $backupFile
if ($LASTEXITCODE -eq 0) {
    Write-Host "Backup completed successfully! Size: $((Get-Item $backupFile).Length) bytes" -ForegroundColor Green
} else {
    Write-Host "Backup failed! Make sure Docker container blacwera_postgres is running." -ForegroundColor Red
}
