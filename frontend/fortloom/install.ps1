# Fortloom installer for Windows. https://milanlife.in/developers
$ErrorActionPreference = 'Stop'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
function Invoke-Retry([scriptblock]$Do) {
  for ($i = 1; $i -le 8; $i++) {
    try { & $Do; return } catch { if ($i -eq 8) { throw }; Start-Sleep -Milliseconds 750 }
  }
}
$bin = Join-Path $env:USERPROFILE '.fortloom\bin'
New-Item -ItemType Directory -Force -Path $bin | Out-Null
$ps1 = Join-Path $bin 'fortloom.ps1'
$cmd = Join-Path $bin 'fortloom.cmd'
$cmdText = '@powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0fortloom.ps1" %*'
$tmp = Join-Path $env:TEMP ('fortloom-' + [guid]::NewGuid().ToString('N') + '.ps1')
Invoke-Retry { (New-Object Net.WebClient).DownloadFile('https://milanlife.in/fortloom/fortloom.ps1', $tmp) }
Invoke-Retry { Copy-Item -Path $tmp -Destination $ps1 -Force }
Remove-Item $tmp -ErrorAction SilentlyContinue
$same = $false
if (Test-Path $cmd) { try { $same = ((Get-Content $cmd -Raw).Trim() -eq $cmdText) } catch {} }
if (-not $same) { Invoke-Retry { Set-Content -Path $cmd -Value $cmdText -Encoding ASCII } }
$p = [Environment]::GetEnvironmentVariable('Path', 'User'); if (-not $p) { $p = '' }
if (($p -split ';') -notcontains $bin) { [Environment]::SetEnvironmentVariable('Path', (($p.TrimEnd(';') + ';' + $bin).TrimStart(';')), 'User') }
if (($env:Path -split ';') -notcontains $bin) { $env:Path = $env:Path.TrimEnd(';') + ';' + $bin }
Write-Host 'Fortloom installed.' -ForegroundColor Green
Write-Host 'Type: fortloom' -ForegroundColor Cyan
