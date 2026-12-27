$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (Test-Path .env) {
  foreach ($line in Get-Content .env -Encoding UTF8) {
    if ($line -match '^\s*(MYSQL_DSN|COOKIE_SECURE|GOOGLE_CLIENT_ID)\s*=\s*(.+)$') {
      $key = $Matches[1]
      $value = $Matches[2].Trim().Trim('"').Trim("'")
      if (![Environment]::GetEnvironmentVariable($key)) {
        [Environment]::SetEnvironmentVariable($key, $value, 'Process')
      }
    }
  }
}
if (!$env:MYSQL_DSN) { throw 'Isi MYSQL_DSN di backend/.env atau di environment terlebih dahulu.' }
if (Test-Path ../.local/go/bin/go.exe) { $env:Path = "$(Resolve-Path ../.local/go/bin);$env:Path" }
go run .

