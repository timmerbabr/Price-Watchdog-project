# Backend

Python 3.14 supported core API dependencies. Start from backend folder:

```powershell
py -3.14 -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload
```
Open http://localhost:8000/docs to inspect API.

Set `GEMINI_API_KEY` in `.env` for LLM semantic extraction. Without it, heuristic extraction runs (less reliable). SQLite is automatically created.

Run lightweight checks from the backend directory:
```powershell
$env:PYTHONPATH='.'
python tests_smoke.py
```
