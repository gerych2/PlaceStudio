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
  var keepSolid = header.classList.contains('is-solid'); // страницы документов: шапка всегда плотная
  function onScroll() {
    header.classList.toggle('is-solid', window.scrollY > 40 || keepSolid);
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
    root.classList.toggle('no-scroll', open);
    nav.classList.toggle('open', open);
    header.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.textContent = open ? 'Закрыть' : 'Меню';
  }
  // на широком экране меню не нужно — закрываем, чтобы не осталась заблокированной прокрутка
  var wide = window.matchMedia('(min-width: 861px)');
  if (wide.addEventListener) wide.addEventListener('change', function (e) { if (e.matches) setMenu(false); });
  burger.addEventListener('click', function () {
    setMenu(burger.getAttribute('aria-expanded') !== 'true');
  });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  d.addEventListener('click', function (e) {
    if (nav.classList.contains('open') && !nav.contains(e.target) && !burger.contains(e.target)) setMenu(false);
  });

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
          el.textContent = (el.getAttribute('data-prefix') || '') + Math.round(to * (1 - Math.pow(1 - p, 4))) + (el.getAttribute('data-suffix') || '');
          if (p < 1) requestAnimationFrame(tick);
        })(t0);
      });
    }, { threshold: 0.6 });
    d.querySelectorAll('[data-count]').forEach(function (el) { co.observe(el); });
  }

  // Клик по направлению или тренеру подставляет направление в форму записи
  var dirSelect = d.getElementById('direction');
  function pickDirection(v) {
    if (!dirSelect || !v) return;
    for (var i = 0; i < dirSelect.options.length; i++) {
      if (dirSelect.options[i].text === v) { dirSelect.selectedIndex = i; break; }
    }
  }
  d.querySelectorAll('a[data-dir]').forEach(function (a) {
    a.addEventListener('click', function () { pickDirection(a.getAttribute('data-dir')); });
  });

  // Переход со страницы направления: ?dir=… сразу выбирает направление в форме
  try { pickDirection(new URLSearchParams(window.location.search).get('dir')); } catch (e) {}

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
    tDlg.addEventListener('click', function (e) {
      var cl = e.target.closest('[data-close]');
      if (cl) { pickDirection(cl.getAttribute('data-dir')); tDlg.close(); }
    });
    d.querySelectorAll('.mate__btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var art = btn.closest('.mate');
        var info = art.querySelector('.mate__info');
        var pic = art.querySelector('.mate__pic');
        var phHtml = pic
          ? pic.outerHTML
              .replace('loading="lazy"', 'loading="eager"')
              .replace('(max-width: 1100px) 46vw, 315px', '(max-width: 700px) 95vw, 280px')
          : '';
        var dirAttr = info.getAttribute('data-dir') || '';
        var ctaLabel = dirAttr ? 'Записаться к тренеру' : 'Записаться на пробное';
        tBody.innerHTML = '<div class="td"><div class="td__ph" aria-hidden="true">' + phHtml + '</div>' +
          '<div class="td__txt">' + info.innerHTML +
          '<a href="#trial" class="btn" data-close data-dir="' + dirAttr + '">' + ctaLabel + ' <b aria-hidden="true">→</b></a></div></div>';
        tDlg.setAttribute('aria-label', info.querySelector('h3').textContent);
        lock(true);
        tDlg.showModal();
      });
    });
  }
  if (wireDialog(vDlg)) {
    var player = d.getElementById('vdPlayer');
    vDlg.addEventListener('close', function () { player.pause(); player.removeAttribute('src'); player.removeAttribute('poster'); player.load(); });
    d.querySelectorAll('.vid__btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var poster = btn.getAttribute('data-poster');
        if (poster) player.poster = poster; else player.removeAttribute('poster');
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
    var digits = phone.value.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 15) { setErr(phone, 'err-phone', 'Введите телефон полностью, например +375 29 000-00-00.'); first = first || phone; }
    if (!agree.checked) { setErr(agree, 'err-agree', 'Нужно согласие на обработку данных.'); first = first || agree; }
    if (first) { first.focus(); return; }
    var hp = d.getElementById('hp_extra');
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
    function fail(msg) {
      btn.disabled = false;
      btn.innerHTML = btnHtml;
      errBox.textContent = msg || 'Не удалось отправить заявку. Попробуйте ещё раз или позвоните нам.';
    }

    if (!LEADS_URL) { done(); return; } // приёмник ещё не подключён

    var dir = d.getElementById('direction');
    var msg = d.getElementById('message');
    var body = new URLSearchParams();
    body.set('name', name.value.trim());
    body.set('phone', phone.value.trim());
    body.set('direction', dir ? dir.value : '');
    body.set('message', msg ? msg.value.trim() : '');
    body.set('page', /\/contact\/?$/.test(window.location.pathname) ? 'контакты' : 'главная');
    body.set('hp_extra', hp ? hp.value : '');
    body.set('consent', 'политика от 30.11.2026');
    body.set('t', String(Date.now() - pageLoadedAt));

    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); else fail(); }, 12000);
    fetch(LEADS_URL, { method: 'POST', body: body, signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (res) {
        clearTimeout(timer);
        if (res && res.ok) done();
        else fail(res && res.error === 'busy' ? 'Сейчас много заявок. Попробуйте через минуту или позвоните нам.' : '');
      })
      .catch(function () { clearTimeout(timer); fail(); });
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
