/* RE:ESG 마음루틴 v3.0.1-beta · 화면 공통 요소 */
(() => {
  'use strict';

  let hintId = 0;

  function el(tag, attributes = {}, ...content) {
    const node = document.createElement(tag);
    node.append(...content.flat(Infinity).filter(item => item !== null && item !== undefined && item !== false));
    for (const [name, value] of Object.entries(attributes)) {
      if (value == null || value === false) continue;
      if (name === 'class') node.className = value;
      else if (name === 'value') node.value = value;
      else node.setAttribute(name, value === true ? '' : String(value));
    }
    return node;
  }

  function button(label, action, style = '', attrs = {}) {
    const node = el('button', { type: 'button', class: ('btn ' + style).trim(), ...attrs }, label);
    if (action) node.addEventListener('click', action);
    return node;
  }

  function submit(label) {
    return el('button', { class: 'btn primary', type: 'submit' }, label);
  }

  function heading(level, copy, attributes = {}) {
    return el('h' + level, attributes, copy);
  }

  function paragraph(copy, className) {
    return el('p', { class: className }, copy);
  }

  function todayText(value) {
    return ReesgCore.koDate(value) + ' (' + ReesgModel.WEEKDAYS[ReesgCore.weekday(value)] + ')';
  }

  function section(title, body, style = 'card-surface', level = 2) {
    return el('section', { class: style }, heading(level, title, { class: 'card-title' }), body);
  }

  function field(label, control, hint) {
    const id = 'form-field-' + ++hintId;
    control.id = id;
    if (hint) control.setAttribute('aria-describedby', id + '-hint');
    return el('div', { class: 'field' }, el('label', { class: 'field-label', for: id }, label), control,
      hint ? el('span', { class: 'field-hint', id: id + '-hint' }, hint) : null);
  }

  function text(name, value = '', options = {}) {
    return el('input', { type: 'text', name, value, ...options });
  }

  function area(name, value = '', options = {}) {
    return el('textarea', { name, value, rows: 2, ...options });
  }

  function select(name, selections, value = '', options = {}) {
    return el('select', { name, value, ...options },
      selections.map(([key, label]) => el('option', { value: key }, label)));
  }

  function choice(label, name, value, isChecked = false, radio = false, chip = false) {
    const input = el('input', { type: radio ? 'radio' : 'checkbox', name, value, checked: isChecked });
    return el('label', { class: chip ? 'chip' : 'choice-line' }, input, el('span', {}, label));
  }

  function group(label, items) {
    return el('fieldset', {}, el('legend', {}, label), el('div', { class: 'chips' }, items));
  }

  function row(...nodes) { return el('div', { class: 'form-row' }, nodes); }
  function buttons(...items) { return el('div', { class: 'buttons' }, items); }

  function link(label, href, style = 'btn') {
    return el('a', { class: style, href, target: '_blank', rel: 'noopener noreferrer' }, label);
  }

  function definitions(lines) {
    return el('dl', { class: 'definition' }, lines.filter(([, value]) => value != null && value !== '').map(([label, value]) =>
      el('div', {}, el('dt', {}, label), el('dd', {}, value))));
  }

  function notice(copy, isError = false) {
    return paragraph(copy, 'notice' + (isError ? ' error' : ''));
  }

  function errorMessage(error, fallback = '작업을 완료하지 못했어요. 다시 시도해 주세요.') {
    const messages = {
      SecurityError: '이 브라우저에서 기기 저장 기능을 이용할 수 없어요.',
      QuotaExceededError: '브라우저 저장 공간이 부족해요. 기존 기록을 백업한 후 공간을 확인해 주세요.',
      AbortError: '저장 작업이 중단됐어요. 다시 시도해 주세요.',
      UnknownError: '브라우저 저장소를 사용할 수 없어요. 저장 공간이나 브라우저 설정을 확인해 주세요.',
      InvalidStateError: '브라우저 저장소에 접근할 수 없어요. 페이지를 다시 열어 주세요.',
    };
    return messages[error?.name] || error?.message || fallback;
  }

  function bindForm(form, action, errorNode) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (form.getAttribute('aria-busy') === 'true') return;
      form.setAttribute('aria-busy', 'true');
      const trigger = event.submitter || form.querySelector('[type="submit"]');
      if (trigger) trigger.disabled = true;
      errorNode.textContent = '';
      try {
        await action(new FormData(form));
      } catch (error) {
        errorNode.textContent = errorMessage(error);
      } finally {
        if (trigger) trigger.disabled = false;
        form.removeAttribute('aria-busy');
      }
    });
    return form;
  }

  function value(data, name) { return String(data.get(name) ?? '').trim(); }
  function errorNode() { return el('p', { class: 'form-error', role: 'alert' }); }

  function receipt(card, mainHeading = false) {
    return el('article', { class: 'receipt' + (card.legacy ? ' legacy' : '') },
      paragraph(card.brand, 'receipt-brand'),
      heading(mainHeading ? 1 : 3, card.title),
      card.lines.length ? definitions(card.lines) : null);
  }

  globalThis.ReesgUI = Object.freeze({
    el, button, submit, heading, paragraph, todayText, section, field, text, area, select, choice,
    group, row, buttons, link, definitions, notice, errorMessage, bindForm, value, errorNode, receipt,
  });
})();
