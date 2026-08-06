/* mock.js — MST 적응형 모의고사 시뮬레이터 */
(function () {
  'use strict';
  var el = UI.el, card = UI.card, clear = UI.clear;

  /* ---- MST 상수 (ETS 미공개 — 추정값. 실측 정보가 나오면 여기만 교체) ---- */
  var ROUTE_THRESHOLD = 0.60;   // Module 1 정답률이 이 이상이면 상위 모듈
  var LOWER_CAP = 4.5;          // 하위 모듈 라우팅 시 밴드 상한
  var TIME = {
    reading: { m1: 18 * 60, m2: 9 * 60 },
    listening: { m1: 18 * 60, upper: 11 * 60, lower: 7 * 60 },
    writing: 23 * 60
  };

  function tag(items, type, section) {
    return items.map(function (it) {
      var o = Object.create(it);
      o._type = type; o._section = section;
      return o;
    });
  }
  function lv(bank, level) {
    return (bank || []).filter(function (x) { return x.level === level; });
  }
  /* 뱅크 조회는 App.typeBank 단일 원천 (app.js) — 동일 맵 중복 금지 */
  function take(bank, level, n, type, section) {
    return tag(Store.pick(lv(bank, level), n), type, section);
  }

  /* ---- 모듈 구성 ---- */
  function readingM1() {
    return [].concat(
      take(App.typeBank('ctw'), 'router', 1, 'ctw', 'reading'),
      take(App.typeBank('ridl'), 'router', 2, 'ridl', 'reading'),
      take(App.typeBank('ap'), 'router', 1, 'ap', 'reading')
    );
  }
  function readingM2(upper) {
    return upper
      ? [].concat(take(App.typeBank('ctw'), 'upper', 1, 'ctw', 'reading'),
                  take(App.typeBank('ap'), 'upper', 1, 'ap', 'reading'))
      : [].concat(take(App.typeBank('ctw'), 'lower', 1, 'ctw', 'reading'),
                  take(App.typeBank('ridl'), 'lower', 1, 'ridl', 'reading'));
  }
  function listeningM1() {
    return [].concat(
      take(App.typeBank('respond'), 'router', 4, 'respond', 'listening'),
      take(App.typeBank('conv'), 'router', 1, 'conv', 'listening'),
      take(App.typeBank('announce'), 'router', 1, 'announce', 'listening'),
      take(App.typeBank('talk'), 'router', 1, 'talk', 'listening')
    );
  }
  function listeningM2(upper) {
    return upper
      ? [].concat(take(App.typeBank('respond'), 'upper', 2, 'respond', 'listening'),
                  take(App.typeBank('conv'), 'upper', 1, 'conv', 'listening'),
                  take(App.typeBank('talk'), 'upper', 1, 'talk', 'listening'))
      : [].concat(take(App.typeBank('respond'), 'lower', 2, 'respond', 'listening'),
                  take(App.typeBank('announce'), 'lower', 2, 'announce', 'listening'));
  }
  function writingItems() {
    return [].concat(
      tag(Store.pick(App.typeBank('bas'), 10), 'bas', 'writing'),
      tag(Store.pick(App.typeBank('email'), 1), 'email', 'writing'),
      tag(Store.pick(App.typeBank('discussion'), 1), 'discussion', 'writing')
    );
  }
  function speakingItems() {
    return [].concat(
      tag(Store.pick(App.typeBank('repeat'), 7), 'repeat', 'speaking'),
      tag(Store.pick(App.typeBank('interview'), 4), 'interview', 'speaking')
    );
  }

  /* ---- 실행 ---- */
  var run = null;   // {mode:'full'|'section', queue:[section], results:{}, t0}

  function startFull() {
    run = { mode: 'full', queue: ['reading', 'listening', 'writing', 'speaking'], results: {}, t0: Date.now() };
    nextSection();
  }
  function startSection(key) {
    run = { mode: 'section', queue: [key], results: {}, t0: Date.now() };
    nextSection();
  }
  function abort() { Drills.stop(); run = null; App.go('mock'); }
  function discard() { run = null; }   // 내비 이탈 시 세션만 폐기 (라우팅은 호출자가)

  function nextSection() {
    if (!run) return;
    if (!run.queue.length) { report(); return; }
    intro(run.queue[0]);
  }

  function intro(key) {
    var S = window.EXAM.sections[key];
    var body = clear(UI.$('#mock-body'));
    var idx = ['reading', 'listening', 'writing', 'speaking'].indexOf(key) + 1;
    body.appendChild(card(null, [
      el('div', { class: 'label', text: run.mode === 'full' ? '섹션 ' + idx + ' / 4' : '섹션 모의' }),
      el('div', { class: 'hero' }, [
        el('div', { class: 'v', style: 'font-size:44px', text: S.ko }),
        el('div', { class: 'k', text: S.en })
      ]),
      el('div', { class: 'sep' }),
      row('시간', S.time), row('문항', S.items),
      row('방식', S.adaptive ? 'MST 적응형 (2모듈)' : '선형'),
      el('div', { class: 'meta', style: 'margin-top:10px', text: S.note })
    ]));
    if (S.adaptive) {
      body.appendChild(el('div', { class: 'banner info' },
        'Module 1 정답률 ' + Math.round(ROUTE_THRESHOLD * 100) + '% 이상이면 상위 모듈로 라우팅됩니다. 하위 모듈로 가면 밴드 상한이 ' + LOWER_CAP.toFixed(1) + '로 제한됩니다.'));
    }
    body.appendChild(el('div', { class: 'banner warn' },
      '실제 시험보다 축소된 문항 수로 구성됩니다. 밴드는 정답률 기반 추정치입니다.'));
    body.appendChild(el('div', { class: 'btnrow' }, [
      el('button', { class: 'btn pri', text: '시작', onclick: function () { runSection(key); } }),
      el('button', { class: 'btn', text: '중단', onclick: abort })
    ]));
    App.go('mock');
  }
  function row(k, v) {
    return el('div', { class: 'lrow' }, [el('div', { class: 'lt' }, el('b', { text: k })), el('div', { class: 'rt', text: v })]);
  }

  function runSection(key) {
    if (key === 'reading' || key === 'listening') runAdaptive(key);
    else if (key === 'writing') runLinear(key, writingItems(), TIME.writing);
    else runLinear(key, speakingItems(), null);
  }

  function runAdaptive(key) {
    var m1 = key === 'reading' ? readingM1() : listeningM1();
    var t1 = key === 'reading' ? TIME.reading.m1 : TIME.listening.m1;
    Drills.start({
      section: key, type: null, title: window.EXAM.sections[key].ko + ' Module 1',
      items: m1, timerSec: t1, mode: 'mock', backTo: 'mock',
      onDone: function (s1) {
        var acc1 = s1.total ? s1.correct / s1.total : 0;
        var upper = acc1 >= ROUTE_THRESHOLD;
        routeScreen(key, acc1, upper, function () {
          var m2 = key === 'reading' ? readingM2(upper) : listeningM2(upper);
          var t2 = key === 'reading' ? TIME.reading.m2 : (upper ? TIME.listening.upper : TIME.listening.lower);
          Drills.start({
            section: key, type: null, title: window.EXAM.sections[key].ko + ' Module 2',
            items: m2, timerSec: t2, mode: 'mock', backTo: 'mock',
            onDone: function (s2) {
              var total = s1.total + s2.total, correct = s1.correct + s2.correct;
              var acc = total ? correct / total : 0;
              run.results[key] = {
                band: Band.fromAccuracy(acc, upper ? 6 : LOWER_CAP),
                acc: acc, m1acc: acc1, route: upper ? 'upper' : 'lower',
                total: total, correct: correct, capped: !upper
              };
              run.queue.shift();
              nextSection();
            }
          });
        });
      }
    });
  }

  function routeScreen(key, acc1, upper, go) {
    var body = clear(UI.$('#mock-body'));
    body.appendChild(card(null, [
      el('div', { class: 'label', text: 'Module 1 완료' }),
      el('div', { class: 'hero' }, [
        el('div', { class: 'v num', text: Math.round(acc1 * 100) + '%' }),
        el('div', { class: 'k', text: 'Module 1 정답률' })
      ]),
      el('div', { class: 'sep' }),
      el('div', { class: 'spread' }, [
        el('b', { text: '라우팅 결과' }),
        el('span', { class: 'tag ' + (upper ? 'ok' : 'warn'), text: upper ? '상위 모듈' : '하위 모듈' })
      ])
    ]));
    body.appendChild(el('div', { class: 'banner ' + (upper ? 'info' : 'warn') },
      upper
        ? '고난도 Module 2로 진입합니다. 밴드 6.0까지 도달 가능합니다.'
        : '하위 Module 2로 배정되었습니다. 이 경우 남은 문항을 모두 맞혀도 밴드 상한은 ' + LOWER_CAP.toFixed(1) + '입니다 — 천장 효과.'));
    body.appendChild(el('button', { class: 'btn pri wide', text: 'Module 2 시작', onclick: go }));
    App.go('mock');
  }

  function runLinear(key, items, sec) {
    Drills.start({
      section: key, type: null, title: window.EXAM.sections[key].ko,
      items: items, timerSec: sec, mode: 'mock', backTo: 'mock',
      onDone: function (s) {
        run.results[key] = key === 'writing' ? writingBand(s) : speakingBand(s);
        run.queue.shift();
        nextSection();
      }
    });
  }

  /* 라이팅: BaS 정답률 40% + 이메일 30% + 토론 30% */
  function writingBand(s) {
    var basT = 0, basC = 0, em = null, di = null;
    s.results.forEach(function (r, i) {
      var it = s.items[i];
      if (it._type === 'bas') { basT += r.total; basC += r.correct; }
      else if (it._type === 'email') em = r.band;
      else if (it._type === 'discussion') di = r.band;
    });
    var basBand = Band.fromAccuracy(basT ? basC / basT : 0, 6);
    var parts = [], wsum = 0;
    parts.push([basBand, 0.4]); wsum += 0.4;
    if (em != null) { parts.push([em, 0.3]); wsum += 0.3; }
    if (di != null) { parts.push([di, 0.3]); wsum += 0.3; }
    var v = parts.reduce(function (a, p) { return a + p[0] * p[1]; }, 0) / wsum;
    return { band: Band.roundHalf(v), acc: basT ? basC / basT : 0, total: basT, correct: basC,
      detail: { bas: basBand, email: em, discussion: di } };
  }

  /* 스피킹: 따라말하기 50% + 인터뷰 50% */
  function speakingBand(s) {
    var rp = [], iv = [];
    s.results.forEach(function (r, i) {
      if (typeof r.band !== 'number') return;
      (s.items[i]._type === 'repeat' ? rp : iv).push(r.band);
    });
    function avg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
    var a = avg(rp), b = avg(iv);
    var v = a != null && b != null ? (a + b) / 2 : (a != null ? a : b != null ? b : 1);
    return { band: Band.roundHalf(v), acc: null, total: 0, correct: 0,
      detail: { repeat: a != null ? Band.roundHalf(a) : null, interview: b != null ? Band.roundHalf(b) : null } };
  }

  /* ---- 리포트 ---- */
  function report() {
    var res = run.results, mode = run.mode;
    var keys = Object.keys(res);
    var body = clear(UI.$('#result-body'));
    UI.$('#result-title').textContent = mode === 'full' ? '모의고사 결과' : '섹션 모의 결과';
    UI.$('#result-sub').textContent = '밴드는 추정치입니다';

    var bands = {};
    keys.forEach(function (k) { bands[k] = res[k].band; });

    if (mode === 'full' && keys.length === 4) {
      var ov = Band.overall(bands.reading, bands.listening, bands.writing, bands.speaking);
      var mean = Band.mean(bands.reading, bands.listening, bands.writing, bands.speaking);
      body.appendChild(card(null, [
        el('div', { class: 'hero' }, [
          el('div', { class: 'v num', text: ov.toFixed(1) }),
          el('div', { class: 'k', text: '종합 밴드 · CEFR ' + Band.cefr(ov) + (Band.legacy(ov) ? ' · 구점수 ' + Band.legacy(ov) : '') })
        ]),
        el('div', { class: 'meta', style: 'text-align:center', text: '평균 ' + mean.toFixed(3) + ' → 0.25 반올림 규칙 적용 → ' + ov.toFixed(1) })
      ]));
      var low = keys.reduce(function (a, k) { return bands[k] < bands[a] ? k : a; }, keys[0]);
      var lifted = Band.overall.apply(null, ['reading', 'listening', 'writing', 'speaking'].map(function (k) {
        return k === low ? Math.min(6, bands[k] + 0.5) : bands[k];
      }));
      if (lifted > ov) {
        body.appendChild(el('div', { class: 'banner warn' },
          '가장 낮은 영역은 ' + window.EXAM.sections[low].ko + ' ' + bands[low].toFixed(1) +
          '입니다. 여기서 0.5 올리면 종합 ' + ov.toFixed(1) + ' → ' + lifted.toFixed(1) + '.'));
      } else if (bands[low] < ov && ov < 6) {
        body.appendChild(el('div', { class: 'banner info' },
          '가장 낮은 영역은 ' + window.EXAM.sections[low].ko + ' ' + bands[low].toFixed(1) +
          '입니다. 여기만 0.5 올려도 종합 밴드는 ' + ov.toFixed(1) + ' 그대로입니다 — 두 영역 이상을 함께 올려야 다음 단계로 넘어갑니다.'));
      }
    }

    var g = card('영역별 밴드');
    ['reading', 'listening', 'writing', 'speaking'].forEach(function (k) {
      if (!res[k]) return;
      var r = res[k], S = window.EXAM.sections[k];
      var right = el('div', { class: 'rt' }, [
        el('span', { style: 'font-size:var(--f20);font-weight:700', text: r.band.toFixed(1) })
      ]);
      var sub = [];
      if (r.route) sub.push(r.route === 'upper' ? '상위 모듈' : '하위 모듈(상한 ' + LOWER_CAP.toFixed(1) + ')');
      if (r.total) sub.push(r.correct + '/' + r.total + ' 정답');
      if (r.detail) {
        var d = r.detail;
        if (d.bas != null) sub.push('조립 ' + d.bas.toFixed(1) + ' · 이메일 ' + (d.email != null ? d.email.toFixed(1) : '—') + ' · 토론 ' + (d.discussion != null ? d.discussion.toFixed(1) : '—'));
        if (d.repeat != null || d.interview != null) sub.push('따라말하기 ' + (d.repeat != null ? d.repeat.toFixed(1) : '—') + ' · 면접 ' + (d.interview != null ? d.interview.toFixed(1) : '—'));
      }
      g.appendChild(el('div', { class: 'lrow' }, [
        el('span', { class: 'tag ' + S.cls, text: S.ko }),
        el('div', { class: 'lt' }, [
          el('div', { class: 'bar ' + S.cls, style: 'margin-top:6px' }, el('i', { style: 'width:' + (r.band / 6 * 100) + '%' })),
          el('span', { text: sub.join(' · ') })
        ]),
        right
      ]));
    });
    body.appendChild(g);

    /* 천장 배너 */
    keys.forEach(function (k) {
      if (res[k].capped) {
        body.appendChild(el('div', { class: 'banner bad' },
          window.EXAM.sections[k].ko + ' — Module 1 정답률 ' + Math.round(res[k].m1acc * 100) + '%로 하위 모듈에 배정되어 밴드가 ' +
          LOWER_CAP.toFixed(1) + '에서 막혔습니다. 개정 시험에서는 초반 문항의 정확도가 상한을 결정합니다.'));
      }
    });

    /* 저장 */
    var rec = {
      ts: Date.now(), mode: mode, bands: bands,
      overall: (mode === 'full' && keys.length === 4)
        ? Band.overall(bands.reading, bands.listening, bands.writing, bands.speaking) : null,
      detail: res, sec: Math.round((Date.now() - run.t0) / 1000)
    };
    Store.S.mocks.unshift(rec);
    if (Store.S.mocks.length > 50) Store.S.mocks.length = 50;
    Store.save();
    run = null;

    body.appendChild(el('div', { class: 'btnrow' }, [
      el('button', { class: 'btn pri', text: '모의고사로', onclick: function () { App.go('mock'); } }),
      el('button', { class: 'btn', text: '오답노트', onclick: function () { App.go('review'); } })
    ]));
    App.go('result');
  }

  /* ---- 뱅크 충분성 점검 ---- */
  function capacity() {
    var need = [
      ['CTW router', lv(App.typeBank('ctw'), 'router').length, 1],
      ['CTW upper', lv(App.typeBank('ctw'), 'upper').length, 1],
      ['CTW lower', lv(App.typeBank('ctw'), 'lower').length, 1],
      ['RIDL router', lv(App.typeBank('ridl'), 'router').length, 2],
      ['RIDL lower', lv(App.typeBank('ridl'), 'lower').length, 1],
      ['AP router', lv(App.typeBank('ap'), 'router').length, 1],
      ['AP upper', lv(App.typeBank('ap'), 'upper').length, 1],
      ['respond router', lv(App.typeBank('respond'), 'router').length, 4],
      ['respond upper', lv(App.typeBank('respond'), 'upper').length, 2],
      ['respond lower', lv(App.typeBank('respond'), 'lower').length, 2],
      ['conv router', lv(App.typeBank('conv'), 'router').length, 1],
      ['conv upper', lv(App.typeBank('conv'), 'upper').length, 1],
      ['announce router', lv(App.typeBank('announce'), 'router').length, 1],
      ['announce lower', lv(App.typeBank('announce'), 'lower').length, 2],
      ['talk router', lv(App.typeBank('talk'), 'router').length, 1],
      ['talk upper', lv(App.typeBank('talk'), 'upper').length, 1],
      ['bas', App.typeBank('bas').length, 10],
      ['email', App.typeBank('email').length, 1],
      ['discussion', App.typeBank('discussion').length, 1],
      ['repeat', App.typeBank('repeat').length, 7],
      ['interview', App.typeBank('interview').length, 4]
    ];
    var short = need.filter(function (n) { return n[1] < n[2]; });
    if (short.length) console.warn('[mock] 뱅크 부족', short.map(function (s) { return s[0] + ' ' + s[1] + '<' + s[2]; }).join(', '));
    return short;
  }

  window.Mock = { startFull: startFull, startSection: startSection, abort: abort, discard: discard,
    capacity: capacity, isRunning: function () { return !!run; },
    ROUTE_THRESHOLD: ROUTE_THRESHOLD, LOWER_CAP: LOWER_CAP };
})();
