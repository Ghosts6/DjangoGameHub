# GameHub

Play six browser games with a keyboard, mouse or touchscreen. Jump into five games as a guest, or sign in to play Akinator, earn XP and track your best runs.

**[Full demo · 4:36](Doc/Demo/GameHub.mp4)** · [One-minute highlights](Doc/Demo/Highlights.mp4) · [Run locally](#run-locally)

[![GameHub arcade showing the featured Snake game. Open the full demo.](Doc/Demo/Arcade.webp)](Doc/Demo/GameHub.mp4)

The walkthrough starts with account creation and gameplay across all six games. At **2:16**, the Legacy title card introduces the original silent recording. If GitHub doesn't show a player, choose **Download raw file** to watch the MP4.

## Games

- **Neon Breaker** — Move the paddle with the mouse, drag or use the arrow keys. Clear six rotating formations and chain hits for up to 5× points. Catch B to break through bricks, S for a shield, M for multiball, W for a wider paddle and L for automatic lasers.
- **Snake** — Collect fruit while avoiding the walls and your tail.
- **Dino Run** — Jump over cacti and low birds as the desert speeds up through day and night. High birds and balloons are scenery.
- **Flappy Bird** — Tap or press Space to fly through gates. Each gate earns one point. Occasional gold coins add two points. Speed rises with time and score, and the gates get steeper.
- **Tic-Tac-Toe** — Two local players take turns on the same device.
- **Akinator** — Sign in and answer questions about a character. The opening and selected game roster clues run locally. Other branches use the configured OpenAI model.

## Player features

Open **My profile** from the account menu to see your playtime, personal bests, global ranks and recent rounds. Profiles are private until you enable sharing. Leaderboards always show ranked names.

- **Achievements** award XP once per badge. Every 250 XP adds a level. First Steps and Champion unlock new avatars.
- **Daily challenges** rotate at midnight UTC. Meet the target in one round for 75 XP once per day. Daily rankings show the best scores for that game. Weekly standings count challenge days completed since Monday UTC. Your profile links to your streak and the previous seven days.
- **Arcade settings** store independent sound and music levels, reduced motion and custom game keys in your browser. Music starts muted. Fullscreen is available in supporting browsers.

## Built with

| Component | Tools |
| --- | --- |
| Game controls and rendering | JavaScript, HTML Canvas, SVG and CSS |
| Accounts, sessions and scoring | Python and Django 5.2 |
| Data storage | SQLite by default, or PostgreSQL with Psycopg |
| Character guessing | Local questions and the optional OpenAI Python SDK |

## Run locally

Use Python 3.12. The commands below assume a fresh checkout and a POSIX shell.

```bash
git clone https://github.com/Ghosts6/DjangoGameHub.git
cd DjangoGameHub
python3.12 -m venv venv
source venv/bin/activate
python -m pip install -r requirements.txt
cp -n .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

Paste the generated value into `SECRET_KEY` in the root `.env` file. Set `ALLOWED_HOSTS` to the local host you'll open in the browser, without the port. Keep `DEBUG=True` and `REQUIRE_HTTPS=False` for local HTTP development.

Django uses SQLite unless `PGDATABASE` is set. To use PostgreSQL, create an empty local database and set `PGDATABASE` to its name. Psycopg reads the standard libpq connection variables. Check the selected database before running migrations.

```bash
cd game
python manage.py migrate
python manage.py runserver
```

Open the local URL printed by Django. To run the tests, stop the development server and run `python manage.py test` from the same directory.

### Optional settings

- **Akinator** requires `OPENAI_API_KEY`, a compatible Chat Completions model in `OPENAI_MODEL` and a positive `AI_DAILY_LIMIT`. Sign in to play. The daily limit counts model requests across all players, including failed attempts. Local questions use no API quota. A request limit does not cap spending.
- **Footer** accepts a public HTTPS GitHub profile URL in `DEVELOPER_URL`.
- **Django admin** is available locally after you run `python manage.py createsuperuser` from the `game` directory.
