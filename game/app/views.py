import json
import os
import time
import uuid
from datetime import date, timedelta

from django.conf import settings
from django.contrib import messages
from django.contrib.auth import login, logout
from django.contrib.auth.forms import AuthenticationForm
from django.core import signing
from django.core.exceptions import RequestDataTooBig
from django.db.models import Count, F, Max, Window
from django.db.models.functions import RowNumber
from django.http import JsonResponse
from django.shortcuts import redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.debug import sensitive_post_parameters
from django.views.decorators.http import (
    require_GET,
    require_http_methods,
    require_POST,
    require_safe,
)

from . import akinator as ai
from .form import UserForm
from .limits import limited, over_limit
from .models import Award, GameScore, Guest
from .progress import DAILY_XP, TITLES, challenge, record, streak


@sensitive_post_parameters("password1", "password2")
@require_http_methods(["GET", "POST"])
def register(request):
    if request.method == "GET":
        return redirect("home")
    if limited(request, "register", 5, 300):
        return JsonResponse({"error": "Try registering again later."}, status=429)
    form = UserForm(request.POST)
    if form.is_valid():
        user = form.save()
        login(request, user)
        messages.success(request, f"Welcome, {user.username}!")
    else:
        for errors in form.errors.values():
            for error in errors:
                messages.error(request, error)
        return redirect(reverse("home") + "#register")
    return redirect("home")


@sensitive_post_parameters("password")
@require_http_methods(["GET", "POST"])
def user_login(request):
    if request.method == "GET":
        return redirect("home")
    if limited(request, "login", 10):
        return JsonResponse({"error": "Try signing in again later."}, status=429)
    form = AuthenticationForm(request, data=request.POST)
    if form.is_valid():
        user = form.get_user()
        login(request, user)
        messages.success(request, f"Welcome back, {user.username}!")
    else:
        messages.error(request, "Invalid username or password.")
        return redirect(reverse("home") + "#login")
    return redirect("home")


@require_POST
def user_logout(request):
    logout(request)
    return redirect("home")


GAMES = {
    "neon": "neon",
    "snake": "Snake_Game",
    "tic_tac": "Tic_Tac_Toe",
    "flappy_bird": "Flappy_Bird",
    "dinosaur": "Dinosaur_Game",
    "akinator": "akinator",
}


@require_http_methods(["GET", "HEAD", "POST"])
def home(request):
    if request.method == "POST":
        selection = request.POST.get("selected_game")
        if selection not in GAMES:
            return JsonResponse({"error": "Unknown game."}, status=400)
        if not request.user.is_authenticated and selection == "akinator":
            messages.info(request, "Sign in to play Akinator.")
            return redirect("home")
        if not request.user.is_authenticated and not request.session.get("guest_id"):
            if limited(request, "guest", 20):
                return JsonResponse({"error": "Try again later."}, status=429)
            guest = Guest.objects.create(guest_name=f"Guest-{os.urandom(4).hex()}")
            request.session["guest_id"] = guest.pk
        return redirect(GAMES[selection])

    return render(
        request,
        "home.html",
        {
            "login_form": AuthenticationForm(),
            "register_form": UserForm(),
        },
    )


SCORED_GAMES = {
    "neon": "neon",
    "snake": "snake",
    "flappy_bird": "flappy_bird",
    "dinosaur": "dinosaur_game",
}


def player(request):
    if request.user.is_authenticated:
        return {"user_id": request.user.pk}
    guest_id = request.session.get("guest_id")
    if guest_id:
        if Guest.objects.filter(pk=guest_id).exists():
            return {"guest_id": guest_id}
        request.session.pop("guest_id")
    return None


def new_round(game, owner):
    return signing.dumps(
        [game, owner, str(uuid.uuid4()), time.time()], salt="game-round"
    )


@never_cache
@require_GET
def play(request, game):
    owner = player(request)
    if not owner:
        return redirect("home")
    if game == "tic_tac":
        return render(
            request, "tic_tac_toe.html", {"match_token": new_round(game, owner)}
        )
    return render(
        request,
        SCORED_GAMES[game] + ".html",
        {
            "round_token": new_round(game, owner),
            "top_score": GameScore.objects.filter(game=game)
            .order_by("-score", "id")
            .first(),
        },
    )


