from django.contrib import admin
from django.urls import include, path

from . import views

urlpatterns = [
    path("robots.txt", views.robots, name="robots"),
    path("sitemap.xml", views.sitemap, name="sitemap"),
    path("", include("app.urls")),
    path("admin/", admin.site.urls),
]
handler404 = "game.views.custom_page_not_found"
handler500 = "game.views.custom_server_error"
