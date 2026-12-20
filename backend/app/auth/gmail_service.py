import base64
import re
from html import unescape

from googleapiclient.discovery import build
from backend.app.auth.gmail_oauth import get_credentials


def get_gmail_service():
    credentials = get_credentials()

    if credentials is None:
        raise Exception("Gmail is not authenticated. Please login first.")

    return build(
        "gmail",
        "v1",
        credentials=credentials,
        cache_discovery=False
    )


def decode_body(data):
    if not data:
        return ""

    decoded = base64.urlsafe_b64decode(data + "=" * (-len(data) % 4))
    return decoded.decode("utf-8", errors="replace")


def extract_email_body(payload):
    plain_text = []
    html_text = []

    def walk(part):
        mime_type = part.get("mimeType", "")
        body_data = part.get("body", {}).get("data")

        if body_data:
            content = decode_body(body_data)

            if mime_type == "text/plain":
                plain_text.append(content)
            elif mime_type == "text/html":
                html_text.append(content)

        for child in part.get("parts", []):
            walk(child)

    walk(payload)

    if plain_text:
        return "\n".join(plain_text).strip()

    if html_text:
        content = "\n".join(html_text)
        content = re.sub(
            r"(?i)<(script|style).*?>.*?</\1>",
            "",
            content,
            flags=re.DOTALL
        )
        content = re.sub(r"<[^>]+>", " ", content)
        content = unescape(content)
        return re.sub(r"\s+", " ", content).strip()

    return "No email content available."


def get_latest_emails(max_results=20, label="INBOX"):
    service = get_gmail_service()

    allowed_labels = {
        "INBOX", "STARRED", "SENT", "DRAFT", "TRASH"
    }

    if label not in allowed_labels:
        raise ValueError("Invalid Gmail folder.")

    response = service.users().messages().list(
        userId="me",
        labelIds=[label],
        maxResults=max_results
    ).execute()

    messages = response.get("messages", [])

    if not messages:
        return {"total": 0, "emails": []}

    results = {}

    def callback(request_id, response, exception):
        if exception:
            print("Email metadata error:", request_id, exception)
            return

        headers = response.get("payload", {}).get("headers", [])

        header_data = {
            item["name"].lower(): item["value"]
            for item in headers
        }

        results[request_id] = {
            "id": response["id"],
            "thread_id": response.get("threadId", ""),
            "sender": header_data.get("from", "Unknown"),
            "recipient": header_data.get("to", ""),
            "subject": header_data.get("subject", "(No Subject)"),
            "date": header_data.get("date", ""),
            "snippet": response.get("snippet", "")
        }

    batch = service.new_batch_http_request(callback=callback)

    for message in messages:
        batch.add(
            service.users().messages().get(
                userId="me",
                id=message["id"],
                format="metadata",
                metadataHeaders=["From", "To", "Subject", "Date"]
            ),
            request_id=message["id"]
        )

    batch.execute()

    emails = [
        results[message["id"]]
        for message in messages
        if message["id"] in results
    ]

    return {
        "total": len(emails),
        "emails": emails
    }


def get_email_by_id(message_id):
    service = get_gmail_service()

    email = service.users().messages().get(
        userId="me",
        id=message_id,
        format="full"
    ).execute()

    headers = email.get("payload", {}).get("headers", [])

    header_data = {
        item["name"].lower(): item["value"]
        for item in headers
    }

    return {
        "id": email["id"],
        "thread_id": email.get("threadId", ""),
        "sender": header_data.get("from", "Unknown"),
        "recipient": header_data.get("to", ""),
        "subject": header_data.get("subject", "(No Subject)"),
        "date": header_data.get("date", ""),
        "snippet": email.get("snippet", ""),
        "body": extract_email_body(email.get("payload", {}))
    }