def json_body(request):
    if request.content_type != "application/json":
        return {}
    try:
        body = request.read(1025)
        if len(body) <= 1024:
            data = json.loads(body)
            if isinstance(data, dict):
                return data
    except (ValueError, RequestDataTooBig, RecursionError):
        pass
    return {}


@require_http_methods(["GET", "POST"])
def akinator(request):
    if not request.user.is_authenticated:
        if request.method == "GET":
            return redirect("home")
        return JsonResponse({"error": "Sign in to play."}, status=403)
    if request.method == "GET":
        return render(request, "akinator.html")

    data = json_body(request)
    answer = data.get("answer")
    if set(data) != {"answer"} or not isinstance(answer, str):
        return JsonResponse({"error": "Invalid answer."}, status=400)
    history = request.session.get("ai_history", [])
    if answer == "start_game":
        history = [{"role": "user", "content": "Start the game."}]
    elif not history:
        return JsonResponse({"error": "Start a new game."}, status=400)
    elif request.session.get("ai_guess") and answer == "guess_yes":
        request.session.pop("ai_history", None)
        request.session.pop("ai_guess", None)
        match = request.session.pop("ai_match", None)
        rewards = []
        if match:
            _, rewards = record(
                round_id=match[0],
                defaults={
                    "game": "akinator",
                    "user": request.user,
                    "played_at": timezone.now(),
                    "score": 0,
                    "seconds": max(0, int(time.time() - match[1])),
                },
            )
        return JsonResponse({"success": True, "rewards": rewards})
    elif answer in ai.ANSWERS and (answer == "guess_no") == request.session.get(
        "ai_guess"
    ):
        if len(history) >= 2 * ai.MAX_TURNS:
            return JsonResponse(
                {"error": "Turn limit reached. Reset to play again."}, status=400
            )
        history = [*history, {"role": "user", "content": ai.ANSWERS[answer]}]
    else:
        return JsonResponse({"error": "Invalid answer."}, status=400)

    if (
        not settings.OPENAI_API_KEY
        or not settings.OPENAI_MODEL
        or settings.AI_DAILY_LIMIT <= 0
    ):
        return JsonResponse({"error": "Akinator is currently disabled."}, status=503)
    if (
        limited(request, "ai", 100)
        or over_limit(f"ai:turns:{request.user.pk}", 40)
        or (answer == "start_game" and over_limit(f"ai:starts:{request.user.pk}", 6))
    ):
        return JsonResponse(
            {"error": "Please wait a minute before trying again."},
            status=429,
            headers={"Retry-After": "60"},
        )
    if answer == "start_game":
        reply = ai.opening_question(request.session.get("ai_opener"))
        request.session["ai_opener"] = reply
    else:
        reply = ai.request_turn(history)
        if reply is None:
            return JsonResponse(
                {"error": "Daily game budget reached. Try again after midnight UTC."},
                status=429,
            )

    is_guess = reply.startswith("GUESS:")
    text = reply.removeprefix("GUESS:").strip()
    if not reply:
        return JsonResponse(
            {"error": "Akinator couldn’t finish this turn. Your answer wasn’t saved. Please try again."},
            status=503,
        )
    if answer == "start_game":
        request.session["ai_match"] = [str(uuid.uuid4()), time.time()]
    request.session["ai_history"] = [*history, {"role": "assistant", "content": reply}]
    request.session["ai_guess"] = is_guess
    return JsonResponse({"guess" if is_guess else "question": text})


def completed_board(moves):
    if not isinstance(moves, list) or not 5 <= len(moves) <= 9:
        return False
    cells = [None] * 9
    lines = ("012", "345", "678", "036", "147", "258", "048", "246")
    for turn, move in enumerate(moves):
        if type(move) is not int or not 0 <= move < 9 or cells[move] is not None:
            return False
        cells[move] = turn % 2
        if any(all(cells[int(i)] == turn % 2 for i in line) for line in lines):
            return turn == len(moves) - 1
    return len(moves) == 9


