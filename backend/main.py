
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
from backend.database import journeys_collection
from datetime import datetime, timezone


app = FastAPI(
    title="SafarSaathi API",
    description="Voice-first travel disruption assistance prototype",
    version="2.0.0"
)


# -----------------------------
# CORS CONFIGURATION
# -----------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# -----------------------------
# REQUEST MODEL
# -----------------------------

class JourneyRequest(BaseModel):
    origin: str
    destination: str
    problem: str
    budget: str = "Any budget"


# -----------------------------
# SIMULATED ROUTE DATA
# -----------------------------

ROUTE_DATA = {
    "new delhi-lucknow": [
        {
            "name": "Alternative Express A",
            "mode": "Train",
            "departure": "14:30",
            "arrival": "20:30",
            "duration": 360,
            "fare": 650,
        },
        {
            "name": "Intercity AC Bus",
            "mode": "Bus",
            "departure": "15:00",
            "arrival": "23:00",
            "duration": 480,
            "fare": 450,
        },
        {
            "name": "Alternative Express B",
            "mode": "Train",
            "departure": "18:00",
            "arrival": "01:00",
            "duration": 420,
            "fare": 500,
        },
    ]
}


# -----------------------------
# BUDGET FILTERING
# -----------------------------

def check_budget(fare: int, budget: str) -> bool:

    budget = budget.strip().lower()

    if budget == "under ₹500":
        return fare < 500

    if budget in ["₹500–₹1500", "₹500-₹1500"]:
        return 500 <= fare <= 1500

    if budget in ["₹1500–₹3000", "₹1500-₹3000"]:
        return 1500 < fare <= 3000

    if budget == "above ₹3000":
        return fare > 3000

    return True


# -----------------------------
# URGENCY WEIGHTS
# -----------------------------

def get_weights(problem: str):

    problem = problem.lower()

    if "missed" in problem:
        return 0.75, 0.25

    if "cancel" in problem:
        return 0.60, 0.40

    if "delay" in problem:
        return 0.50, 0.50

    return 0.55, 0.45


# -----------------------------
# SCORE NORMALIZATION
# -----------------------------

def normalize_score(value, minimum, maximum):

    if maximum == minimum:
        return 100.0

    return (
        (maximum - value) /
        (maximum - minimum)
    ) * 100


# -----------------------------
# RECOMMENDATION ENGINE
# -----------------------------

def generate_recommendations(options, problem, budget):

    if not options:
        return []

    time_weight, cost_weight = get_weights(problem)

    durations = [item["duration"] for item in options]
    fares = [item["fare"] for item in options]

    min_duration = min(durations)
    max_duration = max(durations)

    min_fare = min(fares)
    max_fare = max(fares)

    fastest_option = min(options, key=lambda x: x["duration"])
    cheapest_option = min(options, key=lambda x: x["fare"])

    recommendations = []

    for option in options:

        time_score = normalize_score(
            option["duration"],
            min_duration,
            max_duration
        )

        cost_score = normalize_score(
            option["fare"],
            min_fare,
            max_fare
        )

        final_score = (
            time_score * time_weight
            + cost_score * cost_weight
        )

        budget_match = check_budget(
            option["fare"],
            budget
        )

        # Clear reasons for the passenger
        explanation = []

        if option["name"] == fastest_option["name"]:
            explanation.append(
                "Fastest available option in this demo."
            )

        if option["name"] == cheapest_option["name"]:
            explanation.append(
                "Lowest estimated fare among the available options."
            )

        if budget_match:
            explanation.append(
                "Within your selected budget."
            )
        else:
            explanation.append(
                "Exceeds your selected budget."
            )

        if time_weight > cost_weight:
            explanation.append(
                "Ranking gives more importance to reaching sooner."
            )
        elif cost_weight > time_weight:
            explanation.append(
                "Ranking gives more importance to saving money."
            )
        else:
            explanation.append(
                "Ranking balances journey time and estimated fare."
            )

        recommendations.append({
            **option,
            "score": round(final_score, 1),
            "budget_match": budget_match,
            "explanation": explanation,
        })

    # Budget-matching options first, then score
    recommendations.sort(
        key=lambda item: (
            not item["budget_match"],
            -item["score"]
        )
    )

    return recommendations


# -----------------------------
# API ENDPOINTS
# -----------------------------

@app.get("/")
def home():

    return {
        "message": "Welcome to SafarSaathi API",
        "status": "running",
        "version": "2.0.0",
    }


@app.get("/api/health")
def health():

    return {
        "status": "healthy",
        "service": "SafarSaathi",
    }


@app.post("/api/recommendations")
def get_recommendations(request: JourneyRequest):

    origin = request.origin.strip()
    destination = request.destination.strip()
    journeys_collection.insert_one({
    "origin": origin,
    "destination": destination,
    "problem": request.problem,
    "budget": request.budget,
    "created_at": datetime.now(timezone.utc)
})

    route_key = (
        f"{origin.lower()}-{destination.lower()}"
    )

    # Accept Delhi as an alias for New Delhi
    if route_key == "delhi-lucknow":
        route_key = "new delhi-lucknow"

    options = ROUTE_DATA.get(route_key, [])

    if not options:

        return {
            "data_type": "simulated",
            "recommendations": [],
            "message": (
                f"Sorry, demo recommendations are not available "
                f"for {origin} to {destination} yet. "
                "Try New Delhi to Lucknow."
            ),
        }

    recommendations = generate_recommendations(
        options,
        request.problem,
        request.budget,
    )

    if not recommendations:

        message = "No suitable alternatives were found."

    else:

        best = recommendations[0]

        message = (
            f"We found {len(recommendations)} simulated alternatives. "
            f"Our top-ranked option is {best['name']}, "
            f"with an estimated fare of ₹{best['fare']}."
        )

        if not best["budget_match"]:
            message += (
                " However, this option is outside your selected budget."
            )

    return {
        "data_type": "simulated",
        "origin": origin,
        "destination": destination,
        "problem": request.problem,
        "budget": request.budget,
        "recommendations": recommendations,
        "message": message,
    }
@app.get("/api/journeys")
def get_journey_history():
    journeys = list(
        journeys_collection.find()
        .sort("created_at", -1)
        .limit(20)
    )

    for journey in journeys:
        journey["_id"] = str(journey["_id"])
        journey["created_at"] = journey["created_at"].isoformat()

    return {"journeys": journeys}