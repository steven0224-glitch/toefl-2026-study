/* reading.js — CTW / RIDL / AP 렌더러 */
(function () {
  'use strict';
  var el = UI.el, card = UI.card;

  var PATTERN = {
    tion: { ko: '-tion / -sion', tip: '어근 종결 자음이 t·d면 -tion, l·r·s 뒤에는 -sion' },
    ence: { ko: '-ence / -ance', tip: '-ent 형용사가 있으면 -ence, -ant면 -ance' },
    able: { ko: '-able / -ible', tip: '자립 어근 뒤 -able, 의존 어근 뒤 -ible' },
    'silent-e': { ko: 'Silent-e 탈락', tip: '모음 접미사 앞에서 e 탈락, 자음 접미사 앞에서는 유지' },
    double: { ko: '자음 중복', tip: '강세 있는 단모음+단자음 + 모음 접미사 = 자음 중복' },
    y2i: { ko: 'y → i 전환', tip: '자음+y 뒤 접미사 결합 시 i로 전환' },
    compound: { ko: '복합어 결합', tip: '두 형태소 결합 시 각 철자 원형 유지' },
    ie: { ko: 'i before e', tip: 'c 뒤에는 ei, 그 외는 ie' }
  };
  window.CTW_PATTERN = PATTERN;

  /* ============ Complete the Words ============ */
  Drills.renderers.ctw = function (item, ctx) {
    var inputs = [];
    var wrap = card(null);
    wrap.appendChild(el('div', { class: 'spread', style: 'margin-bottom:10px' }, [
      el('span', { class: 'label', text: 'Complete the Words' }),
      el('span', { class: 'tag r', text: item.topic || '' })
    ]));

    var p = el('div', { class: 'passage en' });
    var parts = item.text.split(/\{(\d)\}/);
    parts.forEach(function (seg, i) {
      if (i % 2 === 0) { if (seg) p.appendChild(document.createTextNode(seg)); return; }
      var bi = parseInt(seg, 10), b = item.blanks[bi];
      var inp = el('input', {
        type: 'text', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off',
        'aria-label': '빈칸 ' + (bi + 1), placeholder: '…'
      });
      inp.style.width = Math.max(64, (b.full.length - b.given.length) * 13 + 34) + 'px';
      inputs.push({ inp: inp, b: b, i: bi });
      p.appendChild(el('span', { class: 'blank' }, [el('span', { class: 'stem', text: b.given }), inp]));
    });
    wrap.appendChild(p);
    wrap.appendChild(el('div', { class: 'meta', text: '앞부분은 주어져 있습니다. 나머지 철자를 입력해 단어를 완성하세요.' }));
    ctx.body.appendChild(wrap);

    var act = el('div', { class: 'btnrow' });
    var submit = el('button', { class: 'btn pri wide', text: '채점', onclick: grade });
    act.appendChild(submit);
    ctx.body.appendChild(act);

    inputs.forEach(function (o, k) {
      o.inp.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (k + 1 < inputs.length) inputs[k + 1].inp.focus(); else grade();
      });
    });
    if (inputs.length) inputs[0].inp.focus();

    function grade() {
      var details = [], wrong = [];
      inputs.forEach(function (o) {
        var typed = (o.b.given + o.inp.value).trim();
        var ok = Eng.norm(typed) === Eng.norm(o.b.full);
        o.inp.className = ok ? 'ok' : 'bad';
        o.inp.disabled = true;
        if (!ok) { o.inp.value = o.b.full.slice(o.b.given.length); wrong.push(o.b); }
        details.push({
          q: '빈칸 ' + (o.i + 1), my: typed, ans: o.b.full, ok: ok,
          tag: o.b.pattern || 'ctw'
        });
      });
      act.replaceChildren();
      if (ctx.mode === 'mock') { ctx.done(item, Drills.summarize(details)); return; }

      var okN = details.filter(function (d) { return d.ok; }).length;
      var fb = el('div', { class: 'fb ' + (okN === details.length ? 'ok' : 'bad') }, [
        el('div', { class: 'fbh', text: okN + ' / ' + details.length + ' 정답' })
      ]);
      if (wrong.length) {
        var seen = {};
        wrong.forEach(function (b) {
          fb.appendChild(el('div', { style: 'margin-top:6px' }, [
            el('b', { class: 'en', text: b.full }),
            b.pattern ? el('span', { class: 'tag', style: 'margin-left:8px', text: PATTERN[b.pattern] ? PATTERN[b.pattern].ko : b.pattern }) : null
          ]));
          if (b.pattern && !seen[b.pattern] && PATTERN[b.pattern]) {
            seen[b.pattern] = 1;
            fb.appendChild(el('div', { class: 'hint', style: 'margin:2px 0 0 2px', text: '→ ' + PATTERN[b.pattern].tip }));
          }
        });
      }
      ctx.body.appendChild(fb);
      ctx.body.appendChild(el('div', { style: 'height:10px' }));
      ctx.body.appendChild(el('button', {
        class: 'btn pri wide', text: '다음',
        onclick: function () { ctx.done(item, Drills.summarize(details)); }
      }));
      fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  /* ============ Read in Daily Life ============ */
  var KIND = { email: '이메일', notice: '공지', sns: 'SNS 게시물', menu: '메뉴', schedule: '일정표' };

  Drills.renderers.ridl = function (item, ctx) {
    Drills.mcqFlow({
      ctx: ctx, qs: item.qs,
      tagOf: function () { return 'ridl-' + item.kind; },
      header: function () {
        var c = card(null);
        c.appendChild(el('div', { class: 'spread', style: 'margin-bottom:10px' }, [
          el('span', { class: 'label', text: 'Read in Daily Life' }),
          el('span', { class: 'tag r', text: KIND[item.kind] || item.kind })
        ]));
        c.appendChild(el('div', { class: 'passage doc en' }, [
          item.title ? el('div', { class: 'dt', text: item.title }) : null,
          document.createTextNode(item.text)
        ]));
        return c;
      },
      onAllDone: function (details) { ctx.done(item, Drills.summarize(details)); }
    });
  };

  /* ============ Read an Academic Passage ============ */
  var STRUCT = {
    'cause-effect': '인과', contrast: '대조', example: '예시', classification: '분류'
  };

  Drills.renderers.ap = function (item, ctx) {
    var t0 = Date.now(), timed = false;
    Drills.mcqFlow({
      ctx: ctx, qs: item.qs,
      tagOf: function () {
        /* 렌더→첫 답 구간을 지문 읽기 시간으로 근사(Q1 열람 포함이라 속도는 약간 과소) */
        if (!timed) {
          timed = true;
          var min = (Date.now() - t0) / 60000;
          Store.S.readWpm.unshift(Math.round(Eng.countWords(item.text) / Math.max(min, 1 / 60)));
          if (Store.S.readWpm.length > 20) Store.S.readWpm.length = 20;
        }
        return 'ap-' + (item.structure || 'x');
      },
      header: function () {
        var c = card(null);
        c.appendChild(el('div', { class: 'spread', style: 'margin-bottom:10px' }, [
          el('span', { class: 'label', text: 'Academic Passage' }),
          el('span', { class: 'tag r', text: (item.topic || '') + (item.structure ? ' · ' + (STRUCT[item.structure] || item.structure) : '') })
        ]));
        c.appendChild(el('div', { class: 'passage en', text: item.text }));
        return c;
      },
      onAllDone: function (details) { ctx.done(item, Drills.summarize(details)); }
    });
  };
})();
