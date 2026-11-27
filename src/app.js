/* RE:ESG 마음루틴 v3.1.1 · 화면과 사용자 작업 */
(() => {
  'use strict';

  const C = ReesgCore;
  const M = ReesgModel;
  const S = ReesgStore;
  const U = ReesgUI;
  const F = ReesgForms;
  const O = ReesgOutput;
  const { el, button, heading, paragraph, section, link, notice, buttons, definitions } = U;
  const screen = document.getElementById('screen');
  const nav = document.getElementById('navigation');
  const banner = document.getElementById('storage-notice');
  const toast = document.getElementById('toast');
  const dialog = document.getElementById('dialog');
  const query = new URLSearchParams(location.search);
  const workshopEntry = query.get('entry') === 'workshop';
  const program = workshopEntry && C.safeCode(query.get('program')) ? query.get('program') : null;
  let state = M.emptyState();
  let route = { page: 'home' };
  let init;
  let ready = false;
  let storageError = '';
  let shareScreen = false;
  let toastTimer;
  let demoState = null;
  const standalone = document.documentElement.hasAttribute('data-standalone');

  function flash(copy) {
    clearTimeout(toastTimer);
    toast.textContent = copy;
    toastTimer = setTimeout(() => { toast.textContent = ''; }, 4200);
  }

  function showDialog(title, body) {
    if (dialog.open) dialog.close();
    dialog.replaceChildren(
      el('div', { class: 'dialog-head' }, heading(2, title, { id: 'dialog-title' }), button('닫기', () => dialog.close(), 'ghost')),
      el('div', { class: 'dialog-body' }, body),
    );
    dialog.showModal();
  }

  function pageHead(title, description, back) {
    return el('header', { class: 'page-head' }, back,
      heading(1, title), description ? paragraph(description) : null);
  }

  function focusScreen() {
    const head = screen.querySelector('h1');
    if (!head) return;
    head.tabIndex = -1;
    head.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function navigate(page, params = {}) {
    if (dialog.open) dialog.close();
    if (page !== 'practice') demoState = null;
    if (shareScreen) {
      const url = new URL(location.href);
      url.hash = '';
      url.searchParams.delete('day');
      try { history.replaceState(null, '', url.href); } catch { location.hash = ''; }
    }
    shareScreen = false;
    nav.hidden = false;
    route = { page, ...params };
    if (ready) {
      render(true);
    } else {
      void initialize();
    }
  }

  function openRoutine(routine) { navigate('detail', { id: routine.id }); }
  function openNew(source, seed = '', goBack = 'home') { navigate('form', { source, seed, goBack }); }
  function openSettings() { navigate('settings'); }
  function openRecords() { navigate('records'); }

  function stages() {
    return el('div', { class: 'stages', 'aria-label': '감정 알아차리기, 나를 이해하기, 작은 실천' },
      ['E', 'S', 'G'].flatMap((stage, index) => [
        index ? el('span', { class: 'stage-arrow', 'aria-hidden': 'true' }, '→') : null,
        el('span', {}, el('span', { class: 'stage-letter ' + stage.toLowerCase() }, stage), ['감정', '자기이해', '실천'][index]),
      ]));
  }

  function entryGrid() {
    const paths = [
      ['general', '나만의 마음루틴 시작', '지금 할 수 있는 작은 실천을 정해요.'],
      ['card', '감정카드와 함께 시작', '오늘 고른 RE:ESG 카드를 기록에 연결해요.'],
      ['workshop', '워크숍에서 이어가기', '현장에서 정한 실천을 7일·30일 뒤 돌아봐요.'],
    ];
    return el('div', { class: 'entry-grid' }, paths.map(([key, label, detail]) => {
      const node = el('button', { class: 'entry-card', type: 'button', 'data-entry': key },
        el('span', { class: 'entry-icon ' + key, 'aria-hidden': 'true' }),
        el('strong', {}, label), el('span', { class: 'entry-arrow', 'aria-hidden': 'true' }, '↗'),
        el('span', { class: 'entry-description' }, detail));
      node.addEventListener('click', () => openNew(key));
      return node;
    }));
  }

  function statusChip(routine) {
    return el('span', { class: 'tag' + (routine.status === 'active' ? '' : ' quiet') }, M.STATES[routine.status]);
  }

  function weekStatus(routine) {
    const week = M.weeklySummary(routine);
    return el('details', { class: 'weekly-status' },
      el('summary', {}, '이번 주 체크인 ' + week.count + '회'),
      paragraph('설정한 빈도 · ' + week.description, 'small muted'),
      paragraph(Object.entries(M.OUTCOMES).map(([key, label]) => label + ' ' + week.counts[key] + '회').join(' · '), 'small muted'),
      paragraph(C.koDate(week.start) + ' ~ ' + C.koDate(week.end), 'small muted'));
  }

  function routineGrid(routines, showWeek = false) {
    return el('div', { class: 'routine-grid' }, routines.map(routine => {
      const entries = routine.checkins.length;
      return el('article', { class: 'card-surface routine-card' }, statusChip(routine),
        heading(3, routine.name),
        paragraph(entries ? '다시 돌아온 기록 ' + entries + '개' : '시작일 ' + C.koDate(routine.startLocalDate), 'muted small'),
        showWeek ? weekStatus(routine) : null,
        buttons(routine.status === 'active' ? button('오늘 체크인', () => checkin(routine.id), 'primary',
          { 'aria-label': routine.name + ' 오늘 체크인' }) : null,
        button('기록 보기', () => openRoutine(routine), '', { 'aria-label': routine.name + ' 기록 보기' })));
    }));
  }

  function home() {
    const existing = state.routines.length > 0;
    const recent = [...state.routines].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3);
    return el('div', {},
      el('section', { class: 'hero' }, el('div', { class: 'hero-copy' },
        heading(1, ['오늘 내 마음은', el('br'), '어떤가요?']),
        paragraph('마음을 알아차리고, 나를 이해하고, 오늘의 작은 실천을 이어가요.'), stages()),
      el('div', { class: 'hero-image', 'aria-hidden': 'true' })),
      workshopEntry ? el('section', { class: 'section card-surface' },
        heading(2, '워크숍에서 정한 실천을 이어가요', { class: 'card-title' }),
        paragraph('일주일 뒤 다시 와서, 해본 것과 못 해본 것을 모두 기록해 보세요.', 'muted'),
        buttons(button('워크숍 루틴 시작', () => openNew('workshop'), 'primary'))) : null,
      existing ? el('section', { class: 'section' },
        el('div', { class: 'section-head' }, heading(2, '오늘 이어갈 루틴'), button('내 기록 전체 보기', openRecords, 'ghost')),
        routineGrid(recent, true)) : null,
      el('section', { class: 'section' }, el('div', { class: 'section-head' }, heading(2, existing ? '새 루틴 만들기' : '어떻게 시작할까요?')),
        entryGrid(),
        el('div', { class: 'local-strip' },
          el('div', {}, paragraph('내 기록은 이 기기 브라우저에 저장되며 자동 동기화되지 않습니다.'),
            document.documentElement.hasAttribute('data-standalone') || location.protocol === 'file:' ?
              paragraph('이 체험본의 기록은 실제 /tracker/ 사이트와 따로 저장돼요. 기기나 사이트를 옮길 때는 JSON 백업으로 옮겨 주세요.', 'small') : null),
          button('기존 기록 이어하기', openRecords, 'ghost'))));
  }

  function records() {
    const routines = [...state.routines].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const archiveList = [...state.archives].sort((a, b) => b.data.startDate.localeCompare(a.data.startDate));
    return el('div', { class: 'page' }, pageHead('내 기록'),
      el('section', { class: 'section' },
        el('div', { class: 'section-head' }, heading(2, '마음루틴'),
          button('새 루틴 만들기', () => navigate('home'), 'primary')),
        routines.length ? routineGrid(routines) : el('div', { class: 'empty-panel' }, paragraph('아직 기록한 루틴이 없어요.'))),
      el('section', { class: 'section card-surface' },
        heading(2, '이전 그린영수증 기록', { class: 'card-title' }),
        paragraph(archiveList.length ? '이전 앱에서 가져온 ' + archiveList.length + '건의 기록이에요.' : '이 브라우저에서 가져온 이전 기록이 없어요.', 'muted'),
        archiveList.length ? el('ul', { class: 'timeline' }, archiveList.map(record => el('li', {},
          el('div', {}, el('strong', {}, archiveName(record)), el('span', { class: 'small muted' }, C.koDate(record.localDate))),
          buttons(button('이전 기록 보기', () => navigate('archive', { id: record.id })))))) : null,
        buttons(button('이전 기록 가져오기 확인', openSettings, 'ghost'))));
  }

  function archiveName(archive) {
    const name = archive.data.action?.trim() || '이전 그린영수증';
    return name.length > 95 ? name.slice(0, 95) + '…' : name;
  }

  function photo(src) {
    if (!src) return null;
    if (!M.viewablePhoto(src)) return paragraph('이 사진 형식은 JSON 백업에서 확인할 수 있어요.', 'small muted');
    const image = el('img', { class: 'archive-photo', src, alt: '이전 기록에 첨부한 사진', decoding: 'async', loading: 'lazy' });
    image.addEventListener('error', () => image.replaceWith(paragraph('이 브라우저에서 이전 사진을 표시하지 못했어요.', 'small muted')));
    return image;
  }

  function archiveDetail(archive) {
    if (!archive) return notFound('이전 기록');
    const record = archive.data;
    const seriesName = record.series?.enabled ? (record.series.name || record.action || '').trim() : '';
    const seriesCount = seriesName ? state.archives.filter(item =>
      item.data.series?.enabled && (item.data.series.name || item.data.action || '').trim() === seriesName).length : 0;
    const previous = [7, 30].filter(day => record['day' + day]).map(day => {
      const item = record['day' + day];
      const checks = item.checks ? ['c1', 'c2', 'c3'].map((key, index) => {
        const label = (day === 7 ? ['완료', '변화', '지속'] : ['지속', '습관화', '영향'])[index];
        return Object.hasOwn(item.checks, key) ? label + ' ' + (item.checks[key] ? '선택' : '미선택') : '';
      }).filter(Boolean).join(' · ') : '';
      return section('이전 Day+' + day + ' 기록', [
        definitions([['작성 시각', C.when(item.date)], ['이전 체크', checks], ['이전 회고', item.reflection]]), photo(item.photo),
      ]);
    });
    return el('div', { class: 'page narrow' },
      pageHead(archiveName(archive), '이전 앱에서 가져온 기록이에요. 날짜는 가져온 기기의 달력을 기준으로 정리했어요.',
        button('← 내 기록', openRecords, 'back ghost')),
      el('div', { class: 'stack' }, section('이전 시작 기록', [
        definitions([
          ['원본 ID', String(archive.originId)], ['시작일', C.koDate(archive.localDate)], ['환경 실천', record.action],
          ['감정', [record.mood?.emoji, record.mood?.label].filter(Boolean).join(' ')],
          ['감정의 색', [record.color?.name, record.color?.hex].filter(Boolean).join(' ')], ['자연 관찰', record.nature],
          ['원본 상태', { completed: '이전 30일 인증 완료', 'in-progress': '이전 진행 중' }[record.status] || record.status],
          ['3회 시리즈', seriesName ? seriesName + ' · 가져온 기록 ' + seriesCount + '건' : ''],
          ['구버전 추천 문장', record.quote], ['구버전 추천 카드', [record.card?.title, record.card?.msg].filter(Boolean).join(' · ')],
        ]),
        photo(record.photo),
        buttons(button('이 실천으로 새 루틴 만들기', () => openNew('general', (record.action || '').slice(0, 240), 'records'), 'primary')),
      ]), previous));
  }

  function notFound(kind) {
    return el('div', { class: 'page narrow' }, pageHead(kind + '을 찾을 수 없어요.'),
      buttons(button('내 기록으로', openRecords, 'primary')));
  }

  function routineInfo(routine) {
    const frequency = routine.frequency;
    const days = frequency.type === 'weekdays' ? ' · ' + frequency.daysOfWeek.map(day => M.WEEKDAYS[day]).join('·') : '';
    return definitions([
      ['시작일', U.todayText(routine.startLocalDate)], ['시작 경로', M.SOURCES[routine.source]], ['워크숍 코드', routine.programCode],
      ['실천 빈도', M.FREQUENCIES[frequency.type] + days], ['이번 목표', M.GOALS[routine.goal]],
      ['카드 연결', O.cardLabel(routine.card)], ['처음 고른 감정', routine.emotion.labels.join(' · ')],
      ['감정의 색', M.COLORS[routine.emotion.color]?.[0]],
      ['감정의 강도', routine.emotion.intensity == null ? '' : routine.emotion.intensity + ' / 5'],
      ['나를 이해하는 한 줄', routine.selfNote], ['자연 관찰', routine.natureNote],
    ]);
  }

  function checkinList(routine) {
    const history = [...routine.checkins].sort((a, b) => b.localDate.localeCompare(a.localDate));
    return section('다시 돌아온 기록', history.length ? [
      paragraph(history.length + '개의 체크인을 남겼어요.', 'muted'),
      el('ul', { class: 'timeline' }, history.map(item => el('li', {},
        el('div', {}, el('strong', {}, C.koDate(item.localDate)), el('span', { class: 'tag quiet' }, M.OUTCOMES[item.outcome])),
        item.emotionLabels.length ? paragraph(item.emotionLabels.join(' · '), 'small muted') : null,
        item.card ? paragraph(O.cardLabel(item.card), 'small muted') : null,
        item.note ? paragraph(item.note, 'pre-line') : null,
        buttons(button('체크인 수정', () => checkin(routine.id, item.localDate), 'ghost',
          { 'aria-label': C.koDate(item.localDate) + ' 체크인 수정' }))))),
    ] : paragraph('해본 날, 어려웠던 날, 쉰 날을 편하게 남겨 보세요.', 'muted'));
  }

  function reviewList(routine) {
    return section('7일·30일 돌아보기', [
      paragraph('기준일 전후에 원하는 날 돌아볼 수 있어요.', 'muted'),
      el('div', { class: 'reflection-list' }, [7, 30].map(day => {
        const entry = routine.reflections['day' + day];
        return el('div', { class: 'reflection-item' },
          heading(3, C.DAY_LABELS[day]),
          paragraph('기준일 ' + C.koDate(C.addDays(routine.startLocalDate, day)), 'small muted'),
          entry ? paragraph(M.reflectionTiming(routine, entry).label, 'small muted') : null,
          entry ? el('details', {}, el('summary', {}, '회고 보기 · ' + C.koDate(entry.selectedDate)),
            definitions([...O.reflectionDates(routine, entry), ...O.reflectionRows(entry)])) : null,
          buttons(
            button(entry ? C.DAY_LABELS[day] + ' 수정' : C.DAY_LABELS[day] + ' 기록', () => reflection(routine.id, day)),
            entry ? button(C.DAY_LABELS[day] + ' 카드', () => receipt(routine.id, day), 'ghost') : null,
          ));
      })),
    ]);
  }

  function detail(routine) {
    if (!routine) return notFound('루틴');
    const hasReflection = [7, 30].find(day => routine.reflections['day' + day]);
    const today = C.localDate();
    const hasToday = routine.checkins.some(entry => entry.localDate === today);
    return el('div', { class: 'page' },
      pageHead(routine.name, '', button('← 내 기록', openRecords, 'back ghost')),
      el('div', { class: 'stack' },
        el('section', { class: 'card-surface detail-lead' }, statusChip(routine),
          paragraph(routine.groundAction, 'pre-line'),
          buttons(
            routine.status === 'active' ? button(hasToday ? '오늘 체크인 수정' : '오늘 30초 체크인', () => checkin(routine.id), 'primary') : null,
            button('기록카드', () => receipt(routine.id)),
            routine.source === 'workshop' && hasReflection ? button('운영자에게 후속 실천 제출', () => receipt(routine.id, hasReflection, 'workshop')) : null,
          )),
        el('div', { class: 'detail-grid' }, checkinList(routine), reviewList(routine)),
        section('루틴 정보', [
          routineInfo(routine),
          buttons(
            button('루틴 수정', () => navigate('form', { id: routine.id, source: routine.source })),
            routine.status === 'active' ? button('일시중지', () => changeStatus(routine.id, 'paused')) : null,
            routine.status !== 'active' ? button('다시 시작하기', () => changeStatus(routine.id, 'active')) : null,
            routine.status !== 'ended' ? button('루틴 마치기', () => confirmEnd(routine.id)) : null,
            routine.source === 'workshop' ? button('7일·30일 일정 저장', () => C.download(O.calendar(routine),
              'REESG_마음루틴_회고일정.ics', 'text/calendar;charset=utf-8')) : null,
          ),
          el('details', {}, el('summary', {}, '루틴 삭제'), paragraph('이 루틴의 체크인과 회고도 함께 삭제돼요.', 'small muted'),
            buttons(button('이 루틴 삭제', () => confirmDelete(routine), 'danger'))),
        ])));
  }

  function formView() {
    const routine = route.id ? findRoutine(route.id) : null;
    if (route.id && !routine) return notFound('루틴');
    const { source, seed, goBack } = route;
    const onBack = routine ? () => openRoutine(routine) : () => navigate(goBack === 'records' ? 'records' : 'home');
    const { form, skip } = F.routineForm({
      routine, source, program: routine ? routine.programCode : program, seed, onBack, onSave: async fields => {
        if (routine) {
          await updateRoutine(routine.id, current => {
            const profile = item => [
              item.name, item.goal, item.frequency, item.card, item.emotion, item.selfNote, item.groundAction, item.natureNote,
            ];
            C.invariant(JSON.stringify(profile(current)) === JSON.stringify(profile(routine)),
              '다른 탭에서 루틴이 수정됐어요. 이 화면을 닫고 다시 열어 주세요.');
            return { ...current, ...fields };
          });
          openRoutine(routine);
          flash('루틴을 수정했어요.');
          return;
        }
        const next = M.newRoutine(source, source === 'workshop' ? program : null, fields);
        await commit(current => {
          C.invariant(current.routines.length < M.ROUTINE_LIMIT, '이 브라우저의 루틴 저장 한도에 도달했어요.');
          return { ...current, routines: [next, ...current.routines] };
        });
        openRoutine(next);
        flash('마음루틴을 저장했어요.');
      },
    });
    return el('div', { class: 'page narrow' },
      pageHead(routine ? '마음루틴 수정' : '마음루틴 만들기',
        routine ? M.SOURCES[routine.source] : M.SOURCES[source], button('← 돌아가기', onBack, 'back ghost')),
      source === 'card' ? null : buttons(skip), form);
  }

  function findRoutine(id) { return state.routines.find(item => item.id === id); }

  async function commit(change) {
    state = await S.update(change);
    if (state.migration) storageError = '';
    renderBanner();
  }

  async function updateRoutine(id, change) {
    await commit(current => {
      const index = current.routines.findIndex(item => item.id === id);
      C.invariant(index >= 0, '루틴을 찾을 수 없어요. 다른 탭에서 삭제됐는지 확인해 주세요.');
      const next = current.routines.slice();
      next[index] = M.validateRoutine({ ...change(next[index]), updatedAt: new Date().toISOString() });
      return { ...current, routines: next };
    });
  }

  async function freshRoutine(id) {
    state = await S.load();
    const item = findRoutine(id);
    C.invariant(item, '이 루틴을 찾을 수 없어요.');
    return item;
  }

  async function checkin(id, date = C.localDate()) {
    try {
      const routine = await freshRoutine(id);
      C.invariant(date >= routine.startLocalDate, '기기의 달력과 루틴 시작일을 확인해 주세요.');
      showDialog('오늘 30초 체크인', F.checkinForm(routine, date, async (fields, expected) => {
        await updateRoutine(id, latest => {
          const index = latest.checkins.findIndex(item => item.localDate === fields.localDate);
          const current = latest.checkins[index];
          C.invariant(JSON.stringify(current) === JSON.stringify(expected), '다른 탭에서 해당 날짜의 체크인이 바뀌었어요. 이 화면을 닫고 다시 열어 주세요.');
          C.invariant(current || latest.status === 'active', '루틴을 다시 시작하면 새 체크인을 기록할 수 있어요.');
          C.invariant(current || latest.checkins.length < M.CHECKIN_LIMIT, '이 루틴의 체크인 저장 한도에 도달했어요.');
          const result = M.recordCheckin(current, fields);
          const checkins = latest.checkins.slice();
          if (current) checkins[index] = result;
          else checkins.push(result);
          return { ...latest, checkins };
        });
        dialog.close();
        render();
        flash('체크인을 저장했어요.');
      }));
    } catch (error) {
      flash(U.errorMessage(error));
    }
  }

  async function reflection(id, day) {
    try {
      const routine = await freshRoutine(id);
      showDialog(C.DAY_LABELS[day], F.reflectionForm(routine, day, async (fields, expected) => {
        const slot = 'day' + day;
        await updateRoutine(id, latest => {
          C.invariant(JSON.stringify(latest.reflections[slot]) === JSON.stringify(expected),
            '다른 탭에서 회고가 바뀌었어요. 이 화면을 닫고 다시 열어 주세요.');
          return { ...latest, reflections: { ...latest.reflections, [slot]: M.recordReflection(latest.reflections[slot], fields) } };
        });
        dialog.close();
        render();
        flash('돌아보기 기록을 저장했어요.');
      }));
    } catch (error) {
      flash(U.errorMessage(error));
    }
  }

  async function receipt(id, day = 0, mode = 'private') {
    try {
      const routine = await freshRoutine(id);
      showDialog('마음루틴 기록카드', ReesgCards.build(routine, day, mode, flash));
    } catch (error) {
      flash(U.errorMessage(error));
    }
  }

  async function changeStatus(id, status) {
    try {
      await updateRoutine(id, current => ({ ...current, status, statusChangedAt: new Date().toISOString() }));
      if (dialog.open) dialog.close();
      render();
      flash({ active: '이 루틴을 다시 시작했어요.', paused: '루틴을 잠시 쉬기로 했어요.', ended: '루틴을 마쳤어요.' }[status]);
    } catch (error) {
      flash(U.errorMessage(error));
    }
  }

  function confirmEnd(id) {
    showDialog('이 루틴을 마칠까요?', [
      paragraph('남긴 기록은 계속 볼 수 있고, 원할 때 다시 시작할 수 있어요.'),
      buttons(button('루틴 마치기 확인', () => changeStatus(id, 'ended'), 'primary')),
    ]);
  }

  function confirmDelete(routine) {
    const error = U.errorNode();
    const form = el('form', { class: 'form-fields' }, paragraph(routine.name), paragraph('이 루틴과 체크인·회고를 삭제할까요?'),
      error, buttons(U.submit('루틴 삭제 확인')));
    showDialog('이 루틴 삭제', U.bindForm(form, async () => {
      await commit(current => ({ ...current, routines: current.routines.filter(item => item.id !== routine.id) }));
      openRecords();
      flash('루틴을 삭제했어요.');
    }, error));
  }

  function migrationReport() {
    const report = state.migration;
    if (!report) return paragraph('이 기기에 이전 트래커 기록이 있으면 처음 열 때 여기에 복사해요.', 'muted');
    if (report.status === 'blocked') return notice('v3 기록을 삭제한 상태예요. 이전 원본을 다시 가져오려면 아래 버튼을 직접 눌러 주세요.');
    if (report.status === 'invalid') return notice('이전 기록을 읽지 못했어요. 원본 JSON을 저장해 확인할 수 있어요.', true);
    const issues = Object.entries(report.issues).map(([key, count]) => key + ' ' + count + '건').join(', ');
    return definitions([
      ['이전 원본', report.sourceCount + '건'], ['이관 전 → 후', report.beforeCount + ' → ' + report.afterCount + '건'],
      ['이번에 복사', report.added + '건'], ['건너뛴 중복', report.duplicates + '건'], ['이관 실패', report.failed + '건'],
      ['확인할 원본 행', report.failedRows.join(', ')], ['없거나 형식이 맞지 않은 필드', issues || '없음'],
    ]);
  }

  function requestBackup(original = false) {
    const message = original ?
      '이전 원본 JSON에는 감정·회고·사진이 들어 있을 수 있어요. 파일을 개인적으로 보관해 주세요.' :
      '전체 JSON 백업에는 감정·개인 메모·회고·사진이 들어 있을 수 있어요. 파일을 개인적으로 보관해 주세요. CSV는 열람용이며 복원에는 JSON이 필요해요.';
    showDialog(original ? '이전 원본 JSON 저장' : '전체 JSON 백업', [
      paragraph(message),
      buttons(button('확인하고 JSON 저장', async () => {
        const saved = original ? exportLegacy() : await exportV3('json');
        if (saved) dialog.close();
      }, 'primary')),
    ]);
  }

  async function exportV3(format) {
    try {
      const current = await S.load();
      if (format === 'json') C.download(M.backup(current), 'REESG_마음루틴_백업_' + C.localDate() + '.json', 'application/json;charset=utf-8');
      if (format === 'csv') C.download(O.personalCSV(current), 'REESG_마음루틴_개인기록_' + C.localDate() + '.csv', 'text/csv;charset=utf-8');
      return true;
    } catch (error) {
      flash(U.errorMessage(error));
    }
  }

  function exportLegacy() {
    try {
      const raw = S.legacyRaw();
      C.invariant(raw !== null, '이 브라우저에 이전 트래커 원본이 없어요.');
      C.download(raw, 'REESG_그린영수증_이전원본.json', 'application/json;charset=utf-8');
      return true;
    } catch (error) {
      flash(U.errorMessage(error));
    }
  }

  async function reimportLegacy() {
    try {
      state = await S.reimport();
      storageError = '';
      render();
      const report = state.migration;
      flash(report.status === 'invalid' ? '이전 원본의 JSON 형식을 읽지 못했어요.' :
        report.added ? '이전 기록 ' + report.added + '건을 가져왔어요.' : '새로 가져올 이전 기록이 없어요.');
    } catch (error) {
      flash(U.errorMessage(error));
    }
  }

  function restore() {
    const error = U.errorNode();
    const file = el('input', { type: 'file', name: 'backup', accept: '.json,application/json', required: true });
    const form = el('form', { class: 'form-fields' },
      paragraph('선택한 v3 백업으로 이 기기의 마음루틴 기록을 교체해요. 교체 전에 현재 기록을 백업할 수 있어요.'),
      U.field('마음루틴 v3 JSON', file),
      U.choice('현재 v3 기록을 백업 파일의 내용으로 교체하는 데 동의해요.', 'confirmed', 'yes'),
      error, buttons(U.submit('백업 내용으로 복원')));
    showDialog('JSON 백업 복원', U.bindForm(form, async data => {
      C.invariant(data.has('confirmed'), '현재 기록 교체에 동의해 주세요.');
      const selected = file.files[0];
      C.invariant(selected && selected.size > 0 && selected.size <= M.BACKUP_LIMIT, '32MiB 이내의 JSON 파일을 선택해 주세요.');
      const next = M.parseBackup(await selected.text());
      await commit(() => next);
      storageError = '';
      dialog.close();
      render();
      flash('백업에서 루틴 ' + next.routines.length + '개와 이전 기록 ' + next.archives.length + '건을 복원했어요.');
    }, error));
  }

  function wipe() {
    const error = U.errorNode();
    const form = el('form', { class: 'form-fields' },
      paragraph('v3 루틴과 가져온 이전 기록을 모두 지워요. 기존 그린영수증의 원본은 이전 앱에 남고, 직접 요청할 때 다시 가져올 수 있어요.'),
      U.field('삭제를 확인하려면 “삭제”를 입력해 주세요.', U.text('confirm', '', { required: true, maxlength: 10, autocomplete: 'off' })),
      error, buttons(U.submit('v3 기록 전체 삭제')));
    showDialog('기기에서 v3 기록 모두 삭제', U.bindForm(form, async data => {
      C.invariant(U.value(data, 'confirm') === '삭제', '“삭제”를 입력하면 지울 수 있어요.');
      state = await S.wipe();
      storageError = '';
      dialog.close();
      render();
      flash('v3 기록을 모두 삭제했어요. 이전 앱 원본은 보존했어요.');
    }, error));
  }

  function settings() {
    return el('div', { class: 'page narrow' }, pageHead('설정과 도움말'),
      el('div', { class: 'stack' },
        section('이 기기에 저장한 기록', [
          paragraph('내 기록은 이 기기 브라우저에 저장되며 자동 동기화되지 않습니다. 브라우저 데이터 삭제, 시크릿 모드 종료, 기기 교체로 기록이 사라질 수 있어요.'),
          paragraph('이 기기의 저장은 암호화되지 않으며, 같은 기기와 브라우저를 쓰는 사람이 볼 수 있어요. 기관에 제출한 자료와 이 기기의 기록은 따로 관리되며, 기관 담당자나 운영자는 이 기기의 기록을 볼 수 없어요.', 'small muted'),
          buttons(button('전체 JSON 백업', () => requestBackup(), 'primary'), button('JSON 백업 복원', restore),
            button('개인 CSV 저장', () => exportV3('csv'))),
          paragraph('사진과 전체 복원 정보는 JSON에 들어갑니다. CSV는 개인 열람용이에요.', 'small muted'),
          el('details', {}, el('summary', {}, '저장된 기록 삭제'), buttons(button('v3 기록 전체 삭제', wipe, 'danger'))),
        ]),
        section('이전 그린영수증 이관', [
          migrationReport(), buttons(button('이전 기록 다시 가져오기', reimportLegacy),
            button('이전 원본 JSON 저장', () => requestBackup(true))),
        ]),
        section('감정카드와 함께 쓰기', [
          paragraph('실물 카드에서 E·S·G 단계와 코드, 제목을 확인해 마음루틴에 적어 보세요. 여러 날 같은 카드로 실천을 이어가거나 오늘 고른 카드를 체크인에 연결할 수 있어요.'),
          definitions([['E · Emotion', '지금 느끼는 감정에 이름 붙이기'], ['S · Self', '내게 필요한 것이 무엇인지 생각해 보기'],
            ['G · Ground', '오늘 할 수 있는 작은 실천 정하기']]),
        ]),
        section('공유와 문의', [
          paragraph('RE:ESG 마음루틴은 감정 인식, 자기 이해 및 일상적 실천을 돕는 교육 콘텐츠입니다. 심리검사, 의학적 진단, 전문 상담 또는 치료를 대체하지 않습니다.'),
          paragraph('기록카드와 실천 요약에서 선택한 항목만 공유 링크에 들어갑니다. 공유 링크의 내용은 암호화되지 않아요.'),
          paragraph('워크숍 후속 기록은 원할 때 운영자가 안내한 경로로 직접 제출할 수 있어요.'),
          buttons(link('기관 문의 폼 ↗', C.INQUIRY), el('a', { class: 'btn ghost', href: 'mailto:amadolab.official@gmail.com' }, '아마도랩 이메일')),
        ]),
        section('RE:ESG 다른 공간', [
          buttons(link('RE:ESG 공식 홈페이지 ↗', C.HOME)),
          paragraph('오늘의 마음을 조금 더 편안하게 만나고 싶다면 마음정원에서 작은 휴식을 경험해 보세요.'),
          buttons(link('마음정원 ↗', C.MINDGARDEN)),
          paragraph('마음정원과 마음루틴의 기록은 서로 연결되지 않아요.', 'small muted'),
          paragraph('교육기관 및 공공·복지기관을 위한 프로그램 소개와 교육교구 도입 안내를 확인할 수 있습니다.'),
          buttons(link('RE:ESG 기관용 안내 허브 ↗', C.HUB)),
        ])));
  }

  function practicePage() {
    return ReesgPractice.page(demoState || state, {
      demo: !!demoState, standalone, now: () => new Date(), flash, showDialog, navigate, openRoutine, rerender: () => render(),
      toggleDemo: () => {
        demoState = demoState ? null : ReesgPractice.demoState();
        render(true);
      },
    });
  }

  function renderBanner() {
    const report = state.migration;
    banner.replaceChildren();
    if (standalone && location.protocol !== 'file:') {
      banner.append(notice('이 화면은 단일 파일 체험본이에요. 배포용 index.html이 아니며, 실제 /tracker/ 사이트와 기록이 따로 저장돼요.', true));
    }
    if (storageError) banner.append(notice(storageError, true));
    if (route.page !== 'home' || !report || storageError) return;
    if (report.status === 'invalid') {
      banner.append(notice('이전 기록을 읽지 못했어요. 설정에서 원본 JSON을 저장할 수 있어요.', true));
    } else if (report.added) {
      banner.append(notice('이전 기록을 가져왔어요. 내 기록에서 ' + report.afterCount + '건을 확인할 수 있어요.' +
        (report.failed ? ' 설정에 이관하지 못한 기록을 표시했어요.' : '')));
    }
  }

  const pages = {
    home, records, settings, practice: practicePage, form: formView,
    detail: () => detail(findRoutine(route.id)),
    archive: () => archiveDetail(state.archives.find(item => item.id === route.id)),
  };

  function render(focus = false) {
    if (shareScreen) return;
    const active = ['detail', 'archive'].includes(route.page) ? 'records' : route.page === 'form' ? 'home' : route.page;
    for (const node of nav.querySelectorAll('button')) {
      if (node.dataset.page === active) node.setAttribute('aria-current', 'page');
      else node.removeAttribute('aria-current');
    }
    renderBanner();
    screen.replaceChildren(pages[route.page]());
    if (focus) focusScreen();
  }

  async function initialize() {
    if (!init) init = S.initialize().then(result => {
      state = result.state;
      if (result.legacyError) storageError = '이전 기록을 읽거나 이관하지 못했어요. ' + U.errorMessage(result.legacyError);
    }).catch(error => {
      storageError = U.errorMessage(error);
    }).finally(() => { ready = true; });
    await init;
    render();
  }

  function openShare() {
    shareScreen = true;
    if (dialog.open) dialog.close();
    nav.hidden = true;
    banner.replaceChildren();
    try {
      const { payload } = C.readShare(location.href);
      screen.replaceChildren(el('div', { class: 'page narrow stack' }, U.receipt(O.sharedReceipt(payload), true),
        payload.v === 1 ? paragraph('이 주소에 들어 있는 이전 기록을 읽기 전용으로 보여드려요.', 'small muted') :
          paragraph('참여자가 선택해 공유한 기록이에요.', 'small muted'),
        payload.v === 3 ? paragraph(C.PRACTICE_NOTICE, 'small muted') : null,
        buttons(button('내 마음루틴으로', () => navigate('home')))));
    } catch (error) {
      screen.replaceChildren(el('div', { class: 'page narrow' }, pageHead('공유 카드를 열 수 없어요.', U.errorMessage(error)),
        buttons(button('내 마음루틴으로', () => navigate('home'), 'primary'))));
    }
    focusScreen();
  }

  document.getElementById('brand').addEventListener('click', () => navigate('home'));
  nav.addEventListener('click', event => {
    const node = event.target.closest('button[data-page]');
    if (node) navigate(node.dataset.page);
  });
  addEventListener('hashchange', () => {
    if (location.hash.startsWith('#share=')) openShare();
    else if (shareScreen) navigate('home');
  });
  if (location.hash.startsWith('#share=')) openShare();
  else void initialize();

  if ('serviceWorker' in navigator && ['http:', 'https:'].includes(location.protocol) &&
      !document.documentElement.hasAttribute('data-standalone')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // The online app stays usable when offline caching is unavailable.
    });
  }
})();
