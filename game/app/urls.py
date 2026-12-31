from django.urls import path

from . import profiles, views

urlpatterns = [
    path("daily/", views.daily, name="daily"),
    path("profile/", profiles.mine, name="profile"),
    path("players/<int:pk>/", profiles.public, name="player"),
    path("", views.home, name="home"),
    path("register/", views.register, name="register"),
    path("login/", views.user_login, name="login"),
    path("logout/", views.user_logout, name="logout"),
    path("neon/", views.play, {"game": "neon"}, name="neon"),
    path("snake/", views.play, {"game": "snake"}, name="Snake_Game"),
    path("tic_tac_toe/", views.play, {"game": "tic_tac"}, name="Tic_Tac_Toe"),
    path("flappy_bird/", views.play, {"game": "flappy_bird"}, name="Flappy_Bird"),
    path("dinosaur/", views.play, {"game": "dinosaur"}, name="Dinosaur_Game"),
    path("akinator/", views.akinator, name="akinator"),
    path("save_score/", views.save_score, name="save_score"),
    path("top_scores/", views.top_scores, name="top_scores"),
]
