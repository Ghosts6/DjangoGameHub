from django.contrib.auth.forms import UserCreationForm


class UserForm(UserCreationForm):
    # Both forms are rendered on the same page.
    def __init__(self, *args, **kwargs):
        super().__init__(*args, auto_id="register_%s", **kwargs)
        self.fields["username"].help_text = ""
