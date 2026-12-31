![baner](https://github.com/Ghosts6/Local-website/blob/main/img/Baner.png)
# 🌐DjangoGameHub :

This is the source code for a web platform hosting a collection of classic and AI-powered games. The site uses Django and SQLite with HTML, CSS and JavaScript. Players can enjoy classic arcade games like Snake, Flappy Bird, Tic-Tac-Toe, and Chrome's Dinosaur Game, compete on leaderboards, and challenge an AI in the new Akinator game.

## 🎮 Games Included:
*   **Snake Game:** Navigate the snake, eat food, and grow without hitting walls or yourself. Compete for high scores.
*   **Flappy Bird:** Test your reflexes by guiding a bird through a series of pipes.
*   **Tic-Tac-Toe:** A classic two-player game.
*   **Chrome's Dinosaur Game:** Jump over obstacles in an endless runner.
*   **Akinator (AI-Powered):** Think of a character, and the Akinator (powered by OpenAI) will try to guess it by asking a series of questions.

## ✨ Features:
*   **User Authentication:** Login/Register system for personalized experience.
*   **Guest Play:** Play games without needing to register.
*   **Leaderboards:** Track and compare high scores across different games.
*   **Modern UI/UX:** Engaging and responsive design for a smooth gaming experience.
*   **AI Integration:** Akinator game leverages OpenAI for intelligent guessing.

## 🚀 Technologies Used:

Backend: Python, Django, SQLite, OpenAI API
Frontend: HTML, CSS, JavaScript, Particles.js

![Django](https://img.shields.io/badge/django-%23092E20.svg?style=plastic&logo=django&logoColor=white) ![HTML5](https://img.shields.io/badge/html5-%23E34F26.svg?style=plastic&logo=html5&logoColor=white) ![JavaScript](https://img.shields.io/badge/javascript-%23323330.svg?style=plastic&logo=javascript&logoColor=%23F7DF1E) ![CSS3](https://img.shields.io/badge/css3-%231572B6.svg?style=plastic&logo=css3&logoColor=white) ![Python](https://img.shields.io/badge/python-3670A0?style=plastic&logo=python&logoColor=ffdd54) ![OpenAI](https://img.shields.io/badge/OpenAI-412991?style=plastic&logo=openai&logoColor=white)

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
    - Akinator is off by default. To opt in, set `OPENAI_API_KEY`, a Chat Completions model in `OPENAI_MODEL`, and a positive `AI_DAILY_LIMIT` for all players combined. Sign in to play. The limit counts requests, including failed attempts, and does not cap spending.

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

## 🎬 Demo:

[Demo.webm](https://github.com/user-attachments/assets/01c084d7-cb3e-46f3-a35e-2e648e665d18)

