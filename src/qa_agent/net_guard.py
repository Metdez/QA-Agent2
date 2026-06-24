"""Block the agent's browser from reaching internal/metadata hosts (SSRF defense).
Independent of auth: an open /run must not be a proxy into cloud infra.

NOTE: best-effort first-line guard. It resolves the entry host once; it does NOT stop
DNS-rebinding (browser re-resolves at connect time) or HTTP-redirect-based SSRF.
Complete defense requires network-layer egress filtering (block RFC1918/link-local)
— tracked as deferred work."""
import ipaddress
import socket
from urllib.parse import urlparse


class BlockedHostError(ValueError):
    pass


def assert_public_url(url: str) -> None:
    host = (urlparse(url).hostname or "").lower()
    if not host:
        raise BlockedHostError("no host in url")
    if host == "localhost" or host.endswith(".railway.internal") or host.endswith(".internal"):
        raise BlockedHostError(f"blocked host: {host}")
    # Resolve and reject private / loopback / link-local / reserved ranges.
    try:
        infos = socket.getaddrinfo(host, None)
    except socket.gaierror:
        raise BlockedHostError(f"unresolvable host: {host}")
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if (ip.is_private or ip.is_loopback or ip.is_link_local
                or ip.is_reserved or ip.is_multicast or ip.is_unspecified):
            raise BlockedHostError(f"blocked non-public address for {host}: {ip}")