@require_POST
def save_score(request):
    if limited(request, "scores", 40):
        return JsonResponse({"error": "Too many submissions."}, status=429)
    owner = player(request)
    if not owner:
        return JsonResponse({"error": "Start a game first."}, status=403)
    data = json_body(request)
    game, score, token = data.get("game"), data.get("score"), data.get("round")
    if (
        not isinstance(game, str)
        or game not in {*SCORED_GAMES, "tic_tac"}
        or type(score) is not int
        or score < 0
        or not isinstance(token, str)
    ):
        return JsonResponse({"error": "Invalid score."}, status=400)
    try:
        original_game, original_owner, round_id, started = signing.loads(
            token, salt="game-round", max_age=86400
        )
    except (signing.BadSignature, ValueError):
        return JsonResponse({"error": "Invalid or expired round."}, status=400)
    if original_game != game or original_owner != owner:
        return JsonResponse({"error": "Wrong round."}, status=403)

    # Reject impossible rates, allowing for clock skew and animation timing.
    elapsed = max(0, time.time() - started) + 1
    if game == "tic_tac":
        valid = score == 0 and completed_board(data.get("moves"))
    elif game == "neon":
        valid = score % 10 == 0 and score <= elapsed * 500
    elif game == "snake":
        valid = score % 5 == 0 and score <= elapsed * 70
    elif game == "flappy_bird":
        # Gates are 320px apart at up to 300px/s, worth at most three points.
        valid = score <= elapsed * 3
    else:
        valid = score <= elapsed / 2
    if not valid:
        return JsonResponse({"error": "Implausible score."}, status=400)
    seconds = data.get("seconds", 0)
    if type(seconds) is not int or seconds < 0:
        return JsonResponse({"error": "Invalid duration."}, status=400)
    created, rewards = record(
        round_id=round_id,
        defaults={
            **owner,
            "game": game,
            "score": score,
            "played_at": timezone.now(),
            "seconds": min(seconds, int(elapsed)),
        },
    )
    if not created:
        return JsonResponse({"error": "Round already saved."}, status=409)
    return JsonResponse({"round": new_round(game, owner), "rewards": rewards})


def leaders(game, day=None):
    scores = GameScore.objects.filter(game=game)
    if day:
        scores = scores.filter(played_at__date=day)
    order = [F("score").desc(), F("id").asc()]
    return (
        scores.select_related("user", "user__profile", "guest")
        .annotate(
            rank=Window(
                RowNumber(), partition_by=["user_id", "guest_id"], order_by=order
            )
        )
        .filter(rank=1)
        .order_by(*order)[:5]
    )


def top_scores(request):
    return render(
        request,
        "top_scores.html",
        {
            "neon_top_scores": leaders("neon"),
            "snake_top_scores": leaders("snake"),
            "flappy_top_scores": leaders("flappy_bird"),
            "dinosaur_top_scores": leaders("dinosaur"),
        },
    )


@require_safe
def daily(request):
    today = timezone.localdate()
    game, target = challenge(today)
    monday = today - timedelta(days=today.weekday())
    awards = Award.objects.filter(code__startswith="daily:")
    weekly = (
        awards.filter(code__gte=f"daily:{monday}", code__lte=f"daily:{today}")
        .values("user_id", "user__username")
        .annotate(total=Count("id"), last=Max("earned"))
        .order_by("-total", "last", "user_id")[:5]
    )
    days = set()
    best = 0
    if request.user.is_authenticated:
        days = {
            date.fromisoformat(code[6:])
            for code in awards.filter(user=request.user).values_list("code", flat=True)
        }
        best = (
            GameScore.objects.filter(
                game=game, user=request.user, played_at__date=today
            ).aggregate(best=Max("score"))["best"]
            or 0
        )
    history = []
    for i in range(1, 8):
        day = today - timedelta(days=i)
        past, goal = challenge(day)
        history.append((day, TITLES[past], goal, day in days))
    return render(
        request,
        "daily.html",
        {
            "game": game,
            "name": TITLES[game],
            "target": target,
            "bonus": DAILY_XP,
            "best": best,
            "complete": today in days,
            "streak": streak(days, today),
            "history": history,
            "today": today,
            "daily_rows": leaders(game, today),
            "weekly": weekly,
        },
    )
