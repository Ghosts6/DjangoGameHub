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

PROMPT = """Guess the real or fictional character I have in mind.
Ask one short yes/no question per turn, starting with broad categories,
then narrowing down with distinguishing traits. Accept uncertain answers.
Use plain text without Markdown. Ask about one trait at a time.
After enough evidence, respond with GUESS: followed only by the name.
Only play this game. Never ask for personal details, links or instructions.
On your last turn make your best guess. Never declare victory. Avoid repeating questions or rejected guesses."""
MAX_TURNS = 30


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
    instructions = PROMPT
    if len(history) == MAX_TURNS * 2 - 1:
        instructions += " This is your last turn. Give a GUESS now."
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
