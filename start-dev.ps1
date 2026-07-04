# start-dev.ps1
# Master script to run the local Postgres DB, backend Express API, and frontend Next.js dev server.

$ErrorActionPreference = "Stop"

# 1. Load environment paths
if (Test-Path "load-env.ps1") {
    . .\load-env.ps1
} else {
    Write-Warning "Environment loader load-env.ps1 not found. Ensure .tools/ is set up."
}

# 2. Ensure database is running
Write-Host "Ensuring PostgreSQL is active..."
if (Test-Path "start-postgres.bat") {
    .\start-postgres.bat
} else {
    Write-Error "start-postgres.bat not found in workspace root."
}

# 3. Check for backend node_modules
$backendModules = Join-Path $PSScriptRoot "backend\node_modules"
if (-not (Test-Path $backendModules)) {
    Write-Host "Backend dependencies not found. Installing now..."
    cd backend
    npm install
    cd ..
}

# 4. Check for frontend node_modules
$frontendModules = Join-Path $PSScriptRoot "frontend\node_modules"
if (-not (Test-Path $frontendModules)) {
    Write-Host "Frontend dependencies not found. Installing now..."
    cd frontend
    npm install --legacy-peer-deps
    cd ..
}

# 5. Start Backend API Server (Port 5000)
Write-Host "Starting Express API Backend on port 5000..."
Start-Process -FilePath "powershell.exe" -ArgumentList '-NoExit -ExecutionPolicy Bypass -Command ". .\load-env.ps1; cd backend; npm run dev"'

# 6. Start Frontend Next.js Server (Port 3000)
Write-Host "Starting Next.js Frontend on port 3000..."
Start-Process -FilePath "powershell.exe" -ArgumentList '-NoExit -ExecutionPolicy Bypass -Command ". .\load-env.ps1; cd frontend; npm run dev"'

Write-Host "`n========================================================" -ForegroundColor Green
Write-Host "   Odoo HRMS Workspace Services Successfully Started!" -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Green
Write-Host "   - Frontend Dashboard:  http://localhost:3000" -ForegroundColor Cyan
Write-Host "   - Backend API Health:  http://localhost:5000/health" -ForegroundColor Cyan
Write-Host "   - Database Port:      5432" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Green
Write-Host "   Backend & Frontend console logs are running in separate popup windows."
Write-Host "   To stop the database, run: pg_ctl stop -D .tools/pgdata"

Write-Host "========================================================`n"
