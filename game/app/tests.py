import json
import secrets
from ipaddress import IPv6Address
from unittest.mock import Mock, patch
from xml.etree.ElementTree import fromstring

from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import Client, RequestFactory, TestCase, override_settings

from .limits import limited
from .models import GameScore, Guest


@override_settings(
    SECURE_SSL_REDIRECT=False,
    STORAGES={
        "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
        "staticfiles": {
            "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"
        },
    },
)
class HubTests(TestCase):
    def setUp(self):
        cache.clear()
        self.name = secrets.token_hex(8)

    def test_auth_flow(self):
        password = secrets.token_urlsafe(24)
        self.client.post(
            "/register/",
            dict(username=self.name, password1=password, password2=password),
        )
        self.assertIn("_auth_user_id", self.client.session)
        self.assertEqual(self.client.get("/logout/").status_code, 405)
        self.client.post("/logout/")
        self.assertNotIn("_auth_user_id", self.client.session)
        self.client.post("/login/", dict(username=self.name, password=password))
        self.assertIn("_auth_user_id", self.client.session)

    def test_short_password_rejected(self):
        short = secrets.token_hex(3)
        self.client.post(
            "/register/", dict(username=self.name, password1=short, password2=short)
        )
        self.assertFalse(User.objects.exists())

    @override_settings(TRUST_PROXY_IP=False)
    def test_rate_limits_require_explicit_proxy_trust(self):
        factory = RequestFactory()
        first = factory.get("/", HTTP_X_REAL_IP=str(IPv6Address(1)))
        second = factory.get("/", HTTP_X_REAL_IP=str(IPv6Address(2)))
        self.assertFalse(limited(first, "plain", 1))
        self.assertTrue(limited(second, "plain", 1))
        with self.settings(TRUST_PROXY_IP=True):
            first = factory.get("/", HTTP_X_REAL_IP="invalid")
            second = factory.get("/")
            self.assertFalse(limited(first, "invalid", 1))
            self.assertTrue(limited(second, "invalid", 1))
            for n in (1, 2):
                visitor = factory.get("/", HTTP_X_REAL_IP=str(IPv6Address(n)))
                self.assertFalse(limited(visitor, "proxy", 1))
                self.assertTrue(limited(visitor, "proxy", 1))

    def test_login_throttle(self):
        for _ in range(10):
            self.client.post("/login/")
        self.assertEqual(self.client.post("/login/").status_code, 429)

    def test_invalid_selection(self):
        self.assertEqual(
            self.client.post("/", {"selected_game": "invalid"}).status_code, 400
        )
        self.assertFalse(Guest.objects.exists())

    def test_guest_session(self):
        for game in ("snake", "tic_tac", "dinosaur", "flappy_bird"):
            response = self.client.post("/", {"selected_game": game}, follow=True)
            self.assertEqual(response.status_code, 200)
            self.assertNotEqual(response.request["PATH_INFO"], "/")
        self.assertEqual(Guest.objects.get().session_key, "")
        self.client.post("/logout/")
        self.assertRedirects(self.client.get("/snake/"), "/")

    def test_ai_requires_login_and_opt_in(self):
        self.assertEqual(self.answer("start_game").status_code, 403)
        self.client.force_login(User.objects.create_user(self.name))
        with self.settings(AI_DAILY_LIMIT=0):
            self.assertEqual(self.answer("start_game").status_code, 503)

    def answer(self, answer, **extra):
        return self.client.post(
            "/akinator/", {"answer": answer, **extra}, content_type="application/json"
        )

    @patch("app.akinator.next_question")
    def test_ai_history_confirmation_and_quota(self, ask):
        self.client.force_login(User.objects.create_user(self.name))
        ask.side_effect = ["Is the character real?", "GUESS: Someone"]
        with self.settings(
            OPENAI_API_KEY=secrets.token_hex(), OPENAI_MODEL="mock", AI_DAILY_LIMIT=2
        ):
            self.assertEqual(self.answer("start_game", history=[]).status_code, 400)
            self.assertEqual(self.answer("yes").status_code, 400)
            self.assertIn("question", self.answer("start_game").json())
            self.assertEqual(self.answer("guess_yes").status_code, 400)
            self.assertIn("question", self.answer("no").json())
            self.assertEqual(self.answer("yes").json(), {"guess": "Someone"})
            self.assertEqual(len(ask.call_args.args[0]), 5)
            self.assertTrue(self.answer("guess_yes").json()["success"])
            self.assertEqual(self.answer("start_game").status_code, 200)
            self.assertEqual(self.answer("no").status_code, 429)
            self.assertEqual(ask.call_count, 2)

    @patch("app.akinator.next_question", return_value="")
    def test_ai_provider_failure(self, ask):
        self.client.force_login(User.objects.create_user(self.name))
        with self.settings(
            OPENAI_API_KEY=secrets.token_hex(), OPENAI_MODEL="mock", AI_DAILY_LIMIT=2
        ):
            self.answer("start_game")
            original = self.client.session["ai_history"]
            with self.assertLogs("app.akinator"):
                self.assertEqual(self.answer("no").status_code, 503)
            self.assertEqual(ask.call_count, 2)
            self.assertEqual(original, self.client.session["ai_history"])

    def start_round(self):
        response = self.client.post("/", {"selected_game": "snake"}, follow=True)
        return response.context["round_token"]

    def submit(self, token, score, game="snake"):
        return self.client.post(
            "/save_score/",
            {"game": game, "score": score, "round": token},
            content_type="application/json",
        )

    def test_invalid_scores(self):
        token = self.start_round()
        for score in (-1, "5", False, 1.5, 11, 900000, None):
            self.assertEqual(self.submit(token, score).status_code, 400)
        self.assertEqual(self.submit(token, 0, "other").status_code, 400)
        self.assertEqual(self.submit(token, 0, "dinosaur").status_code, 403)
        self.assertEqual(self.submit(token + "x", 0).status_code, 400)
        self.assertFalse(GameScore.objects.exists())

    def test_unique_player_ranking_and_replay(self):
        token = self.start_round()
        first = self.submit(token, 5)
        self.assertEqual(self.submit(token, 5).status_code, 409)
        self.assertEqual(self.submit(first.json()["round"], 10).status_code, 200)
        self.client.force_login(User.objects.create_user(self.name))
        self.assertEqual(self.submit(token, 5).status_code, 403)
        self.assertEqual(self.submit(self.start_round(), 15).status_code, 200)
        winners = self.client.get("/top_scores/").context["snake_top_scores"]
        self.assertEqual([row.score for row in winners], [15, 10])
        self.assertEqual(GameScore.objects.count(), 3)

    def test_json_and_csrf(self):
        self.start_round()
        for payload in ["[1]", "{", "null", " " * 1025]:
            response = self.client.post(
                "/save_score/", payload, content_type="application/json"
            )
            self.assertEqual(response.status_code, 400)
        self.assertEqual(self.client.get("/save_score/").status_code, 405)
        self.assertEqual(
            Client(enforce_csrf_checks=True).post("/save_score/").status_code, 403
        )

    def test_ai_rejected_guess_and_turn_limit(self):
        self.client.force_login(User.objects.create_user(self.name))
        with (
            self.settings(
                OPENAI_API_KEY=secrets.token_hex(),
                OPENAI_MODEL="mock",
                AI_DAILY_LIMIT=5,
            ),
            patch(
                "app.akinator.next_question",
                side_effect=["GUESS: Someone", "Is the character real?"],
            ) as ask,
            patch("app.akinator.MAX_TURNS", 3),
        ):
            self.answer("start_game")
            self.assertIn("guess", self.answer("no").json())
            self.assertEqual(self.answer("no").status_code, 400)
            self.assertIn("question", self.answer("guess_no").json())
            self.assertEqual(self.answer("yes").status_code, 400)
            self.assertEqual(ask.call_count, 2)

    def test_guest_cannot_use_another_guests_round(self):
        token = self.start_round()
        self.client.post("/logout/")
        self.start_round()
        self.assertEqual(self.submit(token, 0).status_code, 403)

    def test_ai_and_score_request_limits(self):
        self.assertEqual(self.client.get("/akinator/").status_code, 302)
        self.client.force_login(User.objects.create_user(self.name))
        with (
            self.settings(
                AI_DAILY_LIMIT=1,
                OPENAI_MODEL="mock",
                OPENAI_API_KEY=secrets.token_hex(),
            ),
            patch("app.views.limited", return_value=True),
            patch("app.akinator.next_question") as ask,
        ):
            self.assertEqual(self.answer("start_game").status_code, 429)
            self.assertEqual(self.submit("", 0).status_code, 429)
            ask.assert_not_called()

    def test_arcade_navigation(self):
        page = self.client.get("/")
        self.assertContains(page, 'class="card"', count=6)
        self.assertContains(page, 'id="auth"')
        self.assertContains(page, 'aria-label="Search games"')
        self.assertContains(
            self.client.get("/missing/"), "Back to arcade", status_code=404
        )

    def test_accessible_game_controls(self):
        board = self.client.post("/", {"selected_game": "tic_tac"}, follow=True)
        self.assertContains(board, '<button class="cell"', count=9)
        page = self.client.get("/snake/")
        self.assertContains(page, 'data-key="arrow', count=4)
        self.assertContains(page, 'id="pause"')
        self.assertContains(page, 'id="start"')

    def test_leaderboard_marks_guest_personal_best(self):
        self.submit(self.start_round(), 5)
        self.assertContains(
            self.client.get("/top_scores/"), 'aria-current="true"', count=1
        )

    def test_profile_privacy(self):
        user = User.objects.create_user(self.name)
        self.client.force_login(user)
        self.submit(self.start_round(), 10)
        self.assertContains(self.client.get("/profile/"), "Global #1")
        url = f"/players/{user.pk}/"
        self.assertEqual(Client().get(url).status_code, 404)
        self.client.post("/profile/", {"avatar": "wave", "public": "on"})
        self.assertContains(Client().get(url), "portrait wave")
        self.client.post("/profile/", {"avatar": "ember"})
        self.assertEqual(Client().get(url).status_code, 404)

    def test_badges_only_once(self):
        user = User.objects.create_user(self.name)
        self.client.force_login(user)
        self.client.post("/profile/", {"avatar": "nova"})
        self.assertContains(self.client.get("/profile/"), "portrait sprout")
        token = self.start_round()
        data = self.submit(token, 5).json()
        self.assertEqual(len(data["rewards"]), 2)
        self.assertEqual(self.submit(token, 5).status_code, 409)
        self.assertFalse(self.submit(data["round"], 10).json()["rewards"])
        self.assertContains(self.client.get("/profile/"), "525 XP")
        self.client.post("/profile/", {"avatar": "nova"})
        self.assertContains(self.client.get("/profile/"), "portrait nova")

    def test_neon_scoring(self):
        response = self.client.post("/", {"selected_game": "neon"}, follow=True)
        self.assertContains(response, "<canvas")
        token = response.context["round_token"]
        self.assertEqual(self.submit(token, 11, "neon").status_code, 400)
        self.assertEqual(self.submit(token, 20, "neon").status_code, 200)
        self.assertContains(self.client.get("/top_scores/"), "<strong>20</strong>")

    def test_daily_goal_streak_and_weekly_rollover(self):
        from datetime import datetime, timedelta, timezone
        from uuid import uuid4

        from .models import Award
        from .progress import challenge, record, streak

        user = User.objects.create_user(self.name)
        self.client.force_login(user)
        monday = datetime(2026, 12, 28, 12, tzinfo=timezone.utc)
        for offset in [-1, 0, 0]:
            when = monday + timedelta(days=offset)
            game, goal = challenge(when.date())
            record(uuid4(), dict(user=user, game=game, score=goal, played_at=when))
        self.assertEqual(Award.objects.filter(code__startswith="daily:").count(), 2)
        with patch("app.views.timezone.localdate", return_value=monday.date()):
            page = self.client.get("/daily/")
            self.assertContains(page, "2 day streak")
            self.assertEqual(page.context["weekly"][0]["total"], 1)
            self.assertEqual(len(page.context["daily_rows"]), 1)
        self.assertEqual(streak({monday.date()}, monday.date() + timedelta(days=2)), 0)

    def test_guest_no_daily_xp(self):
        self.submit(self.start_round(), 25)
        self.assertContains(self.client.get("/daily/"), "Sign in to earn XP")

    def test_game_tools_and_outcome_audio(self):
        for game in ("snake", "flappy_bird", "dinosaur", "neon", "tic_tac"):
            page = self.client.post("/", {"selected_game": game}, follow=True)
            self.assertContains(page, 'id="game-fullscreen"')
            self.assertNotContains(page, "Close game and return to arcade")
            self.assertContains(page, 'class="minimize-icon"')
            self.assertContains(page, 'id="motion-status"', count=1)
            self.assertContains(page, 'aria-describedby="motion-help"')
            self.assertContains(page, 'id="gate"', count=int(game == "flappy_bird"))
            self.assertContains(page, 'aria-label="Close result"')
            if game == "tic_tac":
                self.assertContains(page, 'class="win-overlay"')
                for cue in ("o-win", "x-win", "draw"):
                    self.assertContains(page, f'id="{cue}"')
                self.assertNotContains(page, 'id="loss"')
            else:
                self.assertContains(page, 'id="loss"')
                self.assertContains(page, 'id="life"', count=int(game == "neon"))
        self.client.force_login(User.objects.create_user(self.name))
        page = self.client.get("/akinator/")
        self.assertContains(page, 'id="game-fullscreen"')
        self.assertNotContains(page, "Close game and return to arcade")

    @patch("app.akinator.next_question")
    def test_ai_only_game_inputs_and_bounded_outputs(self, ask):
        self.client.force_login(User.objects.create_user(self.name))
        with self.settings(
            OPENAI_API_KEY=secrets.token_hex(), OPENAI_MODEL="mock", AI_DAILY_LIMIT=100
        ):
            for value in ("arbitrary text", ["yes"], 1, None, "yes" * 600):
                self.assertEqual(self.answer(value).status_code, 400)
            self.assertEqual(self.answer("start_game", model="other").status_code, 400)
            ask.assert_not_called()
            invalid = [
                "<b>bad?</b>",
                "GUESS: ",
                "A? B?",
                "x" * 200 + "?",
            ]
            self.assertEqual(self.answer("start_game").status_code, 200)
            history = self.client.session["ai_history"]
            for reply in invalid:
                ask.return_value = reply
                with self.assertLogs("app.akinator"):
                    self.assertEqual(self.answer("no").status_code, 503)
                self.assertEqual(self.client.session["ai_history"], history)

    @patch("app.akinator.next_question", return_value="Is it real?")
    def test_ai_full_round_and_restart_limit(self, ask):
        self.client.force_login(User.objects.create_user(self.name))
        with self.settings(
            OPENAI_API_KEY=secrets.token_hex(), OPENAI_MODEL="mock", AI_DAILY_LIMIT=100
        ):
            self.assertEqual(self.answer("start_game").status_code, 200)
            for _ in range(29):
                self.assertEqual(self.answer("no").status_code, 200)
            self.assertEqual(self.answer("yes").status_code, 400)
            for _ in range(5):
                self.assertEqual(self.answer("start_game").status_code, 200)
            self.assertEqual(self.answer("start_game").status_code, 429)
            self.assertEqual(ask.call_count, 29)

    def test_flappy_bonus_score_bound(self):
        response = self.client.post("/", {"selected_game": "flappy_bird"}, follow=True)
        token = response.context["round_token"]
        self.assertEqual(self.submit(token, 999, "flappy_bird").status_code, 400)
        self.assertEqual(self.submit(token, 3, "flappy_bird").status_code, 200)

    @patch("app.akinator.next_question")
    def test_ai_requires_login_and_csrf(self, ask):
        self.assertEqual(self.answer("start_game").status_code, 403)
        client = Client(enforce_csrf_checks=True)
        client.force_login(User.objects.create_user(self.name))
        response = client.post(
            "/akinator/", {"answer": "start_game"}, content_type="application/json"
        )
        self.assertEqual(response.status_code, 403)
        ask.assert_not_called()

    def test_footer_requires_secure_link(self):
        with self.settings(DEVELOPER_URL="javascript:void(0)"):
            self.assertNotContains(self.client.get("/"), "javascript:void")

    @patch("app.akinator.next_question")
    def test_restarting_varies_the_free_opening_question(self, ask):
        self.client.force_login(User.objects.create_user(self.name))
        with self.settings(
            OPENAI_API_KEY=secrets.token_hex(), OPENAI_MODEL="mock", AI_DAILY_LIMIT=1
        ):
            previous = None
            for _ in range(6):
                opener = self.answer("start_game").json()["question"]
                self.assertNotEqual(previous, opener)
                previous = opener
            ask.assert_not_called()

    @patch(
        "app.akinator.opening_question",
        return_value="Is your character from a video game?",
    )
    @patch("app.akinator.next_question")
    def test_all_yes_uses_the_model_for_every_followup_and_guess(self, ask, opening):
        self.client.force_login(User.objects.create_user(self.name))
        questions = [
            "Is the game primarily multiplayer?",
            "Is it a multiplayer online battle arena (MOBA)?",
            "Is your character from Dota 2?",
            "Is your character female?",
            "Does your character normally attack from range?",
            "Does your character usually ride a mount?",
            "Does your character throw glaives that bounce between enemies?",
        ]
        ask.side_effect = [*questions, "GUESS: Model choice"]
        with self.settings(
            OPENAI_API_KEY=secrets.token_hex(), OPENAI_MODEL="mock", AI_DAILY_LIMIT=8
        ):
            self.assertEqual(
                self.answer("start_game").json(), {"question": opening.return_value}
            )
            for question in questions:
                self.assertEqual(self.answer("yes").json(), {"question": question})
            self.assertEqual(self.answer("yes").json(), {"guess": "Model choice"})
            self.assertEqual(ask.call_count, 8)
            history = ask.call_args.args[0]
            self.assertEqual(
                [m["content"] for m in history[1::2]],
                [opening.return_value, *questions],
            )
            self.assertEqual([m["content"] for m in history[2::2]], ["Yes"] * 8)
            self.assertEqual(self.answer("guess_no").status_code, 429)

    def test_shared_brand_uses_layered_k_and_svg_favicon(self):
        for path in ("/", "/daily/", "/top_scores/"):
            page = self.client.get(path)
            self.assertContains(page, 'rel="icon" type="image/svg+xml"')
            self.assertContains(page, "img/gamehub-k.svg")
            self.assertContains(page, 'class="brand-mark" aria-hidden="true"')
            self.assertContains(page, 'class="main-k-letter"', count=1)
            self.assertContains(page, '-shadow"></span>', count=5)
            self.assertContains(page, "js/brand.js")

    def test_search_metadata_credits_author_and_escapes_json(self):
        root = f"https://{self.name}.test/"
        github = root + self.name
        pages = root + "pages/"
        author = 'Developer </script><script>alert("test")</script>'
        with self.settings(
            DEVELOPER_NAME=author,
            PORTFOLIO_URL=root,
            DEVELOPER_URL=github,
            GITHUB_PAGES_URL=pages,
        ):
            page = self.client.get("/?ref=share", secure=True)
        self.assertNotContains(page, author)
        for link in (github, root, pages):
            self.assertContains(page, f'href="{link}"')
        data = page.content.decode().split('type="application/ld+json">')[1]
        site = json.loads(data.split("</script>")[0])
        self.assertEqual(site["author"]["name"], author)
        self.assertEqual(site["author"]["alternateName"], self.name)
        self.assertEqual(site["author"]["sameAs"], [github, pages])
        self.assertEqual(site["url"], page.wsgi_request.build_absolute_uri("/"))

    def test_public_search_pages_and_sitemap(self):
        robots = self.client.get("/robots.txt", secure=True)
        absolute = robots.wsgi_request.build_absolute_uri
        self.assertContains(robots, "Sitemap: " + absolute("/sitemap.xml"))
        sitemap = self.client.get("/sitemap.xml", secure=True)
        paths = ["/", "/daily/", "/top_scores/"]
        self.assertCountEqual(
            [el.text for el in fromstring(sitemap.content).findall(".//{*}loc")],
            [absolute(path) for path in paths],
        )
        for path in paths:
            self.assertEqual(self.client.head(path, secure=True).status_code, 200)
            page = self.client.get(path + "?ref=share", secure=True)
            self.assertContains(page, f'rel="canonical" href="{absolute(path)}"')
            self.assertContains(page, 'property="og:image" content="https://')
            self.assertContains(page, 'name="description"', count=1)
            self.assertNotContains(page, "noindex")
        self.client.force_login(User.objects.create_user(self.name))
        for path in ("/profile/", "/snake/"):
            page = self.client.get(path)
            self.assertContains(page, 'name="robots" content="noindex"')
            self.assertNotContains(page, 'rel="canonical"')

    @patch("app.akinator.OpenAI")
    def test_ai_structured_retry_counts_both_calls_and_saves_one_answer(self, provider):
        from .models import DailyAIUsage

        self.client.force_login(User.objects.create_user(self.name))
        create = provider.return_value.__enter__.return_value.chat.completions.create
        create.side_effect = [
            Mock(choices=[Mock(finish_reason="length", message=Mock(refusal=None))]),
            Mock(
                choices=[
                    Mock(
                        finish_reason="stop",
                        message=Mock(
                            refusal=None,
                            content='{"kind":"question","text":"Can they fly?"}',
                        ),
                    )
                ]
            ),
        ]
        with self.settings(
            OPENAI_API_KEY=secrets.token_hex(), OPENAI_MODEL="mock", AI_DAILY_LIMIT=2
        ):
            self.answer("start_game")
            with self.assertLogs("app.akinator"):
                self.assertEqual(
                    self.answer("yes").json(), {"question": "Can they fly?"}
                )
            self.assertEqual(DailyAIUsage.objects.get().calls, 2)
            self.assertEqual(len(self.client.session["ai_history"]), 4)
            self.assertTrue(
                create.call_args.kwargs["response_format"]["json_schema"]["strict"]
            )
            self.assertEqual(self.answer("no").status_code, 429)
            self.assertEqual(create.call_count, 2)

    @patch("app.akinator.next_question")
    def test_retry_respects_last_budget_slot(self, ask):
        from openai import APIConnectionError

        self.client.force_login(User.objects.create_user(self.name))
        ask.side_effect = APIConnectionError(
            message="private detail", request=Mock(headers={})
        )
        with self.settings(
            OPENAI_API_KEY=secrets.token_hex(), OPENAI_MODEL="mock", AI_DAILY_LIMIT=1
        ):
            self.answer("start_game")
            with self.assertLogs("app.akinator") as logs:
                self.assertEqual(self.answer("yes").status_code, 429)
            self.assertNotIn("private detail", str(logs.output))
            self.assertEqual(ask.call_count, 1)
            self.assertEqual(len(self.client.session["ai_history"]), 2)
