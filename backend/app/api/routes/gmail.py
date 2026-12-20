
from fastapi import APIRouter, HTTPException

from backend.app.gmail.gmail_service import (
    get_latest_emails,
    get_email_by_id
)

router = APIRouter(prefix="/gmail", tags=["Gmail"])


@router.get("/emails")
def fetch_emails(limit: int = 10):
    if limit < 1 or limit > 50:
        raise HTTPException(
            status_code=400,
            detail="Limit must be between 1 and 50."
        )

    try:
        emails = get_latest_emails(max_results=limit)

        return {
            "status": "success",
            "message": "Gmail messages fetched successfully.",
            **emails
        }

    except Exception as error:
        print("GMAIL FETCH ERROR:", repr(error))
        raise HTTPException(status_code=500, detail=str(error))


@router.get("/emails/{message_id}")
def fetch_single_email(message_id: str):
    try:
        email = get_email_by_id(message_id)

        return {
            "status": "success",
            "message": "Full email fetched successfully.",
            "email": email
        }

    except Exception as error:
        print("SINGLE EMAIL FETCH ERROR:", repr(error))
        raise HTTPException(status_code=500, detail=str(error))

