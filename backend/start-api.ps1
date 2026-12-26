$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (Test-Path .env) {
  foreach ($line in Get-Content .env -Encoding UTF8) {
    if ($line -match '^\s*(DATABASE_URL|COOKIE_SECURE)\s*=\s*(.+)$') {
      $key = $Matches[1]
      $value = $Matches[2].Trim().Trim('"').Trim("'")
      if (![Environment]::GetEnvironmentVariable($key)) {
        [Environment]::SetEnvironmentVariable($key, $value, 'Process')
      }
    }
  }
}
if (!$env:DATABASE_URL) { throw 'Isi DATABASE_URL di backend/.env atau di environment terlebih dahulu.' }
if (Test-Path ../.local/go/bin/go.exe) { $env:Path = "$(Resolve-Path ../.local/go/bin);$env:Path" }
go run .
