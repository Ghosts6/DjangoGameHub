from django.db import transaction
from django.db.models import Max

from .models import Award, GameScore

TITLES = {
    "neon": "Neon Breaker",
    "snake": "Snake",
    "dinosaur": "Dino Run",
    "flappy_bird": "Flappy Bird",
    "tic_tac": "Tic-Tac-Toe",
    "akinator": "Akinator",
}
CASUAL = {"tic_tac", "akinator"}
BADGES = {
    "first": ("First Steps", "Complete a round · unlock Star", 1, 25),
    "snake": ("Fruit Collector", "Score 100 in Snake", 100, 100),
    "flappy_bird": ("Airborne", "Earn 20 points", 20, 150),
    "dinosaur": ("Survivor", "Earn 30 points in Dino Run", 30, 150),
    "explore": ("Arcade Explorer", "Finish every game", len(TITLES), 200),
    "champion": (
        "Champion",
        "Take first place with a positive score · unlock Nova",
        1,
        500,
    ),
}


def progress(user):
    best = dict(
        GameScore.objects.filter(user=user, played_at__isnull=False)
        .values_list("game")
        .annotate(Max("score"))
    )
    best["explore"] = len(TITLES.keys() & best.keys())
    best["first"] = int(best["explore"] > 0)
    return best


def summary(user):
    owned = dict(Award.objects.filter(user=user).values_list("code", "xp"))
    xp = sum(owned.values())
    values = progress(user)
    badges = []
    for code, (name, goal, target, points) in BADGES.items():
        unlocked = code in owned
        value = target if unlocked else min(values.get(code, 0), target)
        badges.append((name, goal, value, target, points, unlocked))
    return {"badges": badges, "xp": xp, "level": 1 + xp // 250, "level_xp": xp % 250}


@transaction.atomic
def record(round_id, defaults):
    result, created = GameScore.objects.get_or_create(
        round_id=round_id, defaults=defaults
    )
    if not created or not result.user_id:
        return created, []
    user = result.user
    values = progress(user)
    if result.game not in CASUAL and result.score > 0:
        first = (
            GameScore.objects.filter(game=result.game).order_by("-score", "id").first()
        )
        values["champion"] = int(first.user_id == user.pk)
    notifications = []
    for code, (name, _, target, points) in BADGES.items():
        if values.get(code, 0) >= target:
            _, earned = Award.objects.get_or_create(
                user=user, code=code, defaults={"xp": points}
            )
            if earned:
                notifications.append(f"{name} +{points} XP")
    day = result.played_at.date()
    game, target = challenge(day)
    if result.game == game and result.score >= target:
        _, earned = Award.objects.get_or_create(
            user=user, code=f"daily:{day}", defaults={"xp": DAILY_XP}
        )
        if earned:
            notifications.append(f"Daily challenge +{DAILY_XP} XP")
    return True, notifications


# Use the date of completion, independent of when the round was opened.
ROTATION = (("snake", 25), ("neon", 60), ("dinosaur", 5), ("flappy_bird", 3))
DAILY_XP = 75


def challenge(day):
    return ROTATION[day.toordinal() % len(ROTATION)]


def streak(days, today):
    from datetime import timedelta

    cursor = today if today in days else today - timedelta(days=1)
    count = 0
    while cursor in days:
        count += 1
        cursor -= timedelta(days=1)
    return count
