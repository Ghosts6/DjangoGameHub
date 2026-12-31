const showRegister = document.getElementById('show-register');
const showLogin = document.getElementById('show-login');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const authContainer = document.getElementById('auth-container');
const showLoginRegister = document.getElementById('show-login-register');
const gameSelectionContainer = document.getElementById('game-selection-container');

if (showRegister) {
    showRegister.addEventListener('click', (e) => {
        e.preventDefault();
        loginForm.style.display = 'none';
        registerForm.style.display = 'block';
    });
}

if (showLogin) {
    showLogin.addEventListener('click', (e) => {
        e.preventDefault();
        loginForm.style.display = 'block';
        registerForm.style.display = 'none';
    });
}

if (showLoginRegister) {
    showLoginRegister.addEventListener('click', (e) => {
        e.preventDefault();
        if (authContainer.style.display === 'none') {
            authContainer.style.display = 'block';
            gameSelectionContainer.style.display = 'none';
        } else {
            authContainer.style.display = 'none';
            gameSelectionContainer.style.display = 'block';
        }
    });
}

// Client-side validation for login and registration forms

function showErrorMessage(elementId, message) {
    const errorElement = document.getElementById(elementId);
    if (errorElement) {
        errorElement.textContent = message;
        errorElement.style.display = 'block';
    }
}

function clearErrorMessage(elementId) {
    const errorElement = document.getElementById(elementId);
    if (errorElement) {
        errorElement.textContent = '';
        errorElement.style.display = 'none';
    }
}

function validateLoginForm() {
    const usernameInput = loginForm.querySelector('#id_username');
    const passwordInput = loginForm.querySelector('#id_password');
    let isValid = true;

    clearErrorMessage('login-username-error');
    clearErrorMessage('login-password-error');

    if (usernameInput.value.trim() === '') {
        showErrorMessage('login-username-error', 'Username is required.');
        isValid = false;
    }

    if (passwordInput.value.trim() === '') {
        showErrorMessage('login-password-error', 'Password is required.');
        isValid = false;
    }

    return isValid;
}

function validateRegisterForm() {
    const usernameInput = registerForm.querySelector('[name=username]');
    const passwordInput = registerForm.querySelector('[name=password1]');
    const confirmPasswordInput = registerForm.querySelector('[name=password2]');
    let isValid = true;

    clearErrorMessage('register-username-error');
    clearErrorMessage('register-password-error');
    clearErrorMessage('register-confirm-password-error');

    if (usernameInput.value.trim() === '') {
        showErrorMessage('register-username-error', 'Username is required.');
        isValid = false;
    }

    if (passwordInput.value.trim() === '') {
        showErrorMessage('register-password-error', 'Password is required.');
        isValid = false;
    } else if (passwordInput.value.length < 8) {
        showErrorMessage('register-password-error', 'Password must be at least 8 characters long.');
        isValid = false;
    }

    if (confirmPasswordInput.value.trim() === '') {
        showErrorMessage('register-confirm-password-error', 'Confirm password is required.');
        isValid = false;
    } else if (passwordInput.value !== confirmPasswordInput.value) {
        showErrorMessage('register-confirm-password-error', 'Passwords do not match.');
        isValid = false;
    }

    return isValid;
}

if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
        if (!validateLoginForm()) {
            e.preventDefault();
        }
    });
}

if (registerForm) {
    registerForm.addEventListener('submit', (e) => {
        if (!validateRegisterForm()) {
            e.preventDefault();
        }
    });
}



