# Fortloom installer for Windows. https://milanlife.in/developers
$ErrorActionPreference = 'Stop'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
$bin = Join-Path $env:USERPROFILE '.fortloom\bin'
New-Item -ItemType Directory -Force -Path $bin | Out-Null
Invoke-WebRequest -UseBasicParsing -Uri 'https://milanlife.in/fortloom/fortloom.ps1' -OutFile (Join-Path $bin 'fortloom.ps1')
Set-Content -Path (Join-Path $bin 'fortloom.cmd') -Value '@powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0fortloom.ps1" %*' -Encoding ASCII
$p = [Environment]::GetEnvironmentVariable('Path', 'User'); if (-not $p) { $p = '' }
if (($p -split ';') -notcontains $bin) { [Environment]::SetEnvironmentVariable('Path', (($p.TrimEnd(';') + ';' + $bin).TrimStart(';')), 'User') }
Write-Host 'Fortloom installed.' -ForegroundColor Green
Write-Host 'Open a new terminal and type: fortloom' -ForegroundColor Cyan
