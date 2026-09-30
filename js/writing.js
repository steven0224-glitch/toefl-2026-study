/* writing.js — 문장 조립 / 이메일 / 학술 토론 렌더러 */
(function () {
  'use strict';
  var el = UI.el, card = UI.card;

  /* ============ Build a Sentence ============ */
  Drills.renderers.bas = function (item, ctx) {
    var order = [], done = false;
    var wrap = card(null);
    wrap.appendChild(el('div', { class: 'spread', style: 'margin-bottom:10px' }, [
      el('span', { class: 'label', text: 'Build a Sentence' }),
      el('span', { class: 'tag w', text: '어순 재배열' })
    ]));
    wrap.appendChild(el('div', { class: 'meta', style: 'margin-bottom:10px', text: '단어 덩어리를 문법에 맞는 순서로 탭하세요. 배치한 칩을 다시 탭하면 되돌아갑니다.' }));

    var slot = el('div', { class: 'slot' });
    var pool = el('div', { class: 'chips' });
    wrap.appendChild(slot);
    wrap.appendChild(pool);
    ctx.body.appendChild(wrap);

    var chips = UI.shuffle(item.chips).map(function (t, i) {
      var c = el('button', { class: 'chip en', text: t, onclick: function () { toPool(i); } });
      return { t: t, node: c, placed: false };
    });
    chips.forEach(function (c) { pool.appendChild(c.node); });

    function toPool(i) {
      var c = chips[i];
      if (done) return;
      if (c.placed) {
        c.placed = false;
        order = order.filter(function (x) { return x !== i; });
      } else {
        c.placed = true;
        order.push(i);
      }
      redraw();
    }
    function redraw() {
      UI.clear(slot);
      order.forEach(function (i) {
        slot.appendChild(el('button', { class: 'chip en', text: chips[i].t, onclick: function () { toPool(i); } }));
      });
      chips.forEach(function (c) { c.node.className = 'chip en' + (c.placed ? ' used' : ''); });
      submit.disabled = order.length !== chips.length;
    }

    var submit = el('button', { class: 'btn pri wide', text: '제출', onclick: grade, disabled: true });
    var act = el('div', {}, submit);
    ctx.body.appendChild(act);
    redraw();

    function grade() {
      if (done) return;
      done = true;
      var built = order.map(function (i) { return chips[i].t; }).join(' ');
      var ok = built.replace(/\s+/g, ' ').trim() === item.sentence.replace(/\s+/g, ' ').trim();
      slot.className = 'slot ' + (ok ? 'ok' : 'bad');
      var details = [{ q: '문장 조립', my: built, ans: item.sentence, ok: ok, tag: 'bas' }];
      UI.clear(act);
      if (ctx.mode === 'mock') { ctx.done(item, Drills.summarize(details)); return; }
      var fb = el('div', { class: 'fb ' + (ok ? 'ok' : 'bad') }, [
        el('div', { class: 'fbh', text: ok ? '정답' : '오답' }),
        ok ? null : el('div', { class: 'en', style: 'margin-bottom:6px' }, [el('b', { text: '정답: ' }), item.sentence]),
        el('div', { class: 'hint', text: item.tip || '' })
      ]);
      ctx.body.appendChild(fb);
      ctx.body.appendChild(el('div', { style: 'height:10px' }));
      ctx.body.appendChild(el('button', {
        class: 'btn pri wide', text: '다음',
        onclick: function () { ctx.done(item, Drills.summarize(details)); }
      }));
      fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  /* ============ 공용: 작문 태스크 ============ */
  /* o = {item, ctx, label, tag, brief(node), minWords, sec, model, checklist, aiPrompt, reqCheck} */
  function essayTask(o) {
    var ctx = o.ctx, item = o.item, submitted = false;

    var head = card(null);
    head.appendChild(el('div', { class: 'spread', style: 'margin-bottom:10px' }, [
      el('span', { class: 'label', text: o.label }),
      el('span', { class: 'tag w', text: o.tag })
    ]));
    head.appendChild(o.brief);
    ctx.body.appendChild(head);

    var tn = el('div', { class: 'timer num', style: 'display:block;text-align:center' });
    var timer = Eng.mkTimer({
      sec: o.sec, node: tn,
      onEnd: function () { if (!submitted) grade(true); }
    });
    if (ctx.onCleanup) ctx.onCleanup(function () { timer.stop(); });
    var ta = el('textarea', { class: 'fld', placeholder: '여기에 작성하세요…', spellcheck: 'false' });
    var wc = el('div', { class: 'meta', text: '0 단어 · 최소 ' + o.minWords + '단어 권장' });
    ta.addEventListener('input', function () {
      var n = Eng.countWords(ta.value);
      wc.textContent = n + ' 단어 · 최소 ' + o.minWords + '단어 권장';
      wc.style.color = n >= o.minWords ? 'var(--ok)' : 'var(--ink-3)';
    });
    var body = card(null, [
      el('div', { class: 'spread', style: 'margin-bottom:10px' }, [el('span', { class: 'label', text: '작성' }), tn]),
      ta, el('div', { style: 'height:8px' }), wc
    ]);
    ctx.body.appendChild(body);

    var act = el('div', {}, el('button', { class: 'btn pri wide', text: '제출하고 모범답안 보기', onclick: function () { grade(false); } }));
    ctx.body.appendChild(act);
    setTimeout(function () { ta.focus(); }, 200);

    function grade(timedOut) {
      if (submitted) return;
      submitted = true;
      timer.stop();
      ta.disabled = true;
      UI.clear(act);
      var text = ta.value.trim();
      Store.S.writings.unshift({ ts: Date.now(), itemId: item.id, text: text, words: Eng.countWords(text) });
      if (Store.S.writings.length > 60) Store.S.writings.length = 60;
      Store.save();

      if (timedOut) ctx.body.appendChild(el('div', { class: 'banner warn' }, '시간이 종료되어 자동 제출되었습니다.'));

      /* 모의고사 중에는 모범답안·자기평가를 봉인 — 그대로 두면 이 태스크의 정답을 시험 도중 보게 된다(bas 의 :62 와 같은 원칙).
         밴드는 모의 결과 화면에서 몰아서 자기평가한다(mock.js report() 의 '자기평가 대기' 처리) */
      if (ctx.mode === 'mock') {
        ctx.body.appendChild(el('div', { class: 'banner info' }, '제출되었습니다. 모범답안과 자기평가는 모의고사 결과 화면에서 진행합니다.'));
        ctx.done(item, { total: 0, correct: 0, details: [], band: null, self: true });
        return;
      }

      /* 요구사항 키워드 체크 */
      if (o.reqCheck) {
        var rc = card('요구사항 충족 점검');
        var low = text.toLowerCase(), met = 0;
        o.reqCheck.forEach(function (r) {
          var hit = r.keys.some(function (k) { return low.indexOf(k) >= 0; });
          if (hit) met++;
          rc.appendChild(el('div', { class: 'lrow' }, [
            el('span', { class: 'tag ' + (hit ? 'ok' : 'bad'), text: hit ? '언급' : '누락' }),
            el('div', { class: 'lt' }, el('b', { text: r.label }))
          ]));
        });
        rc.appendChild(el('div', { class: 'meta', style: 'margin-top:8px', text: '키워드 기반 근사 점검입니다. 표현이 달라도 실제로 다뤘다면 충족으로 보세요.' }));
        ctx.body.appendChild(rc);
      }

      /* 내 답안 / 모범답안 */
      ctx.body.appendChild(card('내 답안', el('div', { class: 'passage doc en', text: text || '(작성 없음)' })));
      ctx.body.appendChild(card('모범답안', el('div', { class: 'passage doc en', text: o.model })));

      /* 체크리스트 자기평가 */
      var checks = [];
      var cl = card('자기 평가 체크리스트');
      o.checklist.forEach(function (c, i) {
        var cb = el('input', { type: 'checkbox' });
        checks.push(cb);
        cl.appendChild(el('label', { class: 'lrow', style: 'cursor:pointer' }, [
          cb, el('div', { class: 'lt' }, [el('b', { text: c.t }), el('span', { text: c.d })])
        ]));
      });
      var bandOut = el('div', { class: 'stat' }, [
        el('div', { class: 'v num', text: '—' }), el('div', { class: 'k', text: '추정 밴드' })
      ]);
      var slider = el('input', { type: 'range', min: '1', max: '6', step: '0.5', value: '4' });
      function syncBand() {
        var checked = checks.filter(function (c) { return c.checked; }).length;
        slider.value = String(Band.fromChecklist(checked, checks.length));
        bandOut.firstChild.textContent = Number(slider.value).toFixed(1);
      }
      checks.forEach(function (c) { c.addEventListener('change', syncBand); });
      slider.addEventListener('input', function () { bandOut.firstChild.textContent = Number(slider.value).toFixed(1); });
      cl.appendChild(el('div', { class: 'sep' }));
      cl.appendChild(el('div', { class: 'meta', style: 'margin-bottom:6px', text: '체크 항목 수로 자동 계산됩니다. 직접 조정할 수 있습니다.' }));
      cl.appendChild(bandOut);
      cl.appendChild(slider);
      syncBand();
      ctx.body.appendChild(cl);

      /* AI 피드백용 복사 */
      var copyBtn = el('button', {
        class: 'btn wide', text: 'AI 첨삭용으로 복사',
        onclick: function () {
          var payload = o.aiPrompt + '\n\n[내 답안]\n' + text + '\n\n[모범답안]\n' + o.model;
          Eng.copyText(payload, function (ok) {
            copyBtn.textContent = ok ? '복사됨 — AI에 붙여넣으세요' : '복사 실패';
            setTimeout(function () { copyBtn.textContent = 'AI 첨삭용으로 복사'; }, 2200);
          });
        }
      });
      ctx.body.appendChild(el('div', { style: 'margin-bottom:var(--gap)' }, copyBtn));

      ctx.body.appendChild(el('button', {
        class: 'btn pri wide', text: '다음',
        onclick: function () {
          ctx.done(item, { total: 0, correct: 0, details: [], band: Number(slider.value), self: true });
        }
      }));
    }
  }

  /* ============ Write an Email ============ */
  Drills.renderers.email = function (item, ctx) {
    var brief = el('div');
    brief.appendChild(el('div', { class: 'spread', style: 'margin-bottom:8px' }, [
      el('b', { text: item.scenario }),
      el('span', { class: 'tag ' + (item.register === 'formal' ? 'w' : ''), text: item.register === 'formal' ? 'Formal' : 'Informal' })
    ]));
    brief.appendChild(el('div', { class: 'passage doc en', text: item.prompt }));
    var ul = el('ul', { style: 'margin-top:10px;font-size:var(--f14);line-height:1.7' });
    item.requirements.forEach(function (r) { ul.appendChild(el('li', { text: r })); });
    brief.appendChild(el('div', { class: 'label', style: 'margin-top:12px', text: '반드시 포함할 3가지' }));
    brief.appendChild(ul);

    essayTask({
      item: item, ctx: ctx, label: 'Write an Email', tag: '7분', sec: 7 * 60,
      brief: brief, minWords: item.minWords || 80, model: item.model,
      reqCheck: item.requirements.map(function (r, i) {
        return { label: r, keys: (item.reqKeywords && item.reqKeywords[i]) || [] };
      }),
      checklist: [
        { t: '요구사항 3가지를 모두 다뤘다', d: '누락 1건이 가장 큰 감점 요인' },
        { t: '수신자에 맞는 어조를 유지했다', d: item.register === 'formal' ? 'I would like to request… 계열' : 'Can you help me with… 계열' },
        { t: '인사말과 맺음말을 갖췄다', d: 'Dear … / Best regards 구조' },
        { t: '문법 오류가 눈에 띄지 않는다', d: '시제·수 일치·관사' },
        { t: '단순문 반복 없이 문장 구조를 변주했다', d: 'e-rater의 통사 복잡도 항목' }
      ],
      aiPrompt: '아래는 2026 개정 TOEFL 라이팅 Task 2(Write an Email) 답안입니다. ETS e-rater 기준(요구사항 충족, Register 적절성, 문법 정확성, 통사 복잡도, 어휘 다양성)으로 1.0~6.0 밴드를 매기고, 감점 요인을 구체적 문장 단위로 지적한 뒤 개선 문장을 제시해 주세요.\n\n[문제]\n' + item.prompt + '\n[요구사항]\n' + item.requirements.join(' / ') + '\n[어조] ' + item.register
    });
  };

  /* ============ Write for an Academic Discussion ============ */
  Drills.renderers.discussion = function (item, ctx) {
    var brief = el('div');
    brief.appendChild(el('div', { style: 'margin-bottom:10px' }, el('b', { text: item.topic })));
    brief.appendChild(el('div', { class: 'turn a' }, [
      el('span', { class: 'av', text: 'P' }),
      el('span', { class: 'tx en' }, [el('b', { text: 'Professor  ' }), item.professor])
    ]));
    item.students.forEach(function (s) {
      brief.appendChild(el('div', { class: 'turn b' }, [
        el('span', { class: 'av', text: s.name[0] }),
        el('span', { class: 'tx en' }, [el('b', { text: s.name + '  ' }), s.text])
      ]));
    });

    essayTask({
      item: item, ctx: ctx, label: 'Academic Discussion', tag: '10분', sec: 10 * 60,
      brief: brief, minWords: item.minWords || 100, model: item.model,
      checklist: [
        { t: 'Hook — 입장을 분명히 밝혔다', d: 'I firmly believe that… / From my perspective…' },
        { t: 'Reason — 핵심 근거를 제시했다', d: 'The primary reason is…' },
        { t: 'Example — 구체적 사례로 밀도를 높였다', d: 'For instance, / To illustrate,' },
        { t: 'Closing — So what? 에 답했다', d: 'In conclusion, / Consequently,' },
        { t: '다른 학생의 의견을 명시적으로 언급했다', d: '결속력(Cohesion) 점수 상승 요인' },
        { t: '핵심 단어를 유의어로 변주했다', d: '어휘 다양성 — 반복은 Redundancy 감점' }
      ],
      aiPrompt: '아래는 2026 개정 TOEFL 라이팅 Task 3(Write for an Academic Discussion) 답안입니다. ETS e-rater 기준(어휘 다양성, 문장 간 결속력, 논증 전개, 통사 복잡도, 문법)으로 1.0~6.0 밴드를 매기고, 템플릿성 중복(Redundancy)이 있으면 지적한 뒤 개선안을 제시해 주세요.\n\n[교수 질문]\n' + item.professor + '\n[학생 의견]\n' + item.students.map(function (s) { return s.name + ': ' + s.text; }).join('\n')
    });
  };

  /* ============ 타이핑 스프린트 (기저 훈련) ============ */
  /* item = {id, pool:[문장…]} — 첫 입력부터 60초, 문장을 이어서 최대한 타이핑.
     WPM = 정타 문자수/5 ÷ 분 (표준 정의). 정확도 = 단어 위치 일치율. */
  Drills.renderers.typing = function (item, ctx) {
    var pool = item.pool, pi = 0, chars = 0, attempted = 0, correct = 0;
    var timer = null, ended = false;

    var tn = el('div', { class: 'timer num', style: 'display:block', text: '1:00' });
    var wrap = card(null);
    wrap.appendChild(el('div', { class: 'spread', style: 'margin-bottom:10px' }, [
      el('span', { class: 'label', text: 'Typing Sprint' }), tn
    ]));
    var target = el('div', { class: 'passage doc en' });
    wrap.appendChild(target);
    wrap.appendChild(el('div', { class: 'meta', style: 'margin:8px 0 10px',
      text: '입력을 시작하면 60초가 시작됩니다. 문장이 완성되면 자동으로 다음 문장이 나옵니다. Enter = 현재 문장 건너뛰고 채점.' }));
    var inp = el('textarea', { class: 'fld', rows: '2', placeholder: '여기에 타이핑…',
      spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' });
    wrap.appendChild(inp);
    var live = el('div', { class: 'meta', style: 'margin-top:8px', text: '0 단어' });
    wrap.appendChild(live);
    ctx.body.appendChild(wrap);
    if (ctx.onCleanup) ctx.onCleanup(function () { if (timer) timer.stop(); });

    function sentence() { return pool[pi % pool.length]; }
    function draw() { target.textContent = sentence(); inp.value = ''; }

    /* 제출 한 문장 분 집계 — 위치 기준 단어 대조 */
    function commit() {
      var tw = Eng.words(sentence()), mw = Eng.words(inp.value), m = 0;
      for (var i = 0; i < mw.length; i++) if (i < tw.length && mw[i] === tw[i]) m++;
      attempted += mw.length; correct += m;
      for (var j = 0; j < Math.min(m, tw.length); j++) chars += tw[j].length + 1;
      pi++; draw();
    }

    inp.addEventListener('input', function () {
      if (ended) return;
      if (!timer) {
        timer = Eng.mkTimer({ sec: 60, node: tn, onEnd: finishSprint });
      }
      var mw = Eng.words(inp.value);
      live.textContent = mw.length + ' 단어';
      if (Eng.norm(inp.value) === Eng.norm(sentence())) commit();
    });
    inp.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (!ended && inp.value.trim()) commit();
    });

    function finishSprint() {
      if (ended) return;
      ended = true;
      if (inp.value.trim()) commit();
      inp.disabled = true;
      var wpm = Math.round(chars / 5);           // 60초 고정 → 분 = 1
      var acc = attempted ? correct / attempted : 0;
      Store.S.typing.unshift({ ts: Date.now(), wpm: wpm, acc: acc });
      if (Store.S.typing.length > 20) Store.S.typing.length = 20;
      ctx.done(item, { total: attempted, correct: correct, details: [], typing: { wpm: wpm, acc: acc } });
    }

    draw();
    setTimeout(function () { inp.focus(); }, 200);
  };
})();
