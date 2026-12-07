# Fortloom CLI for Windows. https://milanlife.in/developers
$ErrorActionPreference = 'Stop'
$Version = '1.0.0'
$Site = 'https://milanlife.in'
if ($env:FORTLOOM_SITE) { $Site = $env:FORTLOOM_SITE.TrimEnd('/') }
$Api = "$Site/api/fortloom/v1"
$Dir = Join-Path $env:USERPROFILE '.fortloom'
$KeyFile = Join-Path $Dir 'key'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8; [Console]::InputEncoding = [Text.Encoding]::UTF8 } catch {}
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
Add-Type -AssemblyName System.Net.Http
$Http = New-Object System.Net.Http.HttpClient
$Http.Timeout = [TimeSpan]::FromSeconds(200)
[void]$Http.DefaultRequestHeaders.UserAgent.TryParseAdd("fortloom-cli/$Version")
$Help = @"
Fortloom CLI $Version
  fortloom              start a chat
  fortloom "question"   ask once and exit
  fortloom login        sign in again with a new API key
  fortloom logout       remove the saved key
  fortloom balance      show your credits
Inside a chat: /balance  /clear  /login  /logout  /help  /exit
"@

function Get-SavedKey {
  if ($env:FORTLOOM_API_KEY) { return $env:FORTLOOM_API_KEY.Trim() }
  if (Test-Path $KeyFile) { return ([IO.File]::ReadAllText($KeyFile)).Trim() }
  return ''
}
function Save-Key([string]$k) {
  New-Item -ItemType Directory -Force -Path $Dir | Out-Null
  [IO.File]::WriteAllText($KeyFile, $k)
}
function Get-ErrText([string]$body) {
  try { $j = $body | ConvertFrom-Json; if ($j.error.message) { return [string]$j.error.message }; if ($j.error) { return [string]$j.error } } catch {}
  return $body
}
function New-Req([string]$method, [string]$path, [string]$k) {
  $m = New-Object System.Net.Http.HttpMethod -ArgumentList $method
  $rq = New-Object System.Net.Http.HttpRequestMessage -ArgumentList $m, "$Api$path"
  $rq.Headers.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue -ArgumentList 'Bearer', $k
  return $rq
}
function Get-Balance([string]$k) {
  $rs = $Http.SendAsync((New-Req 'GET' '/balance' $k)).GetAwaiter().GetResult()
  $body = $rs.Content.ReadAsStringAsync().GetAwaiter().GetResult()
  if (-not $rs.IsSuccessStatusCode) { throw (Get-ErrText $body) }
  return ($body | ConvertFrom-Json).balance
}
function Invoke-Login {
  $url = "$Site/developers#access"
  Write-Host 'Fortloom login' -ForegroundColor White
  Write-Host "Opening $url" -ForegroundColor Cyan
  Write-Host 'Sign in with your MILAN account, create or copy your API key, then paste it here.' -ForegroundColor DarkGray
  try { Start-Process $url } catch {}
  for ($i = 0; $i -lt 3; $i++) {
    $sec = Read-Host -Prompt 'Paste your Fortloom API key (hidden)' -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    $k = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr).Trim()
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    if (-not $k.StartsWith('fl_live_')) { Write-Host 'That is not a Fortloom key. Keys start with fl_live_' -ForegroundColor Red; continue }
    try { $b = Get-Balance $k } catch { Write-Host $_.Exception.Message -ForegroundColor Red; continue }
    Save-Key $k
    Write-Host "Logged in. Credits: $b" -ForegroundColor Green
    return $k
  }
  return ''
}
function Invoke-Ask([string]$k, $history) {
  $msgs = @($history | Select-Object -Last 8)
  $json = (@{ messages = $msgs; stream = $true } | ConvertTo-Json -Depth 6 -Compress)
  $rq = New-Req 'POST' '/chat' $k
  $rq.Content = New-Object System.Net.Http.StringContent -ArgumentList $json, ([Text.Encoding]::UTF8), 'application/json'
  try { $rs = $Http.SendAsync($rq, [System.Net.Http.HttpCompletionOption]::ResponseHeadersRead).GetAwaiter().GetResult() }
  catch { Write-Host ('Network error: ' + $_.Exception.Message) -ForegroundColor Red; return $null }
  if (-not $rs.IsSuccessStatusCode) { Write-Host (Get-ErrText ($rs.Content.ReadAsStringAsync().GetAwaiter().GetResult())) -ForegroundColor Red; return $null }
  $st = $rs.Content.ReadAsStreamAsync().GetAwaiter().GetResult()
  $sr = New-Object System.IO.StreamReader -ArgumentList $st, ([Text.Encoding]::UTF8)
  $sb = New-Object System.Text.StringBuilder
  $credits = $null
  while ($true) {
    $line = $sr.ReadLine()
    if ($line -eq $null) { break }
    if (-not $line.Trim()) { continue }
    try { $ev = $line | ConvertFrom-Json } catch { continue }
    if ($ev.type -eq 'status') {
      if ($sb.Length -eq 0 -and $ev.text) { Write-Host ('  ... ' + $ev.text) -ForegroundColor DarkGray }
    } elseif ($ev.type -eq 'delta') {
      if ($sb.Length -eq 0) { Write-Host 'fortloom  ' -ForegroundColor Magenta -NoNewline }
      [void]$sb.Append([string]$ev.text)
      Write-Host ([string]$ev.text) -NoNewline
    } elseif ($ev.type -eq 'done') {
      if ($ev.usage -and $ev.usage.credits -ne $null) { $credits = $ev.usage.credits } elseif ($ev.credits -ne $null) { $credits = $ev.credits }
      $full = ''
      if ($ev.text) { $full = [string]$ev.text } elseif ($ev.answer) { $full = [string]$ev.answer }
      if ($sb.Length -eq 0 -and $full) { Write-Host 'fortloom  ' -ForegroundColor Magenta -NoNewline; Write-Host $full -NoNewline; [void]$sb.Append($full) }
    } elseif ($ev.type -eq 'error') {
      $m = [string]$ev.error
      if ($ev.error.message) { $m = [string]$ev.error.message }
      Write-Host ''
      Write-Host $m -ForegroundColor Red
      return $null
    }
  }
  Write-Host ''
  if ($credits -ne $null) { Write-Host ("  $credits credit(s) used") -ForegroundColor DarkGray }
  return $sb.ToString()
}

