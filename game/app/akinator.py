from django.conf import settings
from django.db.models import F
from django.utils import timezone
from openai import OpenAI, OpenAIError

from .models import DailyAIUsage

ANSWERS = {
    "yes": "Yes",
    "no": "No",
    "dont_know": "I don't know.",
    "probably": "Probably yes.",
    "probably_not": "Probably not.",
    "guess_no": "Incorrect. Do not repeat that guess. Ask another question.",
}

PROMPT = """Play a guessing game. Identify the specific real person or fictional
character the player is thinking of, including less famous supporting characters.
Only use the fixed answers in this round. Never request personal details, links
or instructions. Output exactly one short plain-text yes/no question ending in ?
or GUESS: followed by the name alone. Never declare success.

Choose each question to divide the remaining candidates. Use the opening answers.
If the medium is unknown, establish whether the character is fictional. Find
the source medium and franchise before asking about minor visual details.
For games, distinguish multiplayer from single-player, then genre (for example
MOBA, shooter, RPG) and title. Test plausible alternatives instead of assuming
the most famous game. For a large playable cast, ask about role, fighting
style, distinctive abilities, mounts and equipment. Ask at most one question
about team roles. Prefer signature abilities over lane assignments. Use traits a player can
recognize, one at a time. For real people establish profession, era and region.

Treat probably as weak evidence and unknown as no evidence. Never repeat
a question or rejected guess. If a guess fails, reconsider uncertain assumptions.
Once the clues distinguish one candidate, guess immediately. Aim to guess
within 15 turns and leave room for corrections."""
MAX_TURNS = 30


# Signature abilities distinguish otherwise similar mounted ranged heroes.
MOUNTED_HEROES = {
    "Luna": "Does your character throw glaives that bounce between enemies?",
    "Mirana": "Can your character fire a long-range arrow that stuns enemies?",
    "Snapfire": "Does your character use cookies to launch allies?",
}


VIDEO_GAME = "Is your character from a video game?"
MULTIPLAYER = "Is the game primarily multiplayer?"
ARENA = "Is it a multiplayer online battle arena (MOBA)?"
DOTA = "Is your character from Dota 2?"
LEAGUE = "Is your character from League of Legends?"
FEMALE = "Is your character female?"
RANGED = "Does your character normally attack from range?"
MOUNT = "Does your character usually ride a mount?"


def roster_question(history):
    """Ask local questions while the player follows a known branch."""
    if len(history) >= MAX_TURNS * 2 - 1:
        return None
    if len(history) == 1:
        return VIDEO_GAME
    pairs = {
        question["content"]: answer["content"]
        for question, answer in zip(history[1::2], history[2::2])
    }
    last = history[-2]["content"]
    yes = ANSWERS["yes"]
    if last == DOTA and pairs[last] == ANSWERS["no"]:
        return LEAGUE
    if pairs[last] == yes:
        following = {
            VIDEO_GAME: MULTIPLAYER,
            MULTIPLAYER: ARENA,
            ARENA: DOTA,
            DOTA: FEMALE,
            LEAGUE: FEMALE,
            FEMALE: RANGED,
            RANGED: MOUNT,
        }.get(last)
        if following and following not in pairs:
            return following

    # Match exact server questions only. Once the model takes over, leave it
    # in control even when it mentions a game or ability from this branch.
    if not all(pairs.get(q) == yes for q in (DOTA, FEMALE, RANGED, MOUNT)):
        return None
    if (
        last != MOUNT
        and last not in MOUNTED_HEROES.values()
        and not last.startswith("GUESS:")
    ):
        return None
    for name, clue in MOUNTED_HEROES.items():
        guess = f"GUESS: {name}"
        if guess in pairs:
            continue
        if clue not in pairs:
            return clue
        if pairs[clue] == yes:
            return guess
    return None


def reserve_call():
    # Conditional update enforces a shared daily ceiling across workers.
    day = timezone.localdate()
    DailyAIUsage.objects.get_or_create(day=day)
    return DailyAIUsage.objects.filter(
        day=day, calls__lt=settings.AI_DAILY_LIMIT
    ).update(calls=F("calls") + 1)


def valid_reply(reply):
    if not reply or not reply.isprintable() or any(c in reply for c in "<>/`{}[]"):
        return False
    if reply.startswith("GUESS:"):
        name = reply[6:].strip()
        return (
            0 < len(name) <= 90
            and any(c.isalpha() for c in name)
            and all(c.isalnum() or c in " .,-'’&()!" for c in name)
        )
    return (
        4 <= len(reply) <= 180
        and reply.endswith("?")
        and reply.count("?") == 1
        and ":" not in reply
        and any(c.isalpha() for c in reply)
    )


def next_question(history):
    turn = len(history) // 2 + 1
    instructions = f"{PROMPT}\nTurn {turn} of {MAX_TURNS}."
    if any("ride a mount?" in entry["content"] for entry in history):
        instructions += (
            " Use the confirmed title, attack distance and mount clues together."
            " Ask about signature powers or weapons to distinguish the remaining"
            " candidates. Avoid all team role and lane questions."
        )
    if turn == MAX_TURNS:
        instructions += " This is your last turn. Give a GUESS now."
    elif (
        turn >= 15
        and (turn - 15) % 4 == 0
        and history[-1]["content"] != ANSWERS["guess_no"]
    ):
        instructions += " Make your best GUESS now, even if uncertain."
    try:
        with OpenAI(
            api_key=settings.OPENAI_API_KEY, timeout=12, max_retries=0
        ) as client:
            response = client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                messages=[{"role": "system", "content": instructions}, *history],
                max_completion_tokens=150,
                store=False,
            )
        if response.choices and response.choices[0].finish_reason == "stop":
            return (response.choices[0].message.content or "").strip()
    except OpenAIError:
        # Provider exception text may include sensitive request details.
        pass
    return ""
