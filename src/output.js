/* RE:ESG 마음루틴 v3.1.1 · 기록카드·실천 기록증과 파일 */
(() => {
  'use strict';

  const C = ReesgCore;
  const M = ReesgModel;
  const LONG_DATE = value => value ? C.koDate(value) : '';
  const cardLabel = card => card ? [card.stage, card.code, card.title].filter(Boolean).join(' · ') : '';
  const visible = pairs => pairs.filter(([, value]) => value != null && value !== '');

  function reflectionDates(routine, reflection) {
    const timing = M.reflectionTiming(routine, reflection);
    return visible([
      ['루틴 시작일', LONG_DATE(routine.startLocalDate)],
      ['기준일', LONG_DATE(reflection.targetDate)],
      ['처음 작성한 시각', C.when(reflection.createdAt, timing.timeZone)],
      ['선택 회고일', LONG_DATE(reflection.selectedDate)],
      ['기간 표시', timing.label],
      ['마지막 수정', reflection.updatedAt !== reflection.createdAt ? C.when(reflection.updatedAt, timing.timeZone) : ''],
      ['작성 시각 기준', timing.timeZone],
    ]);
  }

  function reflectionRows(reflection) {
    if (!reflection) return [];
    return visible([
      ['해보기 편했던 때', reflection.easy],
      ['어려웠던 이유', reflection.difficult],
      ['다음에 바꿀 점', reflection.next],
    ]);
  }

  function privateReceipt(routine, day, selections) {
    const reflection = day ? routine.reflections['day' + day] : null;
    return {
      brand: 'RE:ESG 마음루틴 기록카드',
      title: C.DAY_LABELS[day],
      lines: visible([
        ...(selections.basic ? [['루틴', routine.name], ...(!day ? [['시작일', LONG_DATE(routine.startLocalDate)]] : [])] : []),
        ...(reflection ? reflectionDates(routine, reflection) : []),
        ...(selections.action ? [['작은 실천', routine.groundAction]] : []),
        ...(selections.emotion ? [
          ['감정', routine.emotion.labels.join(' · ')],
          ['감정의 색', M.COLORS[routine.emotion.color]?.[0]],
          ['감정의 강도', routine.emotion.intensity == null ? '' : routine.emotion.intensity + '/5'],
        ] : []),
        ...(selections.notes ? [['나를 이해하는 한 줄', routine.selfNote], ['자연 관찰', routine.natureNote]] : []),
        ...(selections.card ? [['선택 카드', cardLabel(routine.card)]] : []),
        ...(selections.reflection ? reflectionRows(reflection) : []),
      ]),
    };
  }

  function practiceReceipt(payload) {
    const complete = payload.status === 'complete';
    const period = payload.period ? LONG_DATE(payload.period.start) + ' ~ ' + LONG_DATE(payload.period.end) : '';
    return {
      practice: payload.practice,
      brand: payload.shareScope === 'workshop' ? '참여자 자율 제출 실천 요약' : 'RE:ESG 마음루틴 실천 요약',
      title: complete ? C.BADGES[payload.practice] : C.PRACTICE_LABELS[payload.practice] + ' · 진행 중',
      lines: visible([
        ['실천 유형', C.PRACTICE_LABELS[payload.practice]],
        ['완료 여부', complete ? '완료' : '진행 중'],
        ['기간 중 실천 기록', payload.records + '회 (해봄·일부 해봄)'],
        ['회고 작성', payload.reflected === undefined ? '' : payload.reflected ? '작성함' : '작성 전'],
        ['완료일', complete ? LONG_DATE(payload.completedOn) : ''],
        ['실천 기간', period],
        ['프로그램 코드', payload.programCode],
        ['참여자 임의 코드', payload.participantCode],
        ['요약 생성 시각', C.when(payload.generatedAt)],
        ['자료 구분', C.SELF_REPORT],
      ]),
    };
  }

  function sharedReceipt(payload) {
    if (payload.v === 3) return practiceReceipt(payload);
    if (payload.v === 2) {
      return {
        brand: payload.shareScope === 'workshop' ? '참여자 자율 제출 기록' : 'RE:ESG 마음루틴 기록카드',
        title: C.DAY_LABELS[payload.day],
        lines: visible([
          ['루틴', payload.summary.routineName], ['참여자 임의 코드', payload.summary.participantCode],
          ...(payload.day ? [['자료 구분', C.SELF_REPORT]] : []),
        ]),
      };
    }
    const day = payload.day;
    const dayLabel = { 0: 'Day 0 · 환경 실천 시작', 7: 'Day+7 인증', 30: 'Day+30 인증' };
    const reflection = day ? payload['day' + day] : null;
    return {
      legacy: true,
      brand: '이전 버전 공유 카드 · RE:ESG 그린영수증',
      title: dayLabel[day],
      lines: visible([
        ['시작일', payload.startDate ? LONG_DATE(C.localDate(new Date(payload.startDate))) : ''],
        ['감정', [payload.mood?.emoji, payload.mood?.label].filter(Boolean).join(' ')],
        ['감정의 색', [payload.color?.name, payload.color?.hex].filter(Boolean).join(' ')],
        ['자연 관찰', payload.nature],
        ['환경 실천', payload.action],
        ['구버전 추천 문장', payload.quote],
        ['구버전 추천 카드', [payload.card?.title, payload.card?.msg].filter(Boolean).join(' · ')],
        ['3회 시리즈', [payload.series?.name, payload.series?.progress].filter(Boolean).join(' · ')],
        ['인증 기록일', reflection?.date ? LONG_DATE(C.localDate(new Date(reflection.date))) : ''],
        ['함께 공유된 회고', reflection?.reflection],
        ...(day ? [['자료 구분', C.SELF_REPORT]] : []),
      ]),
    };
  }

  // ---- v3.1.0 실천 기록증 (공인 인증서·수료증이 아닌 개인 기록 출력물)
  const CERTIFICATE = Object.freeze({
    title: 'RE:ESG 마음루틴 실천 기록증',
    subtitle: 'RE:ESG Personal Practice Record',
    philosophy: '작은 실천들이 모여 나만의 삶에 뿌리를 내립니다.',
    structure: 'E 감정 인식 · S 자기 이해 · G 뿌리내림 · RE 다시 나에게',
    note: '이 기록증은 참여자가 직접 기록한 실천 경험을 바탕으로 생성되었습니다. 전문기관의 평가, 심리적 효과 검증 또는 공인 인증을 의미하지 않습니다.',
  });
  // v3.1.1: 7일·30일 배지는 매일 기록 횟수가 아니라 기준일 이후 회고로 확인하므로 그 뜻이 드러나게 적습니다.
  const BADGE_MEANINGS = Object.freeze({
    root3: '일상의 작은 행동을 세 번 실천한 경험',
    day7: '7일의 여정을 돌아본 경험',
    day30: '30일의 여정을 돌아보고 삶과 연결한 경험',
  });
  const BADGE_BASIS = Object.freeze({
    root3: '서로 다른 날의 해봄·일부 해봄 기록 3회',
    day7: '시작 7일 뒤 저장한 회고 (7회 실천 아님)',
    day30: '시작 30일 뒤 저장한 회고 (30회 실천 아님)',
  });

  function recordCount(achievement) {
    if (achievement.records == null) return '이전 그린영수증 인증 기록';
    return achievement.records + '회' + (achievement.source === 'archive' ? ' (이전 시리즈 기록)' : ' (해봄·일부 해봄)');
  }

  function cleanNickname(value) {
    const text = String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim();
    C.invariant(Array.from(text).length <= 20, '닉네임은 20자까지 적을 수 있어요.');
    C.invariant(!/@|\d{3,}[-\s.]?\d{3,}/.test(text), '닉네임에는 이메일이나 전화번호를 쓰지 말아 주세요.');
    return text;
  }

  function certificate(achievement, options = {}) {
    const nickname = cleanNickname(options.nickname);
    return {
      key: achievement.key,
      brand: CERTIFICATE.title,
      subtitle: CERTIFICATE.subtitle,
      badge: C.BADGES[achievement.key],
      meaning: BADGE_MEANINGS[achievement.key],
      lines: visible([
        ['실천 배지', C.BADGES[achievement.key]],
        ['실천 유형', C.PRACTICE_LABELS[achievement.key]],
        ['실천 기간', LONG_DATE(achievement.period.start) + ' ~ ' + LONG_DATE(achievement.period.end)],
        ['기간 중 실천 기록', recordCount(achievement)],
        ['확인 기준', BADGE_BASIS[achievement.key]],
        ['완료일', LONG_DATE(achievement.completedOn)],
        ['닉네임', nickname],
        ['루틴', options.includeTitle ? achievement.title : ''],
      ]),
      philosophy: CERTIFICATE.philosophy,
      structure: CERTIFICATE.structure,
      address: C.SITE,
      note: CERTIFICATE.note,
    };
  }

  function certificateText(card) {
    return [card.brand + ' · ' + card.subtitle, ...card.lines.map(([label, value]) => label + ': ' + value),
      card.philosophy, card.address, card.note].join('\n');
  }

  function canvasLines(ctx, text, width) {
    const lines = [];
    for (const paragraph of String(text).split(/\r?\n/)) {
      let line = '';
      for (const char of paragraph) {
        if (line && ctx.measureText(line + char).width > width) {
          lines.push(line.trimEnd());
          line = char.trimStart();
        } else {
          line += char;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  async function png(card) {
    await document.fonts?.ready;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    C.invariant(ctx, '이 브라우저에서 카드 이미지를 만들 수 없습니다.');
    const width = 1000;
    const left = 72;
    const textWidth = width - left * 2;
    const sans = '"Noto Sans KR","Noto Sans CJK KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
    const mainFont = '35px ' + sans;
    ctx.font = mainFont;
    const rows = card.lines.map(([label, value]) => [label, canvasLines(ctx, value, textWidth)]);
    const height = Math.max(424, 234 + rows.reduce((sum, [, lines]) => sum + 72 + 53 * lines.length, 0));
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = '#f2f6ec';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#b3c5b2';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, width - 44, height - 44);
    ctx.fillStyle = '#214c3b';
    ctx.font = '700 27px ' + sans;
    ctx.fillText(card.brand, left, 85, textWidth);
    ctx.font = '700 56px "Noto Serif KR","Noto Serif CJK KR",Batang,serif';
    ctx.fillText(card.title, left, 161, textWidth);
    ctx.fillStyle = '#b3c5b2';
    ctx.fillRect(left, 198, textWidth, 2);
    let y = 250;
    for (const [label, lines] of rows) {
      ctx.font = '700 24px ' + sans;
      ctx.fillStyle = '#4b6151';
      ctx.fillText(label, left, y, textWidth);
      y += 48;
      ctx.font = mainFont;
      ctx.fillStyle = '#1e392a';
      for (const line of lines) {
        ctx.fillText(line, left, y, textWidth);
        y += 53;
      }
      y += 24;
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    C.invariant(blob?.size, '기록카드 이미지를 만들지 못했어요.');
    return blob;
  }

  // 배지 그림은 화면의 SVG와 같은 경로 자료(64×64)를 씁니다.
  function drawBadge(ctx, shapes, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 64, size / 64);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const shape of shapes) {
      const path = new Path2D(shape.d);
      if (shape.fill) {
        ctx.fillStyle = shape.fill;
        ctx.fill(path);
      }
      if (shape.stroke) {
        ctx.strokeStyle = shape.stroke;
        ctx.lineWidth = shape.width || 2;
        ctx.stroke(path);
      }
    }
    ctx.restore();
  }

  async function certificatePng(card, shapes) {
    await document.fonts?.ready;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    C.invariant(ctx, '이 브라우저에서 기록증 이미지를 만들 수 없습니다.');
    const width = 1080;
    const left = 96;
    const textWidth = width - left * 2;
    const sans = '"Noto Sans KR","Noto Sans CJK KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
    const serif = '"Noto Serif KR","Noto Serif CJK KR",Batang,serif';
    // v3.1.1: 항목 수·줄바꿈을 먼저 재고 높이를 정합니다(기본 1080×1350, 항목이 많으면 아래로만 늘어남).
    // 이전에는 닉네임과 루틴 이름을 함께 넣으면 철학 문구와 주소가 겹칠 수 있었습니다.
    ctx.font = '32px ' + sans;
    const rows = card.lines.filter(([label]) => label !== '실천 배지')
      .map(([label, value]) => [label, canvasLines(ctx, value, textWidth - 240).slice(0, 2)]);
    ctx.font = '22px ' + sans;
    const notes = canvasLines(ctx, card.note, textWidth);
    const rowsEnd = 668 + rows.reduce((sum, [, lines]) => sum + 20 + 38 * lines.length, 0);
    const footer = Math.max(rowsEnd + 8, 1000);
    const height = Math.max(1350, footer + 180 + (notes.length - 1) * 32 + 58);
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = '#f4f7ed';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#b3c5b2';
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, width - 60, height - 60);
    ctx.fillStyle = '#214c3b';
    ctx.font = '700 34px ' + serif;
    ctx.fillText(card.brand, left, 118, textWidth);
    ctx.fillStyle = '#4b6151';
    ctx.font = '26px ' + sans;
    ctx.fillText(card.subtitle, left, 160, textWidth);
    ctx.fillStyle = '#e6ede0';
    ctx.beginPath();
    ctx.arc(width / 2, 318, 112, 0, Math.PI * 2);
    ctx.fill();
    drawBadge(ctx, shapes, width / 2 - 88, 230, 176);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1e392a';
    ctx.font = '700 64px ' + serif;
    ctx.fillText(card.badge, width / 2, 520, textWidth);
    ctx.fillStyle = '#4b6151';
    ctx.font = '30px ' + sans;
    ctx.fillText(card.meaning, width / 2, 572, textWidth);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b3c5b2';
    ctx.fillRect(left, 612, textWidth, 2);
    let y = 668;
    for (const [label, lines] of rows) {
      ctx.font = '700 24px ' + sans;
      ctx.fillStyle = '#4b6151';
      ctx.fillText(label, left, y, 228);
      ctx.font = '32px ' + sans;
      ctx.fillStyle = '#1e392a';
      lines.forEach((line, index) => ctx.fillText(line, left + 240, y + index * 38, textWidth - 240));
      y += 20 + 38 * lines.length;
    }
    ctx.fillStyle = '#b3c5b2';
    ctx.fillRect(left, footer, textWidth, 2);
    ctx.fillStyle = '#214c3b';
    ctx.font = '700 30px ' + serif;
    ctx.fillText(card.philosophy, left, footer + 52, textWidth);
    ctx.fillStyle = '#4b6151';
    ctx.font = '24px ' + sans;
    ctx.fillText(card.structure, left, footer + 90, textWidth);
    ctx.fillStyle = '#214c3b';
    ctx.font = '22px ' + sans;
    ctx.fillText(card.address, left, footer + 140, textWidth);
    ctx.fillStyle = '#526257';
    notes.forEach((line, index) => ctx.fillText(line, left, footer + 180 + index * 32, textWidth));
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    C.invariant(blob?.size, '기록증 이미지를 만들지 못했어요.');
    return blob;
  }

  function personalCSV(state) {
    const rows = [[
      '종류', '루틴 또는 실천', '현지 날짜', '작성 시각', '기록 유형', '작은 실천', '감정',
      '나를 이해하는 한 줄', '자연 관찰', '카드', '메모·회고', '회고 기준일', '빈도', '구버전 시리즈', '회고 기간 표시',
    ]];
    for (const route of state.routines) {
      rows.push(['루틴', route.name, route.startLocalDate, route.createdAt, M.STATES[route.status], route.groundAction,
        route.emotion.labels.join(' · '), route.selfNote, route.natureNote, cardLabel(route.card), '', '', M.FREQUENCIES[route.frequency.type], '']);
      for (const record of route.checkins) {
        rows.push(['체크인', route.name, record.localDate, record.createdAt, M.OUTCOMES[record.outcome], '', record.emotionLabels.join(' · '),
          '', '', cardLabel(record.card), record.note, '', '', '']);
      }
      for (const day of [7, 30]) {
        const reflection = route.reflections['day' + day];
        if (!reflection) continue;
        rows.push(['회고', route.name, reflection.selectedDate, reflection.createdAt, C.DAY_LABELS[day], '',
          '', '', '', '', [reflection.easy, reflection.difficult, reflection.next].filter(Boolean).join('\n'),
          reflection.targetDate, '', '', M.reflectionTiming(route, reflection).label]);
      }
    }
    for (const archived of state.archives) {
      const record = archived.data;
      rows.push(['이전 기록', record.action, archived.localDate, record.startDate, record.status, record.action,
        record.mood?.label, '', record.nature, record.card?.title, record.quote, '', '', record.series?.name]);
      for (const day of [7, 30]) {
        const snapshot = record['day' + day];
        if (snapshot) rows.push(['이전 회고', record.action, snapshot.date ? C.localDate(new Date(snapshot.date)) : '',
          snapshot.date, 'Day+' + day, '', '', '', '', '', snapshot.reflection, '', '', record.series?.name]);
      }
    }
    for (const row of rows) while (row.length < rows[0].length) row.push('');
    return C.csv(rows);
  }

  function foldCalendarLine(line) {
    const ascii = new TextEncoder();
    let width = 0;
    let result = '';
    for (const char of line) {
      const bytes = ascii.encode(char).length;
      if (width + bytes > 75) {
        result += '\r\n ';
        width = 1;
      }
      result += char;
      width += bytes;
    }
    return result;
  }

  function calendar(routine) {
    const date = value => value.replaceAll('-', '');
    const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
    const rows = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AmadoLab//REESG MindRoutine//KO', 'CALSCALE:GREGORIAN'];
    for (const day of [7, 30]) {
      const target = C.addDays(routine.startLocalDate, day);
      rows.push('BEGIN:VEVENT', 'UID:' + routine.id + '-' + day + '@meeyann.github.io', 'DTSTAMP:' + stamp,
        'DTSTART;VALUE=DATE:' + date(target), 'DTEND;VALUE=DATE:' + date(C.addDays(target, 1)),
        'SUMMARY:마음루틴 ' + day + '일 돌아보기', 'END:VEVENT');
    }
    rows.push('END:VCALENDAR');
    return rows.map(foldCalendarLine).join('\r\n') + '\r\n';
  }

  globalThis.ReesgOutput = Object.freeze({
    cardLabel, reflectionDates, reflectionRows, privateReceipt, sharedReceipt, practiceReceipt, png, personalCSV, calendar,
    CERTIFICATE, BADGE_MEANINGS, BADGE_BASIS, certificate, certificateText, certificatePng, cleanNickname,
  });
})();
