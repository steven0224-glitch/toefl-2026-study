/* app.js — 라우터 · 홈 · 학습 허브 · 모의고사 허브 · 계산기 · 설정 · 레이아웃 프로브 */
(function () {
  'use strict';
  var el = UI.el, card = UI.card, clear = UI.clear;

  var curPage = 'home', curSec = 'reading';
  var TABS = ['home', 'study', 'mock', 'review', 'plan'];
  var TAB_OF = { home: 'home', study: 'study', sec: 'study', guide: 'study', drill: 'study',
    result: 'study', flash: 'study', mock: 'mock', calc: 'mock', review: 'review', vocab: 'review', vocabdict: 'review',
    plan: 'plan', settings: 'home' };

  function go(name) {
    /* 진행 중인 드릴·모의고사를 내비 탭으로 이탈하려 하면 확인 후 정리 —
       세션이 숨은 채 살아남아 타이머·녹음이 좀비로 도는 것을 막는다 */
    if (!leaveGuard(name)) return;
    Eng.TTS.cancel();
    var pages = document.querySelectorAll('.page');
    for (var i = 0; i < pages.length; i++) {
      pages[i].classList.toggle('on', pages[i].dataset.page === name);
    }
    curPage = name;
    var tab = TAB_OF[name] || 'home';
    var nav = document.querySelectorAll('.nav button');
    for (var j = 0; j < nav.length; j++) nav[j].classList.toggle('on', nav[j].dataset.nav === tab);
    window.scrollTo(0, 0);
    syncPheadLift(true);   // 탭 전환 직후 스냅 동기화 — 트랜지션을 태우면 새 페이지 헤더가 잠깐 페이드돼 깜빡여 보인다
    if (name === 'home') renderHome();
    if (name === 'study') renderStudy();
    if (name === 'sec') renderSec(curSec);   // sync pull 후 섹션 화면도 새 진도로 재렌더
    /* 모의고사 진행 중에는 안내/라우팅 화면이 이 페이지를 쓰므로 허브를 다시 그리지 않는다 */
    if (name === 'mock' && !(window.Mock && Mock.isRunning())) renderMock();
    if (name === 'review') Views.renderReview();
    if (name === 'plan') Views.renderPlan();
    if (name === 'settings') renderSettings();
    if (name === 'calc') renderCalc();
  }

  /* 탭·뒤로가기 전용 — View Transition 크로스페이드로 이전 화면이 자연스럽게 물러난다.
     go() 는 동기 계약을 유지해야 하므로(드릴 러너·__probeAll 이 직후 DOM 을 읽는다) 감싸지 않는다.
     confirm 가드는 스냅샷 밖에서 먼저 처리 — 다이얼로그가 전환을 얼리지 않게. */
  function goVT(name) {
    /* flash 진입/이탈은 크로스페이드를 건너뛴다 — 근본 원인 추정: 플래시카드는 3D transform(rotateY,
       preserve-3d)이 활성 상태로 스냅샷될 수 있는 유일한 페이지다. iPad Safari(WebKit)의 View
       Transitions 는 비교적 신생 기능이라 3D transform 콘텐츠를 낀 스냅샷/합성에서 전환이
       제대로 정리되지 않고 잔여 오버레이가 남아 다음 페이지 클릭을 먹는 사례가 보고돼 있다 —
       홈 달력 클릭 무반응(핸들러 미발화, 콘솔 에러 없음) 재현과 정확히 들어맞는다.
       플립/플링 애니메이션 자체가 이미 충분한 모션을 주므로 여기서 크로스페이드를 잃어도 체감 손실 적다 */
    if (!document.startViewTransition || document.hidden || name === curPage || curPage === 'flash' || name === 'flash' ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) { go(name); return; }
    var guard = leaveGuard(name);
    if (!guard) return;
    var t = document.startViewTransition(function () { go(name); });
    /* 연속 탭·백그라운드 전환 시 abort 되는 게 정상 — promise reject 만 삼킨다 */
    t.ready.catch(function () {}); t.finished.catch(function () {});
  }

  /* .phead 유리 — 스크롤이 내려가 콘텐츠가 헤더 밑을 지나기 시작하면만 페이드인(.lift).
     페이드 자체는 CSS 트랜지션이 맡는다 — 여기는 classList 토글만(rAF 금지, 숨김 탭에서도 그대로 동작).
     instant=true(탭 전환 직후)는 트랜지션을 잠깐 꺼 스냅시킨다 — 안 그러면 새 페이지 헤더가 이전 스크롤 상태에서
     한 번 더 페이드돼 깜빡인다. 페이지마다 .phead 가 여러 개(정적 마크업, 탭 전환에도 파괴 안 됨)라 전부 토글 */
  function syncPheadLift(instant) {
    var lifted = window.scrollY > 6;
    var heads = document.querySelectorAll('.phead');
    for (var i = 0; i < heads.length; i++) {
      var h = heads[i];
      if (instant) h.style.transition = 'none';
      h.classList.toggle('lift', lifted);
      if (instant) { h.offsetHeight; h.style.transition = ''; }   // 강제 reflow — 스냅 커밋 (rAF 미사용)
    }
  }

  /* 진행 중 세션 이탈 확인 — 통과 시 세션 정리까지 마치고 true */
  function leaveGuard(name) {
    if (name === 'drill') return true;
    var inDrill = window.Drills && Drills.current();
    var inMock = window.Mock && Mock.isRunning();
    if (inDrill || (inMock && name !== 'mock' && name !== 'result')) {
      var msg = inMock ? '모의고사가 진행 중입니다. 중단할까요? 중단해도 푼 문항의 진도·오답 기록은 남습니다. 밴드 산출만 되지 않습니다.'
        : '진행 중인 드릴을 중단할까요?';
      if (!confirm(msg)) return false;
      if (window.Drills) Drills.stop();
      if (inMock) Mock.discard();
    }
    return true;
  }

  function goSec(key) { curSec = key; renderSec(key); go('sec'); }

  /* ===================== 홈 ===================== */
  function renderHome() {
    var body = clear(UI.$('#home-body'));
    calCur = null;                       // 전면 재렌더 시 달력은 현재 달로 복귀
    var S = Store.S;
    var last = S.mocks.filter(function (m) { return m && m.bands; })[0];
    /* 종합 밴드(overall)가 없으면 섹션 모의만 있는 것 — 아래 표기 둘 다(D-day 갭·최근 밴드 카드) 이 문자열을 공유해
       "모의 기록 없음"과 실제 섹션 밴드가 한 화면 안에서 모순되지 않게 한다 */
    var lastOverall = last && last.overall != null ? last.overall : null;
    var lastSecStr = last && lastOverall == null
      ? Object.keys(last.bands || {}).map(function (k) { return last.bands[k].toFixed(1); }).join('/') : null;

    /* D-day · 목표 밴드 — 시험이라는 목적지를 홈 최상단에 고정 */
    var st = S.settings;
    if (st.examDate) {
      var dleft = Store.dayDiff(Store.today(), st.examDate);
      var lastB = lastOverall;   // 목표 달성 여부는 종합 밴드로만 판단 — 섹션 밴드로 비교하면 오도
      var gapTxt, gapCls = '';
      if (st.goalBand == null) gapTxt = '목표 밴드 미설정';
      else if (lastB == null && lastSecStr) gapTxt = '목표 ' + st.goalBand.toFixed(1) + ' · 풀 모의 기록 없음 · 최근 섹션 밴드 ' + lastSecStr;
      else if (lastB == null) gapTxt = '목표 ' + st.goalBand.toFixed(1) + ' · 모의 기록 없음';
      else if (lastB >= st.goalBand) { gapTxt = '목표 ' + st.goalBand.toFixed(1) + ' 도달'; gapCls = 'ok'; }
      else { gapTxt = '목표 ' + st.goalBand.toFixed(1) + ' · 최근 ' + lastB.toFixed(1); gapCls = 'warn'; }
      body.appendChild(el('button', {
        class: 'card', style: 'width:100%;text-align:left', onclick: function () { goVT('settings'); }
      }, el('div', { class: 'spread' }, [
        el('div', {}, [
          el('div', { class: 'num', style: 'font-size:var(--f28);font-weight:700;line-height:1.1',
            text: dleft > 0 ? 'D-' + dleft : dleft === 0 ? 'D-DAY' : '시험일 경과' }),
          el('div', { class: 'meta', text: '시험일 ' + st.examDate })
        ]),
        el('div', { style: 'text-align:right' }, [
          el('span', { class: 'tag ' + gapCls, text: gapTxt }),
          st.goalBand != null && lastB != null && lastB < st.goalBand
            ? el('div', { class: 'meta', style: 'margin-top:6px', text: (st.goalBand - lastB).toFixed(1) + ' 남음' }) : null
        ])
      ])));
    } else {
      body.appendChild(el('button', {
        class: 'card', style: 'width:100%;text-align:left', onclick: function () { goVT('settings'); }
      }, el('div', { class: 'spread' }, [
        el('div', {}, [
          el('b', { text: '시험일 · 목표 밴드 설정' }),
          el('div', { class: 'meta', style: 'margin-top:2px', text: 'D-day와 목표까지 남은 갭을 여기서 추적합니다' })
        ]),
        el('span', { class: 'chev', text: '›' })
      ])));
    }

    /* 스트릭 + 주간 */
    var streakCard = card(null);
    streakCard.appendChild(el('div', { class: 'spread', style: 'margin-bottom:12px' }, [
      el('div', {}, [
        el('div', { style: 'font-size:var(--f28);font-weight:700;line-height:1.1' }, [
          el('span', { class: 'num', text: S.streak.days }), el('span', { style: 'font-size:var(--f16)', text: '일 연속' })
        ]),
        el('div', { class: 'meta', text: S.streak.last ? '마지막 학습 ' + S.streak.last : '아직 학습 기록이 없습니다' })
      ]),
      el('span', { class: 'tag ' + (S.streak.history[Store.today()] ? 'ok' : ''),
        text: S.streak.history[Store.today()] ? '오늘 ' + S.streak.history[Store.today()] + '건' : '오늘 미완' })
    ]));
    streakCard.appendChild(monthCal());
    body.appendChild(streakCard);
    /* 전체 재렌더 경로 — 열린 상태로 그냥 나타나면 되므로 daywrap 은 open 클래스 포함해 렌더 */
    if (calSel) body.appendChild(el('div', { class: 'daywrap open' }, dayCard(calSel)));

    /* 최근 밴드 / 누적 — last 는 상단 D-day 카드와 공용 (기형 백업 항목은 filter 로 방어) */
    var g2 = el('div', { class: 'grid2' });
    g2.appendChild(card(null, el('div', { class: 'stat' }, [
      el('div', { class: 'v num', text: lastOverall != null ? lastOverall.toFixed(1) : (lastSecStr || '—') }),
      el('div', { class: 'k', text: last ? (lastOverall != null ? '최근 종합 밴드' : '최근 섹션 밴드') : '모의고사 기록 없음' })
    ])));
    var totalAnswered = 0;
    Object.keys(S.progress).forEach(function (k) { totalAnswered += S.progress[k].total || 0; });
    g2.appendChild(card(null, el('div', { class: 'stat' }, [
      el('div', { class: 'v num', text: totalAnswered }),
      el('div', { class: 'k', text: '누적 풀이 문항' })
    ])));
    body.appendChild(g2);

    /* 오늘 할 일 — 주 단위 플랜을 요일 단위로 쪼갠다.
       ① 이번 주 태스크 중 오늘 요일(dayIdx) 1개 — 플랜 페이지와 같은 'w{n}-t{i}' 키를 공유해 왕복 일관.
       ② 고정 주간 프로토콜 중 오늘 요일에 해당하는 항목 — 날짜별 독립 키(S.plan.daily)로 체크. */
    var todo = [];
    var dayIdx = (new Date().getDay() + 6) % 7;   // 월0…일6
    if (S.plan.startDate) {
      var wkn = Store.planWeek();
      var w = window.PLAN_TEMPLATE[wkn - 1];
      var wkey = 'w' + w.n + '-t' + dayIdx;
      todo.push({ t: Views.taskText(w.tasks[dayIdx]), done: !!S.plan.checks[wkey], toggle: function () {
        if (S.plan.checks[wkey]) delete S.plan.checks[wkey]; else S.plan.checks[wkey] = true;
      } });
      var dateKey = Store.today();
      (window.PLAN_PROTOCOL || []).forEach(function (p, i) {
        if (!protocolToday(i, dayIdx, wkn)) return;
        var dkey = 'p' + i;
        todo.push({ t: p.t, done: !!(S.plan.daily[dateKey] || {})[dkey], toggle: function () {
          var d = S.plan.daily[dateKey] || (S.plan.daily[dateKey] = {});
          if (d[dkey]) delete d[dkey]; else d[dkey] = true;
        } });
      });
    }
    var tc = card(null, el('div', { class: 'ctitle' }, [
      el('span', { text: '오늘 할 일' }),
      el('span', { class: 'meta', text: S.plan.startDate ? Store.planWeek() + '주차 · ' + '월화수목금토일'[dayIdx] + '요일' : '' })
    ]));
    if (!S.plan.startDate) {
      tc.appendChild(el('div', { class: 'hint', style: 'margin-bottom:10px', text: '8주 플랜을 시작하면 오늘 해야 할 과업이 여기 표시됩니다.' }));
      tc.appendChild(el('button', { class: 'btn pri wide', text: '플랜 시작하기', onclick: function () { go('plan'); } }));
    } else {
      todo.forEach(function (o) {
        var cb = el('input', { type: 'checkbox' });
        cb.checked = o.done;
        var row = el('label', { class: 'lrow todo-row' + (o.done ? ' done' : ''), style: 'cursor:pointer' }, [
          cb, el('div', { class: 'lt' }, el('b', { class: 'todo-txt', text: o.t }))
        ]);
        /* 수술적 토글 — renderHome() 재호출 없이 이 행의 클래스만 바꿔 취소선 애니메이션이 보이게 한다.
           전체 재렌더 경로에서는 매번 o.done 을 상태에서 새로 읽으므로 체크 표시가 자동 복원된다. */
        cb.addEventListener('change', function () {
          o.toggle(); Store.save();
          row.classList.toggle('done', cb.checked);
        });
        tc.appendChild(row);
      });
      if (todo.length && todo.every(function (o) { return o.done; })) {
        tc.appendChild(el('div', { class: 'hint', style: 'margin-top:10px', text: '오늘 할 일을 모두 완료했습니다. 모의고사로 점검해 보세요.' }));
      }
    }
    body.appendChild(tc);

    /* 오늘 복습 — 틀렸던 문항이 간격(1·3·7·14일) 만기에 도달했을 때만 */
    var dueN = srsItems().length;
    if (dueN) {
      body.appendChild(card(null, el('div', { class: 'spread' }, [
        el('div', {}, [
          el('span', { class: 'label', text: '오늘 복습' }),
          el('div', { style: 'font-weight:700;font-size:var(--f16);margin-top:4px', text: dueN + '문항 만기' }),
          el('div', { class: 'meta', text: '틀렸던 문항이 복습 주기에 돌아왔습니다' })
        ]),
        el('button', { class: 'btn sm pri', text: '시작', onclick: startSrsReview })
      ])));
    }

    /* 섹션 진도 */
    var pc = card('섹션별 진도');
    ['reading', 'listening', 'writing', 'speaking'].forEach(function (k) {
      var S2 = window.EXAM.sections[k];
      var bank = sectionBank(k);
      var pr = Store.sectionProgress(bank);
      pc.appendChild(el('button', {
        class: 'lrow', style: 'width:100%', onclick: function () { goSec(k); }
      }, [
        el('span', { class: 'tag ' + S2.cls, style: 'width:56px;justify-content:center', text: S2.ko }),
        el('div', { class: 'lt' }, el('div', { class: 'bar ' + S2.cls, style: 'margin-top:4px' }, el('i', { style: 'width:' + pr.pct + '%' }))),
        el('div', { class: 'rt num', text: pr.done + '/' + pr.total })
      ]));
    });
    body.appendChild(pc);

    /* 약점 바로가기 — 실제로 약할 때만 (85% 미만) */
    var weak = weakestType();
    if (weak && weak.acc < 0.85) {
      body.appendChild(card(null, [
        el('div', { class: 'spread' }, [
          el('div', {}, [
            el('span', { class: 'label', text: '약점 집중' }),
            el('div', { style: 'font-weight:700;font-size:var(--f16);margin-top:4px', text: window.TYPE_KO[weak.type] || weak.type }),
            el('div', { class: 'meta', text: weak.isBand
              ? '최근 자기평가 밴드 ' + weak.band.toFixed(1) + ' · ' + weak.total + '회'
              : '정답률 ' + Math.round(weak.acc * 100) + '% · ' + weak.total + '문항 풀이' })
          ]),
          el('button', { class: 'btn sm pri', text: '드릴', onclick: function () { startDrill(weak.section, weak.type, 5); } })
        ])
      ]));
    }
  }

  /* 고정 주간 프로토콜 → 요일 매핑 (PLAN_PROTOCOL 인덱스 순서 고정 전제).
     0 '월~목' 매일, 1 '금' 하루, 2 '토/일' 주말, 3 '격주'는 짝수 주차의 주말에만 추가로 뜬다. */
  function protocolToday(i, dayIdx, wkn) {
    if (i === 0) return dayIdx <= 3;
    if (i === 1) return dayIdx === 4;
    if (i === 2) return dayIdx >= 5;
    if (i === 3) return wkn % 2 === 0 && dayIdx >= 5;
    if (i === 4) return true;   // 매일 — 단어 암기(플래시카드)
    return false;
  }

  /* ===================== 월 달력 · 날짜별 회고 ===================== */
  var calCur = null;     // 보고 있는 달 (그 달 1일)
  var calSel = null;     // 선택한 날짜 'YYYY-MM-DD'
  var SEAM = 12;          // 드래그 중 현재/이웃 그리드 사이 이음새 간격(px) — 셀 gap(5px)보다 조금 넓게
  function seamOffset(dir) { return 'calc(' + (dir > 0 ? '100% + ' : '-100% - ') + SEAM + 'px)'; }

  function ymd(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
      '-' + String(d.getDate()).padStart(2, '0');
  }

  /* 라벨 — [연도 digit 슬롯×4]["년 " 고정]["월 digit 슬롯×1-2]["월" 고정]. "년"/"월"은 절대 애니메이션 없는 정적 span.
     상태는 DOM 이 아니라 calLabelState(JS) 로 보관 — 진행 중 애니메이션에 좌우되지 않고 diff 기준이 항상 확정값이다 */
  var calLabelState = null;   // { yGroup, mGroup, yDigits:[...], mDigits:[...] }

  function oneShot(node, evName, prop, cb) {
    var done = false;
    function fin() { if (done) return; done = true; cb(); }
    node.addEventListener(evName, function h(ev) {
      if (ev.target !== node || (prop && ev.propertyName !== prop)) return;
      node.removeEventListener(evName, h);
      fin();
    });
    setTimeout(fin, 700);
  }
  function digitSlot(d) {
    var s = el('span', { class: 'cch' });
    s.appendChild(el('span', { class: 'cchcur', text: d }));
    return s;
  }
  function buildCalLabel(y, m) {
    var labelEl = el('b', { class: 'callabel' });
    var yDigits = String(y).split(''), mDigits = String(m + 1).split('');
    var yGroup = el('span', { class: 'cgroup' });
    yDigits.forEach(function (d) { yGroup.appendChild(digitSlot(d)); });
    var mGroup = el('span', { class: 'cgroup' });
    mDigits.forEach(function (d) { mGroup.appendChild(digitSlot(d)); });
    labelEl.appendChild(yGroup);
    labelEl.appendChild(el('span', { class: 'cchlit', text: '년 ' }));
    labelEl.appendChild(mGroup);
    labelEl.appendChild(el('span', { class: 'cchlit', text: '월' }));
    calLabelState = { yGroup: yGroup, mGroup: mGroup, yDigits: yDigits, mDigits: mDigits };
    return labelEl;
  }
  /* 동기 finalize — 새 롤을 시작하기 전 이전 롤의 잔여물을 즉시 정리(연타 시 글리프 중첩의 원인이었다):
     남은 .cchold 제거, 제거 예약된(gone) 슬롯 제거, 진행 중이던 폭 전환은 확정폭으로 스냅 */
  function finalizeCalLabel() {
    var st = calLabelState;
    if (!st) return;
    [st.yGroup, st.mGroup].forEach(function (group) {
      [].slice.call(group.children).forEach(function (slot) {
        var ov = slot.querySelector('.cchold');
        if (ov) ov.remove();
        if (slot.dataset.gone === '1') { slot.remove(); return; }
        slot.style.transition = 'none';
        slot.style.width = '';
        slot.offsetWidth;   // 강제 reflow — 스냅 커밋 (rAF 미사용)
        slot.style.transition = '';
        slot.querySelector('.cchcur').classList.remove('ch-l', 'ch-r');
      });
    });
  }
  /* 그룹 내 위치별 diff — 같은 자리 같은 숫자는 완전 정지(년·월 그룹은 서로 독립이라 같이 움직이지 않는다).
     자릿수가 늘면(9→10월) 새 슬롯이 폭 0→1ch 로 열리며 입장, 줄면 폭을 0으로 접으며 퇴장 후 제거 */
  function rollGroup(group, newDigits, dir) {
    var slots = [].slice.call(group.children);
    var n = Math.max(newDigits.length, slots.length);
    for (var i = 0; i < n; i++) {
      var nd = i < newDigits.length ? newDigits[i] : null;
      var slot = slots[i];
      if (!slot) {
        slot = digitSlot(nd);
        slot.style.width = '0';
        group.appendChild(slot);
        slot.offsetWidth;   // 강제 reflow — 0 커밋 후 CSS 기본폭(1ch)으로 전환 발화
        slot.style.width = '';
        slot.querySelector('.cchcur').classList.add(dir > 0 ? 'ch-l' : 'ch-r');
        continue;
      }
      var cur = slot.querySelector('.cchcur');
      if (nd == null) {   // 사라지는 자리 — 폭을 0으로 접고 제거
        slot.dataset.gone = '1';
        cur.classList.add(dir > 0 ? 'chout-l' : 'chout-r');
        slot.style.width = '0';
        oneShot(slot, 'transitionend', 'width', function () { slot.remove(); });
        continue;
      }
      if (cur.textContent === nd) continue;   // 동일 숫자 — 정지
      var ov = el('span', { class: 'cchold', text: cur.textContent });
      slot.insertBefore(ov, cur);
      ov.classList.add(dir > 0 ? 'chout-l' : 'chout-r');
      cur.textContent = nd;
      cur.classList.remove('ch-l', 'ch-r');
      cur.offsetWidth;   // 강제 reflow — 새 숫자 커밋해야 진입 애니메이션이 발화 (rAF 미사용)
      cur.classList.add(dir > 0 ? 'ch-l' : 'ch-r');
      oneShot(ov, 'animationend', null, function () { ov.remove(); });
    }
  }
  function updateCalLabel(y, m, dir) {
    finalizeCalLabel();   // 동기 finalize 먼저 — 그 다음 확정 상태(calLabelState) 기준으로 diff
    var st = calLabelState;
    if (!st) return;
    var newYDigits = String(y).split(''), newMDigits = String(m + 1).split('');
    rollGroup(st.yGroup, newYDigits, dir);
    rollGroup(st.mGroup, newMDigits, dir);
    st.yDigits = newYDigits; st.mDigits = newMDigits;
  }

  /* 날짜 셀 그리드만 — switchMonth() 의 캐러셀 교체 대상. 헤더·요일행과 분리해 전환 중 정지시킨다 */
  function dayGrid(y, m) {
    var S = Store.S, today = Store.today();
    var lastDay = new Date(y, m + 1, 0).getDate();
    var cal = el('div', { class: 'cal' });
    for (var b = 0; b < new Date(y, m, 1).getDay(); b++) cal.appendChild(el('div', { class: 'd blank' }));
    for (var day = 1; day <= lastDay; day++) {
      (function (day) {
        var key = ymd(new Date(y, m, day));
        var n = S.streak.history[key] || 0;
        cal.appendChild(el('button', {
          class: 'd' + (n ? ' done' : '') + (key === today ? ' today' : '') + (key > today ? ' fut' : '') +
            (key === calSel ? ' sel' : ''),
          text: String(day),
          title: n ? key + ' · ' + n + '건' : key,
          /* 수술적 갱신 — 전체 재렌더(renderHome) 없이 셀의 sel 클래스와 daywrap 만 갈아끼운다 */
          onclick: function (e) {
            var prevSel = cal.querySelector('.d.sel');
            if (prevSel) prevSel.classList.remove('sel');
            if (calSel === key) { calSel = null; closeDayCard(); }
            else { calSel = key; e.currentTarget.classList.add('sel'); openDayCard(calSel); }
          }
        }));
      })(day);
    }
    return cal;
  }

  function monthCal() {
    var now = new Date();
    if (!calCur) calCur = new Date(now.getFullYear(), now.getMonth(), 1);
    var y = calCur.getFullYear(), m = calCur.getMonth();

    var wrap = el('div', { class: 'calwrap' });
    /* 월 이동 — 화살표·라벨·요일행은 여기 고정, switchMonth() 가 라벨 글자와 gridwrap 만 갈아끼운다 */
    wrap.appendChild(el('div', { class: 'spread', style: 'margin:4px 0 10px' }, [
      el('button', { class: 'btn sm', text: '‹', 'aria-label': '이전 달', onclick: function () { switchMonth(-1); } }),
      buildCalLabel(y, m),
      el('button', { class: 'btn sm', text: '›', 'aria-label': '다음 달', onclick: function () { switchMonth(1); } })
    ]));

    var hd = el('div', { class: 'cal', style: 'margin-bottom:5px' });
    '일월화수목금토'.split('').forEach(function (w) { hd.appendChild(el('div', { class: 'hd', text: w })); });
    wrap.appendChild(hd);

    var gridwrap = el('div', { class: 'gridwrap' });
    gridwrap.appendChild(dayGrid(y, m));
    setupSwipe(gridwrap);
    wrap.appendChild(gridwrap);
    return wrap;
  }

  /* gridwrap 을 캐러셀 이전 상태로 동기 정리 — switchMonth 시작 시, 새 드래그가 시작될 때도 재사용.
     드래그 커밋(.calnb) 이 진행 중이었다면 calCur/라벨은 이미 갱신된 뒤이므로 이웃을 그대로 승격하고 나머지는 버린다 */
  function finalizeGrid(gw) {
    var staleOverlay = gw.querySelector('.calold');
    if (staleOverlay) staleOverlay.remove();
    var staleNew = gw.querySelector('.calnew');
    if (staleNew) { while (staleNew.firstChild) gw.insertBefore(staleNew.firstChild, staleNew); staleNew.remove(); }
    var staleNb = gw.querySelector('.calnb');
    if (staleNb) {
      staleNb.classList.remove('calnb');
      staleNb.style.transform = ''; staleNb.style.transition = '';
      [].slice.call(gw.children).forEach(function (c) { if (c !== staleNb) c.remove(); });
    }
    [].slice.call(gw.querySelectorAll(':scope > .cal')).forEach(function (c) {
      c.style.transform = ''; c.style.transition = '';
    });
    gw.style.transition = 'none';
    gw.style.height = 'auto';
    gw.offsetHeight;   // 강제 reflow — 스냅 커밋 (rAF 미사용)
    gw.style.transition = '';
  }

  /* 이웃 달 그리드 — dir 방향으로 절대배치, transform 의 ±100% 안에 위치를 담아 진입/이탈을 순수 이동으로 표현 */
  function makeNeighborGrid(gridwrap, dir) {
    var nd = new Date(calCur.getFullYear(), calCur.getMonth() + dir, 1);
    var nb = dayGrid(nd.getFullYear(), nd.getMonth());
    nb.classList.add('calnb');
    nb.style.transform = 'translateX(' + seamOffset(dir) + ')';
    gridwrap.appendChild(nb);
    return nb;
  }

  /* 드래그 릴리즈 커밋 — 현재 오프셋에서 이어서 이웃→0(승격), 현재→∓100%(퇴장)로 .3s 전환.
     라벨·calCur 는 여기서 갱신(버튼 경로의 updateCalLabel 재사용) + 높이는 FLIP(현재 높이→이웃 자연 높이) */
  function commitDrag(gridwrap, dir, cur, nb) {
    var h0 = gridwrap.getBoundingClientRect().height;
    var h1 = nb.getBoundingClientRect().height;

    cur.style.transition = 'transform .3s var(--ease-out)';
    nb.style.transition = 'transform .3s var(--ease-out)';
    cur.style.transform = 'translateX(' + seamOffset(-dir) + ')';
    nb.style.transform = 'translateX(0)';

    gridwrap.style.transition = 'none';
    gridwrap.style.height = h0 + 'px';
    gridwrap.offsetHeight;   // 강제 reflow — h0 커밋 (rAF 미사용)
    gridwrap.style.transition = 'height .3s var(--ease-out)';
    gridwrap.style.height = h1 + 'px';

    calCur = new Date(calCur.getFullYear(), calCur.getMonth() + dir, 1);
    updateCalLabel(calCur.getFullYear(), calCur.getMonth(), dir);

    var myGen = (parseInt(gridwrap.dataset.morphGen, 10) || 0) + 1;
    gridwrap.dataset.morphGen = myGen;
    function finish() {
      if (String(myGen) !== gridwrap.dataset.morphGen) return;   // 그 사이 새 전환이 시작됐으면 이 정리는 무시
      cur.remove();
      nb.classList.remove('calnb');
      nb.style.transform = ''; nb.style.transition = '';
      gridwrap.style.transition = 'none';
      gridwrap.style.height = 'auto';
      gridwrap.offsetHeight;
      gridwrap.style.transition = '';
    }
    oneShot(nb, 'transitionend', 'transform', finish);
  }

  /* 스와이프 넘기기 — Pointer Events 로 좌우 드래그를 잡아 이웃 달을 옆에서 함께 끌고 온다.
     |dx|>8px && |dx|>|dy| 부터 드래그로 판정(그 전엔 날짜 셀 클릭 보존) — 판정 뒤에는 캡처링 click 으로 오발 클릭을 죽인다.
     손을 떼기 전까지 calCur·라벨은 불변 — 실제 상태 갱신은 commitDrag 안에서만 일어난다 */
  function setupSwipe(gridwrap) {
    var sx = null, sy = 0, dx = 0, dragging = false, dragged = false, w = 0, pid = null;
    var dragEl = null, nbEl = null, dragDir = 0;
    gridwrap.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      sx = e.clientX; sy = e.clientY; dx = 0; dragging = false; pid = e.pointerId;
      w = gridwrap.getBoundingClientRect().width;
      /* 캡처는 여기서 잡지 않는다 — pointerdown 시점에 잡으면 실기기(iPad Safari)에서 click 이
         캡처 요소(gridwrap)로 재타게팅돼 날짜 버튼 onclick 이 미발화한다(콘솔 에러 없이 조용히 죽음).
         데스크탑 합성 포인터는 setPointerCapture 가 throw 로 무시돼 이 재현이 안 됐다 —
         플래시카드에서 확정된 것과 같은 메커니즘. 드래그가 실제로 확정된 뒤에만 잡는다 */
    });
    gridwrap.addEventListener('pointermove', function (e) {
      if (sx == null) return;
      var ddx = e.clientX - sx, ddy = e.clientY - sy;
      if (!dragging) {
        if (Math.abs(ddx) > 8 && Math.abs(ddx) > Math.abs(ddy)) {
          dragging = true; dragged = true;
          try { gridwrap.setPointerCapture(pid); } catch (err) {}
          finalizeGrid(gridwrap);   // 전환 애니메이션 진행 중 새 드래그가 오면 먼저 동기 finalize
          dragEl = gridwrap.querySelector(':scope > .cal');
          if (!dragEl) { dragging = false; return; }
          dragEl.style.transition = 'none';
          dragDir = ddx < 0 ? 1 : -1;   // 왼쪽으로 끌면 다음 달(오른쪽에서 들어오는 방향과 일치)
          nbEl = makeNeighborGrid(gridwrap, dragDir);
          nbEl.style.transition = 'none';
        } else return;
      }
      dx = ddx;
      var curDir = dx < 0 ? 1 : -1;
      if (curDir !== dragDir) {   // 방향 반전 — 이웃을 반대 달로 교체(단순하게: 제거 후 재생성)
        nbEl.remove();
        dragDir = curDir;
        nbEl = makeNeighborGrid(gridwrap, dragDir);
        nbEl.style.transition = 'none';
      }
      dragEl.style.transform = 'translateX(' + dx + 'px)';
      nbEl.style.transform = 'translateX(calc(' + (dragDir > 0 ? '100% + ' + SEAM : '-100% - ' + SEAM) + 'px + ' + dx + 'px))';
    });
    function endDrag(e) {
      if (!dragging) { sx = null; return; }
      dragging = false;
      /* 명시적 해제 — 암묵적 해제 타이밍에 기대지 않는다(플래시카드 쪽과 같은 하드닝) */
      try { gridwrap.releasePointerCapture(e.pointerId); } catch (err) {}
      var threshold = Math.min(60, w * 0.25);
      if (Math.abs(dx) >= threshold) {
        commitDrag(gridwrap, dragDir, dragEl, nbEl);
      } else {
        dragEl.style.transition = 'transform .25s var(--ease-out)';
        nbEl.style.transition = 'transform .25s var(--ease-out)';
        dragEl.style.transform = 'translateX(0)';
        nbEl.style.transform = 'translateX(' + seamOffset(dragDir) + ')';
        oneShot(nbEl, 'transitionend', 'transform', function () { nbEl.remove(); });
      }
      sx = null;
    }
    gridwrap.addEventListener('pointerup', endDrag);
    gridwrap.addEventListener('pointercancel', endDrag);
    gridwrap.addEventListener('click', function (e) {
      if (dragged) { dragged = false; e.stopPropagation(); e.preventDefault(); }
    }, true);
  }

  /* 회고 카드 열기 — 없으면 daywrap 을 만들어 스트릭 카드 바로 뒤에 꽂고 다음 프레임에 연다.
     이미 열려 있으면(다른 날짜로 전환) 내용만 갈아끼운다 — 닫힘 rAF 위해 두 번 대기(강제 reflow와 동등) */
  function openDayCard(key) {
    var wrap = UI.$('#home-body > .daywrap');
    if (wrap) { clear(wrap); wrap.appendChild(dayCard(key)); wrap.classList.add('open'); return; }
    var calEl = UI.$('#home-body .cal'), streakCard = calEl && calEl.closest('.card');
    if (!streakCard) return;
    wrap = el('div', { class: 'daywrap' }, dayCard(key));
    streakCard.parentNode.insertBefore(wrap, streakCard.nextSibling);
    wrap.offsetHeight;   // 강제 reflow — height:0 닫힘 상태를 커밋해야 전환이 발화한다 (rAF 는 숨김 탭에서 정지되므로 미사용)
    wrap.classList.add('open');
  }

  /* 회고 카드 닫기 — transitionend 또는 400ms 타임아웃 폴백으로 정리.
     타임아웃 발화 시점에 이미 재오픈됐다면(open 재부여) 지우지 않는다 */
  function closeDayCard() {
    var wrap = UI.$('#home-body > .daywrap');
    if (!wrap) return;
    wrap.classList.remove('open');
    var done = false;
    function finish() {
      if (done || wrap.classList.contains('open')) { done = true; return; }
      done = true; wrap.remove();
    }
    wrap.addEventListener('transitionend', function te(ev) {
      if (ev.target !== wrap || ev.propertyName !== 'height') return;
      wrap.removeEventListener('transitionend', te);
      finish();
    });
    setTimeout(finish, 450);
  }

  /* 월 이동 — calSel 해제 + 열린 카드는 닫힘 애니메이션. 화살표·라벨·요일행은 절대 다시 그리지 않는다(완전 정지) —
     라벨은 updateCalLabel 이 글자 단위로 롤하고, gridwrap(날짜 셀 영역)만 좌우 밀어내기(캐러셀) + 높이 모프(FLIP)로 교체.
     dir>0(다음 달) — 새 내용이 오른쪽에서 들어오고 옛 내용은 왼쪽으로 밀려난다 · dir<0(이전 달)은 반대.
     gridwrap(old) 은 clip 뷰포트 — 옛 내용은 절대배치 오버레이(.calold)로 퇴장, 새 내용(.calnew)은 보통 흐름에
     얹어 입장시킨다. rAF 금지 — 강제 reflow 동기 패턴만. 높이는 getBoundingClientRect 소수점으로 재서 커밋한다
     (offsetHeight 정수 반올림이 핀 고정 때마다 서브픽셀 점프를 만들었다).
     연타 가드: 진행 중이던 오버레이/새내용이 남아있으면 즉시 정리 후 새로 시작 — morphGen 이 stale finish() 를 막는다 */
  function switchMonth(dir) {
    if (calSel) { calSel = null; closeDayCard(); }
    calCur = new Date(calCur.getFullYear(), calCur.getMonth() + dir, 1);
    var y = calCur.getFullYear(), m = calCur.getMonth();

    updateCalLabel(y, m, dir);   // 라벨은 상태 기반 글자 롤 — 화살표·요일행과 함께 완전 정지, DOM 룩업 불필요

    var old = UI.$('#home-body .gridwrap');        // 캐러셀+높이 모프는 날짜 셀 영역에만
    if (!old) return;
    finalizeGrid(old);   // 연타 가드 — 진행 중이던 오버레이/새내용을 즉시 정리 후 새로 시작

    var h0 = old.getBoundingClientRect().height;    // FLIP — 교체 전 높이(소수점)

    var overlay = el('div', { class: 'calold' });
    while (old.firstChild) overlay.appendChild(old.firstChild);
    old.appendChild(overlay);

    var wrapNew = el('div', { class: 'calnew' });
    wrapNew.appendChild(dayGrid(y, m));
    old.appendChild(wrapNew);

    old.style.height = 'auto';
    var h1 = old.getBoundingClientRect().height;    // FLIP — 교체 후(새 내용) 자연 높이(소수점)
    old.style.transition = 'none';                   // 핀 고정이 보간되면 모프가 죽는다 — 먼저 끈다
    old.style.height = h0 + 'px';
    old.offsetHeight;   // 강제 reflow — h0 + 무애니메이션 상태 커밋(rAF 미사용, 숨김 탭에서도 진행)
    old.style.transition = 'height .5s var(--ease-out)';
    old.style.height = h1 + 'px';                     // 목표 높이 — 캐러셀과 동시에 전환 발화
    overlay.classList.add(dir > 0 ? 'slout-l' : 'slout-r');
    wrapNew.classList.add(dir > 0 ? 'sl-l' : 'sl-r');

    var myGen = (parseInt(old.dataset.morphGen, 10) || 0) + 1;
    old.dataset.morphGen = myGen;
    function finish() {
      if (String(myGen) !== old.dataset.morphGen) return;   // 그 사이 새 전환이 시작됐으면 이 정리는 무시
      overlay.remove();
      while (wrapNew.firstChild) old.insertBefore(wrapNew.firstChild, wrapNew);
      wrapNew.remove();
      old.style.transition = 'none';   // 먼저 꺼야 height 해제(auto 복귀)가 스냅 트랜지션으로 보이지 않는다
      old.style.height = 'auto';
      old.offsetHeight;
      old.style.transition = '';
    }
    wrapNew.addEventListener('animationend', function ae(ev) {
      if (ev.target !== wrapNew) return;
      wrapNew.removeEventListener('animationend', ae);
      finish();
    });
    setTimeout(finish, 700);
  }

  /* 하루 회고 — 무엇을 했나 / 무엇을 틀렸나 / 다음에 무엇을 할까 */
  function dayCard(key) {
    var S = Store.S;
    var from = new Date(key + 'T00:00:00').getTime(), to = from + 86400000;
    function onDay(a) { return (a || []).filter(function (x) { return x.ts >= from && x.ts < to; }); }
    var sess = onDay(S.sessions), errs = onDay(S.errors), mocks = onDay(S.mocks);
    var wri = onDay(S.writings), typ = onDay(S.typing), nts = onDay(S.notes);
    var vocabN = (S.vocabDaily || {})[key] || 0;   // 단어장·플래시카드 — 날짜 직접 키라 onDay 불필요
    var n = S.streak.history[key] || 0;
    var wd = '일월화수목금토'[new Date(key + 'T00:00:00').getDay()];

    var c = card(null);
    c.appendChild(el('div', { class: 'spread', style: 'margin-bottom:10px' }, [
      el('div', {}, [
        el('b', { text: key.slice(5).replace('-', '월 ') + '일 (' + wd + ')' }),
        el('div', { class: 'meta', text: n ? '학습 ' + n + '건' : '학습 기록 없음' })
      ]),
      el('button', { class: 'btn sm', text: '닫기', onclick: function () {
        var prevSel = UI.$('#home-body .cal .d.sel');
        if (prevSel) prevSel.classList.remove('sel');
        calSel = null; closeDayCard();
      } })
    ]));

    if (!n && !sess.length && !mocks.length) {
      c.appendChild(el('div', { class: 'hint', text: '이 날은 기록이 없습니다. 하루 20분이라도 채우면 스트릭이 이어집니다.' }));
      return c;
    }

    /* 무엇을 했나 — 모의고사는 자체 기록이 따로 있어 세션 목록에서는 뺀다 */
    c.appendChild(el('div', { class: 'label', style: 'margin-bottom:4px', text: '한 것' }));
    mocks.forEach(function (mk) {
      var lbl = mk.overall != null ? '종합 ' + mk.overall.toFixed(1)
        : Object.keys(mk.bands || {}).map(function (k) { return mk.bands[k].toFixed(1); }).join(' / ');
      c.appendChild(el('div', { class: 'lrow' }, [
        el('div', { class: 'lt' }, [el('b', { text: mk.mode === 'full' ? '풀 모의고사' : '섹션 모의고사' }),
          el('span', { text: new Date(mk.ts).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) })]),
        el('div', { class: 'rt', text: lbl })
      ]));
    });
    sess.filter(function (s) { return s.mode !== 'mock'; }).forEach(function (s) {
      var right = s.total ? s.correct + '/' + s.total + ' · ' + Math.round(s.correct / s.total * 100) + '%'
        : (s.band != null ? '자기평가 ' + s.band.toFixed(1) : '완료');
      c.appendChild(el('div', { class: 'lrow' }, [
        el('div', { class: 'lt' }, [el('b', { text: s.title || window.TYPE_KO[s.type] || s.type || '학습' }),
          el('span', { text: new Date(s.ts).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) })]),
        el('div', { class: 'rt', text: right })
      ]));
    });
    var extra = [];
    if (wri.length) extra.push('작문 ' + wri.length + '편');
    if (typ.length) extra.push('타이핑 최고 ' + typ.reduce(function (a, x) { return Math.max(a, x.wpm); }, 0) + ' wpm');
    if (nts.length) extra.push('강의 노트 ' + nts.length + '개');
    if (vocabN) extra.push('단어 카드 ' + vocabN + '장');
    if (extra.length) c.appendChild(el('div', { class: 'meta', style: 'margin-top:6px', text: extra.join(' · ') }));
    if (!mocks.length && !sess.length && !vocabN)
      c.appendChild(el('div', { class: 'hint', text: '세션 기록이 남기 전(이전 버전)에 학습한 날입니다. 건수만 남아 있습니다.' }));

    /* 무엇을 틀렸나 */
    var byType = {}, byTag = {}, guessN = 0;
    errs.forEach(function (e) {
      byType[e.type] = (byType[e.type] || 0) + 1;
      byTag[e.tag] = (byTag[e.tag] || 0) + 1;
      if (e.guess) guessN++;
    });
    var worst = Object.keys(byType).sort(function (a, b) { return byType[b] - byType[a]; })[0];

    if (errs.length) {
      c.appendChild(el('div', { class: 'sep' }));
      c.appendChild(el('div', { class: 'label', style: 'margin-bottom:6px',
        text: '틀린 것 ' + errs.length + '건' + (guessN ? ' (찍어서 맞음 ' + guessN + ')' : '') }));
      var tags = Object.keys(byTag).sort(function (a, b) { return byTag[b] - byTag[a]; }).slice(0, 6);
      var trow = el('div', { class: 'btnrow', style: 'flex-wrap:wrap;margin-bottom:8px' });
      tags.forEach(function (t) {
        var lbl = (window.CTW_PATTERN && window.CTW_PATTERN[t]) ? window.CTW_PATTERN[t].ko : (window.TYPE_KO[t] || t);
        trow.appendChild(el('span', { class: 'tag', style: 'flex:0 0 auto', text: lbl + ' ' + byTag[t] }));
      });
      c.appendChild(trow);
      errs.slice(0, 5).forEach(function (e) {
        c.appendChild(el('div', { style: 'padding:8px 0;border-top:1px solid var(--line)' }, [
          e.q ? el('div', { class: 'en', style: 'font-size:var(--f13);font-weight:600;margin-bottom:3px', text: e.q }) : null,
          e.guess ? el('div', { class: 'meta en' }, [el('span', { class: 'tag warn', text: '찍음' }), ' ' + e.ans])
            : el('div', { class: 'meta en' }, [el('span', { class: 'tag bad', text: '내 답' }), ' ' + (e.my || '(무응답)'),
              el('span', { class: 'tag ok', style: 'margin-left:6px', text: '정답' }), ' ' + e.ans])
        ]));
      });
      if (errs.length > 5) c.appendChild(el('div', { class: 'meta', style: 'margin-top:6px', text: '외 ' + (errs.length - 5) + '건 — 오답·통계 탭에서 전체 보기' }));
    }

    /* 어떻게 공부할까 — 그 날 데이터에서 바로 실행 가능한 것만 */
    c.appendChild(el('div', { class: 'sep' }));
    c.appendChild(el('div', { class: 'label', style: 'margin-bottom:6px', text: '다음에 할 것' }));
    var acts = el('div', { class: 'btnrow', style: 'flex-wrap:wrap' });
    if (worst && Views.find) {
      var wsec = (errs.filter(function (e) { return e.type === worst; })[0] || {}).section;
      c.appendChild(el('div', { class: 'hint', style: 'margin-bottom:8px' }, [
        el('b', { text: (window.TYPE_KO[worst] || worst) + ' ' + byType[worst] + '건 ' }),
        '— 이 날 가장 많이 틀린 유형입니다. 같은 유형을 다시 풀어 패턴을 굳히세요.'
      ]));
      if (wsec && typeBank(worst).length)
        acts.appendChild(el('button', { class: 'btn sm pri', style: 'flex:0 0 auto',
          text: (window.TYPE_KO[worst] || worst) + ' 5문항',
          onclick: function () { startDrill(wsec, worst, 5); } }));
      if (wsec) acts.appendChild(el('button', { class: 'btn sm', style: 'flex:0 0 auto', text: '전략 가이드',
        onclick: function () { renderGuide(wsec); go('guide'); } }));
    } else if (n) {
      c.appendChild(el('div', { class: 'hint', style: 'margin-bottom:8px',
        text: '이 날은 오답이 없습니다. 문항 수를 늘리거나 모의고사로 시간 압박을 더하세요.' }));
    }
    if (guessN) c.appendChild(el('div', { class: 'hint', style: 'margin-bottom:8px',
      text: '찍어서 맞은 ' + guessN + '건은 통계에 안 잡히는 약점입니다. 간격 복습에 들어가 있으니 만기에 다시 풀리세요.' }));
    var dueN = srsItems().length;
    if (dueN) acts.appendChild(el('button', { class: 'btn sm pri', style: 'flex:0 0 auto',
      text: '오늘 복습 ' + dueN + '문항', onclick: startSrsReview }));
    acts.appendChild(el('button', { class: 'btn sm', style: 'flex:0 0 auto', text: '오답·통계',
      onclick: function () { go('review'); } }));
    c.appendChild(acts);
    return c;
  }

  function weakestType() {
    var by = Views.typeStats(), best = null;
    Object.keys(by).forEach(function (t) {
      var b = by[t];
      /* 객관식형은 최소 3문항, 산출형(자기평가 밴드)은 최소 1회 있어야 후보로 본다 */
      if (b.t ? b.t < 3 : !b.bandN) return;
      if (!best || b.acc < best.acc) best = {
        type: t, section: b.section, acc: b.acc, total: b.t || b.bandN,
        isBand: !b.t, band: b.band
      };
    });
    return best;
  }

  function sectionBank(key) {
    if (key === 'reading') return [].concat(window.DATA_CTW || [], window.DATA_RIDL || [], window.DATA_AP || []);
    if (key === 'listening') {
      var L = window.DATA_LIS || {};
      return [].concat(L.respond || [], L.conv || [], L.announce || [], L.talk || []);
    }
    if (key === 'writing') {
      var W = window.DATA_WRI || {};
      return [].concat(W.bas || [], W.email || [], W.discussion || []);
    }
    var S = window.DATA_SPK || {};
    return [].concat(S.repeat || [], S.interview || []);
  }
  function typeBank(type) {
    var L = window.DATA_LIS || {}, W = window.DATA_WRI || {}, K = window.DATA_SPK || {};
    return ({ ctw: window.DATA_CTW, ridl: window.DATA_RIDL, ap: window.DATA_AP,
      respond: L.respond, conv: L.conv, announce: L.announce, talk: L.talk,
      bas: W.bas, email: W.email, discussion: W.discussion,
      repeat: K.repeat, interview: K.interview })[type] || [];
  }

  /* ===================== 학습 허브 ===================== */
  function renderStudy() {
    var body = clear(UI.$('#study-body'));
    body.appendChild(el('div', { class: 'banner info' },
      '2026년 1월 21일 개정 · 리딩 → 리스닝 → 라이팅 → 스피킹 순서 · 총 83~89분 · 밴드 1.0~6.0'));
    var t = el('div', { class: 'tiles' });
    ['reading', 'listening', 'writing', 'speaking'].forEach(function (k) {
      var S = window.EXAM.sections[k];
      var pr = Store.sectionProgress(sectionBank(k));
      t.appendChild(el('button', { class: 'tile ' + S.cls, onclick: function () { goSec(k); } }, [
        el('div', { class: 'icon', text: S.icon }),
        el('div', { class: 'tt', text: S.ko }),
        el('div', { class: 'ts', text: S.en + ' · ' + S.time }),
        el('div', { class: 'bar ' + S.cls, style: 'margin-top:10px' }, el('i', { style: 'width:' + pr.pct + '%' })),
        el('div', { class: 'ts', style: 'margin-top:6px', text: pr.done + ' / ' + pr.total + ' 문항 학습' })
      ]));
    });
    /* 단어 플래시카드 — R/L/W/S 와 같은 타일 레시피. 오답·통계 탭의 단어 복습(startVocab)과
       S.vocabBox 를 공유하므로 어느 쪽에서 외워도 여기 반영된다.
       진도는 '학습 N(박스≥1) · 숙달 M(박스4)' — 숙달만 표기하면 박스 0→1(세션 직후 흔한 상태)일 때
       세션을 끝내도 0 그대로라 눈에 안 보인다 */
    var vocabN = (window.DATA_VOCAB || []).length;
    var started = 0, mastered = 0;
    (window.DATA_VOCAB || []).forEach(function (v) {
      var b = Store.S.vocabBox[v.w] || 0;
      if (b >= 1) started++;
      if (b >= 4) mastered++;
    });
    t.appendChild(el('button', { class: 'tile v', onclick: function () { Views.startFlash(); } }, [
      el('div', { class: 'icon', text: 'V' }),
      el('div', { class: 'tt', text: '단어 플래시카드' }),
      el('div', { class: 'ts', text: 'Vocabulary · AWL ' + vocabN + '단어' }),
      el('div', { class: 'bar', style: 'margin-top:10px' }, el('i', { style: 'width:' + (vocabN ? started / vocabN * 100 : 0) + '%' })),
      el('div', { class: 'ts', style: 'margin-top:6px', text: '학습 ' + started + ' · 숙달 ' + mastered })
    ]));
    body.appendChild(t);
  }

  /* ===================== 섹션 상세 ===================== */
  function renderSec(key) {
    var S = window.EXAM.sections[key];
    UI.$('#sec-title').textContent = S.ko + '  ' + S.en;
    UI.$('#sec-sub').textContent = S.time + ' · ' + S.items + ' · ' + (S.adaptive ? 'MST 적응형' : '선형');
    var body = clear(UI.$('#sec-body'));

    if (S.note) body.appendChild(el('div', { class: 'banner ' + (S.adaptive ? 'warn' : 'info') }, S.note));

    S.types.forEach(function (t) {
      var bank = typeBank(t.key);
      var pr = Store.sectionProgress(bank);
      var c = card(null);
      c.appendChild(el('div', { class: 'spread', style: 'margin-bottom:6px' }, [
        el('div', {}, [
          el('div', { style: 'font-size:var(--f16);font-weight:700', text: t.ko }),
          el('div', { class: 'meta en', text: t.en })
        ]),
        el('span', { class: 'tag ' + S.cls, text: pr.done + '/' + pr.total })
      ]));
      c.appendChild(el('div', { class: 'hint', style: 'margin-bottom:10px', text: t.desc }));
      /* AP 읽기 속도 — 렌더→첫 답 실측의 최근 중앙값. 시험 목표 대략 120wpm+ */
      if (t.key === 'ap' && Store.S.readWpm.length) {
        var ws = Store.S.readWpm.slice(0, 10).slice().sort(function (a, b) { return a - b; });
        var med = ws[Math.floor(ws.length / 2)];
        c.appendChild(el('div', { class: 'meta', style: 'margin:-4px 0 10px',
          text: '최근 읽기 속도 약 ' + med + ' wpm (' + ws.length + '회 중앙값)' }));
      }
      c.appendChild(el('div', { class: 'bar ' + S.cls, style: 'margin-bottom:12px' }, el('i', { style: 'width:' + pr.pct + '%' })));
      var counts = [5, 10].filter(function (n) { return bank.length >= n; });
      var row = el('div', { class: 'btnrow' });
      counts.forEach(function (n) {
        row.appendChild(el('button', { class: 'btn', text: n + '문항', onclick: function () { startDrill(key, t.key, n); } }));
      });
      row.appendChild(el('button', {
        class: 'btn pri', text: bank.length <= 5 ? '시작 (' + bank.length + ')' : '전체 ' + bank.length,
        onclick: function () { startDrill(key, t.key, bank.length); }
      }));
      c.appendChild(row);
      body.appendChild(c);
    });

    /* 딕테이션 — 시험 유형이 아닌 기저 훈련이라 리스닝 상세에만 붙인다 */
    if (key === 'listening') {
      var dic = card(null);
      dic.appendChild(el('div', { class: 'spread', style: 'margin-bottom:6px' }, [
        el('div', {}, [
          el('div', { style: 'font-size:var(--f16);font-weight:700', text: '딕테이션' }),
          el('div', { class: 'meta en', text: 'Dictation · 기저 훈련' })
        ]),
        el('span', { class: 'tag l', text: '훈련' })
      ]));
      dic.appendChild(el('div', { class: 'hint', style: 'margin-bottom:10px',
        text: '한 문장을 듣고 그대로 받아쓰기. 소리→철자 연결을 강화해 리스닝과 CTW의 기저 체력을 만듭니다.' }));
      var drow = el('div', { class: 'btnrow' });
      [5, 10].forEach(function (n) {
        drow.appendChild(el('button', { class: 'btn' + (n === 10 ? ' pri' : ''), text: n + '문항',
          onclick: function () { startDictation(n); } }));
      });
      dic.appendChild(drow);
      body.appendChild(dic);
    }

    /* 타이핑 스프린트 — 라이팅은 전 과제가 시간압박 타이핑이라 손속이 기저 체력 */
    if (key === 'writing') {
      var ty = card(null);
      ty.appendChild(el('div', { class: 'spread', style: 'margin-bottom:6px' }, [
        el('div', {}, [
          el('div', { style: 'font-size:var(--f16);font-weight:700', text: '타이핑 스프린트' }),
          el('div', { class: 'meta en', text: 'Typing Sprint · 기저 훈련' })
        ]),
        el('span', { class: 'tag w', text: '훈련' })
      ]));
      ty.appendChild(el('div', { class: 'hint', style: 'margin-bottom:10px',
        text: '60초 동안 제시 문장을 빠르고 정확하게 입력합니다. 이메일 7분·토론 10분 안에 분량을 채우는 손속을 만듭니다.' }));
      if (Store.S.typing.length) {
        var tb = Store.S.typing.reduce(function (a, x) { return Math.max(a, x.wpm); }, 0);
        ty.appendChild(el('div', { class: 'meta', style: 'margin:-4px 0 10px',
          text: '최근 ' + Store.S.typing[0].wpm + ' wpm · 최고 ' + tb + ' wpm' }));
      }
      ty.appendChild(el('div', { class: 'btnrow' },
        el('button', { class: 'btn pri', text: '60초 시작', onclick: startTyping })));
      body.appendChild(ty);

      /* 작문 보관함 — 제출한 답안을 모범답안과 다시 대조 */
      if (Store.S.writings.length) {
        var wa = card('작문 보관함 ' + Store.S.writings.length + '편',
          el('div', { class: 'meta', style: 'margin:-4px 0 6px', text: '제출 답안 최근 5편 — 모범답안과 다시 대조' }));
        Store.S.writings.slice(0, 5).forEach(function (w) {
          var f = Views.find(w.itemId);
          var acc = el('div', { class: 'acc' });
          acc.appendChild(el('button', { class: 'ah', onclick: function () { acc.classList.toggle('on'); } }, [
            el('span', {}, [el('span', { text: f ? (window.TYPE_KO[f.type] || f.type) : '작문' }),
              el('span', { class: 'meta', style: 'display:block',
                text: new Date(w.ts).toLocaleDateString('ko-KR') + ' · ' + w.words + '단어' })]),
            el('span', { class: 'chev', text: '›' })
          ]));
          var ab = el('div', { class: 'ab' });
          ab.appendChild(el('div', { class: 'passage doc en', text: w.text || '(작성 없음)' }));
          if (f && f.item.model) {
            var mb = el('div');
            ab.appendChild(el('button', {
              class: 'btn sm', style: 'margin-top:8px', text: '모범답안 대조',
              onclick: function (e) {
                e.currentTarget.remove();
                mb.appendChild(el('div', { class: 'passage doc en rv', style: 'margin-top:8px', text: f.item.model }));
              }
            }));
            ab.appendChild(mb);
          }
          acc.appendChild(ab);
          wa.appendChild(acc);
        });
        body.appendChild(wa);
      }
    }

    /* 쉐도잉 — 스피킹 기저 훈련. 따라말하기 문장을 동시 발화로 재사용 */
    if (key === 'speaking') {
      var sh = card(null);
      sh.appendChild(el('div', { class: 'spread', style: 'margin-bottom:6px' }, [
        el('div', {}, [
          el('div', { style: 'font-size:var(--f16);font-weight:700', text: '쉐도잉' }),
          el('div', { class: 'meta en', text: 'Shadowing · 기저 훈련' })
        ]),
        el('span', { class: 'tag s', text: '훈련' })
      ]));
      sh.appendChild(el('div', { class: 'hint', style: 'margin-bottom:10px',
        text: '원어민 음성과 동시에 따라 말합니다. 발음·리듬·억양을 문장 암기 없이 자동화하는 훈련 — 이어폰 권장.' }));
      var srow = el('div', { class: 'btnrow' });
      [5, 10].forEach(function (n) {
        srow.appendChild(el('button', { class: 'btn' + (n === 5 ? ' pri' : ''), text: n + '문장',
          onclick: function () { startShadowing(n); } }));
      });
      sh.appendChild(srow);
      body.appendChild(sh);
    }

    body.appendChild(el('button', {
      class: 'btn wide', text: '전략 가이드 열기',
      onclick: function () { renderGuide(key); go('guide'); }
    }));
    body.appendChild(el('div', { style: 'height:var(--gap)' }));
    body.appendChild(el('button', {
      class: 'btn pri wide', text: S.ko + ' 섹션 모의고사',
      onclick: function () { Mock.startSection(key); }
    }));
  }

  /* ---- 간격 복습 (SRS) ----
     만기 id 를 실제 문항으로 복원한다. dict- 는 인덱스 밖이라 듣고응답 문장에서 재구성.
     typing- 은 오답 detail 이 없어 애초에 스케줄에 들어오지 않는다. */
  function srsItems() {
    var out = [];
    Store.srsDue().forEach(function (id) {
      if (id.indexOf('dict-') === 0) {
        var base = id.slice(5);
        var src = (((window.DATA_LIS || {}).respond) || []).filter(function (r) { return r.id === base; })[0];
        if (src) out.push({ id: id, text: src.prompt, _type: 'dictation', _section: 'listening' });
        return;
      }
      var f = Views.find(id);
      if (f) { f.item._type = f.type; f.item._section = f.section; out.push(f.item); }
    });
    return out;
  }

  function startSrsReview() {
    var due = srsItems().sort(function (a, b) {
      return Store.S.srs[a.id].due < Store.S.srs[b.id].due ? -1 : 1;
    }).slice(0, 10);                    // 한 세션 10문항 — 나머지는 다음 세션에서
    if (!due.length) return;
    Drills.start({
      section: 'review', type: null, title: '오늘 복습',
      items: UI.shuffle(due), mode: 'drill', backTo: 'review',
      onDone: function (sum) { sum.backTo = 'review'; Drills.resultPage(sum); }
    });
  }

  function startDrill(section, type, n) {
    var bank = typeBank(type);
    if (!bank.length) { alert('문항 데이터가 아직 없습니다.'); return; }
    var items = Store.pick(bank, Math.min(n, bank.length));
    Drills.start({
      section: section, type: type, title: window.TYPE_KO[type] || type,
      items: items, mode: 'drill', backTo: 'sec',
      onDone: function (sum) { sum.backTo = 'sec'; Drills.resultPage(sum); }
    });
  }

  /* 딕테이션 뱅크 = 듣고응답 문장 재사용. id 에 dict- 접두어를 붙여
     원 문항의 정답률 통계와 섞이지 않게 분리한다 */
  function startDictation(n) {
    var src = (window.DATA_LIS && window.DATA_LIS.respond) || [];
    var bank = src.map(function (r) { return { id: 'dict-' + r.id, text: r.prompt }; });
    if (!bank.length) { alert('문항 데이터가 아직 없습니다.'); return; }
    var items = Store.pick(bank, Math.min(n, bank.length));
    Drills.start({
      section: 'listening', type: 'dictation', title: '딕테이션',
      items: items, mode: 'drill', backTo: 'sec',
      onDone: function (sum) { sum.backTo = 'sec'; Drills.resultPage(sum); }
    });
  }

  /* 쉐도잉 뱅크 = 따라말하기 문장 재사용. shadow- 접두어로 원 문항 통계와 분리 */
  function startShadowing(n) {
    var src = (window.DATA_SPK && window.DATA_SPK.repeat) || [];
    var bank = src.map(function (r) {
      return { id: 'shadow-' + r.id, text: r.text, sec: r.sec, focus: r.focus, tip: r.tip };
    });
    if (!bank.length) { alert('문항 데이터가 아직 없습니다.'); return; }
    var items = Store.pick(bank, Math.min(n, bank.length));
    Drills.start({
      section: 'speaking', type: 'shadow', title: '쉐도잉',
      items: items, mode: 'drill', backTo: 'sec',
      onDone: function (sum) { sum.backTo = 'sec'; Drills.resultPage(sum); }
    });
  }

  /* 타이핑 스프린트 — 문장조립 뱅크의 완성 문장 재사용 */
  function startTyping() {
    var src = ((window.DATA_WRI || {}).bas || []).map(function (b) { return b.sentence; });
    if (!src.length) { alert('문항 데이터가 아직 없습니다.'); return; }
    Drills.start({
      section: 'writing', type: 'typing', title: '타이핑 스프린트',
      items: [{ id: 'typing-sprint', pool: UI.shuffle(src) }],
      mode: 'drill', backTo: 'sec', onDone: typingResult
    });
  }

  function typingResult(sum) {
    var r = (sum.results[0] || {}).typing || { wpm: 0, acc: 0 };
    var best = Store.S.typing.reduce(function (a, x) { return Math.max(a, x.wpm); }, 0);
    var body = clear(UI.$('#result-body'));
    UI.$('#result-title').textContent = '타이핑 스프린트 결과';
    UI.$('#result-sub').textContent = '';
    body.appendChild(card(null, [
      el('div', { class: 'hero' }, [
        el('div', { class: 'v num', text: String(r.wpm) }),
        el('div', { class: 'k', text: '단어/분 (WPM) · 정확도 ' + Math.round(r.acc * 100) + '%' })
      ]),
      el('div', { class: 'meta', style: 'text-align:center',
        text: '최고 기록 ' + best + ' wpm · 시험 체감 목표 30wpm+' })
    ]));
    body.appendChild(el('div', { class: 'btnrow' }, [
      el('button', { class: 'btn pri', text: '한 번 더', onclick: startTyping }),
      el('button', { class: 'btn', text: '섹션으로', onclick: function () { goSec('writing'); } })
    ]));
    go('result');
  }

  /* ===================== 전략 가이드 ===================== */
  function renderGuide(key) {
    var S = window.EXAM.sections[key];
    UI.$('#guide-title').textContent = S.ko + ' 전략';
    UI.$('#guide-sub').textContent = '리포트 기반 정리';
    var body = clear(UI.$('#guide-body'));
    (window.GUIDES[key] || []).forEach(function (g, i) {
      var acc = el('div', { class: 'acc' + (i === 0 ? ' on' : '') });
      acc.appendChild(el('button', { class: 'ah', onclick: function () { acc.classList.toggle('on'); } }, [
        el('span', { text: g.h }), el('span', { class: 'chev', text: '›' })
      ]));
      acc.appendChild(el('div', { class: 'ab', html: g.html }));
      body.appendChild(card(null, acc, 'rows'));
    });
  }

  /* ===================== 모의고사 허브 ===================== */
  function renderMock() {
    var body = clear(UI.$('#mock-body'));
    var S = Store.S;

    body.appendChild(card(null, [
      el('div', { class: 'label', text: '풀 모의고사' }),
      el('div', { style: 'font-size:var(--f20);font-weight:700;margin:6px 0 4px', text: '리딩 → 리스닝 → 라이팅 → 스피킹' }),
      el('div', { class: 'hint', style: 'margin-bottom:12px', text: '실제 시험 순서 그대로 진행합니다. 리딩·리스닝은 Module 1 정답률에 따라 난이도가 분기됩니다.' }),
      el('button', { class: 'btn pri wide', text: '풀 모의고사 시작', onclick: function () { Mock.startFull(); } })
    ]));

    var sc = card('섹션 모의');
    ['reading', 'listening', 'writing', 'speaking'].forEach(function (k) {
      var E = window.EXAM.sections[k];
      sc.appendChild(el('button', { class: 'lrow', style: 'width:100%', onclick: function () { Mock.startSection(k); } }, [
        el('span', { class: 'tag ' + E.cls, style: 'width:56px;justify-content:center', text: E.ko }),
        el('div', { class: 'lt' }, [el('b', { text: E.time }), el('span', { text: E.adaptive ? 'MST 적응형' : '선형' })]),
        el('span', { class: 'chev', text: '›' })
      ]));
    });
    body.appendChild(sc);

    body.appendChild(card(null, [
      el('div', { class: 'spread' }, [
        el('div', {}, [el('b', { text: '밴드 계산기' }), el('div', { class: 'meta', text: '0.25 반올림 규칙과 천장 효과 확인' })]),
        el('button', { class: 'btn sm pri', text: '열기', onclick: function () { go('calc'); } })
      ])
    ]));

    var validMocks = S.mocks.filter(function (m) { return m && m.bands && m.detail; });

    /* 추이 차트 — 최근 20회, 왼쪽이 과거. 밴드(1~6 고정축)와
       Module 1 정답률(적응형 상한을 정하는 지표, 0~100% 고정축)을 따로 그린다 */
    var hist = validMocks.slice(0, 20).reverse();
    if (hist.length >= 2) {
      var CW = 320, P = 12;
      var svgLine = function (vals, H, lo, hi, unit, grid) {
        var pts = vals.map(function (v, i) {
          var x = P + i * (CW - 2 * P) / (vals.length - 1);
          var y = H - P - (v - lo) / (hi - lo) * (H - 2 * P);
          return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
        });
        var s = '<svg viewBox="0 0 ' + CW + ' ' + H + '" style="width:100%;height:auto;display:block">';
        grid.forEach(function (g) {
          var gy = H - P - (g - lo) / (hi - lo) * (H - 2 * P);
          s += '<line x1="' + P + '" y1="' + gy + '" x2="' + (CW - P) + '" y2="' + gy +
            '" stroke="var(--line)" stroke-width="1"/>' +
            '<text x="' + (CW - P + 1) + '" y="' + (gy + 3) + '" font-size="8" fill="var(--ink-3)">' + g + unit + '</text>';
        });
        s += '<polyline points="' + pts.map(function (p) { return p.join(','); }).join(' ') +
          '" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
        pts.forEach(function (p, i) {
          s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i === pts.length - 1 ? 4 : 2.5) +
            '" fill="var(--acc)"/>';
        });
        return s + '</svg>';
      };
      var bandVals = hist.map(function (m) {
        if (m.overall != null) return m.overall;
        var ks = Object.keys(m.bands);
        return ks.reduce(function (a, k) { return a + m.bands[k]; }, 0) / ks.length;
      });
      var tcard = card('추이', el('div', { class: 'meta', style: 'margin:-4px 0 8px',
        text: '최근 ' + hist.length + '회 · 왼쪽이 과거 · 섹션 모의는 해당 섹션 밴드' }));
      tcard.appendChild(el('div', { html: svgLine(bandVals, 96, 1, 6, '', [2, 4, 6]) }));
      var m1Vals = hist.map(function (m) {
        var d = m.detail || {}, a = [];
        ['reading', 'listening'].forEach(function (k) {
          if (d[k] && typeof d[k].m1acc === 'number') a.push(d[k].m1acc);
        });
        return a.length ? Math.round(a.reduce(function (x, y) { return x + y; }, 0) / a.length * 100) : null;
      }).filter(function (v) { return v != null; });
      if (m1Vals.length >= 2) {
        tcard.appendChild(el('div', { class: 'label', style: 'margin:10px 0 4px', text: 'Module 1 정답률' }));
        tcard.appendChild(el('div', { html: svgLine(m1Vals, 64, 0, 100, '%', [60, 100]) }));
        tcard.appendChild(el('div', { class: 'meta', style: 'margin-top:6px',
          text: '60% 선이 상위 모듈 라우팅 임계값 — 초반 정확도가 밴드 상한을 정합니다.' }));
      }
      body.appendChild(tcard);
    }

    if (validMocks.length) {
      var h = card('응시 기록 ' + validMocks.length + '회');
      validMocks.slice(0, 12).forEach(function (m) {
        var label = m.overall != null ? m.overall.toFixed(1) :
          Object.keys(m.bands).map(function (k) { return m.bands[k].toFixed(1); }).join(' / ');
        var det = Object.keys(m.bands).map(function (k) {
          return window.EXAM.sections[k].ko + ' ' + m.bands[k].toFixed(1) +
            (m.detail[k] && m.detail[k].route === 'lower' ? '↓' : '');
        }).join(' · ');
        h.appendChild(el('div', { class: 'lrow' }, [
          el('div', { class: 'lt' }, [
            el('b', { text: new Date(m.ts).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }),
            el('span', { text: det })
          ]),
          el('div', { class: 'rt', style: 'font-size:var(--f18)', text: label })
        ]));
      });
      body.appendChild(h);
    } else {
      body.appendChild(card(null, el('div', { class: 'empty' }, [
        el('div', { class: 'big', text: '◷' }),
        el('div', { text: '아직 응시 기록이 없습니다.' })
      ])));
    }
  }

  /* ===================== 밴드 계산기 ===================== */
  var calcVals = { reading: 5, listening: 5, writing: 5, speaking: 5 };
  function renderCalc() {
    var body = clear(UI.$('#calc-body'));
    var out = card(null);
    var sel = card('영역별 밴드');

    ['reading', 'listening', 'writing', 'speaking'].forEach(function (k) {
      var E = window.EXAM.sections[k];
      var s = el('select', { class: 'fld', style: 'max-width:110px' });
      Band.STEPS.forEach(function (v) {
        var o = el('option', { value: String(v), text: v.toFixed(1) });
        if (v === calcVals[k]) o.selected = true;
        s.appendChild(o);
      });
      s.addEventListener('change', function () { calcVals[k] = parseFloat(s.value); draw(); });
      sel.appendChild(el('div', { class: 'lrow' }, [
        el('span', { class: 'tag ' + E.cls, style: 'width:56px;justify-content:center', text: E.ko }),
        el('div', { class: 'lt' }, el('span', { class: 'en', text: E.en })),
        s
      ]));
    });

    body.appendChild(out);
    body.appendChild(sel);

    var presets = card('천장 효과 시연');
    [
      { n: '불균형 고득점', v: [6, 5.5, 5.5, 4] },
      { n: '균형 성취', v: [5.5, 5.5, 5.5, 5.5] },
      { n: '하향 조정 위험', v: [5.5, 5.5, 5.5, 4] }
    ].forEach(function (p) {
      var ov = Band.overall(p.v[0], p.v[1], p.v[2], p.v[3]);
      presets.appendChild(el('button', { class: 'lrow', style: 'width:100%', onclick: function () {
        calcVals.reading = p.v[0]; calcVals.listening = p.v[1]; calcVals.writing = p.v[2]; calcVals.speaking = p.v[3];
        renderCalc();
      } }, [
        el('div', { class: 'lt' }, [el('b', { text: p.n }),
          el('span', { class: 'num', text: p.v.map(function (x) { return x.toFixed(1); }).join(' / ') + '  →  평균 ' + ((p.v[0] + p.v[1] + p.v[2] + p.v[3]) / 4).toFixed(3) })]),
        el('div', { class: 'rt', style: 'font-size:var(--f20)', text: ov.toFixed(1) })
      ]));
    });
    presets.appendChild(el('div', { class: 'meta', style: 'margin-top:10px', text: '리딩 6.0을 만들어도 한 영역이 4.0이면 종합이 5.0으로 떨어집니다. 전 영역 균형이 수학적으로 유리합니다.' }));
    body.appendChild(presets);

    var rule = card('반올림 규칙');
    var tb = el('table', { class: 'tbl' });
    tb.appendChild(el('tr', {}, [el('th', { text: '평균 소수부' }), el('th', { text: '처리' }), el('th', { text: '예' })]));
    [['0.25 미만', '내림', '5.125 → 5.0'], ['0.25 ~ 0.74', '0.5 단위', '5.25 → 5.5'], ['0.75 이상', '올림', '5.75 → 6.0']]
      .forEach(function (r) {
        tb.appendChild(el('tr', {}, r.map(function (c) { return el('td', { text: c }); })));
      });
    rule.appendChild(el('div', { class: 'tblwrap' }, tb));
    body.appendChild(rule);

    var conv = card('밴드 ↔ 구점수 ↔ CEFR');
    var tb2 = el('table', { class: 'tbl' });
    tb2.appendChild(el('tr', {}, [el('th', { text: '밴드' }), el('th', { text: '구 iBT' }), el('th', { text: 'CEFR' })]));
    Band.STEPS.slice().reverse().forEach(function (b) {
      tb2.appendChild(el('tr', {}, [
        el('td', {}, el('b', { text: b.toFixed(1) })),
        el('td', { text: Band.legacy(b) }),
        el('td', { text: Band.cefr(b) })
      ]));
    });
    conv.appendChild(el('div', { class: 'tblwrap' }, tb2));
    body.appendChild(conv);

    draw();
    function draw() {
      clear(out);
      var v = calcVals;
      var m = Band.mean(v.reading, v.listening, v.writing, v.speaking);
      var o = Band.overall(v.reading, v.listening, v.writing, v.speaking);
      out.appendChild(el('div', { class: 'hero' }, [
        el('div', { class: 'v num', text: o.toFixed(1) }),
        el('div', { class: 'k', text: 'CEFR ' + Band.cefr(o) + ' · 구점수 ' + Band.legacy(o) })
      ]));
      out.appendChild(el('div', { class: 'meta', style: 'text-align:center', text: '평균 ' + m.toFixed(3) + ' → ' + o.toFixed(1) }));
      var lowKey = ['reading', 'listening', 'writing', 'speaking'].reduce(function (a, k) { return v[k] < v[a] ? k : a; }, 'reading');
      var up = {}; Object.keys(v).forEach(function (k) { up[k] = v[k]; });
      up[lowKey] = Math.min(6, up[lowKey] + 0.5);
      var o2 = Band.overall(up.reading, up.listening, up.writing, up.speaking);
      if (o2 > o) {
        out.appendChild(el('div', { class: 'banner warn', style: 'margin:12px 0 0' },
          '최저 영역 ' + window.EXAM.sections[lowKey].ko + ' ' + v[lowKey].toFixed(1) +
          ' 에서 0.5 올리면 종합 ' + o.toFixed(1) + ' → ' + o2.toFixed(1)));
      } else if (v[lowKey] < 6 && o < 6) {
        out.appendChild(el('div', { class: 'banner info', style: 'margin:12px 0 0' },
          '최저 영역을 0.5 올려도 종합은 ' + o.toFixed(1) + ' 그대로입니다. 두 영역 이상을 함께 올려야 밴드가 바뀝니다.'));
      }
    }
  }

  /* ===================== 설정 ===================== */
  function renderSettings() {
    var body = clear(UI.$('#settings-body'));
    var st = Store.S.settings;

    /* 시험 정보 — 홈 D-day 카드의 원천 */
    var xc = card('시험 정보');
    xc.appendChild(el('div', { class: 'label', style: 'margin-bottom:6px', text: '시험일' }));
    var dIn = el('input', { type: 'date', class: 'fld', value: st.examDate || '' });
    dIn.addEventListener('change', function () { st.examDate = dIn.value || null; Store.save(); });
    xc.appendChild(dIn);
    xc.appendChild(el('div', { style: 'height:12px' }));
    xc.appendChild(el('div', { class: 'label', style: 'margin-bottom:6px', text: '목표 밴드' }));
    var gSel = el('select', { class: 'fld' });
    gSel.appendChild(el('option', { value: '', text: '미설정' }));
    Band.STEPS.slice().reverse().forEach(function (v) {
      var o = el('option', { value: String(v), text: v.toFixed(1) + '  ·  ' + Band.desc(v) });
      if (st.goalBand === v) o.selected = true;
      gSel.appendChild(o);
    });
    gSel.addEventListener('change', function () { st.goalBand = gSel.value ? parseFloat(gSel.value) : null; Store.save(); });
    xc.appendChild(gSel);
    xc.appendChild(el('div', { class: 'meta', style: 'margin-top:8px', text: '홈 화면 최상단 D-day 카드가 이 값으로 계산됩니다.' }));
    xc.appendChild(el('div', { class: 'sep' }));
    var tCb = el('input', { type: 'checkbox' });
    tCb.checked = st.timer !== false;
    tCb.addEventListener('change', function () { st.timer = tCb.checked; Store.save(); });
    xc.appendChild(el('label', { class: 'lrow', style: 'cursor:pointer' }, [
      tCb, el('div', { class: 'lt' }, [el('b', { text: '드릴 타이머 표시' }),
        el('span', { text: '문항 진행 중 남은 시간 카운트다운을 화면에 표시' })])
    ]));
    body.appendChild(xc);

    /* TTS */
    var tc = card('음성 (TTS)');
    var voices = Eng.TTS.list().filter(function (v) { return /^en/i.test(v.lang || ''); });
    tc.appendChild(el('div', { class: 'spread', style: 'margin-bottom:10px' }, [
      el('span', { text: '영어 음성' }),
      el('span', { class: 'tag ' + (voices.length ? 'ok' : 'bad'), text: voices.length ? voices.length + '개 사용 가능' : '없음' })
    ]));
    if (!voices.length) {
      tc.appendChild(el('div', { class: 'banner warn' },
        'Windows 설정 → 시간 및 언어 → 음성 → 음성 추가에서 English (United States)를 설치하면 리스닝·스피킹 정확도가 크게 올라갑니다.'));
    } else {
      var ul = el('div', { class: 'meta', style: 'margin-bottom:10px', text: voices.slice(0, 6).map(function (v) { return v.name; }).join(' · ') });
      tc.appendChild(ul);
    }
    var rateLabel = el('div', { class: 'meta', text: '재생 속도 ' + st.ttsRate.toFixed(1) + '×' });
    /* step 을 촘촘히(0.01) — 드래그 중엔 손가락을 그대로 따라와 부드럽고, 실제 반영은 항상 가장 가까운
       스톱(RATE_STEPS)으로 반올림한다. 0.5~1.5 는 기존 0.7~1.2 의 상위집합(같은 0.1 격자)이라
       기존 저장값은 그대로 유효 — 별도 마이그레이션 불필요 */
    var rate = el('input', { type: 'range', min: '0.5', max: '1.5', step: '0.01', value: String(st.ttsRate) });
    var RATE_STEPS = [0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5];
    function nearestRate(v) {
      var best = RATE_STEPS[0], bd = Math.abs(v - best);
      RATE_STEPS.forEach(function (s) { var d = Math.abs(v - s); if (d < bd) { bd = d; best = s; } });
      return best;
    }
    var rateWrap = el('div', { class: 'ratewrap' }, rate);
    var ticks = [];   // 양 끝 스톱은 트랙 끝과 겹쳐 점을 생략 — 중간 스톱만
    RATE_STEPS.forEach(function (v, i) {
      if (i === 0 || i === RATE_STEPS.length - 1) return;
      var t = el('span', {
        class: 'tick' + (Math.abs(st.ttsRate - v) < 0.05 ? ' on' : ''),
        style: 'left:' + (i / (RATE_STEPS.length - 1) * 100) + '%'
      });
      ticks.push({ v: v, el: t });
      rateWrap.appendChild(t);
    });
    /* 스톱이 실제로 바뀔 때만 라벨·틱·저장을 확정(commitRate) — 드래그(input 연사)마다 매번 손대면
       (특히 Store.save() 의 localStorage 쓰기) 버벅임의 실제 원인이 된다 */
    function commitRate(nr) {
      if (nr === st.ttsRate) return;
      st.ttsRate = nr;
      rateLabel.textContent = '재생 속도 ' + nr.toFixed(1) + '×';
      Store.save();
      ticks.forEach(function (o) { o.el.classList.toggle('on', Math.abs(o.v - nr) < 0.05); });
    }
    /* 릴리즈 글라이드 — 탭/드래그 종료 지점(라디안 값)에서 가장 가까운 스톱까지 setInterval(30ms)로 보간(rAF 금지).
       plan.js 의 tweenNum 과 같은 ease-out 감속 패턴, 대상이 텍스트가 아니라 range.value 라 전용으로 둔다.
       틱마다 값만 밀어넣고(UI.rangeFill 로 채움만 갱신) input 이벤트는 안 쏘므로 스톱-변경 가드에 안 걸린다 —
       확정(commitRate)은 트윈이 끝나는 마지막 틱 1회뿐 */
    function glideToStop() {
      if (rate._tweenTimer) { clearInterval(rate._tweenTimer); rate._tweenTimer = null; }
      var from = parseFloat(rate.value), to = nearestRate(from);
      if (Math.abs(from - to) < 0.001) { commitRate(to); return; }
      var dur = 220, t0 = Date.now();
      rate._tweenTimer = setInterval(function () {
        var p = (Date.now() - t0) / dur;
        if (p >= 1) {
          clearInterval(rate._tweenTimer); rate._tweenTimer = null;
          rate.value = String(to); UI.rangeFill(rate);
          commitRate(to);
          return;
        }
        var e = 1 - Math.pow(1 - p, 2);   // ease-out
        rate.value = String(from + (to - from) * e);
        UI.rangeFill(rate);
      }, 30);
    }
    /* 드래그 중(연속 input)엔 1:1 추적만 — 글라이드 없이 가장 가까운 스톱으로 즉시 확정 */
    rate.addEventListener('input', function () { commitRate(nearestRate(parseFloat(rate.value))); });
    /* 새 조작이 시작되면 진행 중이던 글라이드를 즉시 취소하고 드래그를 그대로 따라간다 */
    rate.addEventListener('pointerdown', function () {
      if (rate._tweenTimer) { clearInterval(rate._tweenTimer); rate._tweenTimer = null; }
    });
    rate.addEventListener('change', glideToStop);   // 탭/릴리즈 시점 — 스톱까지 부드럽게 안착
    tc.appendChild(rateLabel);
    tc.appendChild(rateWrap);
    tc.appendChild(el('button', {
      class: 'btn wide', text: '음성 테스트',
      onclick: function () {
        Eng.TTS.speak('This is a test of the reading passage voice. However, the second speaker sounds different.', {});
      }
    }));
    body.appendChild(tc);

    /* 환경 */
    var ec = card('환경 점검');
    [
      ['음성 합성 (TTS)', !!window.speechSynthesis, '리스닝 전체'],
      ['영어 음성 설치', Eng.TTS.hasEnglish(), '발음 정확도'],
      ['녹음 (MediaRecorder)', Eng.Rec.supported(), '스피킹 재청취'],
      ['음성 인식 (자동 채점)', Eng.ASR.supported(), '따라 말하기 채점'],
      ['로컬 저장', (function () { try { localStorage.setItem('_t', '1'); localStorage.removeItem('_t'); return true; } catch (e) { return false; } })(), '진도 저장']
    ].forEach(function (r) {
      ec.appendChild(el('div', { class: 'lrow' }, [
        el('span', { class: 'tag ' + (r[1] ? 'ok' : 'warn'), style: 'min-width:44px;justify-content:center', text: r[1] ? '가능' : '불가' }),
        el('div', { class: 'lt' }, [el('b', { text: r[0] }), el('span', { text: r[2] })])
      ]));
    });
    if (Eng.isFile) {
      ec.appendChild(el('div', { class: 'banner warn', style: 'margin-top:10px' },
        'index.html 을 직접 열었습니다. 녹음과 음성 인식은 로컬 서버에서만 동작하므로, 스피킹 연습을 하려면 앱 폴더의 start.bat 으로 실행하세요.'));
    }
    if (!Eng.TTS.hasEnglish()) {
      ec.appendChild(el('div', { class: 'banner warn', style: 'margin-top:10px' },
        '리스닝·스피킹 오디오는 브라우저 음성 합성으로 만들어집니다. Chrome 또는 Edge에서 열면 온라인 영어 음성을 자동으로 사용합니다. 그 전까지 리스닝 문항은 스크립트 대체 모드로 진행할 수 있습니다.'));
    }
    body.appendChild(ec);

    /* 백업 */
    var bc = card('백업');
    bc.appendChild(el('div', { class: 'hint', style: 'margin-bottom:12px', text: '학습 기록은 이 브라우저에만 저장됩니다. 다른 PC로 옮기거나 브라우저 데이터를 지우기 전에 내보내기를 하세요.' }));
    var fileIn = el('input', { type: 'file', accept: '.json', style: 'display:none' });
    fileIn.addEventListener('change', function () {
      if (!fileIn.files[0]) return;
      Store.importJSON(fileIn.files[0], function (e) {
        if (e) alert('가져오기 실패: ' + e.message);
        else { alert('가져오기 완료'); go('settings'); }
        fileIn.value = '';
      });
    });
    bc.appendChild(fileIn);
    bc.appendChild(el('div', { class: 'btnrow' }, [
      el('button', { class: 'btn pri', text: 'JSON 내보내기', onclick: function () { Store.exportJSON(); } }),
      el('button', { class: 'btn', text: 'JSON 가져오기', onclick: function () { fileIn.click(); } })
    ]));
    var stats = [
      ['풀이 기록', Object.keys(Store.S.progress).length + '문항'],
      ['오답', Store.S.errors.length + '건'],
      ['모의고사', Store.S.mocks.length + '회'],
      ['작문 보관', Store.S.writings.length + '편']
    ];
    bc.appendChild(el('div', { class: 'sep' }));
    stats.forEach(function (s) {
      bc.appendChild(el('div', { class: 'lrow' }, [
        el('div', { class: 'lt' }, el('b', { text: s[0] })), el('div', { class: 'rt', text: s[1] })
      ]));
    });
    body.appendChild(bc);

    body.appendChild(el('button', {
      class: 'btn wide', text: '모든 학습 기록 초기화',
      onclick: function () {
        if (!confirm('진도·오답·모의고사 기록을 모두 지웁니다. 되돌릴 수 없습니다.')) return;
        Store.reset(); go('settings');
      }
    }));

    body.appendChild(el('div', { class: 'meta', style: 'text-align:center;margin-top:16px;line-height:1.7' },
      'TOEFL 2026 스터디 · 2026-01-21 개정 시험 대응\n밴드 점수는 모두 추정치이며 ETS 공식 채점과 다를 수 있습니다.'));
  }

  /* ===================== 레이아웃 프로브 ===================== */
  /* 개발용 — 카드 정렬/간격/탭타깃 일관성을 rect 로 실측 */
  function probe() {
    var page = document.querySelector('.page.on');
    if (!page) return { ok: false, fails: [{ sel: 'page', expect: 'active page', got: 'none' }] };
    var fails = [], TOL = 1.2;
    var name = page.dataset.page;

    /* (a) 카드 x/width 일치 + 세로 간격 == --gap */
    var gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gap'));
    var pad = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pad'));
    /* grid2 래퍼도 블록으로 센다 — 자식 카드는 제외. 래퍼를 빼면
       "grid2 다음 카드의 윗 여백" 같은 실제 결함을 측정 밖으로 놓친다 */
    var cards = [].slice.call(page.querySelectorAll(':scope > .card, :scope > div > .card, :scope > div > .grid2'))
      .filter(function (c) { return c.offsetParent !== null && c.parentElement.className.indexOf('grid2') < 0; });
    for (var i = 0; i < cards.length; i++) {
      var r = cards[i].getBoundingClientRect();
      if (i > 0) {
        var p = cards[i - 1].getBoundingClientRect();
        if (Math.abs(r.left - p.left) > TOL) fails.push({ sel: name + ' card[' + i + '] left', expect: p.left, got: r.left });
        if (Math.abs(r.width - p.width) > TOL) fails.push({ sel: name + ' card[' + i + '] width', expect: p.width, got: r.width });
        /* 간격은 DOM 상 실제 인접 형제일 때만 측정 (사이에 다른 블록이 끼면 무의미) */
        if (cards[i].previousElementSibling === cards[i - 1]) {
          var g = r.top - p.bottom;
          if (Math.abs(g - gap) > TOL) fails.push({ sel: name + ' card[' + i + '] gap', expect: gap, got: Math.round(g * 10) / 10 });
        }
      }
      if (!cards[i].classList.contains('card')) continue;   // 래퍼는 정렬·간격만 본다
      /* (b) 카드 가로 패딩은 변형과 무관하게 항상 동일해야 한다 */
      var kid = cards[i].firstElementChild;
      if (kid && kid.offsetParent !== null && getComputedStyle(kid).position !== 'absolute') {
        var kr = kid.getBoundingClientRect();
        if (Math.abs(kr.left - r.left - pad) > TOL) fails.push({ sel: name + ' card[' + i + '] padL', expect: pad, got: Math.round((kr.left - r.left) * 10) / 10 });
        if (Math.abs(r.right - kr.right - pad) > TOL) fails.push({ sel: name + ' card[' + i + '] padR', expect: pad, got: Math.round((r.right - kr.right) * 10) / 10 });
      }
      /* (b2) 세로 패딩은 표준(18) 또는 rows 변형(4) 두 값만 허용 */
      var padTight = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pad-tight'));
      var pt = Math.round(parseFloat(getComputedStyle(cards[i]).paddingTop));
      if (pt !== pad && pt !== padTight)
        fails.push({ sel: name + ' card[' + i + '] padTop', expect: pad + ' or ' + padTight, got: pt });
    }

    /* (b3) 폼 컨트롤은 카드 콘텐츠 폭을 넘지 않는다 — 네이티브 위젯의 내재 너비가
       width:100% 를 이기는 경우가 있다(iOS date). 기기에서 프로브를 돌려야 잡힌다 */
    cards.forEach(function (c) {
      if (!c.classList.contains('card')) return;
      var cr = c.getBoundingClientRect();
      [].slice.call(c.querySelectorAll('input, select, textarea')).forEach(function (f) {
        if (f.offsetParent === null || f.type === 'checkbox') return;
        var fr = f.getBoundingClientRect();
        if (fr.right > cr.right - pad + TOL || fr.left < cr.left + pad - TOL)
          fails.push({ sel: name + ' ' + f.tagName.toLowerCase() + '[' + (f.type || '') + '] 카드 이탈',
            expect: Math.round(cr.left + pad) + '~' + Math.round(cr.right - pad),
            got: Math.round(fr.left) + '~' + Math.round(fr.right) });
      });
    });

    /* (b4) 반복 행의 열 정렬 — 같은 역할의 요소들은 한 세로선에 서야 한다.
       auto 마진을 여럿 걸거나 태그 폭이 내용에 따라 늘면 행마다 흔들린다.
       그룹 기준: .lrow 는 담긴 카드, .ah 는 카드 바깥(주차별 카드가 한 열을 이룬다) */
    var groups = new Map();
    [].slice.call(page.querySelectorAll('.lrow, .acc > .ah')).forEach(function (r) {
      if (r.offsetParent === null) return;
      var host = r.classList.contains('ah') ? (r.closest('.card') || r).parentElement : r.parentElement;
      var sig = ['.tag', '.rt', '.chev'].map(function (s) { return r.querySelector(s) ? 1 : 0; }).join('');
      var key = host;
      var byHost = groups.get(key) || groups.set(key, {}).get(key);
      (byHost[sig] || (byHost[sig] = [])).push(r);
    });
    groups.forEach(function (byHost) {
      Object.keys(byHost).forEach(function (sig) {
        var rows = byHost[sig];
        if (rows.length < 2) return;
        /* 역할마다 맞춰야 할 기준선이 다르다 — 태그는 고정폭이라 양끝, .rt 는 우측 정렬이라
           오른쪽 끝, 체브런은 열림 상태에서 90° 회전하므로 회전 불변인 중심으로 본다 */
        [['.tag', ['left', 'right']], ['.rt', ['right']], ['.chev', ['cx']]].forEach(function (spec) {
          var els = rows.map(function (r) { return r.querySelector(spec[0]); });
          if (els.some(function (e) { return !e; })) return;
          spec[1].forEach(function (edge) {
            var v = els.map(function (e) {
              var b = e.getBoundingClientRect();
              return edge === 'cx' ? (b.left + b.right) / 2 : b[edge];
            });
            var sp = Math.max.apply(null, v) - Math.min.apply(null, v);
            if (sp > TOL) fails.push({ sel: name + ' ' + spec[0] + ' ' + edge + ' 열 어긋남 (' + rows.length + '행)',
              expect: '<=' + TOL, got: Math.round(sp * 10) / 10 });
          });
        });
      });
    });

    /* (c) 탭 타깃 */
    var tap = [].slice.call(page.querySelectorAll('button, .opt, .chip, select, input[type=range]'));
    tap.forEach(function (b) {
      if (b.offsetParent === null) return;
      var r = b.getBoundingClientRect();
      if (r.height < 44 - TOL) fails.push({ sel: name + ' ' + (b.className || b.tagName) + ' height', expect: '>=44', got: Math.round(r.height * 10) / 10 });
    });
    var opts = [].slice.call(page.querySelectorAll('.opt'));
    opts.forEach(function (b) {
      if (b.offsetParent === null) return;
      var r = b.getBoundingClientRect();
      if (r.height < 52 - TOL) fails.push({ sel: name + ' .opt height', expect: '>=52', got: Math.round(r.height * 10) / 10 });
    });

    /* (d) 내비 */
    var nav = document.querySelector('.nav');
    var nr = nav.getBoundingClientRect();
    if (nr.height < 56 - TOL) fails.push({ sel: 'nav height', expect: '>=56', got: nr.height });
    if (Math.abs(nr.bottom - window.innerHeight) > TOL) fails.push({ sel: 'nav bottom', expect: window.innerHeight, got: nr.bottom });

    /* (e) 가로 스크롤 */
    if (document.documentElement.scrollWidth > window.innerWidth + TOL)
      fails.push({ sel: 'document', expect: '<= ' + window.innerWidth, got: document.documentElement.scrollWidth });

    return { ok: fails.length === 0, page: name, cards: cards.length, taps: tap.length, fails: fails };
  }

  function probeAll() {
    var pages = ['home', 'study', 'mock', 'review', 'plan', 'calc', 'settings'];
    var out = [], prev = curPage;
    pages.forEach(function (p) { go(p); out.push(probe()); });
    ['reading', 'listening', 'writing', 'speaking'].forEach(function (k) {
      goSec(k); out.push(probe());
      renderGuide(k); go('guide'); out.push(probe());
    });
    go(prev);
    var fails = out.filter(function (o) { return !o.ok; });
    return { ok: fails.length === 0, checked: out.length,
      fails: fails.map(function (f) { return { page: f.page, issues: f.fails }; }) };
  }

  /* ===================== 부트 ===================== */
  function boot() {
    /* 전역 1회 부착 — 핸들러는 classList 토글만(rAF 금지) */
    window.addEventListener('scroll', function () { syncPheadLift(false); }, { passive: true });
    syncPheadLift(true);
    document.querySelectorAll('.nav button').forEach(function (b) {
      b.addEventListener('click', function () { goVT(b.dataset.nav); });
    });
    document.querySelectorAll('[data-back]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.dataset.back;
        if (t === 'sec') { renderSec(curSec); goVT('sec'); } else goVT(t);
      });
    });
    UI.$('#settings-gear').addEventListener('click', function () { goVT('settings'); });
    UI.$('#drill-exit').addEventListener('click', function () {
      var c = Drills.current();
      if (c && c.cfg.mode === 'mock') { if (confirm('모의고사를 중단합니다. 푼 문항의 진도·오답 기록은 남고, 밴드 산출만 되지 않습니다.')) Mock.abort(); return; }
      Drills.abort();
    });

    /* 자가검증은 어떤 경우에도 앱을 죽이지 않는다 — 검증기 자신의 버그 포함 */
    try { Band.selfTest(); Store.validateBanks(); Mock.capacity(); }
    catch (e) { console.warn('[boot] 자가검증 실행 실패', e); }

    var missing = [];
    if (!window.DATA_CTW) missing.push('reading_ctw');
    if (!window.DATA_RIDL) missing.push('reading_ridl');
    if (!window.DATA_AP) missing.push('reading_ap');
    if (!window.DATA_LIS) missing.push('listening');
    if (!window.DATA_WRI) missing.push('writing');
    if (!window.DATA_SPK) missing.push('speaking');
    if (!window.DATA_VOCAB) missing.push('vocab');
    if (missing.length) console.warn('[boot] 데이터 파일 누락: ' + missing.join(', '));

    /* 오프라인 PWA — https 배포에서만 등록. localhost 개발은 no-store 신선도를 지키려 미등록 */
    if ('serviceWorker' in navigator && location.protocol === 'https:')
      navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('[sw] 등록 실패', e); });

    /* 기기 간 동기화 — 부트와 화면 복귀 때 서버 상태가 더 새로우면 받아서 다시 그린다.
       드릴·모의 진행 중엔 세션이 깨지지 않게 건너뛴다(끝나면 save 가 밀어 올린다). */
    function syncPull() {
      if (window.Drills && Drills.current()) return;
      if (window.Mock && Mock.isRunning()) return;
      Store.pull(function (changed) {
        if (changed) go(document.querySelector('.page.on').dataset.page);
      });
    }
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) syncPull();
    });
    syncPull();

    go('home');
  }

  window.App = { go: go, goSec: goSec, renderSec: renderSec, renderGuide: renderGuide,
    startDrill: startDrill, sectionBank: sectionBank, typeBank: typeBank,
    srsItems: srsItems, startSrsReview: startSrsReview };
  window.__probe = probe;
  window.__probeAll = probeAll;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
