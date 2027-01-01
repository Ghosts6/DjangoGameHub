from xml.etree.ElementTree import Element, SubElement, tostring

from app.context import PUBLIC_PAGES
from django.http import HttpResponse
from django.shortcuts import render
from django.template.loader import render_to_string
from django.urls import reverse
from django.views.decorators.http import require_safe


def custom_page_not_found(request, exception):
    return render(request, "404.html", status=404)


def custom_server_error(request):
    # Keep the fallback independent of sessions and the asset manifest.
    return HttpResponse(render_to_string("500.html"), status=500)


@require_safe
def sitemap(request):
    root = Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for route in PUBLIC_PAGES:
        location = SubElement(SubElement(root, "url"), "loc")
        location.text = request.build_absolute_uri(reverse(route))
    return HttpResponse(
        tostring(root, encoding="utf-8"), content_type="application/xml"
    )


@require_safe
def robots(request):
    url = request.build_absolute_uri(reverse("sitemap"))
    return HttpResponse(
        f"User-agent: *\nAllow: /\nSitemap: {url}\n", content_type="text/plain"
    )