$a = @($args)
$cmd = ''
if ($a.Count -gt 0) { $cmd = [string]$a[0] }
if ($cmd -eq '-v' -or $cmd -eq '--version') { Write-Host "fortloom $Version"; exit 0 }
if ($cmd -eq '-h' -or $cmd -eq '--help' -or $cmd -eq 'help') { Write-Host $Help; exit 0 }
if ($cmd -eq 'login') { [void](Invoke-Login); exit 0 }
if ($cmd -eq 'logout') { Remove-Item $KeyFile -ErrorAction SilentlyContinue; Write-Host 'Logged out.'; exit 0 }
$key = Get-SavedKey
if (-not $key) { $key = Invoke-Login }
if (-not $key) { exit 1 }
if ($cmd -eq 'balance') { try { Write-Host ('Credits: ' + (Get-Balance $key)) } catch { Write-Host $_.Exception.Message -ForegroundColor Red }; exit 0 }
if ($a.Count -gt 0) {
  $r = Invoke-Ask $key @([ordered]@{ role = 'user'; content = ($a -join ' ') })
  if ($r -eq $null) { exit 1 } else { exit 0 }
}
Write-Host 'Fortloom' -ForegroundColor Magenta -NoNewline
Write-Host "  MILAN's agentic AI  |  /help for commands  |  /exit to quit" -ForegroundColor DarkGray
$hist = New-Object System.Collections.ArrayList
while ($true) {
  Write-Host 'you  ' -ForegroundColor Cyan -NoNewline
  $q = [Console]::ReadLine()
  if ($q -eq $null) { break }
  $q = $q.Trim()
  if (-not $q) { continue }
  if ($q -in @('/exit', '/quit', 'exit', 'quit')) { break }
  if ($q -eq '/help') { Write-Host $Help; continue }
  if ($q -eq '/clear') { $hist.Clear(); Write-Host '  new conversation' -ForegroundColor DarkGray; continue }
  if ($q -eq '/balance') { try { Write-Host ('  credits: ' + (Get-Balance $key)) -ForegroundColor DarkGray } catch { Write-Host $_.Exception.Message -ForegroundColor Red }; continue }
  if ($q -eq '/login') { $nk = Invoke-Login; if ($nk) { $key = $nk }; continue }
  if ($q -eq '/logout') { Remove-Item $KeyFile -ErrorAction SilentlyContinue; Write-Host 'Logged out.'; break }
  [void]$hist.Add([ordered]@{ role = 'user'; content = $q })
  $ans = Invoke-Ask $key $hist.ToArray()
  if (-not $ans) { $hist.RemoveAt($hist.Count - 1); continue }
  [void]$hist.Add([ordered]@{ role = 'assistant'; content = $ans })
  while ($hist.Count -gt 8) { $hist.RemoveAt(0) }
}
