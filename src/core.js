/* RE:ESG 마음루틴 v3.0.1-beta */
(() => {
  'use strict';

  const VERSION = '3.0.1-beta';
  const SITE = 'https://meeyann.github.io/tracker/';
  const INQUIRY = 'https://tally.so/r/rjV205';
  const DAYS = [0, 7, 30];
  const DAY_LABELS = { 0: '시작 카드', 7: '7일 돌아보기', 30: '30일 돌아보기' };
  const CARD_TYPES = { 0: 'start', 7: 'day7', 30: 'day30' };
  const SELF_REPORT = '기간 경과 검증 불가 · 참여자 자기보고';
  const URL_LIMIT = 24000;
  const NEW_URL_LIMIT = 2048;
  const TEXT_LIMIT = 2500000;

  function object(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function str(value, max, min = 0) {
    return typeof value === 'string' && value.length <= max && value.trim().length >= min;
  }

  function only(value, keys) {
    return object(value) && Object.keys(value).every(key => keys.includes(key));
  }

  function invariant(condition, message, code = 'invalid') {
    if (condition) return;
    const error = new Error(message);
    error.code = code;
    throw error;
  }

  function parseJSON(raw, maxChars, maxDepth, maxNodes) {
    invariant(typeof raw === 'string' && raw.length <= maxChars, '데이터 크기가 허용 범위를 넘습니다.');
    let value;
    try {
      value = JSON.parse(raw);
    } catch {
      throw new Error('JSON 형식을 읽을 수 없습니다.');
    }
    const pending = [[value, 0]];
    let visited = 0;
    while (pending.length) {
      const [item, depth] = pending.pop();
      invariant(depth <= maxDepth && ++visited <= maxNodes, '중첩되거나 긴 데이터 구조입니다.');
      if (item === null || typeof item !== 'object') continue;
      for (const key of Object.keys(item)) {
        invariant(!['__proto__', 'constructor', 'prototype'].includes(key), '허용되지 않는 데이터 필드입니다.');
        pending.push([item[key], depth + 1]);
      }
    }
    return value;
  }

  function uuid() {
    if (typeof globalThis.crypto?.randomUUID === 'function') return crypto.randomUUID();
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  }

  function civilDate(year, month, day) {
    const value = new Date(0);
    value.setUTCFullYear(year, month - 1, day);
    return value;
  }

  function localDate(now = new Date()) {
    return [
      String(now.getFullYear()).padStart(4, '0'),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-');
  }

  function validDate(value) {
    if (typeof value !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const date = civilDate(year, month, day);
    return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day;
  }

  function validInstant(value) {
    return typeof value === 'string' &&
      /^(?!0000)\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value) &&
      validDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
  }

  function addDays(value, days) {
    invariant(validDate(value) && Number.isSafeInteger(days), '달력 날짜를 확인해 주세요.');
    const [year, month, day] = value.split('-').map(Number);
    return civilDate(year, month, day + days).toISOString().slice(0, 10);
  }

  function weekday(value) {
    const [year, month, day] = value.split('-').map(Number);
    return civilDate(year, month, day).getUTCDay();
  }

  function koDate(value) {
    if (!validDate(value)) return '—';
    const [year, month, day] = value.split('-').map(Number);
    return year + '년 ' + month + '월 ' + day + '일';
  }

  function timeZoneFor(timeZone) {
    try {
      const formatter = new Intl.DateTimeFormat('en', { timeZone });
      return formatter.resolvedOptions().timeZone;
    } catch {
      return 'UTC';
    }
  }

  function dateAt(value, timeZone) {
    invariant(validInstant(value), '작성 시각을 확인해 주세요.');
    const parts = new Intl.DateTimeFormat('en', {
      timeZone: timeZoneFor(timeZone), year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date(value));
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return values.year + '-' + values.month + '-' + values.day;
  }

  function when(value, timeZone) {
    if (!validInstant(value)) return '';
    return new Intl.DateTimeFormat('ko-KR', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: timeZoneFor(timeZone),
    }).format(new Date(value));
  }

  function safeCode(value) {
    return typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{1,23}$/i.test(value) &&
      !/\d{9,}/.test(value) && !/^\d{2,4}[-_]\d{3,4}[-_]\d{4}$/.test(value);
  }

  function encodeToken(payload) {
    let binary = '';
    for (const byte of new TextEncoder().encode(JSON.stringify(payload))) binary += String.fromCharCode(byte);
    return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  }

  function decodeToken(token) {
    invariant(/^[a-zA-Z0-9_-]+$/.test(token) && token.length % 4 !== 1, '공유 링크 인코딩이 올바르지 않습니다.');
    let raw;
    try {
      const b64 = token.replaceAll('-', '+').replaceAll('_', '/');
      const data = atob(b64 + '='.repeat((4 - b64.length % 4) % 4));
      raw = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(data, char => char.charCodeAt(0)));
    } catch {
      throw new Error('공유 링크 인코딩이 올바르지 않습니다.');
    }
    return parseJSON(raw, URL_LIMIT, 6, 150);
  }

  function validateLegacyShare(data) {
    invariant(only(data, ['v', 'day', 'startDate', 'mood', 'color', 'nature', 'action',
      'day7', 'day30', 'quote', 'card', 'series']), '이전 공유 카드의 필드를 확인해 주세요.');
    const optional = (value, check) => value == null || check(value);
    invariant(optional(data.startDate, validInstant) &&
      optional(data.nature, value => str(value, 12000)) && optional(data.action, value => str(value, 12000)) &&
      optional(data.quote, value => str(value, 1200)), '이전 공유 카드의 날짜 또는 문장이 올바르지 않습니다.');
    invariant(optional(data.mood, value => only(value, ['label', 'emoji']) &&
      optional(value.label, text => str(text, 60)) && optional(value.emoji, text => str(text, 30))) &&
      optional(data.color, value => only(value, ['name', 'hex']) &&
        optional(value.name, text => str(text, 60)) && optional(value.hex, text => typeof text === 'string' && /^#[0-9a-f]{6}$/i.test(text))), '이전 공유 카드의 감정이나 색 형식이 올바르지 않습니다.');
    invariant(optional(data.card, value => only(value, ['title', 'msg']) &&
      optional(value.title, text => str(text, 120)) && optional(value.msg, text => str(text, 1200))) &&
      optional(data.series, value => only(value, ['name', 'progress', 'done']) &&
        optional(value.name, text => str(text, 12000)) && optional(value.progress, text => str(text, 16)) &&
        optional(value.done, item => typeof item === 'boolean')), '이전 공유 카드의 카드나 시리즈 형식이 올바르지 않습니다.');
    for (const key of ['day7', 'day30']) {
      invariant(optional(data[key], value => only(value, ['date', 'checks', 'reflection']) &&
        optional(value.date, validInstant) && optional(value.reflection, text => str(text, 500)) &&
        optional(value.checks, checks => only(checks, ['c1', 'c2', 'c3']) &&
          Object.values(checks).every(check => typeof check === 'boolean'))), '이전 공유 카드의 회고 형식이 올바르지 않습니다.');
    }
    return data;
  }

  function validateShare(data) {
    invariant(object(data) && [1, 2].includes(data.v), '지원하는 공유 카드 버전이 아닙니다.');
    invariant(DAYS.includes(data.day), '공유 카드의 단계를 확인할 수 없습니다.', 'unknown-day');
    if (data.v === 1) return validateLegacyShare(data);
    invariant(only(data, ['v', 'day', 'shareScope', 'generatedAt', 'cardType', 'summary']) &&
      validInstant(data.generatedAt) && ['link', 'workshop'].includes(data.shareScope) &&
      data.cardType === CARD_TYPES[data.day] && (data.shareScope !== 'workshop' || data.day !== 0), '새 공유 카드 형식이 올바르지 않습니다.');
    const summary = data.summary;
    invariant(only(summary, ['routineName', 'participantCode']) &&
      (!Object.hasOwn(summary, 'routineName') || str(summary.routineName, 80, 1)) &&
      (!Object.hasOwn(summary, 'participantCode') || safeCode(summary.participantCode)), '공유할 항목의 형식을 확인해 주세요.');
    return data;
  }

  function officialUrl(url) {
    return url.origin === 'https://meeyann.github.io' &&
      ['/tracker/', '/tracker/index.html', '/tracker'].includes(url.pathname);
  }

  function readShare(input, requireOfficial = false) {
    invariant(typeof input === 'string' && input.length <= URL_LIMIT &&
      !/[\u0000-\u0020\u007f\\]/.test(input), '공유 링크 길이 또는 형식을 확인해 주세요.');
    let url;
    try {
      url = new URL(input);
    } catch {
      throw new Error('공유 링크 주소를 읽을 수 없습니다.');
    }
    if (requireOfficial) {
      invariant(officialUrl(url) && !url.username && !url.password &&
        !/^https:\/\/[^/?#]*@/i.test(input), '공식 마음루틴 주소의 링크를 입력해 주세요.');
    }
    invariant(url.hash.startsWith('#share='), '공유 카드 데이터가 없는 링크입니다.');
    const payload = validateShare(decodeToken(url.hash.slice(7)));
    invariant(payload.v === 1 || input.length <= NEW_URL_LIMIT, '새 공유 링크가 너무 깁니다.');
    const queryDays = url.searchParams.getAll('day');
    invariant(!queryDays.length || (queryDays.length === 1 && queryDays[0] === String(payload.day)),
      '주소의 날짜 표시와 공유 카드의 단계가 다릅니다.');
    return { payload, url };
  }

  function makeShare(day, scope, summary, timestamp = new Date().toISOString()) {
    return validateShare({ v: 2, day, shareScope: scope, generatedAt: timestamp, cardType: CARD_TYPES[day], summary });
  }

  function shareUrl(payload) {
    const url = SITE + '?day=' + payload.day + '#share=' + encodeToken(validateShare(payload));
    invariant(url.length <= NEW_URL_LIMIT, '공유 링크가 너무 깁니다.');
    return url;
  }

  function csvCell(value) {
    let text = String(value ?? '');
    if (/^[\s\uFEFF]*[=+\-@＝＋－＠]|^[\s\uFEFF]*[\t\r\n]/u.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }

  function csv(rows) {
    return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  }

  function download(data, name, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type });
    const url = URL.createObjectURL(blob);
    const node = document.createElement('a');
    node.href = url;
    node.download = name;
    document.body.append(node);
    node.click();
    node.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  globalThis.ReesgCore = Object.freeze({
    VERSION, SITE, INQUIRY, DAYS, DAY_LABELS, SELF_REPORT, URL_LIMIT, NEW_URL_LIMIT, TEXT_LIMIT,
    object, str, only, invariant, parseJSON, uuid, localDate, validDate, validInstant,
    addDays, weekday, koDate, timeZoneFor, dateAt, when, safeCode, encodeToken, officialUrl, readShare, makeShare,
    shareUrl, csv, download,
  });
})();
