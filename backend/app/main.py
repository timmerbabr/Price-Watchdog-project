import os
from contextlib import asynccontextmanager
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, HttpUrl
from app.database import init_db, list_products, get_product, upsert_product, save_check, history, delete_product
from app.agents.price_agent import run_check
from app.tools.scraper import validate_url

load_dotenv()

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield

app = FastAPI(title="Price Watchdog API", version="1.0.0", lifespan=lifespan)
origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=False, allow_methods=["*"], allow_headers=["*"])

class WatchRequest(BaseModel):
    url: str = Field(min_length=8, max_length=2048)
    target_price: float = Field(gt=0)
    currency: str = "PKR"

@app.get("/api/health")
def health():
    return {"status":"ok", "llm_configured":bool(os.getenv("GEMINI_API_KEY")), "model":os.getenv("GEMINI_MODEL", "gemini-2.0-flash")}

@app.get("/api/products")
def products():
    return list_products()

@app.post("/api/watch")
def watch(req: WatchRequest):
    valid, message = validate_url(req.url)
    if not valid:
        raise HTTPException(400, message)
    try:
        data = run_check(req.url, req.target_price)
        product = upsert_product(req.url, data.get("product_name") or "Product", data.get("variant") or "", req.target_price, data.get("currency") or req.currency)
        save_check(product["id"], data.get("price"), data.get("currency") or req.currency, data.get("status", "Error"), data.get("alert", False), data.get("reasoning", ""))
        data["product_id"] = product["id"]
        data["url"] = req.url
        return data
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(400, f"Product check failed: {str(e)[:300]}")

@app.post("/api/products/{product_id}/check")
def check_again(product_id: int):
    product = get_product(product_id)
    if not product:
        raise HTTPException(404, "Product not found")
    try:
        data = run_check(product["url"], product["target_price"])
        save_check(product_id, data.get("price"), data.get("currency", product["currency"]), data.get("status", "Error"), data.get("alert", False), data.get("reasoning", ""))
        return data
    except Exception as e:
        save_check(product_id, None, product["currency"], "Error", False, str(e)[:500])
        raise HTTPException(400, f"Check failed: {str(e)[:300]}")

@app.get("/api/products/{product_id}/history")
def product_history(product_id: int):
    if not get_product(product_id):
        raise HTTPException(404, "Product not found")
    return history(product_id)


@app.delete("/api/products/{product_id}")
def remove_product(product_id: int):
    if not get_product(product_id):
        raise HTTPException(404, "Product not found")
    delete_product(product_id)
    return {"deleted":True}
