(function () {
  'use strict';
  var d = document, root = d.documentElement;
  root.classList.add('js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Стартовая анимация заголовка
  requestAnimationFrame(function () { setTimeout(function () { root.classList.add('is-loaded'); }, 120); });

  // Год в подвале
  var y = d.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();

  // Видео: не играем при экономии трафика и при «уменьшить движение»
  var v = d.getElementById('heroVideo');
  var conn = navigator.connection || {};
  if (v && (conn.saveData || reduce)) {
    v.removeAttribute('autoplay'); v.pause(); v.preload = 'none';
  }

  // Шапка становится плотной после первого экрана
  var header = d.getElementById('header');
  var ticking = false;
  function onScroll() {
    header.classList.toggle('is-solid', window.scrollY > 40);
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  // Мобильное меню
  var burger = d.getElementById('burger');
  var nav = d.getElementById('nav');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    header.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  }
  burger.addEventListener('click', function () {
    setMenu(burger.getAttribute('aria-expanded') !== 'true');
  });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });

  // Появление при прокрутке (каскадом)
  var items = [].slice.call(d.querySelectorAll('.reveal'));
  items.forEach(function (el, i) { el.style.setProperty('--d', (i % 4) * 80 + 'ms'); });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  // Счётчики
  if (!reduce && 'IntersectionObserver' in window) {
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        co.unobserve(en.target);
        var el = en.target, to = +el.dataset.count, t0 = performance.now(), dur = 1400;
        (function tick(t) {
          var p = Math.min((t - t0) / dur, 1);
          el.textContent = Math.round(to * (1 - Math.pow(1 - p, 4)));
          if (p < 1) requestAnimationFrame(tick);
        })(t0);
      });
    }, { threshold: 0.6 });
    d.querySelectorAll('[data-count]').forEach(function (el) { co.observe(el); });
  }

  // Вкладки расписания (стрелки на клавиатуре)
  var tabs = [].slice.call(d.querySelectorAll('#tabs [role="tab"]'));
  function activate(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      d.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { activate(t); });
    t.addEventListener('keydown', function (e) {
      var n = null;
      if (e.key === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
      if (e.key === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
      if (n) { e.preventDefault(); activate(n, true); }
    });
  });

  // Форма записи (проверка; отправку на сервер подключить позже)
  var form = d.getElementById('form');
  if (!form) return;
  var name = d.getElementById('name');
  var phone = d.getElementById('phone');
  var agree = d.getElementById('agree');
  function setErr(input, id, msg) {
    d.getElementById(id).textContent = msg;
    if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var first = null;
    setErr(name, 'err-name', ''); setErr(phone, 'err-phone', ''); setErr(agree, 'err-agree', '');
    if (name.value.trim().length < 2) { setErr(name, 'err-name', 'Укажите имя — минимум 2 буквы.'); first = first || name; }
    if (phone.value.replace(/\D/g, '').length < 9) { setErr(phone, 'err-phone', 'Введите телефон полностью, например +375 29 000-00-00.'); first = first || phone; }
    if (!agree.checked) { setErr(agree, 'err-agree', 'Нужно согласие на обработку данных.'); first = first || agree; }
    if (first) { first.focus(); return; }
    var hp = d.getElementById('website');
    if (hp && hp.value) return; // бот заполнил поле-ловушку
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    // TODO: отправить данные (Telegram-бот / email / CRM) и переходить только после успешного ответа
    try { sessionStorage.setItem('pd_name', name.value.trim().slice(0, 40)); } catch (err) {}
    window.location.href = form.getAttribute('data-thanks') || 'spasibo/';
  });
})();

// Страница «Спасибо»: обращение по имени
(function () {
  var el = document.getElementById('thanksName');
  if (!el) return;
  try {
    var n = sessionStorage.getItem('pd_name');
    if (n) el.textContent = n + ', до встречи в зале';
  } catch (err) {}
})();
