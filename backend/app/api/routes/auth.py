
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import RedirectResponse

from backend.app.auth.gmail_oauth import (
    generate_authorization_url,
    exchange_authorization_code,
    get_credentials,
    delete_credentials,
)

router = APIRouter(
    prefix="/auth",
    tags=["Gmail Authentication"]
)


@router.get("/login")
def gmail_login():
    try:
        authorization_url = generate_authorization_url()
        return RedirectResponse(
            url=authorization_url,
            status_code=302
        )

    except Exception as error:
        print("LOGIN ERROR:", repr(error))

        raise HTTPException(
            status_code=500,
            detail=f"Could not start Google login: {str(error)}"
        )


@router.get("/callback")
def gmail_callback(
    code: str = Query(...),
    state: str = Query(...)
):
    try:
        exchange_authorization_code(code, state)

        return {
            "status": "success",
            "message": "Gmail account connected successfully!",
            "authenticated": True
        }

    except ValueError as error:
        print("OAUTH VALIDATION ERROR:", repr(error))

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        print("OAUTH ERROR:", repr(error))

        raise HTTPException(
            status_code=400,
            detail=f"Google authentication failed: {str(error)}"
        )


@router.get("/status")
def gmail_status():
    try:
        credentials = get_credentials()

        return {
            "authenticated": credentials is not None,
            "service": "Gmail",
            "access": "read-only"
        }

    except Exception as error:
        print("STATUS ERROR:", repr(error))

        return {
            "authenticated": False,
            "service": "Gmail",
            "access": "read-only",
            "message": "Authentication expired or invalid."
        }


@router.post("/logout")
def gmail_logout():
    try:
        delete_credentials()

        return {
            "status": "success",
            "message": "Gmail account disconnected."
        }

    except Exception as error:
        print("LOGOUT ERROR:", repr(error))

        raise HTTPException(
            status_code=500,
            detail="Could not disconnect Gmail."
        )

