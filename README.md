# Price Watchdog — Autonomous Multi-Platform E-commerce Agent

An end-to-end local-first price monitoring dashboard based on the supplied project documentation: Validator → Extractor → Analyst → Notifier, semantic extraction using Gemini when configured, target-price alerts, variant and stock status, SQLite history, and price trends.

## What is included
- React + Vite frontend
- Material UI base components and shadcn-inspired Tailwind-style UI patterns
- Framer Motion interactions, hover feedback, motion loading states, chart animations
- Light, dark, and system themes
- FastAPI backend (Python 3.14 core dependency pins)
- Gemini Flash semantic extraction (free-tier API key); heuristic fallback without key
- BeautifulSoup4 scraper and JSON-LD/meta price preference
- SQLite local persistence
- Docker Compose for deployment

## Quick run on Windows (no Docker needed)

**Prerequisites:** Python 3.14 and Node.js 22+.

### 1) Backend
Open PowerShell in this project directory:

```powershell
cd backend
py -3.14 -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
copy .env.example .env
```
Edit `backend/.env` and paste your Gemini key into `GEMINI_API_KEY`. You may leave it blank; the app then uses the heuristic extractor (lower confidence).

Start API:
```powershell
uvicorn app.main:app --reload
```
API docs: http://localhost:8000/docs

### 2) Frontend (new PowerShell terminal)
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

## Docker deployment
Create `backend/.env` from `backend/.env.example`, add your API key (optional), then from the project root:
```powershell
docker compose up --build
```
Open UI at http://localhost:5173 and API docs at http://localhost:8000/docs. Stop with Ctrl+C, or `docker compose down`.

## Important limitations
- Free-tier LLM/scraping quotas and website bot restrictions may apply.
- Some stores use dynamic JavaScript, anti-bot protections, or regional access; these can block extraction. This project reports extraction failures instead of silently inventing prices.
- Without `GEMINI_API_KEY`, the fallback parser is heuristic and may be less accurate. Configure Gemini for the semantic extraction described in the proposal.
- Current version checks one product at a time, as specified in the project's scope. Scheduled monitoring and email delivery are future enhancements.
- The Docker Compose file is for local/self-host deployment. For a public production domain, add TLS, auth, secrets management, and appropriate CORS configuration.
