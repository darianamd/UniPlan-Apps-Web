const form = document.getElementById('loginForm');
const expediente = document.getElementById('expediente');
const password = document.getElementById('password');
const toggle = document.getElementById('togglePassword');

toggle.addEventListener('click', () => {
  const show = password.type === 'password';
  password.type = show ? 'text' : 'password';
  toggle.setAttribute('aria-pressed', String(show));
  toggle.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
});

function setError(input, message) {
  const msg = document.getElementById(input.id + 'Error');
  input.classList.toggle('invalid', Boolean(message));
  msg.textContent = message || '';
}

function validate() {
  let ok = true;
  const exp = expediente.value.trim();

  if (!exp) {
    setError(expediente, 'Ingresa tu número de expediente.');
    ok = false;
  } else if (!/^\d{6,12}$/.test(exp)) {
    setError(expediente, 'Usa solo números (entre 6 y 12 dígitos).');
    ok = false;
  } else {
    setError(expediente, '');
  }

  if (!password.value) {
    setError(password, 'Ingresa tu contraseña.');
    ok = false;
  } else {
    setError(password, '');
  }
  return ok;
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!validate()) {
    form.classList.remove('shake');
    void form.offsetWidth; 
    form.classList.add('shake');
    (expediente.classList.contains('invalid') ? expediente : password).focus();
    return;
  }

  alert('Datos válidos. Conectar con tu backend para iniciar sesión.');
});

[expediente, password].forEach((input) =>
  input.addEventListener('input', () => setError(input, ''))
);