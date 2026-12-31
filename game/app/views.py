import json
import os

from django.conf import settings
from django.core.exceptions import RequestDataTooBig

from . import akinator as ai
from django.contrib import messages
from django.contrib.auth import login, logout
from django.contrib.auth.forms import AuthenticationForm
from django.http import JsonResponse
from django.shortcuts import redirect, render
from django.views.decorators.http import require_POST, require_http_methods

from .form import UserForm
from .limits import limited
from .models import GameScore, Guest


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
    return redirect("home")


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
    return redirect("home")


@require_POST
def user_logout(request):
    logout(request)
    return redirect("home")


GAMES = {
    "snake": "Snake_Game",
    "tic_tac": "Tic_Tac_Toe",
    "flappy_bird": "Flappy_Bird",
    "dinosaur": "Dinosaur_Game",
    "akinator": "akinator",
}


@require_http_methods(["GET", "POST"])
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

    return render(request, "home.html", {
        "login_form": AuthenticationForm(), "register_form": UserForm(),
    })


def Snake_Game(request):
    if not request.user.is_authenticated and not request.session.get('guest_id'):
        return redirect('home')
    top_score = GameScore.objects.filter(game='snake').order_by('-score').first()
    return render(request, 'snake.html', {'top_score': top_score})

def Flappy_Bird(request):
    if not request.user.is_authenticated and not request.session.get('guest_id'):
        return redirect('home')
    top_score = GameScore.objects.filter(game='flappy_bird').order_by('-score').first()
    return render(request, 'flappy_bird.html', {'top_score': top_score})

def Tic_Tac_Toe(request):
    if not request.user.is_authenticated and not request.session.get('guest_id'):
        return redirect('home')
    return render(request, 'tic_tac_toe.html')

def Dinosaur_Game(request):
    if not request.user.is_authenticated and not request.session.get('guest_id'):
        return redirect('home')
    top_score = GameScore.objects.filter(game='dinosaur').order_by('-score').first()
    return render(request, 'dinosaur_game.html', {'top_score': top_score})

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
    elif not history or not request.session.get("ai_active"):
        return JsonResponse({"error": "Start a new game."}, status=400)
    elif request.session.get("ai_guess") and answer == "guess_yes":
        request.session.pop("ai_history", None)
        request.session.pop("ai_active", None)
        request.session.pop("ai_guess", None)
        return JsonResponse({"success": True})
    elif answer in ai.ANSWERS and (answer == "guess_no") == request.session.get("ai_guess"):
        if len(history) >= 2 * ai.MAX_TURNS:
            return JsonResponse({"error": "Turn limit reached. Reset to play again."}, status=400)
        history = [*history, {"role": "user", "content": ai.ANSWERS[answer]}]
    else:
        return JsonResponse({"error": "Invalid answer."}, status=400)

    if not settings.OPENAI_API_KEY or not settings.OPENAI_MODEL or settings.AI_DAILY_LIMIT <= 0:
        return JsonResponse({"error": "Akinator is currently disabled."}, status=503)
    if limited(request, "ai", 20) or not ai.reserve_call():
        return JsonResponse({"error": "Request limit reached. Try later."}, status=429)

    reply = ai.next_question(history)
    is_guess = reply.startswith("GUESS:")
    text = reply.removeprefix("GUESS:").strip()
    if not text:
        return JsonResponse({"error": "No response. Please retry."}, status=502)
    request.session["ai_history"] = [*history, {"role": "assistant", "content": reply}]
    request.session["ai_active"] = True
    request.session["ai_guess"] = is_guess
    return JsonResponse({"guess" if is_guess else "question": text})


def save_score(request):
    if request.method == 'POST':
        data = json.loads(request.body)
        game = data.get('game')
        score = data.get('score')
        if request.user.is_authenticated:
            GameScore.objects.create(user=request.user, game=game, score=score)
            return JsonResponse({'message': 'Score saved successfully'})
        elif request.session.get('guest_id'):
            guest = Guest.objects.get(id=request.session.get('guest_id'))
            GameScore.objects.create(guest=guest, game=game, score=score)
            return JsonResponse({'message': 'Score saved for guest successfully'})
        else:
            return JsonResponse({'message': 'Invalid request'}, status=400)
    else:
        return JsonResponse({'message': 'Invalid request method'}, status=400)

def top_scores(request):
    snake_top_scores = GameScore.objects.filter(game='snake').order_by('-score')[:5]
    flappy_top_scores = GameScore.objects.filter(game='flappy_bird').order_by('-score')[:5]
    dinosaur_top_scores = GameScore.objects.filter(game='dinosaur').order_by('-score')[:5]

    return render(request, 'top_scores.html', {
        'snake_top_scores': snake_top_scores,
        'flappy_top_scores': flappy_top_scores,
        'dinosaur_top_scores': dinosaur_top_scores,
    })

def custom_404(request, exception):
    return render(request, '404.html', status=404)

def custom_500(request):
    return render(request, '500.html', status=500)