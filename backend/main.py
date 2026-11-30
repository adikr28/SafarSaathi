
import os
import re

from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Dict, Tuple

from dotenv import load_dotenv
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from groq import Groq

from backend.database import journeys_collection


# ----------------------------------
# ENVIRONMENT VARIABLES
# ----------------------------------

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

groq_client = (
    Groq(api_key=GROQ_API_KEY)
    if GROQ_API_KEY
    else None
)


# ----------------------------------
# FASTAPI APPLICATION
# ----------------------------------

app = FastAPI(
    title="SafarSaathi API",
    description="Voice-first travel disruption assistance prototype",
    version="3.2.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ----------------------------------
# REQUEST MODEL
# ----------------------------------

class JourneyRequest(BaseModel):
    origin: str
    destination: str
    problem: str
    budget: str = "Any budget"


# ----------------------------------
# SUPPORTED INDIAN CITIES
# ----------------------------------

SUPPORTED_CITIES = [
    "New Delhi", "Jaipur", "Chandigarh", "Agra",
    "Dehradun", "Amritsar", "Jammu", "Shimla",
    "Lucknow", "Varanasi", "Kanpur", "Patna",
    "Mumbai", "Pune", "Ahmedabad", "Surat",
    "Vadodara", "Udaipur", "Indore", "Bhopal",
    "Nagpur", "Bengaluru", "Chennai", "Hyderabad",
    "Kochi", "Thiruvananthapuram", "Coimbatore",
    "Mysuru", "Mangaluru", "Vijayawada",
    "Kolkata", "Bhubaneswar", "Ranchi", "Guwahati",
    "Siliguri", "Dhanbad", "Raipur", "Jabalpur",
    "Gwalior", "Prayagraj", "Ludhiana", "Jodhpur",
    "Kota", "Nashik", "Aurangabad", "Rajkot",
    "Goa", "Madurai", "Tirupati", "Visakhapatnam",
    "Gurugram", "Puducherry"
]


CITY_ALIASES = {
    "delhi": "New Delhi",
    "new delhi": "New Delhi",
    "ncr": "New Delhi",
    "bombay": "Mumbai",
    "bengaluru": "Bengaluru",
    "bangalore": "Bengaluru",
    "calcutta": "Kolkata",
    "madras": "Chennai",
    "trivandrum": "Thiruvananthapuram",
    "cochin": "Kochi",
    "poona": "Pune",
    "gurgaon": "Gurugram",
    "gurugram": "Gurugram",
    "allahabad": "Prayagraj",
    "baroda": "Vadodara",
    "mysore": "Mysuru",
    "vizag": "Visakhapatnam",
    "pondicherry": "Puducherry",
    "pondy": "Puducherry",
    "aurangabad": "Aurangabad",
    "goa": "Goa",
}


def normalize_city(city: str) -> str:
    cleaned = re.sub(r"\s+", " ", city.strip())
    lookup = cleaned.lower()

    if lookup in CITY_ALIASES:
        return CITY_ALIASES[lookup]

    for supported_city in SUPPORTED_CITIES:
        if lookup == supported_city.lower():
            return supported_city

    return cleaned.title()


def is_supported_city(city: str) -> bool:
    return city.lower() in {
        supported_city.lower()
        for supported_city in SUPPORTED_CITIES
    }


# ----------------------------------
# DEMO ROUTE COVERAGE
# ----------------------------------

ROUTE_SPECS: Dict[str, Tuple[int, int]] = {
    "new delhi-lucknow": (420, 650),
    "new delhi-jaipur": (300, 450),
    "new delhi-chandigarh": (270, 400),
    "new delhi-agra": (180, 300),
    "new delhi-dehradun": (360, 500),
    "new delhi-amritsar": (420, 600),
    "new delhi-jammu": (600, 850),
    "new delhi-shimla": (600, 900),
    "new delhi-varanasi": (720, 900),
    "new delhi-kanpur": (390, 600),
    "new delhi-patna": (720, 950),
    "new delhi-ludhiana": (300, 450),
    "new delhi-jodhpur": (600, 800),
    "new delhi-kota": (360, 500),
    "new delhi-gwalior": (300, 400),
    "new delhi-prayagraj": (600, 800),

    "mumbai-pune": (210, 350),
    "mumbai-ahmedabad": (480, 700),
    "mumbai-surat": (240, 400),
    "mumbai-nashik": (210, 350),
    "mumbai-indore": (720, 900),
    "mumbai-goa": (720, 1000),

    "pune-hyderabad": (600, 800),
    "pune-bengaluru": (720, 950),
    "pune-nagpur": (720, 850),
    "ahmedabad-jaipur": (600, 750),
    "ahmedabad-udaipur": (360, 500),
    "indore-bhopal": (240, 350),
    "bhopal-nagpur": (360, 450),
    "jaipur-udaipur": (420, 550),

    "bengaluru-chennai": (360, 500),
    "bengaluru-hyderabad": (540, 700),
    "bengaluru-mysuru": (180, 250),
    "bengaluru-coimbatore": (360, 450),
    "bengaluru-kochi": (720, 850),
    "chennai-hyderabad": (720, 850),
    "chennai-coimbatore": (480, 550),
    "chennai-madurai": (480, 500),
    "chennai-vijayawada": (360, 450),
    "hyderabad-vijayawada": (300, 400),
    "hyderabad-nagpur": (540, 650),
    "kochi-coimbatore": (240, 300),
    "coimbatore-madurai": (180, 250),

    "kolkata-bhubaneswar": (360, 450),
    "kolkata-ranchi": (420, 500),
    "kolkata-patna": (540, 650),
    "kolkata-guwahati": (720, 850),
    "guwahati-siliguri": (480, 550),
    "patna-varanasi": (240, 350),
    "ranchi-bhubaneswar": (360, 450),

    "raipur-nagpur": (300, 400),
    "raipur-bhubaneswar": (600, 700),
    "jabalpur-bhopal": (300, 350),
    "agra-jaipur": (300, 400),
    "lucknow-varanasi": (300, 400),
    "lucknow-kanpur": (120, 200),
}


# ----------------------------------
# ROUTE VALIDATION
# ----------------------------------

def route_exists(origin: str, destination: str) -> bool:
    forward_key = f"{origin.lower()}-{destination.lower()}"
    reverse_key = f"{destination.lower()}-{origin.lower()}"

    return (
        forward_key in ROUTE_SPECS
        or reverse_key in ROUTE_SPECS
    )


# ----------------------------------
# GENERATE SIMULATED OPTIONS
# ----------------------------------

def create_demo_options(
    origin: str,
    destination: str,
    duration: int,
    fare: int
):
    route_name = f"{origin} to {destination}"

    options = [
        {
            "name": f"Demo Express - {route_name}",
            "mode": "Train",
            "departure": "08:00",
            "duration": duration,
            "fare": fare,
        },
        {
            "name": f"Demo Intercity Bus - {route_name}",
            "mode": "Bus",
            "departure": "09:30",
            "duration": int(duration * 1.35),
            "fare": int(fare * 0.72),
        },
        {
            "name": f"Demo Alternative Express - {route_name}",
            "mode": "Train",
            "departure": "13:00",
            "duration": int(duration * 1.12),
            "fare": int(fare * 0.90),
        },
    ]

    for option in options:
        departure_time = datetime.strptime(
            option["departure"], "%H:%M"
        )

        arrival_time = departure_time + timedelta(
            minutes=option["duration"]
        )

        option["arrival"] = arrival_time.strftime("%H:%M")

    return options


def find_demo_route(origin: str, destination: str):
    forward_key = f"{origin.lower()}-{destination.lower()}"
    reverse_key = f"{destination.lower()}-{origin.lower()}"

    if forward_key in ROUTE_SPECS:
        duration, fare = ROUTE_SPECS[forward_key]
        return create_demo_options(
            origin, destination, duration, fare
        )

    if reverse_key in ROUTE_SPECS:
        duration, fare = ROUTE_SPECS[reverse_key]
        return create_demo_options(
            origin, destination, duration, fare
        )

    return []


# ----------------------------------
# BUDGET FILTERING
# ----------------------------------

def check_budget(fare: int, budget: str) -> bool:
    value = budget.strip().lower().replace(",", "")

    if value in {"any budget", ""}:
        return True

    numbers = [
        int(number)
        for number in re.findall(r"\d+", value)
    ]

    if not numbers:
        return True

    if any(word in value for word in ["under", "below", "less than"]):
        return fare < numbers[0]

    if any(word in value for word in ["above", "over", "more than"]):
        return fare > numbers[0]

    if len(numbers) >= 2:
        low, high = sorted(numbers[:2])
        return low <= fare <= high

    return fare <= numbers[0]


# ----------------------------------
# RECOMMENDATION SCORING
# ----------------------------------

def get_weights(problem: str):
    problem = problem.lower()

    if "missed" in problem:
        return 0.75, 0.25

    if "cancel" in problem:
        return 0.60, 0.40

    if "delay" in problem:
        return 0.50, 0.50

    return 0.55, 0.45


def normalize_score(value, minimum, maximum):
    if maximum == minimum:
        return 100.0

    return ((maximum - value) / (maximum - minimum)) * 100


def generate_recommendations(options, problem, budget):
    if not options:
        return []

    time_weight, cost_weight = get_weights(problem)

    durations = [item["duration"] for item in options]
    fares = [item["fare"] for item in options]

    min_duration, max_duration = min(durations), max(durations)
    min_fare, max_fare = min(fares), max(fares)

    fastest_option = min(options, key=lambda x: x["duration"])
    cheapest_option = min(options, key=lambda x: x["fare"])

    recommendations = []

    for option in options:
        time_score = normalize_score(
            option["duration"], min_duration, max_duration
        )

        cost_score = normalize_score(
            option["fare"], min_fare, max_fare
        )

        final_score = (
            time_score * time_weight +
            cost_score * cost_weight
        )

        budget_match = check_budget(option["fare"], budget)

        explanation = []

        if option["name"] == fastest_option["name"]:
            explanation.append(
                "Fastest option in this simulated dataset."
            )

        if option["name"] == cheapest_option["name"]:
            explanation.append(
                "Lowest estimated fare in this simulated dataset."
            )

        explanation.append(
            "Within your selected budget."
            if budget_match
            else "Exceeds your selected budget."
        )

        if time_weight > cost_weight:
            explanation.append(
                "Ranking prioritizes reaching sooner."
            )
        elif cost_weight > time_weight:
            explanation.append(
                "Ranking prioritizes saving money."
            )
        else:
            explanation.append(
                "Ranking balances time and estimated fare."
            )

        recommendations.append({
            **option,
            "score": round(final_score, 1),
            "budget_match": budget_match,
            "explanation": explanation,
        })

    recommendations.sort(
        key=lambda item: (not item["budget_match"], -item["score"])
    )

    return recommendations


# ----------------------------------
# API ENDPOINTS
# ----------------------------------

@app.get("/")
def home():
    return {
        "message": "Welcome to SafarSaathi API",
        "status": "running",
        "version": "3.2.0",
        "data_type": "simulated"
    }


@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "service": "SafarSaathi"
    }


