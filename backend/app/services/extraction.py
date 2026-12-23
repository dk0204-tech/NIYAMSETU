"""Deterministic demo fact extraction for voice and text statements.

Used only to propose candidates. Nothing is saved to the business twin until
the owner confirms each candidate. This is not an LLM.
"""

from __future__ import annotations

import re
from typing import Any

WORD_NUM = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14, "fifteen": 15, "sixteen": 16,
    "seventeen": 17, "eighteen": 18, "nineteen": 19, "twenty": 20, "thirty": 30, "forty": 40,
    "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90,
    "ఒక": 1, "రెండు": 2, "మూడు": 3, "పది": 10, "ఇరవై": 20, "ముప్పై": 30,
    "एक": 1, "दो": 2, "तीन": 3, "दस": 10, "बीस": 20, "तीस": 30,
}


def _num(token: str) -> float | None:
    if re.fullmatch(r"\d+(\.\d+)?", token):
        return float(token)
    return WORD_NUM.get(token.lower())


def _money(text: str) -> tuple[float, str] | None:
    t = text.lower()
    m = re.search(r"([a-z]+|\d+(?:\.\d+)?)\s*crore[^0-9a-z]{0,12}([a-z]+|\d+(?:\.\d+)?)\s*lakh", t)
    if m:
        c, l = _num(m.group(1)), _num(m.group(2))
        if c is not None and l is not None:
            return c + l / 100, m.group(0)
    m = re.search(r"([a-z]+|\d+(?:\.\d+)?)\s*crore", t)
    if m:
        c = _num(m.group(1))
        if c is not None:
            return c, m.group(0)
    m = re.search(r"([a-z]+|\d+(?:\.\d+)?)\s*lakh", t)
    if m:
        l = _num(m.group(1))
        if l is not None:
            return l / 100, m.group(0)
    return None


def detect_language(text: str) -> str:
    if re.search(r"[\u0C00-\u0C7F]", text):
        return "Telugu–English (code-mixed)" if re.search(r"[a-zA-Z]{3,}", text) else "Telugu"
    if re.search(r"[\u0900-\u097F]", text):
        return "Hindi–English (code-mixed)" if re.search(r"[a-zA-Z]{3,}", text) else "Hindi"
    return "English (India)"


def extract_facts(text: str) -> list[dict[str, Any]]:
    t = text.lower()
    out: list[dict[str, Any]] = []

    money = _money(text)
    if money and money[0] > 0:
        out.append({"field": "turnoverCrore", "label": "Annual turnover", "value": str(round(money[0], 2)), "needsConfirmation": True})

    for place in ["hyderabad", "secunderabad", "warangal", "telangana", "vijayawada", "visakhapatnam", "guntur", "delhi", "mumbai", "bengaluru", "bangalore", "chennai", "pune"]:
        if place in t:
            state = "Telangana" if place in {"hyderabad", "secunderabad", "warangal", "telangana"} else place.capitalize()
            out.append({"field": "state", "label": "Location", "value": state, "needsConfirmation": False})
            break

    if re.search(r"(manufactur|tayaru|chesthunna|తయార|बनात|उत्पादन|factory|unit)", t):
        out.append({"field": "activity", "label": "Business activity", "value": "Food manufacturing", "needsConfirmation": False})

    for pattern, product in [
        (r"(snack|namkeen|mixture|savoury|savory|chips|మురుకు|स्नैक)", "Packaged Indian savoury snacks"),
        (r"(biscuit|cookie|bakery)", "Bakery products"),
        (r"(pickle|achaar|achar)", "Pickles"),
        (r"(sweet|mithai|laddu)", "Sweets and confectionery"),
    ]:
        if re.search(pattern, t):
            out.append({"field": "products", "label": "Product", "value": product, "needsConfirmation": True})
            break

    if re.search(r"\b(import|इम्पोर्ट|దిగుమతి)", t):
        out.append({"field": "importing", "label": "Importing", "value": "Yes", "needsConfirmation": True})
    if re.search(r"\b(export|एक्सपोर्ट|ఎగుమతి)", t):
        out.append({"field": "exporting", "label": "Exporting", "value": "Yes", "needsConfirmation": True})

    cap = re.search(r"(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilograms)\s*(?:per\s*day|/\s*day|a day)?", t)
    if cap:
        out.append({"field": "capacityKgPerDay", "label": "Production capacity", "value": cap.group(1), "needsConfirmation": True})

    return out
