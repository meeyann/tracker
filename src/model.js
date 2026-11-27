/* RE:ESG 마음루틴 v3.1.1 · 상태와 데이터 검증 */
(() => {
  'use strict';

  const C = ReesgCore;
  const LEGACY_KEY = 're_esg_practices_v22';
  const BACKUP_LIMIT = 32 * 1024 * 1024;
  const ROUTINE_LIMIT = 1200;
  const CHECKIN_LIMIT = 5000;
  const ARCHIVE_LIMIT = 3000;
  const SOURCES = { general: '나만의 마음루틴', card: '감정카드', workshop: '워크숍' };
  const STATES = { active: '이어가는 중', paused: '잠시 쉬는 중', ended: '마친 루틴' };
  const FREQUENCIES = { daily: '하루 1번', weekly: '주 2~3회', weekdays: '정해진 요일', free: '목표 없이 자유롭게' };
  const GOALS = { once: '오늘 한 번', three: '3번 해보기', reflect: '7일·30일 돌아보기', free: '정하지 않기' };
  const OUTCOMES = { tried: '해봄', partial: '일부 해봄', difficult: '오늘은 어려웠음', rest: '쉼' };
  const EMOTIONS = ['기쁨', '설렘', '편안함', '감사', '걱정', '답답함', '슬픔', '화남', '피곤함', '외로움', '놀람', '차분함'];
  const COLORS = {
    warm: ['살구색', '#e4a28d'], yellow: ['노란색', '#e5be5d'], green: ['초록색', '#8aaa84'],
    blue: ['파란색', '#779ab5'], violet: ['보라색', '#a98ab8'], grey: ['회색', '#a0a7a3'],
  };
  const STAGES = { E: '감정 알아차리기', S: '나를 이해하기', G: '생활에 뿌리내리기' };
  const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const LEGACY_FIELDS = ['mood', 'color', 'nature', 'action', 'series', 'day7', 'day30', 'quote', 'card', 'status', 'photo'];
  const LEGACY_ISSUES = ['mood', 'color', 'nature', 'action', 'series', 'day7', 'day30', 'quote', 'card', 'status', 'photo', 'day7.photo', 'day30.photo'];
  const identification = value => typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value);
  const choice = (value, options) => typeof value === 'string' && Object.hasOwn(options, value);
  const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';

  function assert(condition) {
    C.invariant(condition, '백업 데이터에 형식이 맞지 않는 항목이 있습니다.');
  }

  function card(stage, inputCode, title) {
    const code = inputCode.trim().toUpperCase();
    C.invariant(!code || /^[A-Z0-9][A-Z0-9_-]{0,15}$/.test(code), '카드 코드는 영문·숫자와 - 또는 _를 사용해 주세요.');
    if (code === 'G20') return { stage: 'G', code, title: '인내' };
    if (!stage && !code && !title) return null;
    C.invariant(choice(stage, STAGES), '카드의 E/S/G 단계를 선택해 주세요.');
    return { stage, code, title };
  }

  function validateCard(value) {
    if (value === null) return true;
    return C.only(value, ['stage', 'code', 'title']) && choice(value.stage, STAGES) &&
      C.str(value.title, 60) && C.str(value.code, 16) && (!value.code || /^[A-Z0-9][A-Z0-9_-]{0,15}$/.test(value.code)) &&
      (value.code !== 'G20' || (value.stage === 'G' && value.title === '인내'));
  }

  function emotionLabels(selected, freeText) {
    const labels = [...new Set([...selected, ...freeText.split(/[,，]/).map(text => text.trim()).filter(Boolean)])];
    C.invariant(validLabels(labels), '감정은 직접 쓴 감정을 포함해 최대 3개, 각각 30자까지 기록할 수 있어요.');
    return labels;
  }

  function validLabels(value) {
    return Array.isArray(value) && value.length <= 3 && value.every(item => C.str(item, 30, 1)) &&
      new Set(value).size === value.length;
  }

  function validFrequency(value) {
    return C.only(value, ['type', 'daysOfWeek']) && choice(value.type, FREQUENCIES) &&
      Array.isArray(value.daysOfWeek) && value.daysOfWeek.length <= 7 &&
      (value.type === 'weekdays' ? value.daysOfWeek.length > 0 : value.daysOfWeek.length === 0) &&
      value.daysOfWeek.every(day => Number.isInteger(day) && day >= 0 && day <= 6) &&
      new Set(value.daysOfWeek).size === value.daysOfWeek.length;
  }

  function validateCheckin(value, startDate) {
    assert(C.only(value, ['id', 'localDate', 'createdAt', 'updatedAt', 'outcome', 'emotionLabels', 'note', 'card']) &&
      identification(value.id) && C.validDate(value.localDate) && value.localDate >= startDate &&
      C.validInstant(value.createdAt) && C.validInstant(value.updatedAt) &&
      choice(value.outcome, OUTCOMES) && validLabels(value.emotionLabels) && C.str(value.note, 300) && validateCard(value.card));
  }

  function validateReflection(value, startDate, day) {
    if (value === null) return;
    assert(C.only(value, ['targetDate', 'selectedDate', 'createdAt', 'updatedAt', 'easy', 'difficult', 'next']) &&
      value.targetDate === C.addDays(startDate, day) && C.validDate(value.selectedDate) && value.selectedDate >= startDate &&
      C.validInstant(value.createdAt) && C.validInstant(value.updatedAt) &&
      ['easy', 'difficult', 'next'].every(field => C.str(value[field], 600)));
  }

  function validateRoutine(value) {
    assert(C.only(value, ['id', 'source', 'programCode', 'name', 'createdAt', 'updatedAt', 'startLocalDate',
      'timezone', 'goal', 'frequency', 'card', 'emotion', 'selfNote', 'groundAction',
      'natureNote', 'status', 'statusChangedAt', 'checkins', 'reflections']) &&
      identification(value.id) && choice(value.source, SOURCES) && choice(value.status, STATES) &&
      (value.programCode === null || (value.source === 'workshop' && C.safeCode(value.programCode))) &&
      C.str(value.name, 80, 1) && C.str(value.groundAction, 240, 1) && C.str(value.selfNote, 300) &&
      C.str(value.natureNote, 300) && C.str(value.timezone, 100, 1) && C.validDate(value.startLocalDate) &&
      value.startLocalDate <= '9999-12-01' && C.validInstant(value.createdAt) && C.validInstant(value.updatedAt) &&
      C.validInstant(value.statusChangedAt) && choice(value.goal, GOALS) && validFrequency(value.frequency) &&
      validateCard(value.card) && (value.source !== 'card' || value.card !== null));
    const emotion = value.emotion;
    assert(C.only(emotion, ['labels', 'intensity', 'color']) && validLabels(emotion.labels) &&
      (emotion.color === null || choice(emotion.color, COLORS)) &&
      (emotion.intensity === null || (Number.isInteger(emotion.intensity) && emotion.intensity >= 1 && emotion.intensity <= 5)));
    assert(Array.isArray(value.checkins) && value.checkins.length <= CHECKIN_LIMIT &&
      C.only(value.reflections, ['day7', 'day30']));
    for (const checkin of value.checkins) validateCheckin(checkin, value.startLocalDate);
    assert(new Set(value.checkins.map(checkin => checkin.localDate)).size === value.checkins.length &&
      new Set(value.checkins.map(checkin => checkin.id)).size === value.checkins.length);
    validateReflection(value.reflections.day7, value.startLocalDate, 7);
    validateReflection(value.reflections.day30, value.startLocalDate, 30);
    return value;
  }

  function newRoutine(source, programCode, fields) {
    const stamp = new Date().toISOString();
    return validateRoutine({
      id: C.uuid(),
      source,
      programCode,
      ...fields,
      createdAt: stamp,
      updatedAt: stamp,
      statusChangedAt: stamp,
      timezone: tz(),
      status: 'active',
      checkins: [],
      reflections: { day7: null, day30: null },
    });
  }

  function recordCheckin(existing, fields) {
    const now = new Date().toISOString();
    return { id: existing?.id || C.uuid(), createdAt: existing?.createdAt || now, updatedAt: now, ...fields };
  }

  function recordReflection(existing, fields) {
    const now = new Date().toISOString();
    return { createdAt: existing?.createdAt || now, updatedAt: now, ...fields };
  }

  function cleanPhoto(raw) {
    if (!C.str(raw, 12 * 1024 * 1024, 1)) return false;
    const comma = raw.indexOf(',');
    if (comma < 0 || comma > 90) return false;
    const meta = raw.slice(0, comma);
    const value = raw.slice(comma + 1);
    return /^data:(?:image\/[a-zA-Z0-9.+-]+|application\/octet-stream);base64$/i.test(meta) &&
      value.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(value);
  }

  function viewablePhoto(raw) {
    return typeof raw === 'string' && /^data:image\/(?:png|jpeg|gif|webp|avif|bmp|x-icon|vnd.microsoft.icon);base64,/i.test(raw) &&
      cleanPhoto(raw);
  }

  function shaped(raw, checks) {
    return C.only(raw, Object.keys(checks)) &&
      Object.entries(raw).every(([key, value]) => value === null || checks[key](value));
  }

  function short(value) { return C.str(value, 150); }
  function line(value) { return C.str(value, 1024 * 1024); }

  const legacyValidators = {
    mood: value => shaped(value, { label: short, emoji: short }),
    color: value => shaped(value, { name: short, hex: hex => typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex) }),
    nature: line,
    action: line,
    series: value => shaped(value, { enabled: enabled => typeof enabled === 'boolean', name: line }),
    quote: line,
    card: value => shaped(value, { title: line, msg: line }),
    status: short,
    photo: cleanPhoto,
  };

  function sanitizeLegacyDay(raw, key, missing) {
    if (raw === null) return null;
    if (!C.object(raw)) {
      missing.push(key);
      return undefined;
    }
    const clean = {};
    const validators = {
      date: C.validInstant,
      reflection: line,
      checks: checks => shaped(checks, { c1: item => typeof item === 'boolean', c2: item => typeof item === 'boolean', c3: item => typeof item === 'boolean' }),
      photo: cleanPhoto,
    };
    for (const [field, check] of Object.entries(validators)) {
      if (!Object.hasOwn(raw, field)) continue;
      if (raw[field] === null || check(raw[field])) clean[field] = raw[field];
      else missing.push(field === 'photo' ? key + '.photo' : key);
    }
    return clean;
  }

  function originalId(value) {
    return Number.isSafeInteger(value) || C.str(value, 100, 1);
  }

  function archiveId(id) { return 'legacy:' + typeof id + ':' + id; }

  function legacyRecord(raw, stamp) {
    if (!C.object(raw) || !originalId(raw.id) || !C.validInstant(raw.startDate)) return null;
    const missing = [];
    const data = { id: raw.id, startDate: raw.startDate };
    for (const key of LEGACY_FIELDS) {
      if (!Object.hasOwn(raw, key)) {
        if (key !== 'photo') missing.push(key);
        continue;
      }
      if (key === 'day7' || key === 'day30') {
        const value = sanitizeLegacyDay(raw[key], key, missing);
        if (value !== undefined) data[key] = value;
      } else if (raw[key] === null || legacyValidators[key](raw[key])) {
        data[key] = raw[key];
      } else {
        missing.push(key);
      }
    }
    return {
      id: archiveId(raw.id),
      originKey: LEGACY_KEY,
      originId: raw.id,
      localDate: C.localDate(new Date(raw.startDate)),
      importedAt: stamp,
      missing: [...new Set(missing)],
      data,
    };
  }

  function emptyState(migration = null) {
    return { schemaVersion: 3, routines: [], archives: [], migration };
  }

  function migrationSummary(status, fields = {}) {
    return {
      status, at: new Date().toISOString(), sourceCount: 0, validCount: 0, beforeCount: 0,
      afterCount: 0, added: 0, failed: 0, duplicates: 0, issues: {}, failedRows: [], ...fields,
    };
  }

  function prepareMigration(raw) {
    if (raw === null) return { status: 'empty', rows: [], sourceCount: 0 };
    let source;
    try {
      source = C.parseJSON(raw, 16 * 1024 * 1024, 16, 600000);
      C.invariant(Array.isArray(source) && source.length <= 10000, '이전 기록 배열을 읽을 수 없습니다.');
    } catch {
      return { status: 'invalid', rows: [], sourceCount: 0 };
    }
    const stamp = new Date().toISOString();
    return { status: source.length ? 'imported' : 'empty', rows: source.map(raw => legacyRecord(raw, stamp)), sourceCount: source.length };
  }

  function mergeLegacy(state, prepared) {
    const archives = state.archives.slice();
    const index = new Set(archives.map(archive => archive.id));
    const seen = new Set();
    const report = migrationSummary(prepared.status, {
      sourceCount: prepared.sourceCount, beforeCount: archives.length, afterCount: archives.length,
    });
    prepared.rows.forEach((record, rowIndex) => {
      if (!record || (!index.has(record.id) && archives.length >= ARCHIVE_LIMIT)) {
        report.failed++;
        if (report.failedRows.length < 30) report.failedRows.push(rowIndex + 1);
        return;
      }
      if (seen.has(record.id)) {
        report.duplicates++;
        return;
      }
      seen.add(record.id);
      report.validCount++;
      for (const key of record.missing) report.issues[key] = (report.issues[key] || 0) + 1;
      if (index.has(record.id)) return;
      index.add(record.id);
      archives.push(record);
      report.added++;
    });
    report.afterCount = archives.length;
    return { ...state, archives, migration: report };
  }

  function validateArchive(record) {
    assert(C.only(record, ['id', 'originKey', 'originId', 'localDate', 'importedAt', 'missing', 'data']) &&
      originalId(record.originId) && record.id === archiveId(record.originId) && record.originKey === LEGACY_KEY &&
      C.validDate(record.localDate) && C.validInstant(record.importedAt) &&
      Array.isArray(record.missing) && record.missing.length <= LEGACY_ISSUES.length &&
      record.missing.every(key => LEGACY_ISSUES.includes(key)) &&
      C.only(record.data, ['id', 'startDate', ...LEGACY_FIELDS]) &&
      record.data.id === record.originId && C.validInstant(record.data.startDate));
    for (const [key, value] of Object.entries(record.data)) {
      if (key === 'id' || key === 'startDate' || value === null) continue;
      if (key === 'day7' || key === 'day30') {
        const missing = [];
        const clean = sanitizeLegacyDay(value, key, missing);
        assert(clean && !missing.length && Object.keys(clean).length === Object.keys(value).length);
      } else {
        assert(legacyValidators[key](value));
      }
    }
  }

  function validateMigration(value) {
    if (value === null) return;
    const counts = ['sourceCount', 'validCount', 'beforeCount', 'afterCount', 'added', 'failed', 'duplicates'];
    const count = number => Number.isSafeInteger(number) && number >= 0 && number <= 10000;
    assert(C.only(value, ['status', 'at', ...counts, 'issues', 'failedRows']) &&
      ['imported', 'empty', 'invalid', 'blocked'].includes(value.status) &&
      C.validInstant(value.at) && counts.every(key => count(value[key])) &&
      C.only(value.issues, LEGACY_ISSUES) && Object.values(value.issues).every(count) &&
      Array.isArray(value.failedRows) && value.failedRows.length <= 30 && value.failedRows.every(count));
  }

  function parseBackup(raw) {
    const data = C.parseJSON(raw, BACKUP_LIMIT, 16, 1500000);
    C.invariant(C.only(data, ['format', 'exportedAt', 'state']) && data.format === 'reesg-mindroutine-v3' &&
      C.validInstant(data.exportedAt), '마음루틴 v3 JSON 백업을 선택해 주세요.');
    const state = data.state;
    assert(C.only(state, ['schemaVersion', 'routines', 'archives', 'migration']) &&
      state.schemaVersion === 3 && Array.isArray(state.routines) && state.routines.length <= ROUTINE_LIMIT &&
      Array.isArray(state.archives) && state.archives.length <= ARCHIVE_LIMIT);
    state.routines.forEach(validateRoutine);
    state.archives.forEach(validateArchive);
    assert(new Set(state.routines.map(item => item.id)).size === state.routines.length &&
      new Set(state.archives.map(item => item.id)).size === state.archives.length);
    validateMigration(state.migration);
    return state;
  }

  function backup(state) {
    return JSON.stringify({ format: 'reesg-mindroutine-v3', exportedAt: new Date().toISOString(), state });
  }

  function checkCapacity(state) {
    const total = state.routines.reduce((count, routine) => count + routine.checkins.length, 0);
    C.invariant(total <= 30000 && new Blob([backup(state)]).size <= BACKUP_LIMIT,
      '이 기기의 마음루틴 저장 한도에 도달했어요. 기록을 백업한 뒤 저장 공간을 정리해 주세요.');
  }


  function reflectionTiming(routine, reflection) {
    const zone = C.timeZoneFor(routine.timezone);
    const firstDate = C.dateAt(reflection.createdAt, zone);
    let label = '기준일 당일에 작성한 회고';
    if (firstDate < reflection.targetDate) label = '기준일 이전에 미리 작성한 회고';
    if (firstDate > reflection.targetDate) label = '기준일 이후에 작성한 회고';
    return { label, firstDate, timeZone: zone };
  }

  function weeklySummary(routine, today = C.localDate()) {
    const start = C.addDays(today, -((C.weekday(today) + 6) % 7));
    const end = C.addDays(start, 6);
    const records = routine.checkins.filter(record => record.localDate >= start && record.localDate <= today);
    const counts = Object.fromEntries(Object.keys(OUTCOMES).map(outcome => [
      outcome, records.filter(record => record.outcome === outcome).length,
    ]));
    const frequency = routine.frequency;
    const description = FREQUENCIES[frequency.type] + (frequency.type === 'weekdays' ?
      ' · ' + frequency.daysOfWeek.map(day => WEEKDAYS[day]).join('·') : '');
    return { start, end, count: records.length, counts, description };
  }

  // ---- v3.1.0 실천 여정: 저장하지 않고 현재 기록에서 매번 계산합니다.
  // 발급 이력을 따로 저장하지 않으므로 체크인·회고를 지우거나 고치면 배지와 기록증도 함께 다시 계산됩니다.
  const PRACTICE_OUTCOMES = ['tried', 'partial'];

  function routineToday(routine, now = new Date()) {
    return C.dateAt(now.toISOString(), routine.timezone);
  }

  function practiceDates(routine, from, until) {
    return [...new Set(routine.checkins
      .filter(record => PRACTICE_OUTCOMES.includes(record.outcome) && record.localDate >= from && record.localDate <= until)
      .map(record => record.localDate))].sort();
  }

  function reflectionMilestone(routine, day, today) {
    const key = 'day' + day;
    const start = routine.startLocalDate;
    const targetDate = C.addDays(start, day);
    const reflection = routine.reflections[key];
    const reached = today >= targetDate;
    let firstDate = null;
    let lastDate = null;
    let completedOn = null;
    if (reflection) {
      const zone = C.timeZoneFor(routine.timezone);
      firstDate = C.dateAt(reflection.createdAt, zone);
      lastDate = C.dateAt(reflection.updatedAt, zone);
      // 기존 v22처럼 기준일이 지난 뒤 작성하거나, 미리 쓴 회고를 기준일 이후에 다시 저장했을 때 완료로 봅니다.
      if (firstDate >= targetDate) completedOn = firstDate;
      else if (lastDate >= targetDate) completedOn = lastDate;
      if (completedOn && completedOn > today) completedOn = null;
    }
    const end = completedOn || (today < start ? start : today);
    return {
      key, practice: key, day, start, targetDate, reached, reflected: !!reflection, firstDate, lastDate,
      early: !!reflection && !completedOn && firstDate < targetDate,
      status: completedOn ? 'complete' : 'progress', completedOn,
      period: { start, end }, records: practiceDates(routine, start, end).length,
    };
  }

  function milestones(routine, now = new Date()) {
    const today = routineToday(routine, now);
    const start = routine.startLocalDate;
    const asOf = today < start ? start : today;
    const dates = practiceDates(routine, start, asOf);
    const third = dates[2] || null;
    return {
      today,
      checkins: routine.checkins.filter(record => record.localDate <= asOf).length,
      records: dates.length,
      root3: {
        key: 'root3', practice: 'root3', start, status: third ? 'complete' : 'progress', completedOn: third,
        period: { start, end: third || asOf }, records: third ? 3 : dates.length, total: dates.length,
      },
      day7: reflectionMilestone(routine, 7, today),
      day30: reflectionMilestone(routine, 30, today),
    };
  }

  // 이전 그린영수증(v22)의 완료 규칙을 그대로 읽습니다.
  // 3회 시리즈: 같은 이름의 시리즈 기록 3건 · Day+7/30: 시작 후 7/30일이 지난 뒤 남긴 인증 기록.
  function legacyAchievements(archives) {
    const list = [];
    const groups = new Map();
    for (const archive of archives) {
      const data = archive.data;
      if (data.series?.enabled) {
        const name = (data.series.name || data.action || '').trim();
        if (name) groups.set(name, [...(groups.get(name) || []), archive]);
      }
      for (const day of [7, 30]) {
        const entry = data['day' + day];
        if (!entry?.date || !C.validInstant(entry.date)) continue;
        const done = C.localDate(new Date(entry.date));
        if (done < C.addDays(archive.localDate, day)) continue;
        list.push({
          id: 'archive:' + archive.id + ':day' + day, key: 'day' + day, source: 'archive', title: (data.action || '이전 그린영수증').trim(),
          completedOn: done, period: { start: archive.localDate, end: done }, records: null,
          reflected: C.str(entry.reflection, Infinity, 1), archiveId: archive.id,
        });
      }
    }
    for (const [name, items] of groups) {
      if (items.length < 3) continue;
      const sorted = items.slice().sort((a, b) => a.data.startDate.localeCompare(b.data.startDate));
      list.push({
        id: 'archive-series:' + name, key: 'root3', source: 'archive', title: name,
        completedOn: sorted[2].localDate, period: { start: sorted[0].localDate, end: sorted[2].localDate }, records: 3,
        archiveId: sorted[2].id,
      });
    }
    return list;
  }

  function achievements(state, now = new Date()) {
    const found = new Map();
    for (const routine of state.routines) {
      const summary = milestones(routine, now);
      for (const key of C.PRACTICES) {
        const item = summary[key];
        if (item.status !== 'complete') continue;
        const id = routine.id + ':' + key;
        found.set(id, {
          id, key, source: 'routine', routineId: routine.id, title: routine.name, programCode: routine.programCode,
          completedOn: item.completedOn, period: item.period, records: item.records,
          reflected: key === 'root3' ? undefined : item.reflected,
        });
      }
    }
    for (const item of legacyAchievements(state.archives)) if (!found.has(item.id)) found.set(item.id, item);
    return [...found.values()].sort((a, b) => b.completedOn.localeCompare(a.completedOn) || a.id.localeCompare(b.id));
  }

  globalThis.ReesgModel = Object.freeze({
    LEGACY_KEY, BACKUP_LIMIT, ROUTINE_LIMIT, CHECKIN_LIMIT, SOURCES, STATES, FREQUENCIES, GOALS,
    OUTCOMES, EMOTIONS, COLORS, STAGES, WEEKDAYS, card, emotionLabels, validFrequency, validateRoutine,
    newRoutine, recordCheckin, recordReflection, viewablePhoto, emptyState, migrationSummary, prepareMigration,
    mergeLegacy, parseBackup, backup, checkCapacity, reflectionTiming, weeklySummary,
    PRACTICE_OUTCOMES, routineToday, practiceDates, milestones, legacyAchievements, achievements,
  });
})();