# ----------------------------------
# SPEECH-TO-TEXT: GROQ WHISPER
# ----------------------------------

@app.post("/api/transcribe")
async def transcribe_audio(audio: UploadFile = File(...)):

    if not groq_client:
        raise HTTPException(
            status_code=503,
            detail="Speech recognition is not configured."
        )

    max_size = 25 * 1024 * 1024

    audio_data = await audio.read(max_size + 1)

    if not audio_data:
        raise HTTPException(
            status_code=400,
            detail="No audio was received."
        )

    if len(audio_data) > max_size:
        raise HTTPException(
            status_code=413,
            detail="Audio file is too large. Maximum size is 25 MB."
        )

    filename = audio.filename or "recording.webm"

    try:
        transcription = groq_client.audio.transcriptions.create(
            file=(
                filename,
                audio_data,
                audio.content_type or "application/octet-stream"
            ),
            model="whisper-large-v3-turbo",
            response_format="json"
        )

        recognised_text = transcription.text.strip()

        if not recognised_text:
            raise HTTPException(
                status_code=422,
                detail="No speech could be recognised."
            )

        return {
            "success": True,
            "text": recognised_text,
            "model": "whisper-large-v3-turbo"
        }

    except HTTPException:
        raise

    except Exception as error:
        print("Groq transcription error:", type(error).__name__)

        raise HTTPException(
            status_code=502,
            detail="Speech recognition failed. Please try again."
        )


