import re
import json
import requests
from bs4 import BeautifulSoup
from urllib.parse import urlparse


HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36"}

def validate_url(url: str):
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return False, "URL must start with http:// or https://"
    if not parsed.hostname or not ("." in parsed.hostname or parsed.hostname == "localhost"):
        return False, "URL hostname looks invalid"
    return True, "URL format valid"

def fetch_page(url: str):
    ok, message = validate_url(url)
    if not ok:
        raise ValueError(message)
    resp = requests.get(url, headers=HEADERS, timeout=18, allow_redirects=True)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")
    for node in soup(["script", "style", "noscript", "svg", "iframe"]):
        node.decompose()
    title = soup.title.get_text(" ", strip=True) if soup.title else "Product"
    description = soup.find("meta", attrs={"name":"description"})
    description = description.get("content", "") if description else ""
    text = soup.get_text(" ", strip=True)
    return {"title": title, "description": description, "text": text[:16000], "html": resp.text[:200000]}

def _parse_price(text):
    # Currency tokens and numeric price-like strings
    cleaned = text.replace(',', '')
    matches = re.findall(r'(?:PKR|Rs\.?|₨|\$|USD|EUR|GBP)?\s*(\d{2,9}(?:\.\d{1,2})?)', cleaned, flags=re.I)
    values = [float(x) for x in matches if float(x) > 0]
    return values

def extract_basic(page):
    full = page["text"]
    lowered = full.lower()
    outstock = any(s in lowered for s in ["out of stock", "sold out", "currently unavailable", "not available"])
    # Prefer price nodes/schema when available, before text fallback.
    prices = []
    try:
        soup = BeautifulSoup(page.get("html", ""), "html.parser")
        for tag in soup.select('[itemprop="price"], meta[property="product:price:amount"], meta[itemprop="price"]'):
            val = tag.get("content") or tag.get_text(" ", strip=True)
            if val:
                prices.extend(_parse_price(val))
        for script in soup.find_all("script", type="application/ld+json"):
            try:
                data = json.loads(script.string or script.get_text())
                stack = data if isinstance(data, list) else [data]
                for item in stack:
                    if isinstance(item, dict) and "@graph" in item:
                        stack.extend(item["@graph"])
                    if isinstance(item, dict):
                        offers = item.get("offers", {})
                        offers = offers if isinstance(offers, list) else [offers]
                        for offer in offers:
                            if isinstance(offer, dict) and offer.get("price"):
                                prices.extend(_parse_price(str(offer["price"])))
            except Exception:
                continue
    except Exception:
        pass
    if not prices:
        # heuristic fallback: choose plausible prices, using text context heuristics
        context_lines = [s for s in re.split(r'[|\n]+', full) if re.search(r'price|sale|rs\.?|pkr|₨', s, re.I)]
        prices = _parse_price(" ".join(context_lines[:18]))
    price = min(prices) if prices else None
    currency = "PKR" if any(x in full for x in ["PKR", "Rs", "₨"]) else "USD"
    name = page["title"].split("|")[0].split("-")[0].strip() or "Product"
    # Detect variant terms in page copy.
    variant_match = re.search(r'\b(\d+\s?(?:GB|TB)|\b(?:small|medium|large|XL|XXL)\b|\b\d{2,3}\s?(?:cm|inch))', full, re.I)
    variant = variant_match.group(0) if variant_match else ""
    return {"product_name": name, "variant": variant, "price": price, "currency": currency,
            "in_stock": not outstock, "confidence": "low" if price else "none",
            "notes": "Heuristic extraction. Configure Gemini for semantic extraction."}
