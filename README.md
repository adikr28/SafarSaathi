# SafarSaathi 🚆
### Voice-First Travel Disruption Assistant

SafarSaathi is a voice-first travel assistance prototype designed to help Indian travellers find alternative travel options when their planned journey is disrupted by delays or unexpected changes.

Users can describe their travel problem using voice or text, specify their destination and budget, and receive alternative travel recommendations.

## 🌐 Live Demo

- **Frontend:** https://safar-saathi-ijgx-psi.vercel.app
- **Backend API:** https://safarsaathi-api.onrender.com
- **GitHub Repository:** https://github.com/adikr28/SafarSaathi

## 🎯 Problem

Travel disruptions can leave passengers confused about alternative routes, transport options, and travel costs. Finding alternatives quickly can be difficult, especially for users who are unfamiliar with online travel platforms.

## 💡 Our Solution

SafarSaathi provides a simple voice-first interface where travellers can explain their journey requirements in natural language.

**Example request:**

> My train is delayed. I need to reach Lucknow from New Delhi. My budget is under ₹500.

The application processes the request and presents alternative travel recommendations based on the available prototype data.

## ✨ Features

- 🎙️ Voice-based travel requests
- 🗣️ Hindi voice recognition support
- 💬 Natural language travel input
- 🚌 Alternative travel recommendations
- 💰 Budget-based filtering
- 📋 Journey history
- 🔊 Browser-based text-to-speech responses
- 📱 Responsive web interface

## 🛠️ Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19, Vite |
| Backend | Python, FastAPI |
| Database | MongoDB |
| Speech Recognition | Groq Whisper API |
| Text-to-Speech | Browser Speech Synthesis |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |
| Containerization | Docker, Docker Compose |

## 🏗️ Architecture

```text
User
  |
  v
React Frontend
  |
  | HTTP API Requests
  v
FastAPI Backend
  |
  +---- MongoDB
  |
  +---- Travel Recommendation Logic
  |
  +---- Groq Whisper API
```

## 🚀 Run Locally

### Prerequisites

- Python 3.10+
- Node.js and npm
- MongoDB
- Groq API key (for speech transcription)

### 1. Clone the repository

```bash
git clone https://github.com/adikr28/SafarSaathi.git
cd SafarSaathi
```

### 2. Backend setup

```bash
python -m venv .venv
```

Activate the virtual environment:

**Windows:**
```bash
.venv\Scripts\activate
```

**Linux/macOS:**
```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r backend/requirements.txt
```

Start the backend:

```bash
uvicorn backend.main:app --reload
```

Backend runs at:

`http://127.0.0.1:8000`

API documentation:

`http://127.0.0.1:8000/docs`

### 3. Frontend setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file in the frontend directory:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Start the frontend:

```bash
npm run dev
```

## 🐳 Run with Docker

If Docker and Docker Compose are installed and the repository contains the required Docker configuration:

```bash
docker compose up --build
```

Stop the application:

```bash
docker compose down
```

Check the Docker configuration and environment variables before running the application.

## 🔐 Environment Variables

Keep API keys and credentials private. Do not commit `.env` files or secret keys to GitHub.

Example configuration:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Configure backend credentials and MongoDB connection details using the environment variables expected by the backend.

## ⚠️ Prototype Limitations

SafarSaathi is currently a working prototype.

- Travel recommendations use simulated data.
- Live Indian Railways train status is not integrated.
- Real-time ticket availability and booking are not supported.
- Fares and journey times are not guaranteed.

The prototype demonstrates the voice-first interaction and travel recommendation workflow rather than a production-ready live transport service.

## 🗺️ Future Scope

- Integration with live railway and transport APIs
- Real-time train delay notifications
- Verified alternative routes and fares
- Multilingual conversational assistance
- Nearby transport and station information
- Direct booking integration

## 👥 Team

- **Aditya Kumar**
- **Vipul Chandra Mishra**

## 📄 License

This project was developed as a hackathon prototype. Contact the project contributors for reuse or licensing information.
