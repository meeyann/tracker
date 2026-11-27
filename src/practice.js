/* RE:ESG 마음루틴 v3.1.1 · 나의 실천 여정 (실천 인증) */
(() => {
  'use strict';

  const C = ReesgCore;
  const M = ReesgModel;
  const O = ReesgOutput;
  const U = ReesgUI;
  const { el, button, heading, paragraph, buttons, notice, definitions, field, choice } = U;
  const SVG = 'http://www.w3.org/2000/svg';
  const PINE = '#214c3b';
  const EARTH = '#80551b';
  const LEAF = '#cfe1cf';
  const BUD = '#e7d6b3';
  const CANOPY = '#9fc3a4';

  // 64×64 자연 은유 배지: 씨앗에서 내린 뿌리, 자라는 새싹, 작은 숲.
  const ICONS = Object.freeze({
    root3: [
      { d: 'M32 34 C32 42 27 47 20 51 M32 34 C33 43 38 47 45 51 M32 35 V56 M32 44 C29 48 26 52 25 57', stroke: EARTH, width: 2.2 },
      { d: 'M10 34 H54', stroke: EARTH, width: 2.5 },
      { d: 'M32 34 V21', stroke: PINE, width: 2.5 },
      { d: 'M32 25 C25 24 20 18 20 12 C27 12 32 17 32 25 Z', fill: LEAF, stroke: PINE, width: 2 },
      { d: 'M32 23 C38 20 43 16 45 11 C38 10 33 15 32 23 Z', fill: LEAF, stroke: PINE, width: 2 },
    ],
    day7: [
      { d: 'M22 52 C22 56 27 58 32 58 C37 58 42 56 42 52', stroke: EARTH, width: 2 },
      { d: 'M12 52 H52', stroke: EARTH, width: 2.5 },
      { d: 'M32 52 V12', stroke: PINE, width: 2.5 },
      { d: 'M32 42 C24 41 17 35 16 28 C24 28 31 33 32 42 Z', fill: LEAF, stroke: PINE, width: 2 },
      { d: 'M32 34 C40 32 46 26 48 19 C40 19 33 25 32 34 Z', fill: LEAF, stroke: PINE, width: 2 },
      { d: 'M32 22 C27 20 23 15 23 10 C29 11 32 15 32 22 Z', fill: BUD, stroke: PINE, width: 2 },
    ],
    day30: [
      { d: 'M15 31 C20 31 23 37 22 42 C21 46 18 48 15 48 C12 48 9 46 8 42 C7 37 10 31 15 31 Z', fill: LEAF, stroke: PINE, width: 2 },
      { d: 'M49 31 C54 31 57 37 56 42 C55 46 52 48 49 48 C46 48 43 46 42 42 C41 37 44 31 49 31 Z', fill: LEAF, stroke: PINE, width: 2 },
      { d: 'M32 9 C42 9 48 19 46 29 C44 37 38 40 32 40 C26 40 20 37 18 29 C16 19 22 9 32 9 Z', fill: CANOPY, stroke: PINE, width: 2 },
      { d: 'M15 48 V54 M49 48 V54 M32 40 V54', stroke: EARTH, width: 2.5 },
      { d: 'M6 54 H58', stroke: EARTH, width: 2.5 },
    ],
  });

  const STATUS_COPY = Object.freeze({
    complete: '나만의 실천이 하나의 뿌리가 되었습니다.',
    progress: '자신의 속도로 이어가고 있어요.',
  });

  function icon(key, size = 56) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', 'badge-icon');
    for (const shape of ICONS[key]) {
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('d', shape.d);
      path.setAttribute('fill', shape.fill || 'none');
      if (shape.stroke) {
        path.setAttribute('stroke', shape.stroke);
        path.setAttribute('stroke-width', String(shape.width || 2));
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
      }
      svg.append(path);
    }
    return svg;
  }

  function longDate(value) { return value ? C.koDate(value) : ''; }
  function period(item) { return longDate(item.period.start) + ' ~ ' + longDate(item.period.end); }

  async function copyText(text, fallbackInput) {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // 수동 복사 경로를 아래에서 제공합니다.
    }
    const temporary = fallbackInput ? null : el('textarea', { class: 'copy-buffer', readonly: true, 'aria-hidden': 'true' });
    const target = fallbackInput || temporary;
    if (temporary) {
      temporary.value = text;
      document.body.append(temporary);
    }
    target.focus();
    target.select();
    try { return document.execCommand('copy'); } catch { return false; } finally { temporary?.remove(); }
  }

  // ---- 배지

  function badgeTile(key, list) {
    const earned = list.filter(item => item.key === key);
    const done = earned.length > 0;
    return el('article', { class: 'badge-tile' + (done ? ' earned' : ''), 'data-badge': key },
      el('div', { class: 'badge-art' }, icon(key, 64)),
      el('div', { class: 'badge-copy' },
        heading(3, C.BADGES[key]),
        paragraph(O.BADGE_MEANINGS[key], 'small muted'),
        el('p', { class: 'badge-state' }, done ? '✓ 확인된 기록 ' + earned.length + '개' : '아직 진행 중'),
        paragraph({ root3: '서로 다른 날의 해봄·일부 해봄 3회', day7: '7일 기준일 이후 회고 저장 · 매일 기록과 무관',
          day30: '30일 기준일 이후 회고 저장 · 매일 기록과 무관' }[key], 'small muted badge-rule')));
  }

  // ---- 진행 중인 루틴

  function rootRow(item) {
    const done = item.status === 'complete';
    return el('li', { class: 'milestone' + (done ? ' done' : '') },
      el('div', { class: 'milestone-head' }, icon('root3', 28), el('strong', {}, '3회 실천 기록'),
        el('span', { class: 'tag' + (done ? '' : ' quiet') }, done ? '작은 뿌리' : '진행 중')),
      paragraph('실천 기록 ' + item.total + '회' + (done ? ' · ' + longDate(item.completedOn) + '에 3회째' : ' / 3회'), 'small'),
      paragraph(done ? STATUS_COPY.complete : '오늘의 작은 실천도 의미 있습니다.', 'small muted'));
  }

  function reflectionRow(item) {
    const done = item.status === 'complete';
    const label = item.day + '일 루틴 및 회고';
    let message = '기준일 ' + longDate(item.targetDate) + ' 이후에 돌아보면 기록돼요.';
    if (done) message = STATUS_COPY.complete;
    else if (item.early && item.reached) message = '기준일 이전에 미리 작성한 회고예요. 기준일이 지났으니 회고를 다시 열어 저장하면 기록돼요.';
    else if (item.early) message = '기준일 이전에 미리 작성한 회고예요. 기준일 이후에 다시 돌아볼 수 있어요.';
    else if (item.reached) message = '기준일이 지났어요. 원할 때 ' + item.day + '일 돌아보기를 남겨 보세요.';
    return el('li', { class: 'milestone' + (done ? ' done' : '') },
      el('div', { class: 'milestone-head' }, icon('day' + item.day, 28), el('strong', {}, label),
        el('span', { class: 'tag' + (done ? '' : ' quiet') }, done ? C.BADGES[item.key] : '진행 중')),
      definitions([
        ['기간', '시작 ' + longDate(item.start) + ' · 기준일 ' + longDate(item.targetDate) + (item.reached ? ' (지남)' : '')],
        ['기간 중 실천 기록', item.records + '회'],
        ['회고', item.reflected ? '작성함' + (done ? ' · ' + longDate(item.completedOn) : '') : '아직 작성 전'],
      ]),
      paragraph(message, 'small muted'));
  }

  function journeyCard(routine, api) {
    const summary = M.milestones(routine, api.now());
    return el('article', { class: 'card-surface journey-card' },
      el('div', { class: 'journey-head' },
        el('span', { class: 'tag' + (routine.status === 'active' ? '' : ' quiet') }, M.STATES[routine.status]),
        heading(3, routine.name),
        paragraph('전체 체크인 ' + summary.checkins + '회 · 실천 기록(해봄·일부 해봄) ' + summary.records + '회', 'small muted')),
      el('ul', { class: 'milestones' }, rootRow(summary.root3), reflectionRow(summary.day7), reflectionRow(summary.day30)),
      api.demo ? null : buttons(button('루틴 기록 보기', () => api.openRoutine(routine), 'ghost',
        { 'aria-label': routine.name + ' 기록 보기' })));
  }

  // ---- 완료한 활동과 기록증

  function achievementItem(item, api) {
    return el('li', { class: 'achievement' },
      el('div', { class: 'achievement-art' }, icon(item.key, 44)),
      el('div', { class: 'achievement-copy' },
        el('div', { class: 'achievement-title' }, el('strong', {}, C.BADGES[item.key]),
          el('span', { class: 'tag quiet' }, item.source === 'archive' ? '이전 그린영수증' : C.PRACTICE_LABELS[item.key])),
        paragraph(item.title, 'small'),
        paragraph('완료 ' + longDate(item.completedOn) + ' · 기간 ' + period(item), 'small muted'),
        buttons(button('실천 기록증', () => certificateDialog(item, api), '',
          { 'aria-label': C.BADGES[item.key] + ' 실천 기록증 만들기 · ' + item.title }))));
  }

  function certificateView(card, mainHeading = false) {
    return el('article', { class: 'receipt certificate', 'data-badge': card.key },
      paragraph(card.brand, 'receipt-brand'),
      paragraph(card.subtitle, 'small muted'),
      el('div', { class: 'certificate-badge' }, icon(card.key, 88)),
      heading(mainHeading ? 1 : 3, card.badge),
      paragraph(card.meaning, 'muted'),
      definitions(card.lines.filter(([label]) => label !== '실천 배지')),
      el('p', { class: 'certificate-philosophy' }, card.philosophy),
      paragraph(card.structure, 'small muted'),
      paragraph(card.address, 'small'),
      paragraph(card.note, 'small muted certificate-note'));
  }

  function practiceFields(item, extra = {}) {
    return {
      practice: item.key, status: item.status || 'complete', records: item.records ?? 0,
      reflected: item.key === 'root3' ? undefined : !!item.reflected,
      completedOn: (item.status || 'complete') === 'complete' ? item.completedOn : undefined,
      ...extra,
    };
  }

  function linkShare(item, api) {
    const box = el('div', { class: 'form-fields' });
    if (item.source !== 'routine') {
      box.append(paragraph('이전 그린영수증 기록은 기록증 이미지·PDF·텍스트로 보관할 수 있어요.', 'small muted'));
      return box;
    }
    const includePeriod = choice('실천 기간(시작일~완료일) 포함', 'includePeriod', 'yes');
    const includeCode = choice('참여자 임의 코드 포함', 'includeCode', 'yes');
    const code = U.text('code', '', { maxlength: 24, autocomplete: 'off', placeholder: '예 WS-4B' });
    const codeField = field('참여자 임의 코드', code, '영문·숫자·-·_ 2~24자. 이름과 연락처는 사용하지 마세요.');
    const agree = choice('미리 본 항목만 링크로 전달하는 데 동의해요.', 'agreeLink', 'yes');
    const preview = el('div');
    const result = el('div', { class: 'form-fields' });
    const error = U.errorNode();
    function payload() {
      const extra = { shareScope: 'link' };
      if (includePeriod.querySelector('input').checked) extra.period = item.period;
      if (includeCode.querySelector('input').checked && C.safeCode(code.value.trim())) extra.participantCode = code.value.trim();
      return C.makePractice(practiceFields(item, extra));
    }
    function refresh() {
      codeField.hidden = !includeCode.querySelector('input').checked;
      agree.querySelector('input').checked = false;
      result.replaceChildren();
      error.textContent = '';
      try { preview.replaceChildren(U.receipt(O.practiceReceipt(payload()))); } catch (problem) { error.textContent = U.errorMessage(problem); }
    }
    for (const node of [includePeriod, includeCode, code]) node.addEventListener('input', refresh);
    codeField.hidden = true;
    const make = button('공유 링크 만들기', async () => {
      error.textContent = '';
      try {
        C.invariant(!api.demo, '예시 데이터로는 공유 링크를 만들지 않아요.');
        C.invariant(agree.querySelector('input').checked, '공유할 항목을 확인하고 동의해 주세요.');
        C.invariant(!includeCode.querySelector('input').checked || C.safeCode(code.value.trim()),
          '이름이나 연락처 대신 형식에 맞는 임의 코드를 적어 주세요.');
        const url = C.practiceUrl(payload());
        const input = U.text('practiceLink', url, { readonly: true, spellcheck: 'false', dir: 'ltr' });
        const status = el('p', { class: 'small muted', role: 'status' });
        result.replaceChildren(field('실천 요약 공유 링크', input), buttons(
          button('링크 복사', async () => {
            status.textContent = await copyText(url, input) ? '링크를 복사했어요.' : '주소를 직접 복사해 주세요.';
          }, 'primary'),
          button('공유 취소', () => {
            result.replaceChildren(paragraph('만든 링크를 화면에서 지웠어요. 이미 다른 곳에 붙여넣은 링크는 회수할 수 없어요.', 'small muted'));
            agree.querySelector('input').checked = false;
            api.flash('공유를 취소했어요.');
          }, 'ghost')), status);
        input.focus();
        input.select();
      } catch (problem) {
        error.textContent = U.errorMessage(problem);
      }
    });
    box.append(
      paragraph('기본으로 배지명·실천 유형·완료일·기록 횟수만 담겨요. 감정·회고·실천 내용·카드·사진·연락처는 들어가지 않아요.', 'small muted'),
      includePeriod, includeCode, codeField, preview,
      paragraph('링크에 담긴 내용은 암호화되지 않으며, 링크를 가진 사람은 미리 본 내용을 볼 수 있어요. 서버가 없어서 이미 보낸 링크는 회수할 수 없어요.', 'small muted'),
      agree, error, buttons(make), result);
    refresh();
    return box;
  }

  function certificateDialog(item, api) {
    const nickname = U.text('nickname', '', { maxlength: 20, autocomplete: 'off', placeholder: '예 숲길' });
    const includeTitle = choice('루틴 이름 포함 (기본 제외)', 'includeTitle', 'yes');
    const preview = el('div');
    const error = U.errorNode();
    const status = el('p', { class: 'small muted', role: 'status' });
    let card;
    function render() {
      error.textContent = '';
      try {
        card = O.certificate(item, { nickname: nickname.value, includeTitle: includeTitle.querySelector('input').checked });
        preview.replaceChildren(certificateView(card));
      } catch (problem) {
        error.textContent = U.errorMessage(problem);
      }
    }
    nickname.addEventListener('input', render);
    includeTitle.addEventListener('change', render);
    render();
    async function makePng() {
      C.invariant(card, '닉네임을 확인해 주세요.');
      return O.certificatePng(card, ICONS[item.key]);
    }
    const fileName = () => 'REESG_실천기록증_' + C.BADGES[item.key].replaceAll(' ', '') + '_' + item.completedOn + '.png';
    const save = button('PNG 이미지 저장', async () => {
      save.disabled = true;
      try { C.download(await makePng(), fileName()); status.textContent = '기록증 이미지를 저장했어요.'; } catch (problem) { error.textContent = U.errorMessage(problem); } finally { save.disabled = false; }
    }, 'primary');
    const shareable = typeof navigator.canShare === 'function' && typeof File === 'function';
    const share = shareable ? button('이미지 공유', async () => {
      share.disabled = true;
      try {
        const file = new File([await makePng()], fileName(), { type: 'image/png' });
        C.invariant(navigator.canShare({ files: [file] }), '이 브라우저에서는 이미지 공유를 지원하지 않아요. PNG로 저장해 주세요.');
        await navigator.share({ files: [file], title: O.CERTIFICATE.title });
      } catch (problem) {
        if (problem?.name !== 'AbortError') error.textContent = U.errorMessage(problem);
      } finally { share.disabled = false; }
    }) : null;
    const print = button('인쇄 / PDF', () => {
      if (!card) return;
      const host = document.getElementById('print-card');
      host.replaceChildren(certificateView(card, true));
      host.hidden = false;
      document.body.classList.add('printing');
      try { window.print(); } catch (problem) { error.textContent = U.errorMessage(problem); }
    });
    const copy = button('텍스트 요약 복사', async () => {
      if (!card) return;
      status.textContent = await copyText(O.certificateText(card)) ? '텍스트 요약을 복사했어요.' : '이 브라우저에서 복사하지 못했어요.';
    });
    api.showDialog('실천 기록증', [
      api.demo ? notice('예시 데이터로 만든 기록증 미리보기예요.') : null,
      paragraph('기록증은 이 기기에서만 만들어져요. 저장하거나 공유하기 전에 담길 내용을 확인해 주세요.', 'small muted'),
      field('닉네임 (선택)', nickname, '실명·이메일·연락처 대신 원하는 닉네임을 적을 수 있어요.'),
      includeTitle, preview, error, buttons(save, share, print, copy), status,
      el('details', { class: 'optional' }, el('summary', {}, '선택적 공유 링크'), linkShare(item, api)),
    ]);
  }

  // ---- 기관 프로그램 후속 활동

  function submission() {
    const config = globalThis.ReesgConfig?.practiceSubmission;
    if (!config || config.enabled !== true || !C.submissionForm(config.formUrl)) return null;
    return { url: config.formUrl, notice: C.str(config.notice, 900, 1) ? config.notice : '' };
  }

  function summaryDialog(state, api, submitting = false) {
    const routines = state.routines;
    if (!routines.length) {
      api.showDialog('나의 활동 요약', [paragraph('아직 만든 루틴이 없어요. 루틴을 만든 뒤 활동 요약을 만들 수 있어요.'),
        buttons(button('새 루틴 만들기', () => api.navigate('home'), 'primary'))]);
      return;
    }
    const routinePicker = U.select('summaryRoutine', routines.map(item => [item.id, item.name]), routines[0].id);
    const typePicker = U.select('summaryType', C.PRACTICES.map(key => [key, C.PRACTICE_LABELS[key]]), 'day7');
    const program = U.text('programCode', '', { maxlength: 24, autocomplete: 'off', placeholder: '예 PRG-A1' });
    const code = U.text('participantCode', '', { maxlength: 24, autocomplete: 'off', placeholder: '예 WS-4B' });
    const agree = choice('미리 본 최소 항목만 요약 링크에 담아 직접 전달하는 데 동의해요.', 'agreeSummary', 'yes');
    const preview = el('div');
    const result = el('div', { class: 'form-fields' });
    const error = U.errorNode();
    const form = submission();
    function current() {
      const routine = routines.find(item => item.id === routinePicker.value);
      const milestone = M.milestones(routine, api.now())[typePicker.value];
      return { routine, milestone };
    }
    function payload() {
      const { milestone } = current();
      const extra = { shareScope: 'workshop', period: milestone.period };
      if (program.value.trim()) extra.programCode = program.value.trim();
      if (code.value.trim()) extra.participantCode = code.value.trim();
      C.invariant(!extra.programCode || C.safeCode(extra.programCode), '프로그램 코드는 영문·숫자·-·_ 2~24자의 비식별 코드로 적어 주세요.');
      C.invariant(!extra.participantCode || C.safeCode(extra.participantCode), '참여자 코드는 이름·연락처 대신 영문·숫자·-·_ 2~24자로 적어 주세요.');
      return C.makePractice(practiceFields({ ...milestone, key: milestone.key }, extra));
    }
    function refresh(resetProgram = false) {
      if (resetProgram) program.value = current().routine.programCode || '';
      agree.querySelector('input').checked = false;
      result.replaceChildren();
      error.textContent = '';
      try { preview.replaceChildren(U.receipt(O.practiceReceipt(payload()))); } catch (problem) {
        preview.replaceChildren();
        error.textContent = U.errorMessage(problem);
      }
    }
    routinePicker.addEventListener('change', () => refresh(true));
    typePicker.addEventListener('change', () => refresh());
    for (const node of [program, code]) node.addEventListener('input', () => refresh());
    const make = button('요약 만들기', async () => {
      error.textContent = '';
      try {
        C.invariant(!api.demo, '예시 데이터로는 제출용 요약을 만들지 않아요.');
        C.invariant(agree.querySelector('input').checked, '요약에 담길 항목을 확인하고 동의해 주세요.');
        const data = payload();
        const url = C.practiceUrl(data);
        const text = O.practiceReceipt(data).lines.map(([label, value]) => label + ': ' + value).join('\n') + '\n' + url;
        const input = U.text('summaryLink', url, { readonly: true, spellcheck: 'false', dir: 'ltr' });
        const status = el('p', { class: 'small muted', role: 'status' });
        const next = el('div', { class: 'form-fields' });
        const afterCopy = () => {
          if (!submitting || !form) return;
          next.replaceChildren(
            form.notice ? notice(form.notice) : null,
            paragraph('폼의 “활동 요약 링크” 칸에 복사한 링크를 붙여넣어 주세요.', 'small muted'),
            U.link('후속 활동 제출 폼 열기 ↗', form.url, 'btn primary'));
        };
        result.replaceChildren(field('활동 요약 링크', input), buttons(
          button('링크 복사', async () => {
            if (await copyText(url, input)) { status.textContent = '요약 링크를 복사했어요.'; afterCopy(); }
            else status.textContent = '주소를 직접 복사해 주세요.';
          }, 'primary'),
          button('텍스트 요약 복사', async () => {
            status.textContent = await copyText(text) ? '텍스트 요약을 복사했어요.' : '이 브라우저에서 복사하지 못했어요.';
          }),
          button('공유 취소', () => {
            result.replaceChildren(paragraph('만든 요약을 화면에서 지웠어요. 이미 다른 곳에 붙여넣은 내용은 회수할 수 없어요.', 'small muted'));
            agree.querySelector('input').checked = false;
            api.flash('요약 전달을 취소했어요.');
          }, 'ghost')), status,
        paragraph('복사한 링크는 운영자가 안내한 경로로 직접 전달해 주세요. 마음루틴은 요약을 자동으로 보내지 않아요.', 'small muted'),
        next);
        input.focus();
        input.select();
      } catch (problem) {
        error.textContent = U.errorMessage(problem);
      }
    }, 'primary');
    program.value = routines[0].programCode || '';
    api.showDialog(submitting ? '기관 프로그램 후속 활동 제출' : '나의 활동 요약', [
      api.demo ? notice('예시 데이터에서는 요약을 미리 보기만 할 수 있어요.') : null,
      paragraph('요약에는 프로그램 코드·참여자 코드(입력 시)·실천 유형·기간·기록 횟수·완료 여부·회고 작성 여부·요약 생성 시각만 담겨요. 감정, 자기 이해 기록, 회고 원문, 실천 내용, 사진, 실명과 연락처는 담기지 않아요.', 'small muted'),
      U.row(field('루틴', routinePicker), field('실천 유형', typePicker)),
      U.row(field('프로그램 코드 (선택)', program, '안내받은 비식별 코드. 기관명·학교명은 쓰지 마세요.'),
        field('참여자 코드 (선택)', code, '안내받은 임의 코드. 이름·연락처는 쓰지 마세요.')),
      preview, paragraph(C.PRACTICE_NOTICE, 'small muted'), agree, error, buttons(make), result,
    ]);
    refresh();
  }

  function institution(state, api) {
    const form = submission();
    const body = el('div', { class: 'form-fields' });
    const submitButton = button('기관 프로그램 후속 활동 제출', () => summaryDialog(state, api, true), '',
      form ? {} : { disabled: true, 'aria-describedby': 'practice-form-pending' });
    body.append(
      paragraph('RE:ESG 워크숍 이후 이어온 작은 실천을 돌아보고, 원하시는 경우 활동 요약을 제출할 수 있습니다. 개인적인 감정 기록과 회고 내용은 제출하지 않아도 됩니다.'),
      buttons(button('나의 활동 요약 만들기', () => summaryDialog(state, api), 'primary'), submitButton,
        button('개인 기록으로만 남기기', () => {
          body.replaceChildren(paragraph('개인 기록으로만 남겨 두었어요. 아무것도 외부로 보내지 않았어요.', 'muted'),
            buttons(button('다시 보기', () => api.rerender(), 'ghost')));
          api.flash('개인 기록으로만 남겨 둘게요.');
        }, 'ghost')),
      form ? null : el('p', { class: 'small muted', id: 'practice-form-pending' },
        '전용 제출 폼은 준비 중이에요. 지금은 요약을 만들어 복사한 뒤 운영자가 안내한 경로로 직접 전달할 수 있어요.'),
      paragraph('기관 프로그램에 참여하지 않았어도 마음루틴의 모든 기능과 배지를 그대로 이용할 수 있어요. 프로그램 코드는 제출 자료를 분류하기 위한 것이며 로그인이나 접근 권한이 아니에요.', 'small muted'),
      paragraph('제출한 자료와 이 기기의 기록은 따로 관리돼요. 기관 담당자나 운영자는 이 기기에 저장된 기록을 볼 수 없어요. 제출 자료의 보관 기간과 삭제 요청 방법은 운영자의 안내를 확인해 주세요.', 'small muted'));
    return el('section', { class: 'section card-surface institution', 'aria-labelledby': 'institution-title' },
      heading(2, '기관 프로그램에 참여하셨나요?', { class: 'card-title', id: 'institution-title' }), body);
  }

  // ---- 화면

  function page(state, api) {
    const list = M.achievements(state, api.now());
    const active = state.routines.filter(routine => routine.status === 'active');
    const resting = state.routines.filter(routine => routine.status !== 'active');
    const counts = Object.fromEntries(C.PRACTICES.map(key => [key, list.filter(item => item.key === key).length]));
    return el('div', { class: 'page practice-page' },
      el('header', { class: 'page-head' },
        heading(1, '나의 실천 여정'),
        paragraph('작은 실천들이 모여 나만의 삶에 뿌리를 내립니다. 지금까지 이어온 경험을 돌아보고, 나의 속도로 만들어온 변화를 기록해 보세요.'),
        paragraph(C.PRACTICE_NOTICE, 'small muted'),
        api.standalone ? buttons(button(api.demo ? '내 기록으로 돌아가기' : '예시 데이터로 둘러보기', api.toggleDemo, 'ghost')) : null),
      api.demo ? notice('예시 화면이에요. 실제 기록이 아니며 이 기기에 저장되지 않아요.') : null,
      el('section', { class: 'section', 'aria-labelledby': 'badge-title' },
        el('div', { class: 'section-head' }, heading(2, '획득한 실천 배지', { id: 'badge-title' })),
        el('div', { class: 'badge-grid' }, C.PRACTICES.map(key => badgeTile(key, list))),
        paragraph('7일의 성장과 30일의 숲은 7회·30회 실천을 뜻하지 않아요. 매일 기록하지 않아도 기준일이 지난 뒤 남긴 회고로 확인돼요.', 'small muted'),
        paragraph('배지는 이 기기의 기록에서 매번 다시 계산돼요. 기록을 고치거나 지우면 배지도 함께 바뀌어요. 같은 루틴에서 같은 배지는 한 번만 표시돼요.', 'small muted')),
      el('section', { class: 'section', 'aria-labelledby': 'journey-title' },
        el('div', { class: 'section-head' }, heading(2, '현재 진행 중인 루틴', { id: 'journey-title' })),
        active.length ? el('div', { class: 'journey-grid' }, active.map(routine => journeyCard(routine, api))) :
          el('div', { class: 'empty-panel' }, paragraph('지금 이어가는 루틴이 없어요. 잠시 쉬었다가 다시 시작해도 괜찮아요.'),
            api.demo ? null : buttons(button('새 루틴 만들기', () => api.navigate('home'), 'primary'))),
        resting.length ? el('details', { class: 'resting' }, el('summary', {}, '쉬는 중이거나 마친 루틴 ' + resting.length + '개'),
          el('div', { class: 'journey-grid' }, resting.map(routine => journeyCard(routine, api)))) : null),
      el('section', { class: 'section card-surface', 'aria-labelledby': 'done-title' },
        heading(2, '지금까지 완료한 활동', { class: 'card-title', id: 'done-title' }),
        definitions(C.PRACTICES.map(key => [C.PRACTICE_LABELS[key], counts[key] + '개'])),
        list.length ? el('ul', { class: 'achievements' }, list.map(item => achievementItem(item, api))) :
          paragraph('지금까지의 여정을 돌아보세요. 첫 배지는 해봄·일부 해봄 체크인 3회에서 시작돼요.', 'muted')),
      institution(state, api),
      paragraph('RE:ESG 마음루틴은 감정 인식, 자기 이해 및 일상적 실천을 돕는 교육 콘텐츠입니다. 심리검사, 의학적 진단, 전문 상담 또는 치료를 대체하지 않습니다.', 'small muted practice-footnote'));
  }

  // ---- 체험본 전용 예시 데이터 (IndexedDB에 쓰지 않음)

  function demoState(now = new Date()) {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const today = C.dateAt(now.toISOString(), zone);
    const stamp = date => date + 'T12:00:00.000Z';
    let serial = 0;
    const id = () => '00000000-0000-4000-8000-' + String(++serial).padStart(12, '0');
    function routine(name, startOffset, outcomes, reflections, extra = {}) {
      const start = C.addDays(today, -startOffset);
      const checkins = outcomes.map(([offset, outcome]) => ({
        id: id(), localDate: C.addDays(start, offset), createdAt: stamp(C.addDays(start, offset)),
        updatedAt: stamp(C.addDays(start, offset)), outcome, emotionLabels: [], note: '', card: null,
      }));
      const reflect = (day, offset) => offset == null ? null : {
        targetDate: C.addDays(start, day), selectedDate: C.addDays(start, offset), createdAt: stamp(C.addDays(start, offset)),
        updatedAt: stamp(C.addDays(start, offset)), easy: '', difficult: '', next: '',
      };
      return M.validateRoutine({
        id: id(), source: extra.source || 'general', programCode: extra.programCode || null, name,
        createdAt: stamp(start), updatedAt: stamp(start), startLocalDate: start, timezone: zone,
        goal: 'reflect', frequency: { type: 'free', daysOfWeek: [] }, card: null,
        emotion: { labels: [], intensity: null, color: null }, selfNote: '', groundAction: name, natureNote: '',
        status: 'active', statusChangedAt: stamp(start), checkins,
        reflections: { day7: reflect(7, reflections[0]), day30: reflect(30, reflections[1]) },
      });
    }
    return {
      schemaVersion: 3, archives: [], migration: null,
      routines: [
        routine('[예시] 아침 물 한 잔', 40, [[0, 'tried'], [2, 'partial'], [5, 'tried'], [9, 'rest'], [12, 'tried'], [20, 'difficult'], [31, 'tried']], [8, 31]),
        routine('[예시] 퇴근길 하늘 보기', 9, [[1, 'tried'], [4, 'rest'], [6, 'partial']], [3, null]),
        routine('[예시] 워크숍 실천 · 화분 물 주기', 3, [[0, 'tried']], [null, null], { source: 'workshop', programCode: 'DEMO-A1' }),
      ],
    };
  }

  globalThis.ReesgPractice = Object.freeze({ ICONS, icon, page, demoState, certificateView });
})();
