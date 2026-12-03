(function () {
  // Generar mesas (4x5), estantes (10) y sillas con computadora (4)
  var monitor = '<svg viewBox="0 0 48 48" fill="none" stroke="#1F2147" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="8" width="36" height="25" rx="3"/><path d="M18 41h12M24 33v8"/></svg>';
  function fill(id, n, cls, html, label) {
    var box = document.getElementById(id);
    for (var i = 1; i <= n; i++) {
      var d = document.createElement('div');
      d.className = cls;
      d.tabIndex = 0;
      d.setAttribute('aria-label', label + ' ' + i);
      if (html) d.innerHTML = html;
      box.appendChild(d);
    }
  }
  fill('tables', 20, 'table', '', 'Mesa');
  fill('shelves', 10, 'shelf', '', 'Estante');
  fill('chairs', 4, 'chair', monitor, 'Silla para computadora');

  // Botón Reservar (Sala 1)
  var btn = document.getElementById('reservar');
  var card = document.getElementById('sala1');
  var chip = document.getElementById('chip1');
  btn.addEventListener('click', function () {
    var reserved = btn.classList.toggle('done');
    btn.textContent = reserved ? 'Reservado' : 'Reservar';
    btn.setAttribute('aria-pressed', reserved);
    card.className = 'card ' + (reserved ? 'booked' : 'free');
    chip.className = 'chip ' + (reserved ? 'booked' : 'free');
    chip.lastElementChild.textContent = reserved ? 'Reservada' : 'Libre';
  });

  // Pestañas
  var tabs = document.querySelectorAll('.tab');
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      tabs.forEach(function (o) {
        var on = o === t;
        o.classList.toggle('active', on);
        o.setAttribute('aria-selected', on);
      });
    });
  });

  // Menú de usuario
  var ub = document.getElementById('userBtn');
  var um = document.getElementById('userMenu');
  ub.addEventListener('click', function (e) {
    e.stopPropagation();
    var open = um.classList.toggle('open');
    ub.setAttribute('aria-expanded', open);
  });
  document.addEventListener('click', function () {
    um.classList.remove('open');
    ub.setAttribute('aria-expanded', 'false');
  });
})();