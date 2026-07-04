# setup-tools.ps1
# Automates local portable setup of Node.js and PostgreSQL in the workspace.

$ErrorActionPreference = "Stop"

$toolsDir = Join-Path $PSScriptRoot ".tools"
if (-not (Test-Path $toolsDir)) {
    New-Item -ItemType Directory -Path $toolsDir | Out-Null
    Write-Host "Created directory: $toolsDir"
}

# 1. Setup Node.js
$nodeZipUrl = "https://nodejs.org/dist/v20.12.2/node-v20.12.2-win-x64.zip"
$nodeZipPath = Join-Path $toolsDir "node.zip"
$nodeDestDir = Join-Path $toolsDir "node-v20.12.2-win-x64"
$nodeBinPath = Join-Path $nodeDestDir "node.exe"

if (-not (Test-Path $nodeBinPath)) {
    if (-not (Test-Path $nodeZipPath)) {
        Write-Host "Downloading portable Node.js..."
        curl.exe -L -o $nodeZipPath $nodeZipUrl
    }
    Write-Host "Extracting Node.js..."
    Expand-Archive -Path $nodeZipPath -DestinationPath $toolsDir -Force
    Remove-Item $nodeZipPath
    Write-Host "Node.js setup completed."
} else {
    Write-Host "Node.js already set up at: $nodeBinPath"
}

# 2. Setup PostgreSQL
$pgZipUrl = "https://get.enterprisedb.com/postgresql/postgresql-16.2-1-windows-x64-binaries.zip"
$pgZipPath = Join-Path $toolsDir "postgresql.zip"
$pgDestDir = Join-Path $toolsDir "pgsql"
$pgBinPath = Join-Path $pgDestDir "bin\postgres.exe"
$pgDataDir = Join-Path $toolsDir "pgdata"

if (-not (Test-Path $pgBinPath)) {
    if (-not (Test-Path $pgZipPath)) {
        Write-Host "Downloading portable PostgreSQL..."
        curl.exe -L -o $pgZipPath $pgZipUrl
    }
    Write-Host "Extracting PostgreSQL..."
    Expand-Archive -Path $pgZipPath -DestinationPath $toolsDir -Force
    Remove-Item $pgZipPath
    Write-Host "PostgreSQL binaries set up."
} else {
    Write-Host "PostgreSQL binaries already set up at: $pgBinPath"
}

# 3. Initialize Postgres DB
if (-not (Test-Path $pgDataDir)) {
    Write-Host "Initializing PostgreSQL database cluster..."
    $initDbPath = Join-Path $pgDestDir "bin\initdb.exe"
    & $initDbPath -D $pgDataDir -U postgres -A trust
    Write-Host "PostgreSQL database initialized."
} else {
    Write-Host "PostgreSQL database already initialized at: $pgDataDir"
}

# Write an environment script to let us run Node, npm, and pg commands easily
$envScript = @"
`$toolsDir = Join-Path `$PSScriptRoot ".tools"
`$nodePath = Join-Path `$toolsDir "node-v20.12.2-win-x64"
`$pgPath = Join-Path `$toolsDir "pgsql\bin"

`$env:PATH = "`$nodePath;`$pgPath;" + `$env:PATH
Write-Host "Environment configured with local Node.js and PostgreSQL."
"@

Set-Content -Path (Join-Path $PSScriptRoot "load-env.ps1") -Value $envScript
Write-Host "Environment script created: load-env.ps1"
Write-Host "Tool setup complete!"
