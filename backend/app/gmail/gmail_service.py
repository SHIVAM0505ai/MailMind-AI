
def get_email_by_id(message_id):
    """Fetch complete email and extract job information."""

    service = get_gmail_service()

    message = service.users().messages().get(
        userId="me",
        id=message_id,
        format="full"
    ).execute()

    payload = message.get("payload", {})
    headers = payload.get("headers", [])

    header_data = {
        h["name"].lower(): h["value"]
        for h in headers
    }

    body = extract_email_parts(payload)

    # Extract job information from email content
    import re
    from html import unescape

    clean_body = unescape(body)

    # Remove long tracking URLs
    clean_body = re.sub(
        r'https?://\S+',
        '[Job Link]',
        clean_body
    )

    clean_body = re.sub(r'\s+', ' ', clean_body).strip()

    # Identify job-related information
    jobs = []

    lines = [
        line.strip()
        for line in body.splitlines()
        if line.strip()
    ]

    for index, line in enumerate(lines):
        if re.search(
            r'AI\s*/?\s*ML Engineer|Data Scientist|Machine Learning Engineer|AI Engineer|AI Architect',
            line,
            re.IGNORECASE
        ):
            jobs.append({
                "job_title": line[:150],
                "company": "",
                "location": "",
                "application_link": ""
            })

    # Extract LinkedIn job links
    links = re.findall(
        r'https?://(?:www\.)?linkedin\.com/comm/jobs/view/\S+',
        body
    )

    unique_links = list(dict.fromkeys(links))

    for index, job in enumerate(jobs):
        if index < len(unique_links):
            job["application_link"] = unique_links[index]

    return {
        "id": message.get("id"),
        "thread_id": message.get("threadId"),
        "sender": header_data.get("from", ""),
        "recipient": header_data.get("to", ""),
        "subject": header_data.get("subject", ""),
        "date": header_data.get("date", ""),
        "body": clean_body,
        "snippet": message.get("snippet", ""),
        "jobs": jobs
    }
