/* RE:ESG 마음루틴 v3.0.1-beta · 기록카드와 파일 */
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

  function sharedReceipt(payload) {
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
    cardLabel, reflectionDates, reflectionRows, privateReceipt, sharedReceipt, png, personalCSV, calendar,
  });
})();
