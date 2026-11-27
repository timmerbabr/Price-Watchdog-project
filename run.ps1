# One-click development launcher for Windows PowerShell.
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
$python = 'py -3.14'
if (-not (Get-Command py -ErrorAction SilentlyContinue)) { Write-Host 'Python launcher (py) was not found. Install Python 3.14 first.' -ForegroundColor Red; exit 1 }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Write-Host 'Node.js was not found. Install Node.js 22+ first.' -ForegroundColor Red; exit 1 }
if (-not (Test-Path (Join-Path $backend '.venv'))) { Push-Location $backend; py -3.14 -m venv .venv; Pop-Location }
if (-not (Test-Path (Join-Path $backend '.env'))) { Copy-Item (Join-Path $backend '.env.example') (Join-Path $backend '.env') }
Start-Process powershell -ArgumentList '-NoExit','-ExecutionPolicy','Bypass','-Command',"cd '$backend'; .\.venv\Scripts\Activate.ps1; pip install -r requirements.txt; uvicorn app.main:app --reload"
Start-Process powershell -ArgumentList '-NoExit','-ExecutionPolicy','Bypass','-Command',"cd '$frontend'; npm install; npm run dev"
Write-Host 'Starting backend and frontend in separate terminal windows. When ready, visit http://localhost:5173' -ForegroundColor Green
