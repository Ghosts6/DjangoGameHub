from django.contrib.auth.decorators import login_required
from django.db.models import Max, Sum
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_GET, require_http_methods

from .models import GameScore, Profile
from .progress import CASUAL, TITLES, summary


def available(user):
    owned = set(user.award_set.values_list("code", flat=True))
    return ["sprout", "wave", "ember"] + [
        name for key, name in [("first", "star"), ("champion", "nova")] if key in owned
    ]


def dashboard(request, profile, owner):
    rounds = GameScore.objects.filter(user=profile.user)
    bests = rounds.values("game").annotate(best=Max("score")).order_by("game")
    ranks = []
    for row in bests:
        game = row["game"]
        if game in CASUAL or game not in TITLES:
            continue
        higher = GameScore.objects.filter(game=game, score__gt=row["best"])
        rank = higher.values("user_id", "guest_id").distinct().count() + 1
        ranks.append((TITLES[game], row["best"], rank))
    seconds = rounds.aggregate(total=Sum("seconds"))["total"] or 0
    recent = rounds.exclude(played_at=None).order_by("-played_at", "-pk")[:8]
    return render(
        request,
        "profile.html",
        {
            **summary(profile.user),
            "player": profile,
            "owner": owner,
            "avatars": available(profile.user),
            "rounds": rounds.count(),
            "ranks": ranks,
            "duration": f"{seconds // 3600}h {seconds // 60 % 60}m {seconds % 60}s",
            "recent": [
                (
                    TITLES.get(r.game, r.game),
                    r.played_at,
                    "Played" if r.game in CASUAL else r.score,
                )
                for r in recent
            ],
        },
    )


@login_required
@require_http_methods(["GET", "POST"])
def mine(request):
    profile, _ = Profile.objects.get_or_create(user=request.user)
    if request.method == "POST":
        choice = request.POST.get("avatar")
        if choice in available(request.user):
            profile.avatar = choice
            profile.public = request.POST.get("public") == "on"
            profile.save()
        return redirect("profile")
    return dashboard(request, profile, True)


@require_GET
def public(request, pk):
    return dashboard(
        request, get_object_or_404(Profile, user_id=pk, public=True), False
    )
