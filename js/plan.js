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

  /* PLAN_TEMPLATE 태스크 문구의 {N} 토큰을 실제 단어 수로 치환 — 단어 데이터가 바뀌어도(600단어 확장 등)
     "AWL 어휘 200단어" 같은 하드코딩이 안 남게. guides.js 는 vocab.js 보다 먼저 로드되므로
     데이터 정의 시점이 아니라 렌더 시점(여기)에서 치환한다. 토큰 없는 문자열은 그대로 통과 */
  function taskText(t) { return t.replace('{N}', (window.DATA_VOCAB || []).length); }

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
  var reviewMorphGen = 0;   // FLIP 도중 연타 방지 — 달력 switchMonth() 와 같은 세대 카운터
  var suppressFade = false;   // 필터 전환 렌더에서만 true — 모션은 컨테이너 높이 모프 하나로 통일(카드 자체는 재생 안 함)

  /* 필터 전환 — 카드 급점프 방지. 달력 FLIP 높이 모프 패턴 그대로:
     transition:none → 옛 높이 핀 → 강제 reflow → transition on → 새 높이.
     콘텐츠 자체는 페이드 안 함(모션 1개 원칙) — opacity 0→1 재생 자체가 깜빡임으로 보였다 */
  function switchFilter(f) {
    var old = UI.$('#review-body');
    if (!old) { filter = f; renderReview(); return; }
    /* 연타 가드 — 이전 모프가 아직 진행 중이면(transition 이 켜진 채) 먼저 transition:none 으로 스냅.
       달력 finalizeGrid() 와 같은 이유: 켜진 transition 상태에서 height:auto/새 px 를 찍으면
       그 자체가 애니메이션으로 발화해 버벅임(통통 튐)의 원인이 된다 */
    old.style.transition = 'none';
    old.style.height = 'auto';
    old.offsetHeight;   // 강제 reflow — 스냅 커밋 (rAF 미사용)
    var h0 = old.getBoundingClientRect().height;
    filter = f;
    suppressFade = true;
    renderReview();   // 동기 재구성 — 내용은 이미 새 필터로 교체된 상태, 카드엔 rv 클래스 안 붙는다
    suppressFade = false;
    old.style.height = 'auto';
    var h1 = old.getBoundingClientRect().height;
    old.style.transition = 'none';
    old.style.height = h0 + 'px';
    old.offsetHeight;   // 강제 reflow — h0 커밋 (rAF 미사용)
    old.style.transition = 'height .5s var(--ease-out)';
    old.style.height = h1 + 'px';
    var myGen = ++reviewMorphGen;
    function finish() {
      if (myGen !== reviewMorphGen) return;
      old.style.transition = 'none';
      old.style.height = 'auto';
      old.offsetHeight;
      old.style.transition = '';
    }
    old.addEventListener('transitionend', function te(ev) {
      if (ev.target !== old || ev.propertyName !== 'height') return;
      old.removeEventListener('transitionend', te);
      finish();
    });
    setTimeout(finish, 700);
  }

  /* progress → 유형별 {c,t,section,acc} 집계 — 리뷰 화면과 홈 약점 카드가 공용.
     산출형(이메일·토론·따라말하기·면접·쉐도잉)은 정오답이 없어 progress 에 안 잡힌다 — 대신
     세션 로그(S.sessions[].band, 자기평가)를 유형별 평균해 acc=(band-1)/5 로 환산, 같은 척도로 비교 가능하게 한다 */
  var PROD_TYPES = { email: 'writing', discussion: 'writing', repeat: 'speaking', interview: 'speaking', shadow: 'speaking' };
  function typeStats() {
    var by = {};
    Object.keys(Store.S.progress).forEach(function (id) {
      var f = find(id); if (!f) return;
      var p = Store.S.progress[id];
      if (!p.total) return;
      var b = by[f.type] || (by[f.type] = { c: 0, t: 0, section: f.section, type: f.type });
      b.c += p.correct; b.t += p.total;
    });
    var bandSum = {}, bandN = {};
    (Store.S.sessions || []).forEach(function (s) {
      if (!PROD_TYPES[s.type] || typeof s.band !== 'number') return;
      bandSum[s.type] = (bandSum[s.type] || 0) + s.band;
      bandN[s.type] = (bandN[s.type] || 0) + 1;
    });
    Object.keys(PROD_TYPES).forEach(function (t) {
      if (!bandN[t]) return;
      var b = by[t] || (by[t] = { c: 0, t: 0, section: PROD_TYPES[t], type: t });
      b.band = bandSum[t] / bandN[t]; b.bandN = bandN[t];
    });
    Object.keys(by).forEach(function (t) {
      var b = by[t];
      b.acc = b.t ? b.c / b.t : (b.band != null ? (b.band - 1) / 5 : 0);
    });
    return by;
  }

  /* 밴드 추이 SVG — 인라인, 차트 라이브러리 없이. app.js renderMock() 의 svgLine 과 같은 기법(작아서 별도 export 안 하고 이쪽에 맞게 축소 재구현) */
  function bandTrendSvg(vals) {
    var CW = 320, H = 90, P = 12, lo = 1, hi = 6;
    var pts = vals.map(function (v, i) {
      var x = P + i * (CW - 2 * P) / Math.max(1, vals.length - 1);
      var y = H - P - (v - lo) / (hi - lo) * (H - 2 * P);
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    });
    var s = '<svg viewBox="0 0 ' + CW + ' ' + H + '" style="width:100%;height:auto;display:block">';
    [2, 4, 6].forEach(function (g) {
      var gy = H - P - (g - lo) / (hi - lo) * (H - 2 * P);
      s += '<line x1="' + P + '" y1="' + gy + '" x2="' + (CW - P) + '" y2="' + gy +
        '" stroke="var(--line)" stroke-width="1"/><text x="' + (CW - P + 1) + '" y="' + (gy + 3) + '" font-size="8" fill="var(--ink-3)">' + g + '</text>';
    });
    s += '<polyline points="' + pts.map(function (p) { return p.join(','); }).join(' ') +
      '" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
    pts.forEach(function (p, i) {
      s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i === pts.length - 1 ? 4 : 2.5) + '" fill="var(--acc)"/>';
    });
    return s + '</svg>';
  }

  function renderReview() {
    var body = clear(UI.$('#review-body'));
    var S = Store.S;
    var rvClass = suppressFade ? null : 'rv';   // 필터 전환 렌더는 카드 페이드 생략 — 탭 최초 진입만 재생

    /* ===== 성장 그래프 — 밴드 추이 + 주간 학습량 히트맵 ===== */
    var mockHist = S.mocks.filter(function (m) { return m && m.bands; }).slice().reverse();   // 시간순(과거→최근)
    var trendCard = card('밴드 추이', el('div', { class: 'meta', style: 'margin:-4px 0 8px', text: '최근 모의고사 · 왼쪽이 과거' }), rvClass);
    if (mockHist.length < 2) {
      trendCard.appendChild(el('div', { class: 'empty' }, [
        el('div', { class: 'big', text: '📈' }),
        el('div', { text: '모의고사를 2회 이상 치르면 추이가 표시됩니다.' })
      ]));
    } else {
      var trendVals = mockHist.slice(-20).map(function (m) {
        if (m.overall != null) return m.overall;
        var ks = Object.keys(m.bands);
        return ks.reduce(function (a, k) { return a + m.bands[k]; }, 0) / ks.length;
      });
      trendCard.appendChild(el('div', { html: bandTrendSvg(trendVals) }));
    }
    body.appendChild(trendCard);

    /* 유형별 정답률(+ 산출형 자기평가 밴드) */
    var byType = typeStats();
    var types = Object.keys(byType).sort(function (a, b) { return byType[a].acc - byType[b].acc; });

    if (types.length) {
      var acc = card('유형별 정답률', el('div', { class: 'meta', style: 'margin:-4px 0 10px', text: '낮은 순 — 위쪽이 약점(산출형은 자기평가 밴드 환산)' }), rvClass);
      types.forEach(function (t) {
        var b = byType[t], pct = Math.round(b.acc * 100);
        acc.appendChild(el('div', { class: 'lrow' }, [
          el('span', { class: 'tag ' + SEC_CLS[b.section], text: TYPE_KO[t] || t }),
          el('div', { class: 'lt' }, el('div', { class: 'bar ' + (pct >= 80 ? 'ok' : pct >= 50 ? '' : 'bad'), style: 'margin-top:4px' },
            el('i', { style: 'width:' + pct + '%' }))),
          el('div', { class: 'rt num', text: b.t ? pct + '%  (' + b.c + '/' + b.t + ')' : '밴드 ' + b.band.toFixed(1) + ' (' + b.bandN + '회)' })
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
      var tc = card('오답 태그 상위', el('div', { class: 'meta', style: 'margin:-4px 0 10px', text: '반복해서 틀리는 지점' }), rvClass);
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

    /* 단어 — 라이트너 박스 분포 · 학습 시작/숙달 수 · 오늘 학습한 카드 수.
       단어장(startVocab)·플래시카드(Views.startFlash) 둘 다 S.vocabBox 를 공유해 여기 함께 반영된다 */
    var vocabTotal = (window.DATA_VOCAB || []).length;
    var boxes = [0, 0, 0, 0, 0];
    (window.DATA_VOCAB || []).forEach(function (v) { boxes[Math.min(4, S.vocabBox[v.w] || 0)]++; });
    var started = vocabTotal - boxes[0];
    var todayN = (S.vocabDaily || {})[Store.today()] || 0;
    var vc = card('단어', el('div', { class: 'meta', style: 'margin:-4px 0 10px', text: 'AWL ' + vocabTotal + '단어 · 라이트너 5박스' }), rvClass);
    vc.appendChild(el('div', { class: 'grid2', style: 'margin-bottom:10px' }, [
      el('div', { class: 'stat' }, [el('div', { class: 'v num', text: started }), el('div', { class: 'k', text: '학습 시작' })]),
      el('div', { class: 'stat' }, [el('div', { class: 'v num', text: boxes[4] }), el('div', { class: 'k', text: '숙달 (박스 4)' })])
    ]));
    vc.appendChild(el('div', { class: 'meta', text: '박스 분포 0·1·2·3·4 → ' + boxes.join(' · ') }));
    vc.appendChild(el('div', { class: 'meta', style: 'margin-top:4px', text: '오늘 학습한 카드 ' + todayN + '개' }));
    vc.appendChild(el('div', { class: 'btnrow', style: 'margin-top:10px' }, [
      el('button', { class: 'btn sm pri', text: '단어장', onclick: function () { startVocab(); } }),
      el('button', { class: 'btn sm', text: '플래시카드', onclick: function () { startFlash(); } }),
      el('button', { class: 'btn sm', text: '전체 단어 사전', onclick: function () { renderVocabDict(); App.go('vocabdict'); } })
    ]));
    body.appendChild(vc);

    /* 학습한 단어 목록 — 박스≥1(시작한 것)만, 박스별 아코디언(기존 rows 카드 레시피).
       ponytail: 행 탭 → 뜻/예문 펼침은 생략(재량 항목) — 여기선 단어·뜻만, 필요해지면 추가 */
    var learned = (window.DATA_VOCAB || []).filter(function (v) { return (S.vocabBox[v.w] || 0) >= 1; });
    if (learned.length) {
      var lw = card('학습한 단어 ' + learned.length + '개',
        el('div', { class: 'meta', style: 'margin:-4px 0 6px', text: '박스별 그룹 — 탭해서 펼치기' }), rvClass);
      var byBox = { 4: [], 3: [], 2: [], 1: [] };
      learned.forEach(function (v) { byBox[Math.min(4, S.vocabBox[v.w] || 0)].push(v); });
      [4, 3, 2, 1].forEach(function (b) {
        var list = byBox[b];
        if (!list.length) return;
        var acc = el('div', { class: 'acc' });
        acc.appendChild(el('button', { class: 'ah', onclick: function () { acc.classList.toggle('on'); } }, [
          el('span', { class: 'tag' + (b === 4 ? ' ok' : ''), style: 'min-width:52px;justify-content:center', text: '박스 ' + b }),
          el('span', { class: 'lt' }, b === 4 ? '숙달' : '학습 중'),
          el('span', { class: 'rt num', text: list.length + '개' }),
          el('span', { class: 'chev', text: '›' })
        ]));
        var ab = el('div', { class: 'ab' });
        list.forEach(function (v) {
          ab.appendChild(el('div', { class: 'lrow' }, [
            el('div', { class: 'lt' }, [el('b', { class: 'en', text: v.w }), el('span', { text: v.ko })])
          ]));
        });
        acc.appendChild(ab);
        lw.appendChild(card(null, acc, 'rows'));
      });
      body.appendChild(lw);
    }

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
      ], rvClass);
      body.appendChild(sc);
    }

    /* 강의 노트 보관 — 스크립트와 대조하며 노트 습관을 점검한다 */
    if (S.notes.length) {
      var nc = card('강의 노트 ' + S.notes.length + '개',
        el('div', { class: 'meta', style: 'margin:-4px 0 6px', text: '강의 문항에서 쓴 노트테이킹 — 스크립트와 대조' }), rvClass);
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
              sb.appendChild(el('div', { class: 'passage en rv', style: 'margin-top:8px', text: f.item.text }));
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
          text: o[1], onclick: function () { switchFilter(o[0]); }
        }));
      });
    body.appendChild(fbar);

    var errs = S.errors.filter(function (e) { return filter === 'all' || e.section === filter; });
    if (!errs.length) {
      body.appendChild(card(null, el('div', { class: 'empty' }, [
        el('div', { class: 'big', text: '○' }),
        el('div', { text: '기록된 오답이 없습니다.\n드릴을 풀면 틀린 문항이 여기 쌓입니다.' })
      ]), rvClass));
      return;
    }

    var ids = [];
    errs.forEach(function (e) { if (ids.indexOf(e.itemId) < 0 && find(e.itemId)) ids.push(e.itemId); });
    var retryable = {};
    ids.forEach(function (id) {
      var f = find(id);
      (retryable[f.type] || (retryable[f.type] = [])).push(f.item);
    });
    var rb = card('오답 재도전', el('div', { class: 'meta', style: 'margin:-4px 0 10px', text: '틀린 문항만 모아 다시 풉니다' }), rvClass);
    Object.keys(retryable).forEach(function (t) {
      rb.appendChild(el('button', {
        class: 'lrow', style: 'width:100%', onclick: function () { retry(t, retryable[t]); }
      }, [
        el('div', { class: 'lt' }, [el('b', { text: TYPE_KO[t] || t }), el('span', { text: retryable[t].length + '문항' })]),
        el('span', { class: 'chev', text: '›' })
      ]));
    });
    body.appendChild(rb);

    var list = card('오답 ' + errs.length + '건', null, rvClass);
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

  /* 낮은 박스(미학습) 우선, 같은 박스 안에서는 셔플 — 단어장·플래시카드 공용(라이트너 박스 S.vocabBox 공유) */
  function vocabPool(n) {
    var box = Store.S.vocabBox;
    return (window.DATA_VOCAB || []).slice().sort(function (a, b) {
      var ba = box[a.w] || 0, bb = box[b.w] || 0;
      if (ba !== bb) return ba - bb;
      return Math.random() - 0.5;
    }).slice(0, n);
  }

  /* ===================== 단어장 (라이트너) ===================== */
  function startVocab() {
    if (!(window.DATA_VOCAB || []).length) { alert('단어 데이터가 없습니다.'); return; }
    var box = Store.S.vocabBox;
    var pool = vocabPool(20);
    var i = 0, right = 0;
    var body = clear(UI.$('#vocab-body'));
    App.go('vocab');
    draw();

    function draw() {
      clear(body);
      if (i >= pool.length) {
        /* 세션 완주 — startFlash() 와 같은 자동 체크(PLAN_PROTOCOL[4] '단어 암기', 키 'p'+i) */
        var dateKey = Store.today();
        var dd = Store.S.plan.daily[dateKey] || (Store.S.plan.daily[dateKey] = {});
        dd.p4 = true;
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
        Store.touchStreak(1);   // 카드 수(20)를 그대로 더하면 드릴 문항 수와 단위가 안 맞는다 — 세션 1건으로 통일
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
        el('button', { class: 'btn', style: 'display:block;width:max-content;margin:10px auto 0', text: '▶  발음 듣기',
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
          v.exk ? el('div', { class: 'meta', style: 'margin-top:6px;line-height:1.6', text: v.exk }) : null,
          el('button', { class: 'btn', style: 'display:block;width:max-content;margin:12px auto 0', text: '▶  예문 듣기',
            onclick: function () { Eng.TTS.speak(v.ex, {}); } })
        ], 'rv'));
        rev.appendChild(el('div', { class: 'btnrow' }, [
          el('button', { class: 'btn', text: '몰랐다', onclick: function () { mark(false); } }),
          el('button', { class: 'btn pri', text: '알았다', onclick: function () { mark(true); } })
        ]));
        rev.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      function mark(ok) {
        if (ok) { box[v.w] = Math.min(4, (box[v.w] || 0) + 1); right++; }
        else box[v.w] = 0;
        Store.touchVocab();
        Store.save();
        i++; draw();
      }
    }
  }

  /* ===================== 단어 플래시카드 ===================== */
  /* 카드를 날리는 공용 애니메이션 — 스와이프 릴리즈·판정 버튼 둘 다 여기로 모인다(끝나면 cb 1회).
     transitionend + 타임아웃 폴백 짝(모션 규약) */
  function flingCard(cardEl, dir, cb) {
    cardEl.style.transition = 'transform .25s var(--ease-out), opacity .25s var(--ease-out)';
    cardEl.style.transform = 'translateX(' + (dir * 400) + 'px) rotate(' + (dir * 18) + 'deg)';
    cardEl.style.opacity = '0';
    var done = false;
    function fin() { if (done) return; done = true; cb(); }
    cardEl.addEventListener('transitionend', function te(ev) {
      if (ev.target !== cardEl) return; cardEl.removeEventListener('transitionend', te); fin();
    });
    setTimeout(fin, 300);
  }
  /* 달력 setupSwipe 와 같은 Pointer Events 패턴(8px 축 지배, try/catch capture, 드래그 후 클릭 1회 억제) —
     차이점 하나: 억제 리스너와 탭-플립 리스너가 같은 노드에 걸리므로(달력은 부모/자식이 갈려 있었다)
     stopPropagation 만으로는 같은 노드의 나중 리스너(플립)를 못 막는다 — stopImmediatePropagation 로 확실히 끊는다.
     반드시 플립 리스너보다 먼저 등록해야 한다(같은 타깃에서는 등록 순서대로 실행된다) */
  function setupCardSwipe(cardEl, onLeft, onRight) {
    var sx = null, sy = 0, dx = 0, dragging = false, dragged = false, pid = null;
    cardEl.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      sx = e.clientX; sy = e.clientY; dx = 0; dragging = false; pid = e.pointerId;
      /* 캡처는 여기서 잡지 않는다 — pointerdown 시점에 잡으면 캡처 요소로 click 이 재타게팅돼
         버튼 위 탭도 fc 로 떨어진다(iPad Safari 실기기 확인). 드래그가 실제로 확정된 뒤에만 잡는다 */
    });
    cardEl.addEventListener('pointermove', function (e) {
      if (sx == null) return;
      var ddx = e.clientX - sx, ddy = e.clientY - sy;
      if (!dragging) {
        if (Math.abs(ddx) > 8 && Math.abs(ddx) > Math.abs(ddy)) {
          dragging = true; dragged = true; cardEl.style.transition = 'none';
          try { cardEl.setPointerCapture(pid); } catch (err) {}
        }
        else return;
      }
      dx = ddx;
      cardEl.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 20) + 'deg)';
    });
    function endDrag(e) {
      if (!dragging) { sx = null; return; }
      dragging = false;
      /* 명시적 해제 — 암묵적 해제 타이밍에 기대지 않는다(하드닝, 클릭 재타게팅 계열 버그 예방) */
      try { cardEl.releasePointerCapture(e.pointerId); } catch (err) {}
      var threshold = 70;
      if (dx <= -threshold) flingCard(cardEl, -1, onLeft);
      else if (dx >= threshold) flingCard(cardEl, 1, onRight);
      else { cardEl.style.transition = 'transform .25s var(--ease-out)'; cardEl.style.transform = ''; }
      sx = null;
    }
    cardEl.addEventListener('pointerup', endDrag);
    cardEl.addEventListener('pointercancel', endDrag);
    cardEl.addEventListener('click', function (e) {
      if (dragged) { dragged = false; e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
  }

  function startFlash() {
    if (!(window.DATA_VOCAB || []).length) { alert('단어 데이터가 없습니다.'); return; }
    var box = Store.S.vocabBox;
    var pool = vocabPool(20);
    var i = 0, right = 0, wrong = 0;
    var hist = [];   // 판정 이력 스택 — '이전 카드' 되돌리기용 {idx, word, prevBox, wasRight}
    var body = clear(UI.$('#flash-body'));
    App.go('flash');
    draw(null);

    /* 되돌리기 — 박스·오늘 카운트·정오답 집계를 판정 이전 상태로 롤백하고 그 카드를 다시 보여준다 */
    function undo() {
      var h = hist.pop();
      if (!h) return;
      box[h.word] = h.prevBox;
      if (h.wasRight) right--; else wrong--;
      Store.untouchVocab();
      Store.save();
      i = h.idx;
      draw(null);   // 되돌아온 카드라 슬라이드 방향 없이 그냥 표시
    }

    function draw(enterDir) {
      clear(body);
      if (i >= pool.length) {
        /* 세션 완주 — 오늘 '단어 암기' 일일 항목(PLAN_PROTOCOL[4], 키 규칙 'p'+i) 자동 체크.
           Store.touchStreak() 가 곧 save() 하므로 별도 저장 호출 불필요 */
        var dateKey = Store.today();
        var dd = Store.S.plan.daily[dateKey] || (Store.S.plan.daily[dateKey] = {});
        dd.p4 = true;
        var boxes = [0, 0, 0, 0, 0];
        (window.DATA_VOCAB || []).forEach(function (v) { boxes[Math.min(4, box[v.w] || 0)]++; });
        body.appendChild(card(null, [
          el('div', { class: 'hero' }, [
            el('div', { class: 'v num', text: right + ' / ' + pool.length }),
            el('div', { class: 'k', text: '암기 ' + right + ' · 모름 ' + wrong })
          ]),
          el('div', { class: 'meta', style: 'text-align:center;margin-top:8px', text: '박스 분포 ' + boxes.join(' · ') })
        ]));
        body.appendChild(el('div', { class: 'btnrow' }, [
          el('button', { class: 'btn pri', text: '한 번 더', onclick: startFlash }),
          el('button', { class: 'btn', text: '학습 탭으로', onclick: function () { App.go('study'); } })
        ]));
        Store.touchStreak(1);   // 카드 수(20)를 그대로 더하면 드릴 문항 수와 단위가 안 맞는다 — 세션 1건으로 통일
        return;
      }
      var v = pool[i], lvl = box[v.w] || 0;
      body.appendChild(el('div', { class: 'spread', style: 'margin-bottom:var(--gap)' }, [
        el('span', { class: 'meta', text: (i + 1) + ' / ' + pool.length }),
        el('span', { class: 'tag', text: '박스 ' + lvl + '/4' })
      ]));
      var fc = el('div', { class: 'flashcard' + (enterDir ? ' fc-in-' + enterDir : '') });
      var inner = el('div', { class: 'fc-inner' });
      inner.appendChild(el('div', { class: 'card fc-face' }, [
        el('div', { class: 'hero' }, [
          el('div', { class: 'v en', style: 'font-size:36px', text: v.w }),
          el('div', { class: 'k', text: ({ n: '명사', v: '동사', adj: '형용사', adv: '부사' })[v.pos] || v.pos })
        ]),
        el('button', { class: 'btn', style: 'display:block;width:max-content;margin:10px auto 0', text: '▶  발음 듣기',
          onclick: function (e) { e.stopPropagation(); Eng.TTS.speak(v.w, {}); } }),
        el('div', { class: 'meta', style: 'text-align:center;margin-top:10px', text: '탭하면 뒤집힙니다' })
      ]));
      inner.appendChild(el('div', { class: 'card fc-face fc-back' }, [
        el('div', { style: 'font-size:var(--f20);font-weight:700;margin-bottom:8px;text-align:center', text: v.ko }),
        el('div', { class: 'hint en', style: 'text-align:center', text: v.def }),
        el('div', { class: 'sep' }),
        el('div', { class: 'en', style: 'font-size:var(--f15);line-height:1.7', text: v.ex }),
        v.exk ? el('div', { class: 'meta', style: 'margin-top:6px;line-height:1.6', text: v.exk }) : null,
        el('button', { class: 'btn', style: 'display:block;width:max-content;margin:12px auto 0', text: '▶  예문 듣기',
          onclick: function (e) { e.stopPropagation(); Eng.TTS.speak(v.ex, {}); } })
      ]));
      fc.appendChild(inner);
      /* 등록 순서 중요 — 스와이프 클릭-억제가 먼저 걸려야 같은 노드의 플립 리스너를 stopImmediatePropagation 으로 막는다 */
      setupCardSwipe(fc, function () { mark(false); }, function () { mark(true); });
      /* 방어선 — 버튼 위 클릭이 어떤 경로로든 fc 까지 올라와도 플립은 절대 돌지 않게 */
      fc.addEventListener('click', function (e) { if (e.target.closest('button')) return; fc.classList.toggle('flipped'); });
      body.appendChild(fc);
      body.appendChild(el('div', { class: 'btnrow', style: 'margin-top:var(--gap)' }, [
        el('button', { class: 'btn', text: '몰랐다', onclick: function () { flingCard(fc, -1, function () { mark(false); }); } }),
        el('button', { class: 'btn pri', text: '암기함', onclick: function () { flingCard(fc, 1, function () { mark(true); }); } })
      ]));
      body.appendChild(el('button', {
        class: 'btn wide', style: 'margin-top:8px', text: '←  이전 카드', disabled: !hist.length,
        onclick: function () { undo(); }
      }));

      function mark(ok) {
        hist.push({ idx: i, word: v.w, prevBox: lvl, wasRight: ok });
        if (ok) { box[v.w] = Math.min(4, lvl + 1); right++; } else { box[v.w] = 0; wrong++; }
        Store.touchVocab();
        Store.save();
        i++; draw(ok ? 'r' : 'l');
      }
    }
  }

  /* ===================== 단어 사전 (전체 600단어) ===================== */
  var POS_KO = { n: '명사', v: '동사', adj: '형용사', adv: '부사' };
  function renderVocabDict() {
    var body = clear(UI.$('#vocabdict-body'));
    var S = Store.S;
    var q = '', posF = 'all', boxF = 'all', searchT = null;
    var posKeys = Object.keys(POS_KO);

    var searchIn = el('input', { class: 'fld', placeholder: '단어 또는 뜻 검색…' });
    body.appendChild(searchIn);
    body.appendChild(el('div', { style: 'height:10px' }));

    var posBar = el('div', { class: 'btnrow', style: 'flex-wrap:wrap;margin-bottom:8px' });
    var posBtns = [el('button', { class: 'pill on', text: '품사 전체', onclick: function () { setPos('all'); } })];
    posKeys.forEach(function (k) {
      posBtns.push(el('button', { class: 'pill', text: POS_KO[k], onclick: function () { setPos(k); } }));
    });
    posBtns.forEach(function (b) { posBar.appendChild(b); });
    body.appendChild(posBar);

    var boxDefs = [['all', '전체'], ['0', '미학습'], ['mid', '학습중'], ['4', '숙달']];
    var boxBar = el('div', { class: 'btnrow', style: 'flex-wrap:wrap;margin-bottom:var(--gap)' });
    var boxBtns = boxDefs.map(function (o, i) {
      var b = el('button', { class: 'pill' + (i === 0 ? ' on' : ''), text: o[1], onclick: function () { setBox(o[0]); } });
      boxBar.appendChild(b);
      return b;
    });
    body.appendChild(boxBar);

    function setPos(k) { posF = k; posBtns.forEach(function (b, i) { b.classList.toggle('on', (i === 0 ? 'all' : posKeys[i - 1]) === posF); }); drawList(); }
    function setBox(k) { boxF = k; boxBtns.forEach(function (b, i) { b.classList.toggle('on', boxDefs[i][0] === boxF); }); drawList(); }

    var listWrap = el('div');
    body.appendChild(listWrap);

    /* 검색 디바운스 300ms — 타이핑마다 600개 필터링을 다시 돌리지 않는다. rAF 대신 setTimeout(관례) */
    searchIn.addEventListener('input', function () {
      clearTimeout(searchT);
      searchT = setTimeout(function () { q = searchIn.value.trim().toLowerCase(); drawList(); }, 300);
    });

    function matchBox(w) {
      var b = S.vocabBox[w] || 0;
      if (boxF === 'all') return true;
      if (boxF === '0') return b === 0;
      if (boxF === '4') return b >= 4;
      return b >= 1 && b <= 3;
    }

    function drawList() {
      clear(listWrap);
      var items = (window.DATA_VOCAB || []).filter(function (v) {
        if (posF !== 'all' && v.pos !== posF) return false;
        if (!matchBox(v.w)) return false;
        if (q && v.w.toLowerCase().indexOf(q) < 0 && (v.ko || '').indexOf(q) < 0) return false;
        return true;
      });
      if (!items.length) {
        listWrap.appendChild(card(null, el('div', { class: 'empty' }, [
          el('div', { class: 'big', text: '○' }), el('div', { text: '조건에 맞는 단어가 없습니다.' })
        ])));
        return;
      }
      var listCard = card(items.length + '개', null, 'rows');
      items.forEach(function (v) {
        var b = S.vocabBox[v.w] || 0;
        var acc = el('div', { class: 'acc' });
        acc.appendChild(el('button', { class: 'ah', onclick: function () { acc.classList.toggle('on'); } }, [
          el('span', { class: 'lt' }, [
            el('span', { class: 'en', text: v.w }), el('span', { class: 'meta', text: (POS_KO[v.pos] || v.pos) + ' · ' + v.ko })
          ]),
          el('span', { class: 'tag' + (b >= 4 ? ' ok' : ''), style: 'flex:0 0 auto', text: '박스 ' + b }),
          el('span', { class: 'chev', text: '›' })
        ]));
        var ab = el('div', { class: 'ab' });
        ab.appendChild(el('div', { class: 'hint en', text: v.def }));
        ab.appendChild(el('div', { class: 'sep' }));
        ab.appendChild(el('div', { class: 'en', style: 'font-size:var(--f14);line-height:1.6', text: v.ex }));
        if (v.exk) ab.appendChild(el('div', { class: 'meta', style: 'margin-top:6px;line-height:1.5', text: v.exk }));
        ab.appendChild(el('button', {
          class: 'btn sm', style: 'margin-top:8px', text: '▶ 발음',
          onclick: function (e) { e.stopPropagation(); Eng.TTS.speak(v.w, {}); }
        }));
        acc.appendChild(ab);
        listCard.appendChild(acc);
      });
      listWrap.appendChild(listCard);
    }

    drawList();
  }

  /* ===================== 8주 플랜 ===================== */
  var lastPct = 0;   // 직전에 그렸던 진행률 — 다음 렌더가 여기서부터 좌→우로 채워진다

  /* 숫자 카운트업/다운 트윈 — setInterval 기반(rAF 금지). el 에 타이머를 매달아 두어
     연타 시 이전 트윈을 즉시 정리하고, 경과시간 기준이라 탭 백그라운드로 틱이 스로틀돼도
     마지막에 반드시 to 로 확정된다 */
  function tweenNum(el, from, to, fmt) {
    if (el._tweenTimer) { clearInterval(el._tweenTimer); el._tweenTimer = null; }
    from = Math.round(from); to = Math.round(to);
    if (from === to) { el.textContent = fmt(to); return; }
    var dur = 450, t0 = Date.now();
    el._tweenTimer = setInterval(function () {
      var p = (Date.now() - t0) / dur;
      if (p >= 1) {
        clearInterval(el._tweenTimer); el._tweenTimer = null;
        el.textContent = fmt(to);
        return;
      }
      var e = 1 - Math.pow(1 - p, 2);   // ease-out — 초반 큰 폭, 후반 잘게
      el.textContent = fmt(Math.round(from + (to - from) * e));
    }, 30);
  }

  function planProgress() {
    var T = window.PLAN_TEMPLATE, S = Store.S;
    var totalTasks = 0, doneTasks = 0;
    T.forEach(function (w) {
      w.tasks.forEach(function (_, i) {
        totalTasks++;
        if (S.plan.checks['w' + w.n + '-t' + i]) doneTasks++;
      });
    });
    return { total: totalTasks, done: doneTasks, pct: totalTasks ? Math.round(doneTasks / totalTasks * 100) : 0 };
  }
  function renderPlan() {
    var body = clear(UI.$('#plan-body'));
    var S = Store.S;
    var T = window.PLAN_TEMPLATE;

    var prog = planProgress();
    var totalTasks = prog.total, doneTasks = prog.done, pct = prog.pct;

    /* 상단 요약 — 바를 이전 값(lastPct)으로 그린 뒤 강제 reflow로 pct 를 걸어 전환을 발화시킨다.
       doneTasks/pct 노드는 참조를 남겨 체크 시 수술적으로 갱신한다(전체 재렌더 없이 → 스크롤 유지) */
    var barI = el('i', { style: 'width:' + lastPct + '%' });
    var metaDone = el('div', { class: 'meta', text: doneTasks + ' / ' + totalTasks + ' 과업' });
    var pctText = el('div', { style: 'font-size:var(--f23);font-weight:700', class: 'num', text: pct + '%' });
    var head = card(null, [
      el('div', { class: 'spread' }, [
        el('div', {}, [el('b', { text: '전체 진행' }), metaDone]),
        pctText
      ]),
      el('div', { class: 'bar', style: 'margin-top:10px' }, barI)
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
    barI.offsetWidth;   // 강제 reflow — DOM에 붙은 뒤 lastPct% 를 커밋해야 전환이 발화한다 (rAF 는 숨김 탭에서 정지되므로 미사용)
    barI.style.width = pct + '%';
    lastPct = pct;

    /* 주간 프로토콜 — 오늘 체크 상태 표시만(요일 매핑 로직은 app.js protocolToday 소관이라 여긴 안 건드림) */
    var pc = card('고정 주간 프로토콜');
    var dailyToday = S.plan.daily[Store.today()] || {};
    (window.PLAN_PROTOCOL || []).forEach(function (p, i) {
      var done = !!dailyToday['p' + i];
      pc.appendChild(el('div', { class: 'lrow' }, [
        el('span', { class: 'tag' + (done ? ' ok' : ''), style: 'min-width:64px;justify-content:center', text: p.d }),
        el('div', { class: 'lt' }, [el('b', { text: p.t }), el('span', { text: p.m })]),
        done ? el('span', { class: 'rt', text: '오늘 완료' }) : null
      ]));
    });
    body.appendChild(pc);

    /* 주차별 */
    var curWeek = Store.planWeek();
    T.forEach(function (w) {
      var wdone = w.tasks.filter(function (_, i) { return S.plan.checks['w' + w.n + '-t' + i]; }).length;
      var acc = el('div', { class: 'acc' + (w.n === curWeek ? ' on' : '') });
      var wtag = el('span', { class: 'tag ' + (wdone === w.tasks.length ? 'ok' : ''), style: 'min-width:52px;justify-content:center', text: w.n + '주차' });
      var wcount = el('span', { class: 'rt num', text: wdone + '/' + w.tasks.length });
      var head2 = el('button', { class: 'ah', onclick: function () { acc.classList.toggle('on'); } }, [
        wtag,
        el('span', { class: 'lt' }, [el('span', { text: w.title }),
          el('span', { class: 'meta', style: 'display:block', text: w.phase })]),
        wcount,
        el('span', { class: 'chev', text: '›' })
      ]);
      var bodyA = el('div', { class: 'ab' });
      bodyA.appendChild(el('div', { class: 'banner info', style: 'margin-bottom:10px' },
        [el('div', {}, [el('b', { text: '목표: ' }), w.milestone])]));
      w.tasks.forEach(function (t, i) {
        var key = 'w' + w.n + '-t' + i;
        var cb = el('input', { type: 'checkbox' });
        cb.checked = !!S.plan.checks[key];
        var bEl = el('b', { class: 'todo-txt', text: taskText(t) });
        /* 홈 오늘 할 일과 같은 todo-row/todo-txt 클래스 — 체크 시 좌→우 취소선, 해제 시 역재생.
           로드 시 done 클래스를 이미 붙여 만들므로(초기 스타일 적용은 트랜지션 대상이 아니다) 애니메이션 없이 완료 상태로 보인다 */
        var row = el('label', { class: 'lrow todo-row' + (cb.checked ? ' done' : ''), style: 'cursor:pointer' },
          [cb, el('div', { class: 'lt' }, bEl)]);
        /* 수술적 갱신 — renderPlan() 재호출 없이 이 행·주차 헤더·상단 진행바만 갱신해 스크롤 위치를 지킨다.
           홈 오늘 할 일과 같은 'w{n}-t{i}' 키를 공유하므로 데이터는 그대로 두고 화면만 부분 갱신 */
        cb.addEventListener('change', function () {
          if (cb.checked) S.plan.checks[key] = true; else delete S.plan.checks[key];
          Store.save();
          row.classList.toggle('done', cb.checked);
          var nd = w.tasks.filter(function (_, ii) { return S.plan.checks['w' + w.n + '-t' + ii]; }).length;
          tweenNum(wcount, parseInt(wcount.textContent, 10) || 0, nd, function (v) { return v + '/' + w.tasks.length; });
          wtag.className = 'tag ' + (nd === w.tasks.length ? 'ok' : '');
          var p2 = planProgress();
          metaDone.textContent = p2.done + ' / ' + p2.total + ' 과업';
          tweenNum(pctText, parseInt(pctText.textContent, 10) || 0, p2.pct, function (v) { return v + '%'; });
          barI.style.width = p2.pct + '%';    // .bar > i 의 기존 transition(width .5s) 그대로 활용
          lastPct = p2.pct;
        });
        bodyA.appendChild(row);
      });
      acc.appendChild(head2); acc.appendChild(bodyA);
      body.appendChild(card(null, acc, 'rows'));
    });
  }

  window.Views = { renderReview: renderReview, renderPlan: renderPlan, startVocab: startVocab,
    startFlash: startFlash, find: find, index: index, typeStats: typeStats, taskText: taskText };
})();
