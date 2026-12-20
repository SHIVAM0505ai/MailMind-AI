
import json
import secrets
from pathlib import Path

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow


BASE_DIR = Path(__file__).resolve().parents[3]

CLIENT_SECRET_FILE = BASE_DIR / "credentials.json"
TOKEN_FILE = BASE_DIR / "token.json"
STATE_FILE = BASE_DIR / "oauth_state.json"

SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly"
]

REDIRECT_URI = "http://localhost:8000/auth/callback"


def generate_authorization_url():

    if not CLIENT_SECRET_FILE.exists():
        raise FileNotFoundError("credentials.json not found.")

    # Generate a PKCE verifier
    code_verifier = secrets.token_urlsafe(64)

    flow = Flow.from_client_secrets_file(
        str(CLIENT_SECRET_FILE),
        scopes=SCOPES,
        redirect_uri=REDIRECT_URI,
        code_verifier=code_verifier
    )

    authorization_url, state = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent",
        code_challenge_method="S256"
    )

    # Store state and verifier for callback
    STATE_FILE.write_text(
        json.dumps({
            "state": state,
            "code_verifier": code_verifier
        })
    )

    return authorization_url


def exchange_authorization_code(code, state):

    if not STATE_FILE.exists():
        raise ValueError("OAuth state not found. Login again.")

    saved_data = json.loads(STATE_FILE.read_text())

    saved_state = saved_data["state"]
    code_verifier = saved_data["code_verifier"]

    if state != saved_state:
        raise ValueError("Invalid OAuth state.")

    flow = Flow.from_client_secrets_file(
        str(CLIENT_SECRET_FILE),
        scopes=SCOPES,
        state=state,
        redirect_uri=REDIRECT_URI,
        code_verifier=code_verifier
    )

    flow.fetch_token(code=code)

    credentials = flow.credentials

    TOKEN_FILE.write_text(credentials.to_json())

    STATE_FILE.unlink(missing_ok=True)

    return credentials


def get_credentials():

    if not TOKEN_FILE.exists():
        return None

    credentials = Credentials.from_authorized_user_file(
        str(TOKEN_FILE),
        SCOPES
    )

    if credentials.expired and credentials.refresh_token:
        credentials.refresh(Request())
        TOKEN_FILE.write_text(credentials.to_json())

    if not credentials.valid:
        return None

    return credentials


def delete_credentials():

    if TOKEN_FILE.exists():
        TOKEN_FILE.unlink()

    if STATE_FILE.exists():
        STATE_FILE.unlink()

