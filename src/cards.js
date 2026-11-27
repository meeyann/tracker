/* RE:ESG 마음루틴 v3.1.1 · 개인 출력과 외부 공유 */
(() => {
  'use strict';

  const C = ReesgCore;
  const U = ReesgUI;
  const M = ReesgModel;
  const O = ReesgOutput;
  const { el, button, submit, paragraph, notice, field, choice, group, buttons, link } = U;

  function verifiedForm() {
    const { workshopFormUrl, workshopNotice } = ReesgConfig;
    if (!C.str(workshopNotice, 900, 1)) return null;
    if (!C.submissionForm(workshopFormUrl)) return null;
    return { url: workshopFormUrl, notice: workshopNotice };
  }

  function shareHint() {
    return paragraph('링크를 가진 사람은 선택한 내용을 볼 수 있어요. 이미 복사된 링크는 회수할 수 없어요.', 'small muted');
  }

  function personalMode(routine, day) {
    const labels = {
      basic: '루틴 이름·시작일', action: '작은 실천', emotion: '감정·색·강도', notes: '자기이해·자연 관찰',
      card: '선택 카드', ...(day ? { reflection: '회고 날짜·내용' } : {}),
    };
    const choices = group('파일에 담을 항목', Object.entries(labels).map(([key, label]) =>
      choice(label, key, key, key === 'basic' || key === 'action' || key === 'reflection', false, true)));
    const preview = el('div');
    const error = U.errorNode();
    let card;
    function render() {
      const selected = Object.fromEntries([...choices.querySelectorAll('input')].map(input => [input.name, input.checked]));
      card = O.privateReceipt(routine, day, selected);
      preview.replaceChildren(U.receipt(card));
    }
    choices.addEventListener('change', render);
    render();
    const png = button('PNG 이미지 저장', async () => {
      png.disabled = true;
      error.textContent = '';
      try {
        const blob = await O.png(card);
        C.download(blob, 'REESG_마음루틴_' + (day ? day + '일' : '시작') + '_' + C.localDate() + '.png');
      } catch (problem) {
        error.textContent = U.errorMessage(problem);
      } finally {
        png.disabled = false;
      }
    }, 'primary');
    const print = button('인쇄 / PDF', () => {
      const host = document.getElementById('print-card');
      host.replaceChildren(U.receipt(card, true));
      host.hidden = false;
      document.body.classList.add('printing');
      try {
        window.print();
      } catch (problem) {
        clearPrint();
        error.textContent = U.errorMessage(problem);
      }
    });
    return [choices, preview, error, buttons(png, print)];
  }

  function clearPrint() {
    const host = document.getElementById('print-card');
    host.hidden = true;
    host.replaceChildren();
    document.body.classList.remove('printing');
  }

  function workshopNext(routine) {
    const active = verifiedForm();
    const instruction = paragraph('복사한 링크를 운영자가 안내한 경로로 직접 전달해 주세요.', 'small muted');
    const metadata = routine.programCode ? U.definitions([['폼에 적을 프로그램 코드', routine.programCode]]) : null;
    if (active) return [instruction, metadata, notice(active.notice), link('후속 제출 폼 열기 ↗', active.url, 'btn primary')];
    return [notice('전용 후속 제출 폼은 준비 중이에요.'), instruction, metadata];
  }

  async function copyFrom(input) {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(input.value);
        return true;
      }
    } catch {
      // A read-only field provides an explicit manual copy path.
    }
    input.focus();
    input.select();
    try { return document.execCommand('copy'); } catch { return false; }
  }

  function shareMode(routine, day, workshop, flash) {
    const scope = workshop ? 'workshop' : 'link';
    const title = choice('루틴 이름 포함', 'includeName', 'yes');
    const includeCode = choice('참여자 임의 코드 포함', 'includeCode', 'yes');
    const code = U.text('code', '', { maxlength: 24, autocomplete: 'off', placeholder: '예 WS-4B' });
    const codeField = field('참여자 임의 코드', code, '영문·숫자·-·_ 2~24자. 이름과 연락처는 사용하지 마세요.');
    const confirm = choice('미리본 항목을 링크로 전달하는 데 동의해요.', 'agree', 'yes');
    const confirmInput = confirm.querySelector('input');
    confirmInput.required = true;
    const preview = el('div');
    const result = el('div', { class: 'form-fields' });
    const error = U.errorNode();
    const form = el('form', { class: 'form-fields' },
      paragraph('링크에 넣을 항목을 직접 고를 수 있어요. 처음에는 기록카드 단계만 표시됩니다.', 'muted'),
      workshop ? paragraph('요약을 미리 보고 동의한 뒤 링크를 만들고 복사해 주세요. 복사한 링크는 운영자 안내 경로로 직접 전달할 수 있어요.', 'muted') : null,
      workshop ? paragraph('실천 기간·기록 횟수·완료 여부가 담긴 활동 요약은 실천 인증 메뉴에서 만들 수 있어요.', 'small muted') : null,
      day ? notice(M.reflectionTiming(routine, routine.reflections['day' + day]).label) : null,
      day ? paragraph(C.SELF_REPORT, 'small muted') : null,
      title, includeCode, codeField, preview, shareHint(), confirm, error, buttons(submit('공유 링크 만들기')), result);

    function optionalFields() {
      const summary = {};
      if (title.querySelector('input').checked) summary.routineName = routine.name;
      if (includeCode.querySelector('input').checked && C.safeCode(code.value.trim())) summary.participantCode = code.value.trim();
      return summary;
    }

    function changePreview() {
      codeField.hidden = !includeCode.querySelector('input').checked;
      confirmInput.checked = false;
      result.replaceChildren();
      error.textContent = '';
      preview.replaceChildren(U.receipt(O.sharedReceipt(C.makeShare(day, scope, optionalFields()))));
    }
    for (const node of [title, includeCode, code]) node.addEventListener('input', changePreview);
    changePreview();
    return U.bindForm(form, data => {
      C.invariant(data.has('agree'), '공유할 항목을 확인하고 동의해 주세요.');
      C.invariant(!data.has('includeCode') || C.safeCode(code.value.trim()), '이름이나 연락처 대신 형식에 맞는 임의 코드를 적어 주세요.');
      const url = C.shareUrl(C.makeShare(day, scope, optionalFields()));
      const input = U.text('shareLink', url, { readonly: true, spellcheck: 'false', dir: 'ltr' });
      const status = el('p', { class: 'small muted', role: 'status' });
      const next = el('div', { class: 'form-fields' });
      const copy = button('링크 복사', async () => {
        if (await copyFrom(input)) {
          status.textContent = '링크를 복사했어요.';
          if (workshop) next.replaceChildren(...workshopNext(routine));
          return;
        }
        status.textContent = '주소를 직접 복사해 주세요.';
        if (workshop) next.replaceChildren(button('링크를 복사했어요', () => next.replaceChildren(...workshopNext(routine))));
      }, 'primary');
      result.replaceChildren(field('공유 링크', input), buttons(copy), status,
        C.officialUrl(new URL(location.href)) ? null : paragraph('배포 전에는 공개 주소에서 v3 카드가 열리지 않을 수 있어요.', 'small muted'),
        next);
      input.focus();
      input.select();
      flash('미리본 내용으로 공유 링크를 만들었어요.');
    }, error);
  }

  function build(routine, initialDay, initialMode, flash) {
    const days = C.DAYS.filter(day => !day || routine.reflections['day' + day]);
    let day = days.includes(initialDay) ? initialDay : 0;
    let mode = initialMode;
    const root = el('div', { class: 'dialog-body' });
    const picker = U.select('receiptDay', days.map(entry => [String(entry), C.DAY_LABELS[entry]]), String(day));
    const tabs = el('div', { class: 'segmented', role: 'group', 'aria-label': '기록카드 사용 방식' });
    const panel = el('div', { class: 'dialog-body' });
    const modes = [['private', '개인용 저장'], ['shared', '외부 공유']];
    if (routine.source === 'workshop' && days.some(entry => entry !== 0)) modes.push(['workshop', '운영자 제출용 요약']);
    for (const [key, label] of modes) {
      tabs.append(button(label, () => {
        mode = key;
        if (mode === 'workshop' && !day) day = days.find(entry => entry !== 0);
        picker.value = String(day);
        renderMode();
      }, '', { 'data-mode': key }));
    }

    function renderMode() {
      for (const tab of tabs.querySelectorAll('button')) tab.setAttribute('aria-pressed', tab.dataset.mode === mode);
      picker.querySelector('option[value="0"]').disabled = mode === 'workshop';
      panel.replaceChildren(...(mode === 'private' ? personalMode(routine, day) : [shareMode(routine, day, mode === 'workshop', flash)]));
    }
    picker.addEventListener('change', () => {
      day = Number(picker.value);
      renderMode();
    });
    root.append(tabs, field('기록카드 종류', picker), panel);
    renderMode();
    return root;
  }

  addEventListener('afterprint', clearPrint);
  globalThis.ReesgCards = Object.freeze({ build });
})();
