from django.conf import settings


def credits(request):
    url = settings.DEVELOPER_URL
    return {"developer_url": url if url.startswith("https://") else ""}
