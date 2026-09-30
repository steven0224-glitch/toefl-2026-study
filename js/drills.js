/* drills.js — 공용 드릴 세션 러너 (drill / mock 공용) */
(function () {
  'use strict';
  var el = UI.el, clear = UI.clear, card = UI.card;

  var renderers = {};          // type -> function(item, ctx)
  var cur = null;              // 현재 세션

  /* ---------- 세션 ---------- */
  /* cfg = {section, type, title, items, timerSec, mode, onDone, hideChrome} */
  function start(cfg) {
    stop();
    cur = {
      cfg: cfg, idx: 0, results: [], t0: Date.now(), timer: null,
      cleanups: [], body: UI.$('#drill-body')
    };
    var bar = UI.$('.drillbar');
    bar.hidden = !!cfg.hideChrome;
    var tnode = UI.$('#drill-timer');
    if (cfg.timerSec) {
      /* 제한시간 자체(자동 제출)는 설정과 무관하게 항상 걸린다 — '타이머 표시' 설정은
         카운트다운 숫자를 화면에서 숨길 뿐이다 */
      tnode.hidden = Store.S.settings.timer === false;
      cur.timer = Eng.mkTimer({
        sec: cfg.timerSec, node: tnode,
        onEnd: function () { finish(true); }
      });
    } else { tnode.hidden = true; }
    App.go('drill');
    step();
    return cur;
  }

  function stop() {
    if (cur) {
      if (cur.timer) cur.timer.stop();
      /* 렌더러가 등록한 지역 타이머·타임아웃 정리 — 좀비 실행 방지 */
      cur.cleanups.forEach(function (fn) { try { fn(); } catch (e) {} });
      cur.cleanups.length = 0;
    }
    Eng.TTS.cancel();
    Eng.ASR.abort();
    if (Eng.Rec.active()) Eng.Rec.stop(function () {});
    cur = null;
  }

  function step() {
    if (!cur) return;
    var c = cur.cfg;
    if (cur.idx >= c.items.length) { finish(false); return; }
    var item = c.items[cur.idx];
    UI.$('#drill-prog').textContent = (cur.idx + 1) + ' / ' + c.items.length;
    UI.$('#drill-pbar').style.width = (cur.idx / c.items.length * 100) + '%';
    clear(cur.body);
    window.scrollTo(0, 0);
    Eng.TTS.cancel();
    var type = c.type || item._type;
    var fn = renderers[type];
    if (!fn) { cur.body.appendChild(el('div', { class: 'empty', text: '렌더러 없음: ' + type })); return; }
    fn(item, {
      body: cur.body, mode: c.mode, section: item._section || c.section, type: type,
      done: itemDone, index: cur.idx, total: c.items.length,
      onCleanup: function (f) { if (cur) cur.cleanups.push(f); }
    });
  }

  /* res = {total, correct, details:[{q, my, ans, ok, tag}], skipped} */
  function itemDone(item, res) {
    if (!cur) return;
    Store.markSeen(item.id);
    (res.details || []).forEach(function (d, i) {
      Store.recordAnswer(item.id, d.ok);
      /* 오답, 또는 맞았지만 "찍음" 표시된 문항 — 둘 다 오답노트·재도전 풀에 들어간다 */
      if (!d.ok || d.guess) {
        Store.addError({
          section: item._section || cur.cfg.section, type: cur.cfg.type || item._type, itemId: item.id, qIdx: i,
          my: d.my == null ? '' : String(d.my), ans: String(d.ans),
          tag: d.guess ? 'guess' : (d.tag || cur.cfg.type), q: d.q || '', guess: !!d.guess
        });
      }
    });
    /* 간격 복습 — 오답·찍맞이면 박스 0(재등록), 등록된 문항을 전부 맞히면 승급.
       자기평가형(details 없음)은 객관적 오답이 없어 스케줄에 들어오지 않는다. */
    var failed = (res.details || []).some(function (d) { return !d.ok || d.guess; });
    if (failed || Store.S.srs[item.id]) Store.srsUpdate(item.id, failed);
    res.itemId = item.id;
    cur.results.push(res);
    Store.save();
    cur.idx++;
    step();
  }

  function finish(timedOut) {
    if (!cur) return;
    var c = cur.cfg, results = cur.results;
    var total = 0, correct = 0, bands = [];
    results.forEach(function (r) {
      total += r.total || 0; correct += r.correct || 0;
      if (typeof r.band === 'number') bands.push(r.band);
    });
    var sum = {
      section: c.section, type: c.type, title: c.title,
      total: total, correct: correct,
      acc: total ? correct / total : 0,
      selfBand: bands.length ? Band.roundHalf(bands.reduce(function (a, b) { return a + b; }, 0) / bands.length) : null,
      bandCount: bands.length,
      sec: Math.round((Date.now() - cur.t0) / 1000),
      items: c.items, results: results, timedOut: !!timedOut
    };
    if (cur.timer) cur.timer.stop();
    Eng.TTS.cancel();
    var onDone = c.onDone;
    cur = null;
    if (total > 0 || bands.length) {
      Store.addSession({ section: c.section, type: c.type, title: c.title,
        total: total, correct: correct, band: sum.selfBand, mode: c.mode });
      Store.touchStreak(total || bands.length);
    }
    if (onDone) onDone(sum); else resultPage(sum);
  }

  function abort() {
    if (!cur) { App.go('study'); return; }
    var back = cur.cfg.backTo || 'study';
    stop();
    App.go(back);
  }

  /* ---------- 공용: 객관식 흐름 ---------- */

  /* 보기 셔플 — 데이터의 정답 인덱스 편중(찍기 공략)과 재출제 시 위치 암기를 막는다.
     해설(why)의 A~D 참조를 순열에 맞춰 동시 재매핑한다. */
  function shuffleQ(q) {
    var perm = UI.shuffle([0, 1, 2, 3]);         // 화면 n번째 = 원본 perm[n]
    var L = 'ABCD', map = {};
    perm.forEach(function (o, n) { map[L[o]] = L[n]; });
    var why = String(q.why || '').replace(/(^|[^A-Za-z])([A-D])(?=[가-힣])/g,
      function (m, pre, ch) { return pre + (map[ch] || ch); });
    return { q: q.q, opts: perm.map(function (o) { return q.opts[o]; }),
      a: perm.indexOf(q.a), why: why };
  }

  /* opt = {item, ctx, qs, header(), tagOf(q,i), onAllDone(details), replay} */
  function mcqFlow(opt) {
    var ctx = opt.ctx, qs = opt.qs.map(shuffleQ), i = 0, details = [];
    var host = el('div');
    ctx.body.appendChild(host);

    function draw() {
      clear(host);
      if (opt.header) { var h = opt.header(i); if (h) host.appendChild(h); }
      var q = qs[i];
      var wrap = el('div', { class: 'card' });
      wrap.appendChild(el('div', { class: 'meta', text: '문항 ' + (i + 1) + ' / ' + qs.length }));
      wrap.appendChild(el('div', { class: 'qtext en', text: q.q }));
      var opts = el('div');
      var locked = false;
      q.opts.forEach(function (t, k) {
        var b = el('button', { class: 'opt en', onclick: function () { choose(k, b, opts); } },
          [el('span', { class: 'mk', text: 'ABCD'[k] }), el('span', { text: t })]);
        opts.appendChild(b);
      });
      wrap.appendChild(opts);
      host.appendChild(wrap);

      function choose(k, btn, box) {
        if (locked) return;
        locked = true;
        var ok = k === q.a;
        details.push({ q: q.q, my: q.opts[k], ans: q.opts[q.a], ok: ok,
          tag: opt.tagOf ? opt.tagOf(q, i) : ctx.type });
        var kids = box.children;
        for (var z = 0; z < kids.length; z++) kids[z].disabled = true;
        if (ctx.mode === 'mock') { advance(); return; }
        btn.className = 'opt en ' + (ok ? 'ok' : 'bad');
        if (!ok) kids[q.a].className = 'opt en ok';
        var fb = el('div', { class: 'fb ' + (ok ? 'ok' : 'bad') }, [
          el('div', { class: 'fbh' }, ok ? '정답' : '오답'),
          el('div', { text: q.why || '' })
        ]);
        /* 찍어서 맞은 문항은 통계에 안 잡힌다 — 자진 신고로 복습 풀에 넣는다 */
        if (ok) {
          var gd = details[details.length - 1];
          fb.appendChild(el('button', {
            class: 'btn sm', style: 'margin-top:10px',
            text: '찍어서 맞음 — 복습에 추가',
            onclick: function (e) {
              gd.guess = true;
              e.currentTarget.disabled = true;
              e.currentTarget.textContent = '복습에 추가됨';
            }
          }));
        }
        wrap.appendChild(fb);
        wrap.appendChild(el('div', { style: 'height:10px' }));
        wrap.appendChild(el('button', {
          class: 'btn pri wide', onclick: advance,
          text: i + 1 < qs.length ? '다음 문항' : '완료'
        }));
        fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      function advance() { i++; if (i < qs.length) draw(); else opt.onAllDone(details); }
    }
    draw();
  }

  function summarize(details) {
    var c = 0;
    details.forEach(function (d) { if (d.ok) c++; });
    return { total: details.length, correct: c, details: details };
  }

  /* ---------- 기본 결과 페이지 ---------- */
  function resultPage(sum) {
    var body = clear(UI.$('#result-body'));
    UI.$('#result-title').textContent = (sum.title || '세션') + ' 결과';
    UI.$('#result-sub').textContent = sum.timedOut ? '시간 종료' : '';
    var pct = Math.round(sum.acc * 100);

    if (sum.total === 0 && sum.selfBand != null) {
      body.appendChild(card(null, [
        el('div', { class: 'hero' }, [
          el('div', { class: 'v num', text: sum.selfBand.toFixed(1) }),
          el('div', { class: 'k', text: '자기평가 밴드 · ' + sum.bandCount + '문항 · ' + UI.mmss(sum.sec) })
        ]),
        el('div', { class: 'meta', style: 'text-align:center', text: '기계 채점이 불가능한 산출형 과제입니다. 모범답안·루브릭 대조 결과로 스스로 매긴 추정치입니다.' })
      ]));
    } else {
      body.appendChild(card(null, [
        el('div', { class: 'hero' }, [
          el('div', { class: 'v num', text: pct + '%' }),
          el('div', { class: 'k', text: sum.correct + ' / ' + sum.total + ' 정답 · ' + UI.mmss(sum.sec) })
        ]),
        el('div', { class: 'bar ' + (pct >= 80 ? 'ok' : pct >= 50 ? '' : 'bad') }, el('i', { style: 'width:' + pct + '%' }))
      ]));
    }

    var wrong = [];
    sum.results.forEach(function (r, ri) {
      (r.details || []).forEach(function (d) { if (!d.ok) wrong.push({ d: d, item: sum.items[ri] }); });
    });

    if (wrong.length) {
      var list = card('오답 ' + wrong.length + '건');
      wrong.forEach(function (w) {
        var row = el('div', { style: 'padding:10px 0;border-bottom:1px solid var(--line)' }, [
          w.d.q ? el('div', { class: 'en', style: 'font-weight:600;font-size:var(--f14);margin-bottom:6px' }, w.d.q) : null,
          el('div', { class: 'meta' }, [
            el('span', { class: 'tag bad', text: '내 답' }), ' ',
            el('span', { class: 'en', text: w.d.my || '(무응답)' })
          ]),
          el('div', { class: 'meta', style: 'margin-top:4px' }, [
            el('span', { class: 'tag ok', text: '정답' }), ' ',
            el('span', { class: 'en', text: w.d.ans })
          ]),
          w.d.tag ? el('div', { style: 'margin-top:6px' }, el('span', { class: 'tag', text: '#' + w.d.tag })) : null
        ]);
        list.appendChild(row);
      });
      list.appendChild(el('div', { class: 'meta', style: 'margin-top:10px', text: '오답노트에 ' + wrong.length + '건 기록됨' }));
      body.appendChild(list);
    } else if (sum.total > 0) {
      body.appendChild(card(null, el('div', { class: 'empty' }, [
        el('div', { class: 'big', text: '✓' }), el('div', { text: '전 문항 정답. 다음 난이도로 넘어가세요.' })
      ])));
    }

    var fromReview = sum.backTo === 'review';
    body.appendChild(el('div', { class: 'btnrow' }, [
      el('button', {
        class: 'btn pri', text: fromReview ? '오답·통계로' : '섹션으로',
        onclick: function () { if (fromReview) App.go('review'); else App.goSec(sum.section); }
      }),
      el('button', {
        class: 'btn', text: fromReview ? '학습으로' : '오답노트',
        onclick: function () { if (fromReview) App.goSec(sum.section); else App.go('review'); }
      })
    ]));
    App.go('result');
  }

  window.Drills = {
    start: start, stop: stop, abort: abort, renderers: renderers,
    mcqFlow: mcqFlow, shuffleQ: shuffleQ, summarize: summarize, resultPage: resultPage,
    current: function () { return cur; }
  };
})();
