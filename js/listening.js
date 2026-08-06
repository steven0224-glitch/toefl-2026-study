/* listening.js — 듣고 응답 / 대화 / 공지 / 강의 렌더러 (전부 TTS 생성) */
(function () {
  'use strict';
  var el = UI.el, card = UI.card;

  function noVoiceBanner() {
    if (Eng.TTS.hasEnglish()) return null;
    return el('div', { class: 'banner warn' }, [
      el('div', {}, [
        el('b', { text: '영어 음성이 없어 발음이 부정확합니다. ' }),
        'Chrome 또는 Edge에서 열면 온라인 영어 음성을 쓸 수 있고, Windows 설정 → 시간 및 언어 → 음성 → 음성 추가에서 English (United States)를 설치해도 됩니다. 그때까지는 아래 ',
        el('b', { text: '스크립트로 보기' }), '로 독해 훈련처럼 진행할 수 있습니다.'
      ])
    ]);
  }

  /* 영어 음성이 없을 때만 노출되는 대체 경로 — 듣기 대신 스크립트를 읽고 문항 진입 */
  function fallbackScript(host, textNode, onProceed) {
    if (Eng.TTS.hasEnglish()) return;
    var shown = false;
    var box = el('div');
    var btn = el('button', {
      class: 'btn wide', style: 'margin-top:10px', text: '스크립트로 보기 (대체 모드)',
      onclick: function () {
        if (shown) return;
        shown = true;
        btn.disabled = true;
        box.appendChild(el('div', { class: 'passage en', style: 'margin-top:10px' }, textNode()));
        onProceed();
      }
    });
    host.appendChild(btn);
    host.appendChild(box);
  }

  /* 재생 카드 — playFn(onEnd) 를 받아 버튼/상태를 관리 */
  function audioCard(o) {
    var c = card(null);
    c.appendChild(el('div', { class: 'spread', style: 'margin-bottom:12px' }, [
      el('span', { class: 'label', text: o.label }),
      o.tag ? el('span', { class: 'tag l', text: o.tag }) : null
    ]));
    var state = el('div', { class: 'meta', style: 'text-align:center;margin-bottom:10px', text: '준비됨' });
    var btn = el('button', { class: 'btn pri wide', text: '▶  재생' });
    var plays = 0;
    var maxPlays = o.maxPlays == null ? 1 : o.maxPlays;

    btn.addEventListener('click', function () {
      if (plays >= maxPlays) return;
      plays++;
      btn.disabled = true;
      state.textContent = '재생 중…';
      o.play(function () {
        state.textContent = plays >= maxPlays ? '재생 완료' : '재생 완료 · ' + (maxPlays - plays) + '회 남음';
        btn.disabled = plays >= maxPlays;
        btn.textContent = plays >= maxPlays ? '재생 완료' : '▶  다시 듣기';
        if (o.onEnd) o.onEnd(plays);
      });
    });
    c.appendChild(state);
    c.appendChild(btn);
    if (o.hint) c.appendChild(el('div', { class: 'meta', style: 'text-align:center;margin-top:10px', text: o.hint }));
    return { node: c, autoplay: function () { btn.click(); }, btn: btn };
  }

  function transcriptCard(title, node) {
    var c = card(null);
    c.appendChild(el('div', { class: 'label', style: 'margin-bottom:8px', text: title }));
    c.appendChild(node);
    return c;
  }

  /* ============ Listen and Choose a Response ============ */
  Drills.renderers.respond = function (item, ctx) {
    var b = noVoiceBanner(); if (b) ctx.body.appendChild(b);
    var answered = false;
    var sq = Drills.shuffleQ({ q: '', opts: item.opts, a: item.a, why: item.why });
    var ac = audioCard({
      label: 'Listen and Choose a Response', tag: '무선비 · 텍스트 미제공',
      maxPlays: ctx.mode === 'mock' ? 1 : 2,
      hint: '들은 문장에 가장 자연스러운 응답을 고르세요.',
      play: function (done) { Eng.TTS.speak(item.prompt, { onend: done }); },
      onEnd: function () { qbox.hidden = false; }
    });
    ctx.body.appendChild(ac.node);

    var qbox = el('div');
    qbox.hidden = true;
    ctx.body.appendChild(qbox);

    var wrap = card(null);
    wrap.appendChild(el('div', { class: 'qtext', text: '가장 적절한 응답은?' }));
    var opts = el('div');
    sq.opts.forEach(function (t, k) {
      var btn = el('button', { class: 'opt en', onclick: function () { choose(k, btn); } },
        [el('span', { class: 'mk', text: 'ABCD'[k] }), el('span', { text: t })]);
      opts.appendChild(btn);
    });
    wrap.appendChild(opts);
    qbox.appendChild(wrap);
    fallbackScript(ac.node, function () { return document.createTextNode(item.prompt); },
      function () { qbox.hidden = false; });
    var autoT = setTimeout(function () { ac.autoplay(); }, 260);
    if (ctx.onCleanup) ctx.onCleanup(function () { clearTimeout(autoT); });

    function choose(k, btn) {
      if (answered) return;
      answered = true;
      var ok = k === sq.a;
      var details = [{ q: item.prompt, my: sq.opts[k], ans: sq.opts[sq.a], ok: ok, tag: 'respond' }];
      for (var z = 0; z < opts.children.length; z++) opts.children[z].disabled = true;
      if (ctx.mode === 'mock') { ctx.done(item, Drills.summarize(details)); return; }
      btn.className = 'opt en ' + (ok ? 'ok' : 'bad');
      if (!ok) opts.children[sq.a].className = 'opt en ok';
      ctx.body.appendChild(transcriptCard('들려준 문장', el('div', { class: 'passage en', text: item.prompt })));
      var fb = el('div', { class: 'fb ' + (ok ? 'ok' : 'bad') }, [
        el('div', { class: 'fbh', text: ok ? '정답' : '오답' }),
        el('div', { text: sq.why || '' })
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

  /* ============ Listen to a Conversation ============ */
  Drills.renderers.conv = function (item, ctx) {
    var b = noVoiceBanner(); if (b) ctx.body.appendChild(b);
    var played = false;
    var ac = audioCard({
      label: 'Listen to a Conversation', tag: '두 화자',
      maxPlays: ctx.mode === 'mock' ? 1 : 2,
      hint: '핵심 갈등과 해결책을 포착하세요.',
      play: function (done) {
        Eng.TTS.speakTurns(item.turns, {
          onturn: function (i) { live.textContent = '화자 ' + item.turns[i].s + ' 발화 중 · ' + (i + 1) + '/' + item.turns.length; },
          onend: function () { live.textContent = ''; done(); }
        });
      },
      onEnd: function () { if (!played) { played = true; showQs(); } }
    });
    var live = el('div', { class: 'meta', style: 'text-align:center;margin-top:8px' });
    ac.node.appendChild(live);
    fallbackScript(ac.node, function () {
      var tn = el('div');
      item.turns.forEach(function (t) {
        tn.appendChild(el('div', { class: 'turn ' + (t.s === 'A' ? 'a' : 'b') }, [
          el('span', { class: 'av', text: t.s }), el('span', { class: 'tx en', text: t.t })
        ]));
      });
      return tn;
    }, function () { if (!played) { played = true; showQs(); } });
    ctx.body.appendChild(ac.node);
    var host = el('div');
    ctx.body.appendChild(host);
    var autoT = setTimeout(function () { ac.autoplay(); }, 260);
    if (ctx.onCleanup) ctx.onCleanup(function () { clearTimeout(autoT); });

    function showQs() {
      Drills.mcqFlow({
        ctx: { body: host, mode: ctx.mode, type: 'conv' }, qs: item.qs,
        tagOf: function () { return 'conv'; },
        onAllDone: function (details) {
          if (ctx.mode !== 'mock') {
            var tn = el('div');
            item.turns.forEach(function (t) {
              tn.appendChild(el('div', { class: 'turn ' + (t.s === 'A' ? 'a' : 'b') }, [
                el('span', { class: 'av', text: t.s }), el('span', { class: 'tx en', text: t.t })
              ]));
            });
            host.appendChild(transcriptCard('대화 스크립트', tn));
          }
          ctx.done(item, Drills.summarize(details));
        }
      });
    }
  };

  /* ============ Listen to an Announcement ============ */
  Drills.renderers.announce = function (item, ctx) {
    var b = noVoiceBanner(); if (b) ctx.body.appendChild(b);
    var started = false;
    var ac = audioCard({
      label: 'Listen to an Announcement', tag: '공지',
      maxPlays: ctx.mode === 'mock' ? 1 : 2,
      hint: '목적(Purpose)과 요구사항(Requirement)을 노리세요.',
      play: function (done) { Eng.TTS.speak(item.text, { onend: done }); },
      onEnd: function () { if (!started) { started = true; showQs(); } }
    });
    fallbackScript(ac.node, function () { return document.createTextNode(item.text); },
      function () { if (!started) { started = true; showQs(); } });
    ctx.body.appendChild(ac.node);
    var host = el('div');
    ctx.body.appendChild(host);
    var autoT = setTimeout(function () { ac.autoplay(); }, 260);
    if (ctx.onCleanup) ctx.onCleanup(function () { clearTimeout(autoT); });

    function showQs() {
      Drills.mcqFlow({
        ctx: { body: host, mode: ctx.mode, type: 'announce' }, qs: item.qs,
        tagOf: function () { return 'announce'; },
        onAllDone: function (details) {
          if (ctx.mode !== 'mock') host.appendChild(transcriptCard('공지 스크립트', el('div', { class: 'passage en', text: item.text })));
          ctx.done(item, Drills.summarize(details));
        }
      });
    }
  };

  /* ============ 딕테이션 (기저 훈련 — 시험 유형 아님) ============ */
  Drills.renderers.dictation = function (item, ctx) {
    var b = noVoiceBanner(); if (b) ctx.body.appendChild(b);
    var graded = false;
    var ac = audioCard({
      label: 'Dictation', tag: '받아쓰기', maxPlays: 3,
      hint: '들은 문장을 그대로 입력하세요. 최대 3회 재생.',
      play: function (done) { Eng.TTS.speak(item.text, { onend: done }); }
    });
    ctx.body.appendChild(ac.node);

    var ta = el('textarea', { class: 'fld', placeholder: '들은 문장 입력…', spellcheck: 'false',
      autocapitalize: 'off', style: 'min-height:90px' });
    ctx.body.appendChild(card(null, [
      el('div', { class: 'label', style: 'margin-bottom:8px', text: '내 받아쓰기' }), ta
    ]));
    var act = el('div', {}, el('button', { class: 'btn pri wide', text: '채점', onclick: grade }));
    ctx.body.appendChild(act);
    var autoT = setTimeout(function () { ac.autoplay(); }, 260);
    if (ctx.onCleanup) ctx.onCleanup(function () { clearTimeout(autoT); });

    function grade() {
      if (graded) return;
      graded = true;
      ta.disabled = true;
      UI.clear(act);
      var typed = ta.value;
      var r = Eng.lcsRatio(typed, item.text);
      var ok = r >= 0.9;
      var details = [{ q: '받아쓰기', my: typed, ans: item.text, ok: ok, tag: 'dictation' }];
      /* 원문에서 놓친 단어 강조 — 입력에 없는 단어를 붉게 */
      var typedSet = {};
      Eng.words(typed).forEach(function (w) { typedSet[w] = 1; });
      var html = item.text.split(/\s+/).map(function (w) {
        var k = w.toLowerCase().replace(/[^a-z0-9']/g, '');
        return k && !typedSet[k] ? '<b style="color:var(--bad)">' + UI.esc(w) + '</b>' : UI.esc(w);
      }).join(' ');
      var fb = el('div', { class: 'fb ' + (ok ? 'ok' : 'bad') }, [
        el('div', { class: 'fbh', text: Math.round(r * 100) + '% 일치' + (ok ? '' : ' — 놓친 단어를 확인하세요') }),
        el('div', { class: 'passage en', style: 'margin:8px 0 0', html: html })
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

  /* ============ Listen to an Academic Talk ============ */
  var SIGNALS = ['however', 'on the other hand', 'as a result', 'consequently',
    'for instance', 'to illustrate', 'in other words', 'first', 'second', 'finally'];

  Drills.renderers.talk = function (item, ctx) {
    var b = noVoiceBanner(); if (b) ctx.body.appendChild(b);
    var started = false;
    var ac = audioCard({
      label: 'Listen to an Academic Talk', tag: item.topic || '강의',
      maxPlays: ctx.mode === 'mock' ? 1 : 2,
      hint: '시그널 워드를 기점으로 논리 위계를 기록하세요.',
      play: function (done) { Eng.TTS.speak(item.text, { onend: done }); },
      onEnd: function () { if (!started) { started = true; showQs(); } }
    });
    fallbackScript(ac.node, function () { return document.createTextNode(item.text); },
      function () { if (!started) { started = true; showQs(); } });
    ctx.body.appendChild(ac.node);

    /* 노트테이킹 — 완료 시 Store.S.notes 에 보관, 오답·통계에서 다시 본다 */
    var note = el('textarea', {
      class: 'fld', placeholder: '노트  예)  주제 —\n ├ 논거1 ──(However)── 대조\n └ 논거2 ──(As a result)── 결론',
      style: 'min-height:130px;font-size:var(--f14)'
    });
    var nc = card(null, [el('div', { class: 'label', style: 'margin-bottom:8px', text: '노트테이킹' }), note]);
    var prev = Store.S.notes.filter(function (n) { return n.id === item.id; })[0];
    if (prev) {
      var pv = el('div');
      nc.appendChild(el('button', {
        class: 'btn sm', style: 'margin-top:8px',
        text: '지난 노트 보기 (' + new Date(prev.ts).toLocaleDateString('ko-KR') + ')',
        onclick: function (e) {
          e.currentTarget.remove();
          pv.appendChild(el('div', { class: 'passage', style: 'margin-top:8px;white-space:pre-wrap', text: prev.text }));
        }
      }));
      nc.appendChild(pv);
    }
    ctx.body.appendChild(nc);

    var host = el('div');
    ctx.body.appendChild(host);
    var autoT = setTimeout(function () { ac.autoplay(); }, 260);
    if (ctx.onCleanup) ctx.onCleanup(function () { clearTimeout(autoT); });

    function showQs() {
      Drills.mcqFlow({
        ctx: { body: host, mode: ctx.mode, type: 'talk' }, qs: item.qs,
        tagOf: function () { return 'talk'; },
        onAllDone: function (details) {
          var txt = note.value.trim();
          if (txt) {
            Store.S.notes.unshift({ ts: Date.now(), id: item.id, topic: item.topic || '강의', text: txt });
            if (Store.S.notes.length > 60) Store.S.notes.length = 60;
          }
          if (ctx.mode !== 'mock') {
            var html = UI.esc(item.text);
            SIGNALS.forEach(function (s) {
              html = html.replace(new RegExp('\\b(' + s + ')\\b', 'gi'),
                '<b style="color:var(--sec-l)">$1</b>');
            });
            host.appendChild(transcriptCard('강의 스크립트 · 시그널 워드 강조',
              el('div', { class: 'passage en', html: html })));
          }
          ctx.done(item, Drills.summarize(details));
        }
      });
    }
  };
})();
