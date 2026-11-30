/**
 * @OnlyCurrentDoc
 * ПЛЭЙС — приём заявок с сайта в Google Таблицу.
 *
 * Как поставить (2 минуты):
 * 1. Создайте Google Таблицу (любое название, например «Заявки ПЛЭЙС»).
 * 2. В таблице: Расширения → Apps Script. Удалите всё, что там есть, и вставьте этот файл целиком.
 * 3. Сверху выберите функцию setup и нажмите «Выполнить» (один раз; разрешите доступ к таблице).
 *    Появится лист «Заявки» с заголовками и выпадающим списком «Статус».
 * 4. Развернуть → Новое развёртывание → тип «Веб-приложение»:
 *      Выполнять как: «Я»; Доступ: «Все».  Нажмите «Развернуть» и скопируйте URL (он оканчивается на /exec).
 *
 * После правки кода: Развернуть → Управление развёртываниями → карандаш → «Новая версия».
 */

var SHEET_NAME = 'Заявки';
var STATUSES = ['Новая', 'Перезвонили', 'Записан', 'Отказ'];
var HEADERS = ['Дата', 'Имя', 'Телефон', 'Направление', 'Вопрос', 'Страница', 'Статус', 'Согласие'];
var MAX_PER_MINUTE = 60;   // общий предел заявок в минуту (Apps Script не видит IP отправителя)
var MIN_FILL_MS = 1500;    // быстрее — это бот, а не человек
var DEDUPE_SECONDS = 600;  // одинаковый телефон повторно в течение 10 минут не пишем

function setup() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) sh.appendRow(HEADERS);
  // дописываем недостающие заголовки (например, «Согласие» в старых таблицах)
  for (var i = 0; i < HEADERS.length; i++) {
    if (sh.getRange(1, i + 1).getValue() === '') sh.getRange(1, i + 1).setValue(HEADERS[i]);
  }
  sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#f4a6c6');
  sh.setFrozenRows(1);
  var widths = [140, 160, 150, 140, 320, 120, 130, 190];
  for (var w = 0; w < widths.length; w++) sh.setColumnWidth(w + 1, widths[w]);
  if (sh.getMaxRows() < 2000) sh.insertRowsAfter(sh.getMaxRows(), 2000 - sh.getMaxRows());
  var rule = SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build();
  sh.getRange(2, 7, sh.getMaxRows() - 1, 1).setDataValidation(rule);
}

function doGet() {
  return out_({ ok: true, service: 'placedance-leads' });
}

function doPost(e) {
  var p = (e && e.parameter) || {};

  // ловушка для ботов (website — прежнее имя поля, оставлено для старых копий страницы)
  if (p.website || p.hp_extra) return out_({ ok: true });
  // время заполнения формы: нет значения или слишком быстро — бот; делаем вид, что всё хорошо
  var t = Number(p.t);
  if (!(t >= MIN_FILL_MS)) return out_({ ok: true });

  var name = clean_(p.name, 80);
  var phone = clean_(p.phone, 30);
  var digits = phone.replace(/\D/g, '');
  if (name.length < 2 || digits.length < 9 || digits.length > 15) {
    return out_({ ok: false, error: 'invalid' });
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var cache = CacheService.getScriptCache();

    // повтор той же заявки (двойной клик, повторная отправка) — не дублируем
    var dupKey = 'p' + digits;
    if (cache.get(dupKey)) return out_({ ok: true });

    var key = 'n' + Math.floor(Date.now() / 60000);
    var n = Number(cache.get(key) || 0);
    if (n >= MAX_PER_MINUTE) return out_({ ok: false, error: 'busy' });
    cache.put(key, String(n + 1), 120);
    cache.put(dupKey, '1', DEDUPE_SECONDS);

    var ss = SpreadsheetApp.getActive();
    var sh = ss.getSheetByName(SHEET_NAME);
    if (!sh) { setup(); sh = ss.getSheetByName(SHEET_NAME); }

    var when = Utilities.formatDate(new Date(), 'Europe/Minsk', 'dd.MM.yyyy HH:mm');
    sh.appendRow([when, name, phone, clean_(p.direction, 40), clean_(p.message, 500), clean_(p.page, 60), 'Новая', clean_(p.consent, 60)]);
    return out_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

// убираем лишнее и защищаемся от «формул» в ячейках (=, +, -, @)
function clean_(v, max) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
