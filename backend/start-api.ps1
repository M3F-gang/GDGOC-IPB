$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (Test-Path .env) {
  foreach ($line in Get-Content .env -Encoding UTF8) {
    if ($line -match '^\s*(APP_ORIGIN|DATABASE_URL|SUPABASE_DB_URL|SUPABASE_URL|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_STORAGE_BUCKET|BASE_SEPOLIA_RPC_URL|POLYGON_AMOY_RPC_URL|COOKIE_SECURE|GOOGLE_CLIENT_ID|GEMINI_API_KEY|GEMINI_MODEL|AI_ENABLED|AI_MAX_TOOL_CALLS|AI_TIMEOUT_SECONDS)\s*=\s*(.+)$') {
      $key = $Matches[1]
      $value = $Matches[2].Trim().Trim('"').Trim("'")
      if (![Environment]::GetEnvironmentVariable($key)) {
        [Environment]::SetEnvironmentVariable($key, $value, 'Process')
      }
    }
  }
}
if (!$env:DATABASE_URL -and !$env:SUPABASE_DB_URL) {
  throw 'Isi DATABASE_URL (PostgreSQL Supabase) di backend/.env atau di environment terlebih dahulu.'
}
if (Test-Path ../.local/go/bin/go.exe) { $env:Path = "$(Resolve-Path ../.local/go/bin);$env:Path" }
go run .
