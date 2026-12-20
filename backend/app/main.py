
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.api.routes.auth import router as auth_router
from backend.app.api.routes.gmail import router as gmail_router

app = FastAPI(
    title="MailMind AI",
    description="Intelligent Gmail Assistant powered by OpenAI and MCP",
    version="1.0.0"
)

# Frontend connection
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Authentication routes
app.include_router(auth_router)
app.include_router(gmail_router)


@app.get("/")
def home():
    return {
        "message": "Welcome to MailMind AI",
        "status": "running"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }


@app.get("/api/status")
def api_status():
    return {
        "application": "MailMind AI",
        "backend": "connected",
        "message": "Frontend can communicate with backend successfully"
    }

