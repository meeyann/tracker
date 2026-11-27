/* RE:ESG 마음루틴 v3.0.1-beta · 작성 양식 */
(() => {
  'use strict';

  const C = ReesgCore;
  const M = ReesgModel;
  const U = ReesgUI;
  const { el, paragraph, field, text, area, select, choice, group, row, value, button, buttons, submit } = U;
  const entries = Object.entries;

  function cardFields(existing, required = false) {
    const stage = select('stage', [['', 'E/S/G 선택'], ...entries(M.STAGES).map(([key, label]) => [key, key + ' · ' + label])],
      existing?.stage || '', { required });
    const code = text('cardCode', existing?.code || '', { maxlength: 16, placeholder: '예 G20', autocomplete: 'off' });
    const title = text('cardTitle', existing?.title || '', { maxlength: 60, placeholder: '실물 카드에 적힌 제목', autocomplete: 'off' });
    const previous = { stage: stage.value, title: title.value };
    let g20 = false;
    function applyKnownCard() {
      const known = code.value.trim().toUpperCase() === 'G20';
      if (known && !g20) {
        previous.stage = stage.value;
        previous.title = title.value;
      }
      if (known) {
        stage.value = 'G';
        title.value = '인내';
      } else if (g20) {
        stage.value = previous.stage;
        title.value = previous.title;
      }
      g20 = known;
      title.readOnly = known;
    }
    code.addEventListener('input', applyKnownCard);
    stage.addEventListener('change', applyKnownCard);
    applyKnownCard();
    return el('div', { class: 'form-fields' },
      field(required ? '연결할 카드 단계' : '카드 단계 (선택)', stage),
      row(field('카드 코드 (선택)', code), field('카드 제목 (선택)', title)));
  }

  function fromCard(data) {
    return M.card(value(data, 'stage'), value(data, 'cardCode'), value(data, 'cardTitle'));
  }

  function emotionFields(labels = [], options = M.EMOTIONS) {
    return el('div', { class: 'form-fields' },
      group('감정 선택 (최대 3개)', options.map(label => choice(label, 'emotion', label, labels.includes(label), false, true))),
      field('다른 감정 (선택)', text('freeEmotion', labels.filter(label => !options.includes(label)).join(', '),
        { maxlength: 94, placeholder: '여러 개는 쉼표로 구분', autocomplete: 'off' })));
  }

  function emotions(data) {
    return M.emotionLabels(data.getAll('emotion'), value(data, 'freeEmotion'));
  }

  function stagePanel(code, copy, ...nodes) {
    const name = M.STAGES[code];
    return el('section', { class: 'card-surface form-fields', 'aria-label': name },
      el('div', { class: 'card-title' },
        el('span', { class: 'stage-letter ' + code.toLowerCase(), 'aria-hidden': 'true' }, code),
        U.heading(2, name)),
      paragraph(copy, 'muted'), nodes);
  }

  function routineForm({ routine, source, program, seed, onSave, onBack }) {
    const form = el('form', { class: 'stack' });
    const error = U.errorNode();
    const frequency = select('frequency', entries(M.FREQUENCIES), routine?.frequency.type || 'free');
    const weekdays = group('실천할 요일', M.WEEKDAYS.map((label, day) => choice(label, 'weekday', day,
      routine?.frequency.daysOfWeek.includes(day), false, true)));
    weekdays.hidden = frequency.value !== 'weekdays';
    frequency.addEventListener('change', () => { weekdays.hidden = frequency.value !== 'weekdays'; });
    const action = text('action', routine?.groundAction || seed || '', {
      required: true, maxlength: 240, placeholder: '예 물 한 잔을 천천히 마시기', autocomplete: 'off',
    });

    form.append(
      source === 'card' || routine?.card ? U.section('감정카드 연결',
        cardFields(routine?.card, source === 'card')) : nullNode(source, program),
      stagePanel('E', '지금 마음에 가장 가까운 감정을 골라보세요. 꼭 고르지 않아도 괜찮아요.',
        emotionFields(routine?.emotion.labels),
        el('details', { class: 'optional' }, el('summary', {}, '감정의 색과 강도'),
          row(field('감정의 색 (선택)', select('color', [['', '선택 안 함'], ...entries(M.COLORS).map(([key, data]) => [key, data[0]])],
            routine?.emotion.color || '')),
          field('감정의 강도 (선택)', select('intensity', [['', '선택 안 함'], ...[1, 2, 3, 4, 5].map(n => [String(n), n + ' / 5'])],
            String(routine?.emotion.intensity ?? '')))))),
      stagePanel('S', '이 감정이 나에게 알려주는 것이 있을까요? 한 줄이면 충분해요.',
        field('나를 이해하는 한 줄 (선택)', area('selfNote', routine?.selfNote, {
          maxlength: 300, placeholder: '예 잠깐 여유가 필요해요.',
        }))),
      stagePanel('G', '오늘 해볼 수 있는 아주 작은 행동 하나를 정해볼까요?',
        field('오늘의 작은 실천', action, '1~5분 안에 해볼 수 있는 행동을 골라 보세요.'),
        field('루틴 이름 (선택)', text('name', routine?.name || '', { maxlength: 80, placeholder: '비우면 작은 실천이 이름이 돼요.' })),
        row(field('실천 빈도', frequency),
          field('이번 루틴의 목표', select('goal', entries(M.GOALS), routine?.goal || (source === 'workshop' ? 'reflect' : 'free')))),
        weekdays,
        el('details', { class: 'optional' }, el('summary', {}, '자연 관찰 더하기 (선택)'),
          field('오늘 본 자연이나 풍경', area('nature', routine?.natureNote, {
            maxlength: 300, placeholder: '예 집 앞 나무 사이로 빛이 들었어요.',
          })))),
      error,
      buttons(submit(routine ? '수정한 내용 저장' : '마음루틴 저장'), button('취소', onBack, 'ghost')),
    );
    const edit = U.bindForm(form, data => {
      const groundAction = value(data, 'action');
      C.invariant(groundAction, '오늘의 작은 실천을 적어 주세요.');
      const type = value(data, 'frequency');
      const daysOfWeek = type === 'weekdays' ? data.getAll('weekday').map(Number) : [];
      C.invariant(M.validFrequency({ type, daysOfWeek }), '실천할 요일을 한 가지 이상 골라 주세요.');
      return onSave({
        name: value(data, 'name') || Array.from(groundAction).slice(0, 40).join(''),
        startLocalDate: routine?.startLocalDate || C.localDate(),
        card: fromCard(data),
        emotion: { labels: emotions(data), intensity: Number(value(data, 'intensity')) || null, color: value(data, 'color') || null },
        selfNote: value(data, 'selfNote'),
        groundAction,
        natureNote: value(data, 'nature'),
        frequency: { type, daysOfWeek },
        goal: value(data, 'goal'),
      });
    }, error);
    return { form: edit, skip: button('실천부터 정하기 ↓', () => action.focus(), 'ghost') };
  }

  function nullNode(source, program) {
    if (source !== 'workshop') return document.createDocumentFragment();
    return U.notice(program ? '워크숍 코드 ' + program + ' · 현장에서 정한 작은 실천을 이어가 보세요.' :
      '현장에서 정한 작은 실천을 이어가 보세요. 일주일 뒤 해본 것과 못 해본 것을 모두 기록할 수 있어요.');
  }

  function checkinForm(routine, date, onSave) {
    const dateInput = el('input', {
      type: 'date', name: 'date', required: true, min: routine.startLocalDate, max: C.localDate(), value: date,
    });
    const controls = el('div', { class: 'form-fields' });
    const error = U.errorNode();
    const form = el('form', { class: 'form-fields' }, field('체크인 날짜', dateInput), controls, error, buttons(submit('체크인 저장')));
    let existing;
    function renderDate() {
      existing = routine.checkins.find(item => item.localDate === dateInput.value);
      controls.replaceChildren(
        group('오늘 작은 실천은 어땠나요?', entries(M.OUTCOMES).map(([key, label]) =>
          choice(label, 'outcome', key, existing?.outcome === key, true, true))),
        field('한 줄 메모 (선택)', area('note', existing?.note || '', { maxlength: 300 })),
        el('details', { open: !!existing?.emotionLabels.length || !!existing?.card },
          el('summary', {}, '감정·카드 더하기 (선택)'),
          el('div', { class: 'form-fields' }, emotionFields(existing?.emotionLabels), cardFields(existing?.card))),
      );
      if (existing) controls.prepend(paragraph('이 날짜에 남긴 체크인을 수정하고 있어요.', 'small muted'));
      error.textContent = '';
    }
    dateInput.addEventListener('change', renderDate);
    renderDate();
    return U.bindForm(form, data => {
      const localDate = value(data, 'date');
      const outcome = value(data, 'outcome');
      C.invariant(C.validDate(localDate) && localDate >= routine.startLocalDate && localDate <= C.localDate(), '체크인 날짜를 확인해 주세요.');
      C.invariant(Object.hasOwn(M.OUTCOMES, outcome), '오늘 기록하고 싶은 상태를 골라 주세요.');
      const original = routine.checkins.find(item => item.localDate === localDate);
      return onSave({ localDate, outcome, emotionLabels: emotions(data), note: value(data, 'note'), card: fromCard(data) }, original);
    }, error);
  }

  function reflectionForm(routine, day, onSave) {
    const existing = routine.reflections['day' + day];
    const targetDate = C.addDays(routine.startLocalDate, day);
    const error = U.errorNode();
    const form = el('form', { class: 'form-fields' },
      paragraph(day === 7 ? '해보기 편했던 순간과 어려웠던 때를 함께 돌아봐요.' :
        '한 달을 돌아보며 다음에는 무엇을 다르게 해보고 싶은지 남겨 보세요.', 'muted'),
      U.definitions(existing ? ReesgOutput.reflectionDates(routine, existing) :
        [['루틴 시작일', U.todayText(routine.startLocalDate)], ['기준일', U.todayText(targetDate)]]),
      !existing && C.dateAt(new Date().toISOString(), routine.timezone) < targetDate ?
        U.notice('기준일 이전에 미리 작성하는 회고예요. 지금까지의 경험을 자유롭게 남겨 보세요.') : null,
      field('돌아본 날짜', el('input', { type: 'date', name: 'date', required: true, value: existing?.selectedDate || C.localDate(),
        min: routine.startLocalDate, max: C.localDate() })),
      field('어떤 날에 해보기 쉬웠나요? (선택)', area('easy', existing?.easy, { maxlength: 600 })),
      field('어려웠던 이유는 무엇인가요? (선택)', area('difficult', existing?.difficult, { maxlength: 600 })),
      field('다음에 바꾸고 싶은 점이 있나요? (선택)', area('next', existing?.next, { maxlength: 600 })),
      error, buttons(submit('돌아보기 저장')));
    return U.bindForm(form, data => {
      const selectedDate = value(data, 'date');
      C.invariant(C.validDate(selectedDate) && selectedDate >= routine.startLocalDate && selectedDate <= C.localDate(), '돌아본 날짜를 확인해 주세요.');
      return onSave({ targetDate, selectedDate, easy: value(data, 'easy'), difficult: value(data, 'difficult'), next: value(data, 'next') }, existing);
    }, error);
  }

  globalThis.ReesgForms = Object.freeze({ routineForm, checkinForm, reflectionForm });
})();