# ----------------------------------
# CITIES API
# ----------------------------------

@app.get("/api/cities")
def get_cities():
    return {
        "total_cities": len(SUPPORTED_CITIES),
        "cities": sorted(SUPPORTED_CITIES),
        "note": (
            "City recognition does not mean every city pair "
            "has demo route data."
        )
    }


# ----------------------------------
# ROUTES API
# ----------------------------------

@app.get("/api/routes")
def get_routes():
    routes = []

    for route_key in ROUTE_SPECS:
        origin, destination = route_key.split("-", 1)

        routes.append({
            "origin": normalize_city(origin),
            "destination": normalize_city(destination),
            "reverse_supported": True,
            "data_type": "simulated"
        })

    return {
        "total_route_pairs": len(routes),
        "routes": routes,
        "note": (
            "All route examples are simulated and are not "
            "live transport availability."
        )
    }


# ----------------------------------
# RECOMMENDATIONS API
# ----------------------------------

@app.post("/api/recommendations")
def get_recommendations(request: JourneyRequest):

    origin = normalize_city(request.origin)
    destination = normalize_city(request.destination)

    if not origin or not destination:
        return {
            "recommendations": [],
            "message": (
                "Please provide both a starting city and destination."
            )
        }

    if not is_supported_city(origin):
        return {
            "data_type": "simulated",
            "recommendations": [],
            "message": (
                f"{origin} is not currently in SafarSaathi's "
                "supported city list. Please choose another city."
            )
        }

    if not is_supported_city(destination):
        return {
            "data_type": "simulated",
            "recommendations": [],
            "message": (
                f"{destination} is not currently in SafarSaathi's "
                "supported city list. Please choose another city."
            )
        }

    if origin.lower() == destination.lower():
        return {
            "data_type": "simulated",
            "recommendations": [],
            "message": (
                "Starting city and destination cannot be the same."
            )
        }

    if not route_exists(origin, destination):
        return {
            "data_type": "simulated",
            "origin": origin,
            "destination": destination,
            "recommendations": [],
            "message": (
                f"No demo route data is available for "
                f"{origin} to {destination} yet. "
                "Try another supported route. These examples "
                "are simulated, not live transport availability."
            )
        }

    options = find_demo_route(origin, destination)

    if not options:
        return {
            "data_type": "simulated",
            "origin": origin,
            "destination": destination,
            "recommendations": [],
            "message": "No suitable demo alternatives were found."
        }

    journeys_collection.insert_one({
        "origin": origin,
        "destination": destination,
        "problem": request.problem,
        "budget": request.budget,
        "created_at": datetime.now(timezone.utc),
    })

    recommendations = generate_recommendations(
        options,
        request.problem,
        request.budget
    )

    if not recommendations:
        message = "No suitable alternatives were found."
    else:
        best = recommendations[0]

        message = (
            f"We found {len(recommendations)} simulated alternatives. "
            f"Our top-ranked demo option is {best['name']}, "
            f"with an estimated fare of ₹{best['fare']}."
        )

        if not best["budget_match"]:
            message += " This option is outside your selected budget."

    return {
        "data_type": "simulated",
        "origin": origin,
        "destination": destination,
        "problem": request.problem,
        "budget": request.budget,
        "recommendations": recommendations,
        "message": message,
    }


# ----------------------------------
# JOURNEY HISTORY API
# ----------------------------------

@app.get("/api/journeys")
def get_journey_history():
    journeys = list(
        journeys_collection.find().sort("created_at", -1).limit(20)
    )

    for journey in journeys:
        journey["_id"] = str(journey["_id"])

        if isinstance(journey.get("created_at"), datetime):
            journey["created_at"] = journey["created_at"].isoformat()

    return {"journeys": journeys}
