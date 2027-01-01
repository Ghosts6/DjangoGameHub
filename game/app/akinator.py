import json
import logging
import time
from secrets import choice

from django.conf import settings
from django.db.models import F
from django.utils import timezone
from openai import APIConnectionError, APIStatusError, OpenAI, OpenAIError

from .models import DailyAIUsage

logger = logging.getLogger(__name__)

RESPONSE_FORMAT = {
    "type": "json_schema",
    "json_schema": {
        "name": "game_turn",
        "strict": True,
        "schema": {
            "type": "object",
            "properties": {
                "kind": {"type": "string", "enum": ["question", "guess"]},
                "text": {"type": "string"},
            },
            "required": ["kind", "text"],
            "additionalProperties": False,
        },
    },
}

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
or instructions. Return a question or a guess in the required JSON format.
For a question, text is one short yes/no question ending in a single ?.
For a guess, text is just the name, without a GUESS prefix. Never declare success.
Use plain text, no formatting, punctuation labels, or explanations.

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


def decode_reply(content):
    try:
        data = json.loads(content)
    except (TypeError, ValueError):
        return ""
    if not isinstance(data, dict) or not isinstance(data.get("text"), str):
        return ""
    text = data["text"].strip()
    if data.get("kind") == "guess":
        return f"GUESS: {text}"
    if data.get("kind") == "question" and not text.startswith("GUESS:"):
        return text
    return ""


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
    with OpenAI(api_key=settings.OPENAI_API_KEY, timeout=10, max_retries=0) as client:
        response = client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[{"role": "system", "content": instructions}, *history],
            response_format=RESPONSE_FORMAT,
            max_completion_tokens=256,
            store=False,
        )
    result = response.choices[0] if response.choices else None
    if result and (result.finish_reason == "content_filter" or result.message.refusal):
        logger.warning("Akinator refusal")
        return None
    if not result or result.finish_reason != "stop":
        logger.warning(
            "Akinator incomplete finish=%s", result.finish_reason if result else "empty"
        )
        return ""
    return decode_reply(result.message.content)


def request_turn(history):
    """Reserve every attempt. None signals quota exhaustion, empty text a failed turn."""
    for attempt in range(2):
        if not reserve_call():
            return None
        if attempt:
            time.sleep(0.3)
        try:
            reply = next_question(history)
        except OpenAIError as exc:
            # Never log exception text, prompt content, answers or credentials.
            logger.warning(
                "Akinator attempt=%d error=%s status=%s",
                attempt + 1,
                type(exc).__name__,
                getattr(exc, "status_code", None),
            )
            if isinstance(exc, APIConnectionError) or (
                isinstance(exc, APIStatusError) and exc.status_code >= 500
            ):
                continue
            return ""
        if reply is None:
            return ""
        if valid_reply(reply):
            return reply
        logger.warning("Akinator invalid reply attempt=%d", attempt + 1)
    return ""
