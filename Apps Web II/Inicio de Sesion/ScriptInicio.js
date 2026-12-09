const form = document.getElementById('loginForm');
const email = document.getElementById('email');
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
  const mail = email.value.trim();

  // Le cambiamos la validación para que acepte correos electrónicos (ya que así lo pide nuestro backend)
  if (!mail) {
    setError(email, 'Ingresa tu correo electrónico.');
    ok = false;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
    setError(email, 'Usa un formato de correo válido.');
    ok = false;
  } else {
    setError(email, '');
  }

  if (!password.value) {
    setError(password, 'Ingresa tu contraseña.');
    ok = false;
  } else {
    setError(password, '');
  }
  return ok;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!validate()) {
    form.classList.remove('shake');
    void form.offsetWidth; 
    form.classList.add('shake');
    (expediente.classList.contains('invalid') ? expediente : password).focus();
    return;
  }

  // Aquí empieza la conexión con el backend
  const btn = form.querySelector('.btn');
  btn.disabled = true;
  btn.textContent = 'Cargando...';

  try {
    const response = await fetch('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        correo: email.value.trim(),
        password: password.value
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Error al iniciar sesión');
    }

    // Guardamos el token y los datos del usuario en el navegador
    localStorage.setItem('token', data.token);
    localStorage.setItem('usuario', JSON.stringify(data.usuario));

    // Redirigimos según el rol
    if (data.usuario.rol === 'admin') {
      window.location.href = '../administrador/SesionAdmi.html';
    } else {
      // Redirigimos al cliente unificado
      window.location.href = '../cliente/cliente.html';
    }
  } catch (error) {
    // Si hay error se muestra un mensaje de error en el campo correspondiente
    if (error.message.includes('Credenciales') || error.message.includes('incorrect')) {
        setError(password, 'Contraseña incorrecta.');
    } else {
        setError(expediente, error.message);
    }
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Iniciar sesión <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  }
});

[expediente, password].forEach((input) =>
  input.addEventListener('input', () => setError(input, ''))
);