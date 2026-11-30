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
var MAX_PER_MINUTE = 20;   // защита от потока спама
var MIN_FILL_MS = 1500;    // быстрее — это бот, а не человек

function setup() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(['Дата', 'Имя', 'Телефон', 'Направление', 'Вопрос', 'Страница', 'Статус']);
    sh.getRange(1, 1, 1, 7).setFontWeight('bold').setBackground('#f4a6c6');
    sh.setFrozenRows(1);
    sh.setColumnWidths(1, 1, 140); sh.setColumnWidths(2, 1, 160); sh.setColumnWidths(3, 1, 150);
    sh.setColumnWidths(4, 1, 140); sh.setColumnWidths(5, 1, 320); sh.setColumnWidths(6, 1, 140);
    sh.setColumnWidths(7, 1, 130);
  }
  var rule = SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build();
  sh.getRange(2, 7, sh.getMaxRows() - 1, 1).setDataValidation(rule);
}

function doGet() {
  return out_({ ok: true, service: 'placedance-leads' });
}

function doPost(e) {
  var p = (e && e.parameter) || {};

  // ловушка для ботов и слишком быстрая отправка: делаем вид, что всё хорошо
  if (p.website) return out_({ ok: true });
  if (Number(p.t) && Number(p.t) < MIN_FILL_MS) return out_({ ok: true });

  var name = clean_(p.name, 80);
  var phone = clean_(p.phone, 30);
  if (name.length < 2 || phone.replace(/\D/g, '').length < 9) {
    return out_({ ok: false, error: 'invalid' });
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var cache = CacheService.getScriptCache();
    var key = 'n' + Math.floor(Date.now() / 60000);
    var n = Number(cache.get(key) || 0);
    if (n >= MAX_PER_MINUTE) return out_({ ok: false, error: 'busy' });
    cache.put(key, String(n + 1), 120);

    var ss = SpreadsheetApp.getActive();
    var sh = ss.getSheetByName(SHEET_NAME);
    if (!sh) { setup(); sh = ss.getSheetByName(SHEET_NAME); }

    var when = Utilities.formatDate(new Date(), 'Europe/Minsk', 'dd.MM.yyyy HH:mm');
    sh.appendRow([when, name, phone, clean_(p.direction, 40), clean_(p.message, 500), clean_(p.page, 60), 'Новая']);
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
