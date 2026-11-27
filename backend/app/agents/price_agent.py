import os, json, requests
from app.tools.scraper import fetch_page, extract_basic


def semantic_extract(page):
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if not key:
        return extract_basic(page)
    model = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
    prompt = f'''You are the Price Watchdog product-price extraction agent. Read the product page text carefully. Extract ONLY the main product's price, ignoring related products, sidebars, ads, recommendations, shipping totals and crossed-out prices. Detect stock status and variant. Return JSON only, matching exactly: {{"product_name":"string","variant":"string","price":number|null,"currency":"PKR|USD|EUR|GBP|other","in_stock":true|false,"confidence":"high|medium|low","notes":"string"}}. If unavailable, set price null. Do not invent values. Page title: {page['title']}\nDescription: {page['description']}\nPage text: {page['text'][:12000]}'''
    try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
        resp = requests.post(url, json={"contents":[{"parts":[{"text":prompt}]}],"generationConfig":{"temperature":0.1,"responseMimeType":"application/json"}}, timeout=25)
        resp.raise_for_status()
        raw = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
        result = json.loads(raw)
        required = ["product_name", "variant", "price", "currency", "in_stock", "confidence", "notes"]
        if not all(k in result for k in required):
            raise ValueError("Incomplete extraction response")
        if result["price"] is not None and float(result["price"]) <= 0:
            result["price"] = None
        result["confidence"] = result.get("confidence", "low")
        result["notes"] = str(result.get("notes", ""))[:500]
        return result
    except Exception as exc:
        fallback = extract_basic(page)
        fallback["notes"] = f"Gemini extraction unavailable; fallback parser used ({type(exc).__name__})."
        return fallback

def run_check(url, target_price):
    # Validator agent: ensure URL is valid and reachable.
    page = fetch_page(url)
    # Extractor agent: semantic Gemini parsing with heuristic fallback.
    data = semantic_extract(page)
    # Analyst agent: compare extracted price with user target and explain.
    price = data.get("price")
    in_stock = data.get("in_stock") is True
    alert = bool(price is not None and in_stock and price <= float(target_price))
    if not in_stock:
        status = "Out of Stock"
        reason = "The page indicates this product is currently unavailable. No price alert was triggered."
    elif price is None:
        status = "Extraction Failed"
        reason = "A reliable price could not be detected. Try again or inspect the product page manually."
    elif alert:
        drop_pct = max(0, (1 - float(price)/float(target_price))*100) if target_price else 0
        reason = f"Current price {price:,.2f} is at or below your target {float(target_price):,.2f}. Alert triggered."
        status = "Target Reached"
    else:
        reason = f"Current price {price:,.2f} is above your target {float(target_price):,.2f}. No alert yet."
        status = "Above Target"
    data.update({"status": status, "alert": alert, "target_price": float(target_price), "reasoning": reason, "page_title": page["title"]})
    return data
