/* plan.js — 8주 플랜 · 오답/통계 · 단어장 */
(function () {
  'use strict';
  var el = UI.el, card = UI.card, clear = UI.clear;

  /* ===== 문항 인덱스 (id -> {item, type, section}) ===== */
  var IDX = null;
  function index() {
    if (IDX) return IDX;
    IDX = {};
    function add(bank, type, section) {
      (bank || []).forEach(function (it) { IDX[it.id] = { item: it, type: type, section: section }; });
    }
    add(window.DATA_CTW, 'ctw', 'reading');
    add(window.DATA_RIDL, 'ridl', 'reading');
    add(window.DATA_AP, 'ap', 'reading');
    var L = window.DATA_LIS || {};
    add(L.respond, 'respond', 'listening'); add(L.conv, 'conv', 'listening');
    add(L.announce, 'announce', 'listening'); add(L.talk, 'talk', 'listening');
    var W = window.DATA_WRI || {};
    add(W.bas, 'bas', 'writing'); add(W.email, 'email', 'writing'); add(W.discussion, 'discussion', 'writing');
    var S = window.DATA_SPK || {};
    add(S.repeat, 'repeat', 'speaking'); add(S.interview, 'interview', 'speaking');
    return IDX;
  }
  function find(id) { return index()[id] || null; }

  var TYPE_KO = {
    ctw: '단어 완성', ridl: '일상 읽기', ap: '학술 지문',
    respond: '듣고 응답', conv: '대화', announce: '공지', talk: '강의',
    bas: '문장 조립', email: '이메일', discussion: '학술 토론',
    repeat: '따라 말하기', interview: '가상 면접', dictation: '딕테이션',
    typing: '타이핑 스프린트', guess: '찍어서 맞음'
  };
  var SEC_CLS = { reading: 'r', listening: 'l', writing: 'w', speaking: 's' };
  window.TYPE_KO = TYPE_KO;

  /* ===================== 오답 · 통계 ===================== */
  var filter = 'all';

  /* progress → 유형별 {c,t,section} 집계 — 리뷰 화면과 홈 약점 카드가 공용 */
  function typeStats() {
    var by = {};
    Object.keys(Store.S.progress).forEach(function (id) {
      var f = find(id); if (!f) return;
      var p = Store.S.progress[id];
      if (!p.total) return;
      var b = by[f.type] || (by[f.type] = { c: 0, t: 0, section: f.section, type: f.type });
      b.c += p.correct; b.t += p.total;
    });
    return by;
  }

  function renderReview() {
    var body = clear(UI.$('#review-body'));
    var S = Store.S;

    /* 유형별 정답률 */
    var byType = typeStats();
    var types = Object.keys(byType).sort(function (a, b) {
      return (byType[a].c / byType[a].t) - (byType[b].c / byType[b].t);
    });

    if (types.length) {
      var acc = card('유형별 정답률', el('div', { class: 'meta', style: 'margin:-4px 0 10px', text: '낮은 순 — 위쪽이 약점' }));
      types.forEach(function (t) {
        var b = byType[t], pct = Math.round(b.c / b.t * 100);
        acc.appendChild(el('div', { class: 'lrow' }, [
          el('span', { class: 'tag ' + SEC_CLS[b.section], text: TYPE_KO[t] || t }),
          el('div', { class: 'lt' }, el('div', { class: 'bar ' + (pct >= 80 ? 'ok' : pct >= 50 ? '' : 'bad'), style: 'margin-top:4px' },
            el('i', { style: 'width:' + pct + '%' }))),
          el('div', { class: 'rt num', text: pct + '%  (' + b.c + '/' + b.t + ')' })
        ]));
      });
      body.appendChild(acc);
    }

    /* 오답 태그 빈도 */
    var byTag = {};
    S.errors.forEach(function (e) { byTag[e.tag] = (byTag[e.tag] || 0) + 1; });
    var tags = Object.keys(byTag).sort(function (a, b) { return byTag[b] - byTag[a]; }).slice(0, 8);
    if (tags.length) {
      var mx = byTag[tags[0]];
      var tc = card('오답 태그 상위', el('div', { class: 'meta', style: 'margin:-4px 0 10px', text: '반복해서 틀리는 지점' }));
      tags.forEach(function (t) {
        var lbl = (window.CTW_PATTERN && window.CTW_PATTERN[t]) ? window.CTW_PATTERN[t].ko : (TYPE_KO[t] || t);
        tc.appendChild(el('div', { class: 'lrow' }, [
          el('div', { class: 'lt' }, [
            el('b', { text: lbl }),
            el('div', { class: 'bar bad', style: 'margin-top:6px' }, el('i', { style: 'width:' + (byTag[t] / mx * 100) + '%' }))
          ]),
          el('div', { class: 'rt num', text: byTag[t] + '회' })
        ]));
      });
      body.appendChild(tc);
    }

    /* 단어장 진입 */
    var boxes = [0, 0, 0, 0, 0];
    (window.DATA_VOCAB || []).forEach(function (v) { boxes[Math.min(4, S.vocabBox[v.w] || 0)]++; });
    body.appendChild(card(null, [
      el('div', { class: 'spread' }, [
        el('div', {}, [el('b', { text: '학술 단어장' }),
          el('div', { class: 'meta', text: 'AWL ' + (window.DATA_VOCAB || []).length + '단어 · 숙달 ' + boxes[4] + '개' })]),
        el('button', { class: 'btn sm pri', text: '학습', onclick: function () { startVocab(); } })
      ])
    ]));

    /* 간격 복습 — 등록 문항이 있을 때만 */
    var srsIds = Object.keys(S.srs);
    if (srsIds.length) {
      var due = App.srsItems();
      var boxes2 = [0, 0, 0, 0, 0];
      srsIds.forEach(function (id) { boxes2[Math.min(4, S.srs[id].box || 0)]++; });
      var sc = card(null, [
        el('div', { class: 'spread' }, [
          el('div', {}, [el('b', { text: '간격 복습' }),
            el('div', { class: 'meta', text: '틀린 문항이 1·3·7·14일 간격으로 돌아옵니다' })]),
          due.length
            ? el('button', { class: 'btn sm pri', text: '오늘 ' + due.length + '문항', onclick: App.startSrsReview })
            : el('span', { class: 'tag ok', text: '오늘 완료' })
        ]),
        el('div', { class: 'meta', style: 'margin-top:8px',
          text: '박스 ' + boxes2.join(' · ') + '  (왼쪽이 새 문항, 5회 연속 정답 시 졸업)' })
      ]);
      body.appendChild(sc);
    }

    /* 강의 노트 보관 — 스크립트와 대조하며 노트 습관을 점검한다 */
    if (S.notes.length) {
      var nc = card('강의 노트 ' + S.notes.length + '개',
        el('div', { class: 'meta', style: 'margin:-4px 0 6px', text: '강의 문항에서 쓴 노트테이킹 — 스크립트와 대조' }));
      S.notes.slice(0, 8).forEach(function (n) {
        var acc = el('div', { class: 'acc' });
        acc.appendChild(el('button', { class: 'ah', onclick: function () { acc.classList.toggle('on'); } }, [
          el('span', {}, [el('span', { text: n.topic }),
            el('span', { class: 'meta', style: 'display:block', text: new Date(n.ts).toLocaleDateString('ko-KR') })]),
          el('span', { class: 'chev', text: '›' })
        ]));
        var ab = el('div', { class: 'ab' });
        ab.appendChild(el('div', { class: 'passage', style: 'white-space:pre-wrap', text: n.text }));
        var f = find(n.id);
        if (f && f.item.text) {
          var sb = el('div');
          ab.appendChild(el('button', {
            class: 'btn sm', style: 'margin-top:8px', text: '강의 스크립트 대조',
            onclick: function (e) {
              e.currentTarget.remove();
              sb.appendChild(el('div', { class: 'passage en', style: 'margin-top:8px', text: f.item.text }));
            }
          }));
          ab.appendChild(sb);
        }
        acc.appendChild(ab);
        nc.appendChild(acc);
      });
      body.appendChild(nc);
    }

    /* 오답 목록 */
    var fbar = el('div', { class: 'btnrow', style: 'margin-bottom:var(--gap)' });
    [['all', '전체'], ['reading', '리딩'], ['listening', '리스닝'], ['writing', '라이팅'], ['speaking', '스피킹']]
      .forEach(function (o) {
        fbar.appendChild(el('button', {
          class: 'pill' + (filter === o[0] ? ' on' : ''), style: 'flex:0 0 auto;min-height:44px',
          text: o[1], onclick: function () { filter = o[0]; renderReview(); }
        }));
      });
    body.appendChild(fbar);

    var errs = S.errors.filter(function (e) { return filter === 'all' || e.section === filter; });
    if (!errs.length) {
      body.appendChild(card(null, el('div', { class: 'empty' }, [
        el('div', { class: 'big', text: '○' }),
        el('div', { text: '기록된 오답이 없습니다.\n드릴을 풀면 틀린 문항이 여기 쌓입니다.' })
      ])));
      return;
    }

    var ids = [];
    errs.forEach(function (e) { if (ids.indexOf(e.itemId) < 0 && find(e.itemId)) ids.push(e.itemId); });
    var retryable = {};
    ids.forEach(function (id) {
      var f = find(id);
      (retryable[f.type] || (retryable[f.type] = [])).push(f.item);
    });
    var rb = card('오답 재도전', el('div', { class: 'meta', style: 'margin:-4px 0 10px', text: '틀린 문항만 모아 다시 풉니다' }));
    Object.keys(retryable).forEach(function (t) {
      rb.appendChild(el('button', {
        class: 'lrow', style: 'width:100%', onclick: function () { retry(t, retryable[t]); }
      }, [
        el('div', { class: 'lt' }, [el('b', { text: TYPE_KO[t] || t }), el('span', { text: retryable[t].length + '문항' })]),
        el('span', { class: 'chev', text: '›' })
      ]));
    });
    body.appendChild(rb);

    var list = card('오답 ' + errs.length + '건');
    errs.slice(0, 60).forEach(function (e) {
      var f = find(e.itemId);
      list.appendChild(el('div', { style: 'padding:10px 0;border-bottom:1px solid var(--line)' }, [
        el('div', { class: 'row', style: 'margin-bottom:6px' }, [
          el('span', { class: 'tag ' + (SEC_CLS[e.section] || ''), text: TYPE_KO[e.type] || e.type }),
          el('span', { class: 'meta', text: new Date(e.ts).toLocaleDateString('ko-KR') })
        ]),
        e.q ? el('div', { class: 'en', style: 'font-size:var(--f14);font-weight:600;margin-bottom:4px', text: e.q }) : null,
        /* 찍맞 항목은 내 답 == 정답 — 한 줄로만 표시 */
        e.guess ? el('div', { class: 'meta en' }, [el('span', { class: 'tag warn', text: '찍음' }), ' ' + e.ans])
          : el('div', { class: 'meta en' }, [el('span', { class: 'tag bad', text: '내 답' }), ' ' + (e.my || '(무응답)')]),
        e.guess ? null
          : el('div', { class: 'meta en', style: 'margin-top:2px' }, [el('span', { class: 'tag ok', text: '정답' }), ' ' + e.ans])
      ]));
    });
    if (errs.length > 60) list.appendChild(el('div', { class: 'meta', style: 'margin-top:10px', text: '최근 60건만 표시 (전체 ' + errs.length + '건)' }));
    body.appendChild(list);

    body.appendChild(el('button', {
      class: 'btn wide', text: '오답 기록 비우기',
      onclick: function () {
        if (!confirm('오답 기록을 모두 지웁니다. 진도와 통계는 유지됩니다.')) return;
        Store.S.errors = []; Store.save(); renderReview();
      }
    }));
  }

  function retry(type, items) {
    Drills.start({
      section: find(items[0].id).section, type: type,
      title: (TYPE_KO[type] || type) + ' 오답 재도전',
      items: items, mode: 'drill', backTo: 'review',
      onDone: function (sum) { sum.backTo = 'review'; Drills.resultPage(sum); }
    });
  }

  /* ===================== 단어장 (라이트너) ===================== */
  function startVocab() {
    var V = window.DATA_VOCAB || [];
    if (!V.length) { alert('단어 데이터가 없습니다.'); return; }
    var box = Store.S.vocabBox;
    var pool = V.slice().sort(function (a, b) {
      var ba = box[a.w] || 0, bb = box[b.w] || 0;
      if (ba !== bb) return ba - bb;
      return Math.random() - 0.5;
    }).slice(0, 20);
    var i = 0, right = 0;
    var body = clear(UI.$('#vocab-body'));
    App.go('vocab');
    draw();

    function draw() {
      clear(body);
      if (i >= pool.length) {
        body.appendChild(card(null, [
          el('div', { class: 'hero' }, [
            el('div', { class: 'v num', text: right + ' / ' + pool.length }),
            el('div', { class: 'k', text: '이번 세션 정답' })
          ])
        ]));
        body.appendChild(el('div', { class: 'btnrow' }, [
          el('button', { class: 'btn pri', text: '한 번 더', onclick: startVocab }),
          el('button', { class: 'btn', text: '통계로', onclick: function () { App.go('review'); } })
        ]));
        Store.touchStreak(pool.length);
        return;
      }
      var v = pool[i], lvl = box[v.w] || 0;
      body.appendChild(el('div', { class: 'spread', style: 'margin-bottom:var(--gap)' }, [
        el('span', { class: 'meta', text: (i + 1) + ' / ' + pool.length }),
        el('span', { class: 'tag', text: '박스 ' + lvl + '/4' })
      ]));
      var c = card(null, [
        el('div', { class: 'hero' }, [
          el('div', { class: 'v en', style: 'font-size:40px', text: v.w }),
          el('div', { class: 'k', text: ({ n: '명사', v: '동사', adj: '형용사', adv: '부사' })[v.pos] || v.pos })
        ]),
        el('button', { class: 'btn wide', style: 'margin-top:10px', text: '▶  발음 듣기',
          onclick: function () { Eng.TTS.speak(v.w, {}); } })
      ]);
      body.appendChild(c);
      var rev = el('div');
      body.appendChild(rev);
      body.appendChild(el('button', {
        class: 'btn pri wide', text: '뜻 보기',
        onclick: function (e) { e.currentTarget.remove(); reveal(); }
      }));

      function reveal() {
        rev.appendChild(card(null, [
          el('div', { style: 'font-size:var(--f20);font-weight:700;margin-bottom:8px', text: v.ko }),
          el('div', { class: 'hint en', text: v.def }),
          el('div', { class: 'sep' }),
          el('div', { class: 'en', style: 'font-size:var(--f15);line-height:1.7', text: v.ex }),
          el('button', { class: 'btn wide', style: 'margin-top:12px', text: '▶  예문 듣기',
            onclick: function () { Eng.TTS.speak(v.ex, {}); } })
        ]));
        rev.appendChild(el('div', { class: 'btnrow' }, [
          el('button', { class: 'btn', text: '몰랐다', onclick: function () { mark(false); } }),
          el('button', { class: 'btn pri', text: '알았다', onclick: function () { mark(true); } })
        ]));
        rev.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      function mark(ok) {
        if (ok) { box[v.w] = Math.min(4, (box[v.w] || 0) + 1); right++; }
        else box[v.w] = 0;
        Store.save();
        i++; draw();
      }
    }
  }

  /* ===================== 8주 플랜 ===================== */
  function renderPlan() {
    var body = clear(UI.$('#plan-body'));
    var S = Store.S;
    var T = window.PLAN_TEMPLATE;

    var totalTasks = 0, doneTasks = 0;
    T.forEach(function (w) {
      w.tasks.forEach(function (_, i) {
        totalTasks++;
        if (S.plan.checks['w' + w.n + '-t' + i]) doneTasks++;
      });
    });
    var pct = totalTasks ? Math.round(doneTasks / totalTasks * 100) : 0;

    /* 상단 요약 */
    var head = card(null, [
      el('div', { class: 'spread' }, [
        el('div', {}, [el('b', { text: '전체 진행' }), el('div', { class: 'meta', text: doneTasks + ' / ' + totalTasks + ' 과업' })]),
        el('div', { style: 'font-size:var(--f23);font-weight:700', class: 'num', text: pct + '%' })
      ]),
      el('div', { class: 'bar', style: 'margin-top:10px' }, el('i', { style: 'width:' + pct + '%' }))
    ]);
    if (!S.plan.startDate) {
      head.appendChild(el('div', { class: 'sep' }));
      head.appendChild(el('button', {
        class: 'btn pri wide', text: '오늘부터 8주 플랜 시작',
        onclick: function () { S.plan.startDate = Store.today(); Store.save(); renderPlan(); }
      }));
    } else {
      var d = Store.dayDiff(S.plan.startDate, Store.today());
      var wk = Store.planWeek();
      head.appendChild(el('div', { class: 'sep' }));
      head.appendChild(el('div', { class: 'spread' }, [
        el('span', { class: 'meta', text: S.plan.startDate + ' 시작 · ' + (d + 1) + '일차' }),
        el('span', { class: 'tag ok', text: wk + '주차 진행 중' })
      ]));
    }
    body.appendChild(head);

    /* 주간 프로토콜 */
    var pc = card('고정 주간 프로토콜');
    (window.PLAN_PROTOCOL || []).forEach(function (p) {
      pc.appendChild(el('div', { class: 'lrow' }, [
        el('span', { class: 'tag', style: 'min-width:64px;justify-content:center', text: p.d }),
        el('div', { class: 'lt' }, [el('b', { text: p.t }), el('span', { text: p.m })])
      ]));
    });
    body.appendChild(pc);

    /* 주차별 */
    var curWeek = Store.planWeek();
    T.forEach(function (w) {
      var wdone = w.tasks.filter(function (_, i) { return S.plan.checks['w' + w.n + '-t' + i]; }).length;
      var acc = el('div', { class: 'acc' + (w.n === curWeek ? ' on' : '') });
      var head2 = el('button', { class: 'ah', onclick: function () { acc.classList.toggle('on'); } }, [
        el('span', { class: 'tag ' + (wdone === w.tasks.length ? 'ok' : ''), style: 'min-width:52px;justify-content:center', text: w.n + '주차' }),
        el('span', {}, [el('span', { text: w.title }),
          el('span', { class: 'meta', style: 'display:block', text: w.phase })]),
        el('span', { class: 'rt num', style: 'margin-left:auto', text: wdone + '/' + w.tasks.length }),
        el('span', { class: 'chev', text: '›' })
      ]);
      var bodyA = el('div', { class: 'ab' });
      bodyA.appendChild(el('div', { class: 'banner info', style: 'margin-bottom:10px' },
        [el('div', {}, [el('b', { text: '목표: ' }), w.milestone])]));
      w.tasks.forEach(function (t, i) {
        var key = 'w' + w.n + '-t' + i;
        var cb = el('input', { type: 'checkbox' });
        cb.checked = !!S.plan.checks[key];
        cb.addEventListener('change', function () {
          if (cb.checked) S.plan.checks[key] = true; else delete S.plan.checks[key];
          Store.save(); renderPlan();
        });
        bodyA.appendChild(el('label', { class: 'lrow', style: 'cursor:pointer' }, [
          cb, el('div', { class: 'lt' }, el('b', { style: cb.checked ? 'color:var(--ink-3);text-decoration:line-through' : '', text: t }))
        ]));
      });
      acc.appendChild(head2); acc.appendChild(bodyA);
      body.appendChild(card(null, acc, 'rows'));
    });

    body.appendChild(el('button', { class: 'btn wide', text: '설정 · 백업', onclick: function () { App.go('settings'); } }));
  }

  window.Views = { renderReview: renderReview, renderPlan: renderPlan, startVocab: startVocab,
    find: find, index: index, typeStats: typeStats };
})();
