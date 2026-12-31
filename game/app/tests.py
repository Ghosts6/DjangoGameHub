import secrets
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import Client, TestCase, override_settings

from .models import Guest


@override_settings(
    SECURE_SSL_REDIRECT=False,
    STORAGES={
        "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    },
)
class HubTests(TestCase):
    def setUp(self):
        cache.clear()
        self.name = secrets.token_hex(8)

    def test_auth_flow(self):
        password = secrets.token_urlsafe(24)
        self.client.post("/register/", dict(username=self.name, password1=password, password2=password))
        self.assertIn("_auth_user_id", self.client.session)
        self.assertEqual(self.client.get("/logout/").status_code, 405)
        self.client.post("/logout/")
        self.assertNotIn("_auth_user_id", self.client.session)
        self.client.post("/login/", dict(username=self.name, password=password))
        self.assertIn("_auth_user_id", self.client.session)

    def test_short_password_rejected(self):
        short = secrets.token_hex(3)
        self.client.post("/register/", dict(username=self.name, password1=short, password2=short))
        self.assertFalse(User.objects.exists())

    def test_login_throttle(self):
        for _ in range(10):
            self.client.post("/login/")
        self.assertEqual(self.client.post("/login/").status_code, 429)

    def test_invalid_selection(self):
        self.assertEqual(self.client.post("/", {"selected_game": "invalid"}).status_code, 400)
        self.assertFalse(Guest.objects.exists())

    def test_guest_session(self):
        for game in ("snake", "tic_tac", "dinosaur", "flappy_bird"):
            response = self.client.post("/", {"selected_game": game}, follow=True)
            self.assertEqual(response.status_code, 200)
            self.assertNotEqual(response.request["PATH_INFO"], "/")
        self.assertEqual(Guest.objects.get().session_key, "")
        self.client.post("/logout/")
        self.assertRedirects(self.client.get("/snake/"), "/")
