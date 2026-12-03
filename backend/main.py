
import csv
import json
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from backend.auth import router as auth_router
from backend.retail_chat import router as retail_chat_router

app = FastAPI()
app.include_router(auth_router)
app.include_router(retail_chat_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_FILE = (
    Path(__file__).resolve().parent.parent
    / "Find your Business"
    / "data"
    / "business_categories.csv"
)

print("CSV file path:", DATA_FILE)
print("CSV file exists:", DATA_FILE.exists())


@app.get("/")
def home():
    return {"message": "Find Your Business API is running!"}


@app.get("/nearby-shops")
def find_nearby_shops(
    latitude: float,
    longitude: float,
    radius: int = Query(default=5000, ge=500, le=50000),
):
    query = (
        f"[out:json][timeout:25];"
        f"(node[\"shop\"](around:{radius},{latitude},{longitude});"
        f"way[\"shop\"](around:{radius},{latitude},{longitude});"
        f"relation[\"shop\"](around:{radius},{latitude},{longitude}););"
        "out center tags;"
    )
    endpoints = (
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
        "https://overpass.private.coffee/api/interpreter",
    )
    last_error = None

    for endpoint in endpoints:
        request = Request(
            endpoint,
            data=urlencode({"data": query}).encode("utf-8"),
            headers={
                "User-Agent": "FindYourBusiness/1.0 (nearby shop lookup)",
                "Accept": "application/json",
                "Content-Type": "application/x-www-form-urlencoded",
            },
            method="POST",
        )

        try:
            with urlopen(request, timeout=8) as response:
                data = json.loads(response.read().decode("utf-8"))
            return {"elements": data.get("elements", [])}
        except HTTPError as error:
            last_error = f"HTTP {error.code}"
        except (TimeoutError, URLError) as error:
            last_error = str(error)
        except (UnicodeDecodeError, json.JSONDecodeError) as error:
            last_error = "invalid response"

    raise HTTPException(
        status_code=503,
        detail=f"All nearby shop providers are unavailable ({last_error}). Please try again later.",
    )


@app.get("/businesses")
def find_businesses(budget: int, category: str = "All"):
    matches = []

    with open(DATA_FILE, "r", newline="", encoding="utf-8-sig") as file:
        reader = csv.DictReader(file)

        for row in reader:
            minimum = int(row["starting_budget_min"])
            maximum = int(row["starting_budget_max"])

            category_matches = (
                category.lower() == "all"
                or row["category"].strip().lower() == category.strip().lower()
            )

            if minimum <= budget <= maximum and category_matches:
                matches.append({
                    "business_name": row["business_name"],
                    "category": row["category"],
                    "minimum_budget": minimum,
                    "maximum_budget": maximum,
                    "description": row["description"]
                })

    return {
        "budget": budget,
        "category": category,
        "businesses": matches
    }


@app.get("/business-catalog")
def get_business_catalog():
    with open(DATA_FILE, "r", newline="", encoding="utf-8-sig") as file:
        return {"businesses": list(csv.DictReader(file))}
