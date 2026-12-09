import json
import logging
import os
import urllib.error
import urllib.request
from urllib.parse import urlencode

from fastapi import FastAPI, HTTPException
import uvicorn

from langchain_groq import ChatGroq
from dotenv import load_dotenv
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from pydantic import BaseModel, Field

load_dotenv()  # Betölti a .env fájlból az API kulcsot

class Card(BaseModel):
    name: str = Field(description="A program megnevezése pár szóban")
    description: str = Field(description="Egy mondatos bemutatás, leírás")
    category: str = Field(description="Kategorizáld egy szóval a programot (pl: étterem, látványosság, koncert, művészet, kocsma, múzeum stb.)")
    webpage: str | None = Field(default=None, description="A programot nyújtó szolgáltató hivatalos weboldala vagy közösségi média oldala")
    duration: int = Field(description="A program időtartamának becsült ideje órában")

class Activites(BaseModel):
    activities: list[Card] = Field(description="Egymástól különböző programok")

def _generate_with_gemini(messages) -> Activites:
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        raise HTTPException(status_code=503, detail="Gemini is not configured.")
    payload = {
        "systemInstruction": {"parts": [{"text": messages[0].content}]},
        "contents": [{"role": "user", "parts": [{"text": messages[1].content}]}],
        "generationConfig": {
            "responseMimeType": "application/json",
            "responseJsonSchema": Activites.model_json_schema(),
            "maxOutputTokens": 4096,
            "thinkingConfig": {"thinkingLevel": "low"},
        },
    }
    request = urllib.request.Request(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": key},
        method="POST",
    )
    try:
        # Do not forward the API key if the endpoint redirects.
        opener = urllib.request.build_opener(_NoRedirect())
        with opener.open(request, timeout=30) as reply:
            candidate = json.load(reply)["candidates"][0]
        if candidate.get("finishReason") != "STOP":
            raise ValueError("Generation did not complete.")
        parts = candidate["content"]["parts"]
        raw = "".join(p.get("text", "") for p in parts if not p.get("thought"))
        return Activites.model_validate_json(raw)
    except urllib.error.HTTPError as error:
        logging.warning("Gemini request rejected: HTTP %s", error.code)
        raise HTTPException(status_code=502, detail="Gemini request failed.") from None
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        logging.warning("Gemini failed or returned an invalid card response.")
        raise HTTPException(status_code=502, detail="Gemini returned no valid cards.") from None


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def generate_cards(destination, category, count) -> Activites:
    if category != None and category != "":
        system_message = f'''Utazási programajánló vagy. A megadott úticélhoz pontosan
                    {count} különböző {category} katergóriájú programot ajánlj).
                    Csak valóban létező helyeket adj meg. Ha nem vagy biztos valamiben,
                    hagyd null-on, ne találj ki adatot. Magyarul válaszolj.
                    Ha legeneráltad a weboldal linket és maps linket, nyisd meg őket
                    és ha helytelen adatot kapsz, generálj újra. Ezt minden generáláskor ismételd el!'''
    else:
        system_message = f'''Utazási programajánló vagy. A megadott úticélhoz pontosan
                            {count} különböző programot ajánlj (pl. látnivalók, gasztronómia, koncertek, múzeumok,
                            helyi nevezetességek, kocsmák, különlegességek stb.).
                            Csak valóban létező helyeket adj meg. Ha nem vagy biztos valamiben,
                            hagyd null-on, ne találj ki adatot. Magyarul válaszolj.
                            Ha legeneráltad a weboldal linket és maps linket, nyisd meg őket
                            és ha helytelen adatot kapsz, generálj újra. Ezt minden generáláskor ismételd el!'''

    messages = [
        SystemMessage(content=(system_message)),
        HumanMessage(content=f"Úticél: {destination}"),
    ]
    if os.getenv("STACKTRAVEL_AI_PROVIDER", "gemini") == "gemini":
        result = _generate_with_gemini(messages)
        if len(result.activities) != count:
            raise HTTPException(status_code=502, detail="Gemini returned the wrong number of cards.")
        return result
    model = ChatGroq(model="openai/gpt-oss-120b", temperature=0.5)
    return model.with_structured_output(Activites).invoke(messages)


def _maps_search_url(name: str, destination: str) -> str:
    name = " ".join(name.split())
    destination = " ".join(destination.split())
    # The backend stores locations in a VARCHAR(255) column.
    while True:
        query = ", ".join(part for part in (name, destination) if part)
        url = "https://www.google.com/maps/search/?" + urlencode({"api": "1", "query": query})
        if len(url) <= 255:
            return url
        if len(name) >= len(destination):
            name = name[:-1].rstrip()
        else:
            destination = destination[:-1].rstrip()


app = FastAPI()

@app.get("/generate/")
def destination(destination: str, count: int, category: str | None = None):
    result = generate_cards(destination, category, count)
    cards = []
    for card in result.activities:
        cards.append({**card.model_dump(), "location": _maps_search_url(card.name, destination)})
    return cards


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8090)
