from ipaddress import ip_address

from django.conf import settings
from django.core.cache import cache


def limited(request, scope, maximum, seconds=60):
    """Count requests per peer in the configured Django cache."""
    peer = request.META.get("REMOTE_ADDR", "unknown")
    # Only enable behind a private socket whose proxy overwrites this header.
    if settings.TRUST_PROXY_IP:
        try:
            peer = str(ip_address(request.META.get("HTTP_X_REAL_IP", "")))
        except ValueError:
            pass
    return over_limit(f"limit:{scope}:{peer}", maximum, seconds)


def over_limit(key, maximum, seconds=60):
    if cache.add(key, 1, timeout=seconds):
        return False
    try:
        return cache.incr(key) > maximum
    except ValueError:
        # The window expired between add and increment.
        return False
