const auth = document.querySelector('#auth');
function accountView() {
    if (!auth) return;
    const register = location.hash === '#register';
    if (!register && location.hash !== '#login') return auth.close();
    document.querySelector('#login-form').hidden = register;
    document.querySelector('#register-form').hidden = !register;
    if (!auth.open) auth.showModal();
    auth.querySelector('section:not([hidden]) input[name=username]').focus();
}
window.addEventListener('hashchange', accountView);
auth?.addEventListener('close', () => history.replaceState(null, '', location.pathname));
accountView();
document.querySelectorAll('[data-open]').forEach(button => {
    button.addEventListener('click', event => {
        event.preventDefault();
        if (button.dataset.open === 'auth') location.hash = 'login';
        else document.getElementById(button.dataset.open).showModal();
    });
});
document.querySelectorAll('.close').forEach(button => {
    button.onclick = () => button.closest('dialog').close();
});
const search = document.querySelector('input[type=search]');
search.addEventListener('keydown', event => {
    if (event.key === 'Enter') event.preventDefault();
});
search.addEventListener('input', () => {
    const normalize = text => text.toLowerCase().replace(/[\s-]/g, '');
    document.querySelectorAll('.card').forEach(card => {
        card.hidden = !normalize(card.textContent).includes(normalize(search.value));
    });
    document.querySelector('#empty').hidden = !!document.querySelector('.card:not([hidden])');
});
