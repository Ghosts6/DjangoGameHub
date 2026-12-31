# GameHub

Play six browser games with keyboard, mouse or touch controls. The project uses Django, SQLite or PostgreSQL, HTML, CSS and JavaScript.

## Games

- **Neon Breaker** — Move the paddle with the mouse, drag or use the arrow keys. Clear six rotating formations and chain hits for up to 5× points. Catch B to break through bricks, S for a shield, M for multiball, W for a wider paddle and L for automatic lasers.
- **Snake** — Collect fruit while avoiding the walls and your tail.
- **Dino Run** — Jump over cacti and low birds as the desert speeds up through day and night. High birds and balloons are scenery.
- **Flappy Bird** — Tap or press Space to fly through gates. Each gate earns one point. Occasional gold coins add two points. Speed rises with time and score, and the gates get steeper.
- **Tic-Tac-Toe** — Two local players take turns on the same device.
- **Akinator** — Sign in and answer questions about a character. The opening and selected game roster clues run locally. Other branches use the configured OpenAI model.

## Player features

Guests can play all games except Akinator. Sign in before a round to earn XP. Open the account menu for your profile, playtime, personal bests, global ranks and recent rounds. Profiles are private until you enable sharing. Ranked names remain visible. Scores recorded before activity tracking count toward personal bests but have no duration or recent activity timestamp.

- **Achievements** award XP once per badge. Every 250 XP adds a level. First Steps and Champion unlock new avatars.
- **Daily challenges** rotate at midnight UTC. Meet the target in one round for 75 XP once per day. Daily rankings show the best scores for that game. Weekly standings count challenge days completed since Monday UTC. Your profile links to your streak and the previous seven days.
- **Arcade settings** store independent sound and music levels, reduced motion and custom game keys in your browser. Music starts muted. Fullscreen is available in supporting browsers.

## ⚙️ Setup and Installation:

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/Ghosts6/DjangoGameHub.git
    cd DjangoGameHub
    ```
2.  **Create a virtual environment and activate it:**
    ```bash
    python -m venv venv
    source venv/bin/activate
    ```
3.  **Install dependencies**

    Use Python 3.12. The direct dependencies are listed in `requirements.in` and their resolved versions are pinned in `requirements.txt`.

    ```bash
    python -m pip install -r requirements.txt
    ```
4.  **Configure local settings**

    Copy `.env.example` to `.env` in the repository root for a new checkout. Keep any existing local settings.

    - Generate a fresh `SECRET_KEY` using the command in the template.
    - Set `ALLOWED_HOSTS` to the local address you open in your browser, without its port.
    - Set `DEBUG=True` for local development so Django serves the game assets.
    - Optional: set `DEVELOPER_URL` to your public HTTPS GitHub profile URL for the footer.
    - Akinator is off by default. To opt in, set `OPENAI_API_KEY`, a Chat Completions model in `OPENAI_MODEL`, and a positive `AI_DAILY_LIMIT` for all players combined. Sign in to play. The limit counts model requests, including failed attempts, and does not cap spending. A budget of 300 allows ten full 30-turn rounds. Short windows limit each account to 40 turns and six starts per minute and each network peer to 100 turns per minute per cache instance.

    Django creates a local SQLite database during migration by default. For PostgreSQL, create an empty local database and set `PGDATABASE` to its name. The driver reads the standard libpq connection variables. Verify the database selection before migrating.

5.  **Run database migrations:**
    ```bash
    python game/manage.py migrate
    ```
6.  **Create a superuser (optional):**
    ```bash
    python game/manage.py createsuperuser
    ```
7.  **Run the development server:**
    ```bash
    python game/manage.py runserver
    ```
    The application will be available at `http://127.0.0.1:8000/`.

## Earlier gameplay demo

[Demo.webm](https://github.com/user-attachments/assets/01c084d7-cb3e-46f3-a35e-2e648e665d18)

