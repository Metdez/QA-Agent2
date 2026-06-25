from urllib.parse import urlparse


def normalize_host(url: str) -> str:
    """Hostname (with port) for grouping runs by domain. Lowercased, leading 'www.'
    stripped. Returns '' for empty/garbage input (caller skips feature logging)."""
    if not url or not isinstance(url, str):
        return ""
    u = url.strip()
    if "://" not in u:
        u = "https://" + u
    netloc = urlparse(u).netloc.lower()
    if netloc.startswith("www."):
        netloc = netloc[4:]
    if not netloc or (" " in url.strip()):
        return ""
    return netloc
