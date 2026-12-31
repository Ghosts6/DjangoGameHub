from django.http import HttpResponse
from django.shortcuts import render
from django.template.loader import render_to_string


def custom_page_not_found(request, exception):
    return render(request, "404.html", status=404)


def custom_server_error(request):
    # Keep the fallback independent of sessions and the asset manifest.
    return HttpResponse(render_to_string("500.html"), status=500)
