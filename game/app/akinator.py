from secrets import choice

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

Use the opening answer and all later clues to narrow the possibilities.
Choose one question that distinguishes plausible candidates. Do not assume
a franchise, genre or profession before the answers support it. If all
answers so far are yes, test another plausible explanation with a contrasting
question. If clues conflict, clarify the weakest assumption before guessing.
For fictional characters, identify the source medium and series. For large
game casts, distinguish candidates by recognizable abilities or equipment.
For real people, explore their work, era and region.

Treat probably as weak evidence and unknown as no evidence. Never repeat
a question or rejected guess. If a guess fails, reconsider uncertain assumptions.
Once the clues distinguish one candidate, guess immediately. Aim to guess
within 15 turns and leave room for corrections."""
MAX_TURNS = 30


OPENERS = (
    "Is your character fictional?",
    "Is your character from a video game?",
    "Is your character a real person?",
    "Is your character primarily known for appearing in movies?",
    "Is your character human?",
    "Does your character have supernatural powers?",
)


def opening_question(previous=None):
    return choice([question for question in OPENERS if question != previous])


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
