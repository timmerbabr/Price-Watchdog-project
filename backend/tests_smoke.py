"""Minimal stdlib smoke checks; run: python tests_smoke.py"""
from app.tools.scraper import validate_url, _parse_price
assert validate_url('https://priceoye.pk/mobile') == (True, 'URL format valid')
assert not validate_url('ftp://example.com') [0]
assert _parse_price('Rs 123,456') == [123456.0]
print('Smoke checks passed.')
