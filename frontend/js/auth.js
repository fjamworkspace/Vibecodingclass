// auth.js — login / register logic

// Redirect if already logged in
if (getToken()) window.location.href = '/dashboard.html';

function switchTab(tab) {
  document.querySelectorAll('.auth-tab').forEach((el, i) => {
    el.classList.toggle('active', (i === 0 && tab === 'login') || (i === 1 && tab === 'register'));
  });
  document.getElementById('loginForm').classList.toggle('active', tab === 'login');
  document.getElementById('registerForm').classList.toggle('active', tab === 'register');
}

function showError(form, message) {
  const errorEl = document.getElementById(`${form}Error`);
  const msgEl   = document.getElementById(`${form}ErrorMsg`);
  msgEl.textContent = message;
  errorEl.classList.add('show');
}

function hideError(form) {
  document.getElementById(`${form}Error`).classList.remove('show');
}

async function handleLogin() {
  hideError('login');
  const email    = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;

  if (!email || !password) {
    return showError('login', 'لطفاً ایمیل و رمز عبور را وارد کنید.');
  }

  const btn = document.getElementById('loginBtn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> در حال ورود...';

  const result = await api.login({ email, password });

  btn.disabled = false;
  btn.innerHTML = '<i class="fas fa-sign-in-alt"></i> ورود به حساب';

  if (!result || !result.success) {
    return showError('login', result?.message || 'خطا در ورود به سیستم');
  }

  setToken(result.data.token);
  setUser(result.data.user);
  window.location.href = '/dashboard.html';
}

async function handleRegister() {
  hideError('register');
  const name     = document.getElementById('registerName').value.trim();
  const email    = document.getElementById('registerEmail').value.trim();
  const password = document.getElementById('registerPassword').value;

  if (!email || !password) {
    return showError('register', 'لطفاً ایمیل و رمز عبور را وارد کنید.');
  }
  if (password.length < 8) {
    return showError('register', 'رمز عبور باید حداقل ۸ کاراکتر باشد.');
  }

  const btn = document.getElementById('registerBtn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> در حال ثبت‌نام...';

  const result = await api.register({ email, password, name: name || undefined });

  btn.disabled = false;
  btn.innerHTML = '<i class="fas fa-user-plus"></i> ساخت حساب کاربری';

  if (!result || !result.success) {
    return showError('register', result?.message || 'خطا در ثبت‌نام');
  }

  setToken(result.data.token);
  setUser(result.data.user);
  window.location.href = '/dashboard.html';
}

// Allow Enter key to submit
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  if (document.getElementById('loginForm').classList.contains('active')) {
    handleLogin();
  } else {
    handleRegister();
  }
});
