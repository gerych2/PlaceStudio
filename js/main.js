(function () {
  'use strict';
  // Адрес приёмника заявок (Google Apps Script, оканчивается на /exec). Пока пусто — форма только показывает «Спасибо».
  var LEADS_URL = 'https://script.google.com/macros/s/AKfycbzZzXVDxl0RKK5ICNPQlGvDpqTik-uOxtf3OHymHfAz_xXAsagi7hBBF9gobH7iyxfn/exec';
  var pageLoadedAt = Date.now();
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

  // Окна: информация о тренере и видео
  var tDlg = d.getElementById('trainerDialog');
  var vDlg = d.getElementById('videoDialog');
  function lock(on) { root.classList.toggle('no-scroll', on); }
  function wireDialog(dlg) {
    if (!dlg || typeof dlg.showModal !== 'function') return false;
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.querySelector('.modal__close').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('close', function () { lock(false); });
    return true;
  }
  if (wireDialog(tDlg)) {
    var tBody = d.getElementById('tdBody');
    tDlg.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) tDlg.close(); });
    d.querySelectorAll('.mate__btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var art = btn.closest('.mate');
        var info = art.querySelector('.mate__info');
        var letter = art.querySelector('.mate__letter').textContent;
        tBody.innerHTML = '<div class="td"><div class="td__ph" aria-hidden="true"><span>' + letter + '</span></div>' +
          '<div class="td__txt">' + info.innerHTML +
          '<a href="#trial" class="btn" data-close>Записаться к тренеру <b aria-hidden="true">→</b></a></div></div>';
        tDlg.setAttribute('aria-label', info.querySelector('h3').textContent);
        lock(true);
        tDlg.showModal();
      });
    });
  }
  if (wireDialog(vDlg)) {
    var player = d.getElementById('vdPlayer');
    vDlg.addEventListener('close', function () { player.pause(); player.removeAttribute('src'); player.load(); });
    d.querySelectorAll('.vid__btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        player.src = btn.getAttribute('data-src');
        vDlg.setAttribute('aria-label', btn.getAttribute('data-title') || 'Видео');
        lock(true);
        vDlg.showModal();
        var p = player.play();
        if (p && p.catch) p.catch(function () {});
      });
    });
  }

  // Форма записи: проверка и отправка в Google Таблицу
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
    var btnHtml = btn.innerHTML;
    var errBox = form.querySelector('.err--form');
    if (!errBox) {
      errBox = d.createElement('p');
      errBox.className = 'err err--form';
      errBox.setAttribute('role', 'alert');
      btn.parentNode.insertBefore(errBox, btn.nextSibling);
    }
    errBox.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Отправляем…';

    function done() {
      try { sessionStorage.setItem('pd_name', name.value.trim().slice(0, 40)); } catch (err) {}
      window.location.href = form.getAttribute('data-thanks') || 'spasibo/';
    }
    function fail() {
      btn.disabled = false;
      btn.innerHTML = btnHtml;
      errBox.textContent = 'Не удалось отправить заявку. Попробуйте ещё раз или позвоните нам.';
    }

    if (!LEADS_URL) { done(); return; } // приёмник ещё не подключён

    var dir = d.getElementById('direction');
    var msg = d.getElementById('message');
    var body = new URLSearchParams();
    body.set('name', name.value.trim());
    body.set('phone', phone.value.trim());
    body.set('direction', dir ? dir.value : '');
    body.set('message', msg ? msg.value.trim() : '');
    body.set('page', window.location.pathname.replace(/\/+$/, '').split('/').pop() || 'главная');
    body.set('website', hp ? hp.value : '');
    body.set('t', String(Date.now() - pageLoadedAt));

    fetch(LEADS_URL, { method: 'POST', body: body })
      .then(function (r) { return r.json(); })
      .then(function (res) { if (res && res.ok) done(); else fail(); })
      .catch(fail);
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
