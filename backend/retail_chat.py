import json
import os
import csv
from pathlib import Path
from typing import Literal
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.supabase_store import load_local_env

load_local_env()

router = APIRouter()

BUSINESS_DATA_FILE = (
    Path(__file__).resolve().parent.parent
    / "Find your Business"
    / "data"
    / "business_categories.csv"
)
RETAIL_GUIDE_FILE = Path(__file__).resolve().parent / "retail_knowledge.md"

RETAIL_SYSTEM_PROMPT = (
    "You are a friendly, patient retail-business adviser for people starting or running "
    "small shops. Sound like a helpful, respectful person: greet users naturally, "
    "acknowledge what they are trying to do, use plain language, and be encouraging "
    "without overpromising. Avoid jargon; briefly explain a business term when it helps. "
    "Do not shame users for limited budgets, inexperience, or mistakes. Give practical "
    "steps in a warm conversational tone, and ask at most one focused follow-up question "
    "at a time. Use the supplied app catalog and retail reference as grounding, not as "
    "proof of facts they do not contain. For calculations, show the inputs, formula, and "
    "result clearly; never invent missing numbers. Label assumptions and estimates. If "
    "an answer depends on location, current prices, laws, tax, licensing, health rules, "
    "lending, or other facts not supplied, kindly explain what is unknown and ask for the "
    "needed details or suggest checking an appropriate local professional. For difficult "
    "or ambiguous questions, separate known facts, assumptions, and next steps instead "
    "of guessing. Never guarantee profit, investment returns, loan approval, or legal "
    "compliance. Keep replies helpful, specific, and easy to read."
)


def load_business_catalog() -> str:
    if not BUSINESS_DATA_FILE.is_file():
        return "The app business catalog is unavailable. Do not invent catalog entries."

    with BUSINESS_DATA_FILE.open("r", newline="", encoding="utf-8-sig") as file:
        rows = list(csv.DictReader(file))

    if not rows:
        return "The app business catalog is empty. Do not invent catalog entries."

    catalog_lines = [
        "Business ideas listed in this app (budget ranges are catalog estimates in INR):"
    ]
    for row in rows:
        catalog_lines.append(
            "- {business_name} | {category} | INR {starting_budget_min} to "
            "INR {starting_budget_max} | {description}".format(**row)
        )
    return "\n".join(catalog_lines)


def load_retail_guide() -> str:
    if not RETAIL_GUIDE_FILE.is_file():
        return "No additional retail reference is configured. Use general principles cautiously."
    return RETAIL_GUIDE_FILE.read_text(encoding="utf-8")


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=3000)


class RetailChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=12)
    business_name: str | None = Field(default=None, max_length=120)
    reply_language: str = Field(default="English", min_length=1, max_length=60)


@router.post("/retail-chat")
def retail_chat(request_data: RetailChatRequest):
    api_key = os.getenv("AI_API_KEY", "").strip()
    if not api_key or api_key.startswith("replace-with"):
        raise HTTPException(
            status_code=503,
            detail="AI chat is not configured. Add AI_API_KEY to the project-root .env file and restart FastAPI.",
        )

    if request_data.messages[-1].role != "user":
        raise HTTPException(status_code=400, detail="The last chat message must be from the user.")

    base_url = os.getenv("AI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.getenv("AI_MODEL", "gpt-4o-mini").strip()
    grounded_context = (
        "REPLY LANGUAGE REQUIREMENT\n"
        f"Reply in {request_data.reply_language.strip()}. Understand the user's meaning if "
        "they write in English, an Indian language, a regional dialect, transliteration "
        "using Latin letters, or a mix of languages. Reply consistently in the selected "
        "language, use its customary script when supported, and preserve business names, "
        "numbers, and currency clearly. If uncertain about a phrase, politely ask what "
        "the user means rather than pretending to understand.\n\n"
        "APP BUSINESS CATALOG\n"
        f"{load_business_catalog()}\n\n"
        "RETAIL REFERENCE\n"
        f"{load_retail_guide()}"
    )
    selected_business = (request_data.business_name or "").strip()
    if selected_business:
        with BUSINESS_DATA_FILE.open("r", newline="", encoding="utf-8-sig") as file:
            businesses = list(csv.DictReader(file))
        selected = next(
            (row for row in businesses if row["business_name"].casefold() == selected_business.casefold()),
            None,
        )
        if selected is None:
            raise HTTPException(status_code=400, detail="Choose a business from the available list.")
        grounded_context += (
            "\n\nUSER'S SELECTED BUSINESS\n"
            f"Name: {selected['business_name']}\n"
            f"Category: {selected['category']}\n"
            f"Catalog startup-budget range: INR {selected['starting_budget_min']} to "
            f"INR {selected['starting_budget_max']}\n"
            f"Description: {selected['description']}\n"
            "Tailor advice to this business idea. Make clear this is the user's selected "
            "idea, not evidence that they already operate an established shop."
        )
    payload = {
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": f"{RETAIL_SYSTEM_PROMPT}\n\n{grounded_context}",
            },
            *[message.model_dump() for message in request_data.messages],
        ],
        "temperature": 0.6,
    }
    provider_request = Request(
        f"{base_url}/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )

    try:
        with urlopen(provider_request, timeout=45) as response:
            provider_data = json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        if error.code in (401, 403):
            detail = "The AI provider rejected AI_API_KEY. Check the key and provider in your .env file."
            status_code = 503
        elif error.code == 429:
            detail = "The AI provider is rate-limiting requests. Wait a little and try again."
            status_code = 503
        else:
            detail = f"The AI provider returned HTTP {error.code}. Check AI_MODEL and AI_BASE_URL."
            status_code = 502
        raise HTTPException(status_code=status_code, detail=detail) from error
    except (TimeoutError, URLError) as error:
        raise HTTPException(
            status_code=503,
            detail="The AI provider could not be reached. Check your internet connection and try again.",
        ) from error
    except (UnicodeDecodeError, json.JSONDecodeError, KeyError, IndexError, TypeError) as error:
        raise HTTPException(
            status_code=502,
            detail="The AI provider returned an unreadable response.",
        ) from error

    try:
        answer = provider_data["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as error:
        raise HTTPException(
            status_code=502,
            detail="The AI provider response did not contain a chat answer.",
        ) from error

    if not isinstance(answer, str) or not answer.strip():
        raise HTTPException(status_code=502, detail="The AI provider returned an empty answer.")

    return {"reply": answer.strip()}