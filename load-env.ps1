$toolsDir = Join-Path $PSScriptRoot ".tools"
$nodePath = Join-Path $toolsDir "node-v20.12.2-win-x64"
$pgPath = Join-Path $toolsDir "pgsql\bin"

$env:PATH = "$nodePath;$pgPath;" + $env:PATH
Write-Host "Environment configured with local Node.js and PostgreSQL."
