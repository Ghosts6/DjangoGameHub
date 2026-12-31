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
Never declare victory. Avoid repeating questions or rejected guesses."""
MAX_TURNS = 30


def reserve_call():
    # Conditional update enforces a shared daily ceiling across workers.
    day = timezone.localdate()
    DailyAIUsage.objects.get_or_create(day=day)
    return DailyAIUsage.objects.filter(
        day=day, calls__lt=settings.AI_DAILY_LIMIT
    ).update(calls=F("calls") + 1)


def next_question(history):
    try:
        with OpenAI(
            api_key=settings.OPENAI_API_KEY, timeout=12, max_retries=0
        ) as client:
            response = client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                messages=[{"role": "system", "content": PROMPT}, *history],
                max_completion_tokens=150,
            )
        if response.choices:
            return (response.choices[0].message.content or "").strip()[:300]
    except OpenAIError:
        # Provider exception text may include sensitive request details.
        pass
    return ""
