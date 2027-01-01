import json
from urllib.parse import urlsplit

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import URLValidator
from django.templatetags.static import static
from django.urls import reverse

PUBLIC_PAGES = {
    "home": (
        "GameHub",
        "Play six browser games including Snake, Neon Breaker and Dino Run. "
        "Take on daily challenges and climb the leaderboard.",
    ),
    "daily": (
        "Daily challenge · GameHub",
        "Try today's arcade challenge, earn XP and compare weekly streaks.",
    ),
    "top_scores": (
        "Leaderboard · GameHub",
        "Explore the best scores in Snake, Dino Run, Flappy Bird and Neon Breaker.",
    ),
}
validate_https = URLValidator(schemes=["https"])


def public_link(url):
    try:
        validate_https(url)
    except ValidationError:
        return ""
    return url


def credits(request):
    github = public_link(settings.DEVELOPER_URL)
    portfolio = public_link(settings.PORTFOLIO_URL)
    pages = public_link(settings.GITHUB_PAGES_URL)
    handle = urlsplit(github).path.strip("/")
    name = settings.DEVELOPER_NAME
    context = {
        "developer_name": name,
        "developer_url": github,
        "github_handle": handle,
        "portfolio_url": portfolio,
        "pages_url": pages,
    }
    route = getattr(request.resolver_match, "url_name", None)
    if route not in PUBLIC_PAGES:
        return context

    title, description = PUBLIC_PAGES[route]
    if name:
        author = f"{name} ({handle})" if handle else name
        title += f" by {author}"
        description = f"{author} built GameHub. {description}"
    context.update(
        seo_title=title,
        description=description,
        canonical=request.build_absolute_uri(reverse(route)),
        preview=request.build_absolute_uri(static("img/snake.webp")),
    )
    if route == "home":
        website = {
            "@context": "https://schema.org",
            "@type": "WebSite",
            "name": "GameHub",
            "url": context["canonical"],
            "description": description,
        }
        if name:
            person = {"@type": "Person", "name": name}
            if handle:
                person["alternateName"] = handle
            if portfolio:
                person["url"] = portfolio
            profiles = [link for link in (github, pages) if link]
            if profiles:
                person["sameAs"] = profiles
            website["author"] = person
        # JSON in a script element must never contain a literal closing tag.
        context["website_json"] = json.dumps(website).replace("<", r"\u003c")
    return context
