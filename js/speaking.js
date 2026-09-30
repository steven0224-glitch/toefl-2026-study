/* speaking.js — 듣고 따라 말하기 / 가상 면접 렌더러 */
(function () {
  'use strict';
  var el = UI.el, card = UI.card;

  var FOCUS = {
    th: { ko: '/θ, ð/ 마찰', tip: '혀끝을 윗니에 대고 공기를 흘린다. 마찰이 없으면 AI가 /d, t/로 처리한다.' },
    r: { ko: '/ɹ/ 조음', tip: '혀가 입천장에 닿지 않게. 닿으면 /l/로 인식되어 신뢰도가 급락한다.' },
    l: { ko: '/l/ 조음', tip: '혀끝을 윗잇몸에 붙인다. 어말 dark-l은 혀 뒤를 낮춘다.' },
    schwa: { ko: 'Schwa 약화', tip: '기능어(at, of, the, for)의 모음을 /ə/로 뭉갠다. 또렷하면 리듬이 깨진다.' },
    linking: { ko: '연음', tip: '자음+모음을 하나로 잇는다. picked it up → pick-di-dup' },
    stress: { ko: '강세 위치', tip: '내용어에 강세를 타격하고 기능어는 눌러 지나간다.' },
    intonation: { ko: '억양 곡선', tip: '평서문은 하강, 열거는 상승 후 마지막만 하강.' }
  };

  function envNote() {
    if (Eng.Rec.supported()) return null;
    return el('div', { class: 'banner info' },
      Eng.isFile
        ? 'file:// 로 열면 녹음을 사용할 수 없습니다. 로컬 서버(localhost)로 실행하면 녹음이 활성화됩니다. 지금은 자기평가로 진행하세요.'
        : '이 브라우저에서는 녹음을 지원하지 않습니다. 자기평가로 진행하세요.');
  }

  /* ============ Listen and Repeat ============ */
  Drills.renderers.repeat = function (item, ctx) {
    var f = FOCUS[item.focus] || { ko: item.focus, tip: '' };
    var revealed = false, score = null;

    var n = envNote(); if (n) ctx.body.appendChild(n);

    var head = card(null);
    head.appendChild(el('div', { class: 'spread', style: 'margin-bottom:12px' }, [
      el('span', { class: 'label', text: 'Listen and Repeat' }),
      el('span', { class: 'tag s', text: f.ko })
    ]));
    var state = el('div', { class: 'meta', style: 'text-align:center;margin-bottom:10px', text: '재생 후 그대로 따라 말하세요' });
    head.appendChild(state);
    var playBtn = el('button', {
      class: 'btn pri wide', text: '▶  문장 듣기',
      onclick: function () {
        playBtn.disabled = true; state.textContent = '재생 중…';
        Eng.TTS.speak(item.text, { onend: function () { state.textContent = '이제 따라 말하세요'; playBtn.disabled = false; playBtn.textContent = '▶  다시 듣기'; } });
      }
    });
    head.appendChild(playBtn);
    head.appendChild(el('div', { class: 'meta', style: 'text-align:center;margin-top:10px', text: '약 ' + item.sec + '초' }));
    ctx.body.appendChild(head);
    var autoT = setTimeout(function () { playBtn.click(); }, 300);
    if (ctx.onCleanup) ctx.onCleanup(function () { clearTimeout(autoT); });

    /* 녹음 */
    var recCard = card(null);
    recCard.appendChild(el('div', { class: 'label', style: 'margin-bottom:10px', text: '내 발화' }));
    var recState = el('div', { class: 'meta', style: 'margin-bottom:10px', text: Eng.Rec.supported() ? '녹음 준비됨' : '녹음 미지원 — 자기평가만' });
    recCard.appendChild(recState);
    var audioBox = el('div');
    var recBtn = el('button', {
      class: 'btn wide', text: '● 녹음 시작', disabled: !Eng.Rec.supported(),
      onclick: function () {
        if (Eng.Rec.active()) {
          Eng.Rec.stop(function (e, url) {
            recBtn.textContent = '● 다시 녹음'; recState.textContent = e ? '녹음 실패' : '녹음 완료';
            if (url) {
              UI.clear(audioBox);
              audioBox.appendChild(el('audio', { controls: true, src: url, style: 'width:100%;margin-top:10px' }));
            }
          });
        } else {
          Eng.Rec.start(function (e) {
            if (e) { recState.textContent = '마이크 권한이 필요합니다'; return; }
            recBtn.textContent = '■ 정지'; recState.textContent = '녹음 중…';
          });
        }
      }
    });
    recCard.appendChild(recBtn);
    recCard.appendChild(audioBox);

    if (Eng.ASR.supported()) {
      var asrOut = el('div', { class: 'meta', style: 'margin-top:10px' });
      recCard.appendChild(el('button', {
        class: 'btn wide', style: 'margin-top:8px', text: '음성 인식으로 자동 채점',
        onclick: function (e) {
          var b = e.currentTarget;
          b.disabled = true; b.textContent = '듣는 중… 지금 말하세요';
          Eng.ASR.listen(function (err, tx) {
            b.disabled = false; b.textContent = '음성 인식으로 자동 채점';
            if (err) { asrOut.textContent = '인식 실패: ' + err.message; return; }
            var r = Eng.lcsRatio(tx, item.text);
            score = r;
            asrOut.replaceChildren(
              el('div', {}, [el('b', { text: Math.round(r * 100) + '% 일치' })]),
              el('div', { class: 'en', style: 'margin-top:4px', text: '인식: ' + tx })
            );
          });
        }
      }));
      recCard.appendChild(asrOut);
    }
    ctx.body.appendChild(recCard);

    /* 정답 공개 + 자기평가 — 모의고사 중에는 원문 공개를 봉인한다(정답을 시험 도중 보게 되는 것을 막는다).
       ASR 자동 채점 점수가 있으면 그걸로, 없으면 밴드는 모의 결과 화면에서 몰아서 자기평가('자기평가 대기') */
    var evalCard = card(null);
    var revealBtn = el('button', {
      class: 'btn pri wide', text: ctx.mode === 'mock' ? '다음' : '원문 확인하고 자기평가',
      onclick: function () {
        if (revealed) return;
        revealed = true;
        if (ctx.mode === 'mock') {
          Eng.TTS.cancel();
          if (Eng.Rec.active()) Eng.Rec.stop(function () {});
          var autoBand = score != null ? (score >= 0.9 ? 6 : score >= 0.6 ? 4.5 : 2.5) : null;
          ctx.done(item, { total: 0, correct: 0, details: [], band: autoBand, self: autoBand == null });
          return;
        }
        showEval();
      }
    });
    evalCard.appendChild(revealBtn);
    ctx.body.appendChild(evalCard);

    var self = 4.5;
    function showEval() {
      UI.clear(evalCard);
      evalCard.appendChild(el('div', { class: 'label', style: 'margin-bottom:8px', text: '원문' }));
      evalCard.appendChild(el('div', { class: 'passage en', text: item.text }));
      evalCard.appendChild(el('div', { class: 'hint', style: 'margin-top:8px' }, [
        el('b', { text: f.ko + ' — ' }), f.tip
      ]));
      if (item.tip) evalCard.appendChild(el('div', { class: 'hint', style: 'margin-top:6px', text: item.tip }));
      if (score != null) {
        evalCard.appendChild(el('div', { class: 'sep' }));
        evalCard.appendChild(el('div', { class: 'meta', text: '자동 채점 일치율 ' + Math.round(score * 100) + '%' }));
      }
      evalCard.appendChild(el('div', { class: 'sep' }));
      evalCard.appendChild(el('div', { class: 'meta', style: 'margin-bottom:8px',
        text: score != null ? '자동 채점 결과로 선택되었습니다. 직접 바꿀 수 있습니다.' : '스스로 판정하세요' }));
      var OPTS = [['정확 재현', 6], ['일부 누락·발음 흔들림', 4.5], ['재현 실패', 2.5]];
      self = score != null ? (score >= 0.9 ? 6 : score >= 0.6 ? 4.5 : 2.5) : 4.5;
      var tog = el('div', { class: 'tog' });
      OPTS.forEach(function (o) {
        var b = el('button', {
          class: o[1] === self ? 'on' : '', text: o[0],
          onclick: function () {
            self = o[1];
            for (var z = 0; z < tog.children.length; z++) tog.children[z].className = '';
            b.className = 'on';
          }
        });
        tog.appendChild(b);
      });
      evalCard.appendChild(tog);
      evalCard.appendChild(el('div', { style: 'height:12px' }));
      evalCard.appendChild(el('button', {
        class: 'btn pri wide', text: '다음',
        onclick: function () {
          Eng.TTS.cancel();
          if (Eng.Rec.active()) Eng.Rec.stop(function () {});
          ctx.done(item, { total: 0, correct: 0, details: [], band: self, self: score == null });
        }
      }));
      evalCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  /* ============ Shadowing (기저 훈련 — 동시 발화) ============ */
  /* 재생과 녹음을 동시에 시작 — 0.5초 뒤에서 그림자처럼 쫓아 말한다.
     동시 발화라 음성 인식 채점이 불가능해 자기평가만 쓴다. */
  var shadowRate = 0.8;   // 세션 내 유지 — 쉐도잉 사다리는 느린 속도에서 시작

  Drills.renderers.shadow = function (item, ctx) {
    var f = FOCUS[item.focus] || { ko: item.focus, tip: '' };
    var tailT = null, revealed = false;

    var n = envNote(); if (n) ctx.body.appendChild(n);

    var head = card(null);
    head.appendChild(el('div', { class: 'spread', style: 'margin-bottom:10px' }, [
      el('span', { class: 'label', text: 'Shadowing' }),
      el('span', { class: 'tag s', text: f.ko })
    ]));
    head.appendChild(el('div', { class: 'meta', style: 'margin-bottom:10px',
      text: '문장을 들으며 동시에 따라 말하세요. 문장이 끝나면 녹음이 자동으로 멈춥니다. 이어폰 권장 — 스피커면 원음이 녹음에 섞입니다.' }));

    var tog = el('div', { class: 'tog', style: 'margin-bottom:10px' });
    [[0.8, '느리게 0.8×'], [1.0, '원속 1.0×']].forEach(function (o) {
      var b = el('button', {
        class: o[0] === shadowRate ? 'on' : '', text: o[1],
        onclick: function () {
          shadowRate = o[0];
          for (var z = 0; z < tog.children.length; z++) tog.children[z].className = '';
          b.className = 'on';
        }
      });
      tog.appendChild(b);
    });
    head.appendChild(tog);

    var state = el('div', { class: 'meta', style: 'text-align:center;margin-bottom:10px', text: '약 ' + item.sec + '초 문장' });
    head.appendChild(state);
    var goBtn = el('button', {
      class: 'btn pri wide', text: '▶  쉐도잉 시작 (재생+녹음)',
      onclick: function () {
        goBtn.disabled = true;
        state.textContent = '재생 중 — 지금 동시에 말하세요';
        function play() {
          Eng.TTS.speak(item.text, { rate: shadowRate, onend: function () {
            /* 내 목소리가 반 박자 늦게 따라오므로 꼬리를 조금 남기고 정지 */
            tailT = setTimeout(finishRec, 600);
          } });
        }
        if (Eng.Rec.supported()) {
          Eng.Rec.start(function (e) {
            if (e) state.textContent = '마이크를 쓸 수 없어 녹음 없이 진행합니다 — 동시에 말하세요';
            play();
          });
        } else play();
      }
    });
    head.appendChild(goBtn);
    var myBox = el('div');
    head.appendChild(myBox);
    ctx.body.appendChild(head);
    if (ctx.onCleanup) ctx.onCleanup(function () { clearTimeout(tailT); });

    function finishRec() {
      state.textContent = Eng.Rec.active() ? '완료 — 내 녹음과 원음을 비교하세요' : '완료 — 자기평가로 판정하세요';
      goBtn.disabled = false;
      goBtn.textContent = '▶  다시 쉐도잉';
      if (Eng.Rec.active()) {
        Eng.Rec.stop(function (e, url) {
          if (url) {
            UI.clear(myBox);
            myBox.appendChild(el('audio', { controls: true, src: url, style: 'width:100%;margin-top:10px' }));
          }
        });
      }
      if (!revealed) { revealed = true; showEval(); }
    }

    var self = 4.5;
    function showEval() {
      var c = card(null);
      c.appendChild(el('div', { class: 'label', style: 'margin-bottom:8px', text: '원문' }));
      c.appendChild(el('div', { class: 'passage en', text: item.text }));
      c.appendChild(el('div', { class: 'hint', style: 'margin-top:8px' }, [el('b', { text: f.ko + ' — ' }), f.tip]));
      c.appendChild(el('div', { class: 'sep' }));
      c.appendChild(el('div', { class: 'meta', style: 'margin-bottom:8px', text: '끝까지 붙어 갔는지 스스로 판정하세요' }));
      var OPTS = [['끝까지 따라감', 6], ['중간에 몇 번 놓침', 4.5], ['따라가지 못함', 2.5]];
      var tg = el('div', { class: 'tog' });
      OPTS.forEach(function (o) {
        var b = el('button', {
          class: o[1] === self ? 'on' : '', text: o[0],
          onclick: function () {
            self = o[1];
            for (var z = 0; z < tg.children.length; z++) tg.children[z].className = '';
            b.className = 'on';
          }
        });
        tg.appendChild(b);
      });
      c.appendChild(tg);
      c.appendChild(el('div', { style: 'height:12px' }));
      c.appendChild(el('button', {
        class: 'btn pri wide', text: '다음',
        onclick: function () {
          Eng.TTS.cancel();
          if (Eng.Rec.active()) Eng.Rec.stop(function () {});
          ctx.done(item, { total: 0, correct: 0, details: [], band: self, self: true });
        }
      }));
      ctx.body.appendChild(c);
      c.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  /* ============ Take an Interview ============ */
  var THEME = { experience: '경험', opinion: '의견', preference: '선호', hypothetical: '가정', description: '묘사', advice: '조언' };
  var IRT = [
    { t: 'Idea (5초)', d: '질문 종료 후 0.5초 내 발화 시작', p: 'That\'s a relevant point. In my view,…' },
    { t: 'Reason (15초)', d: '핵심 근거 — 복문 구조로', p: 'A primary factor is… / The rationale behind this is…' },
    { t: 'Detail (15초)', d: '구체적 사례', p: 'To elaborate on this,… / A clear instance would be…' },
    { t: 'Tie-in (10초)', d: '하강 억양으로 마무리', p: 'Consequently,… / In essence, this confirms why…' }
  ];

  Drills.renderers.interview = function (item, ctx) {
    var phase = 0, timer = null;
    var n = envNote(); if (n) ctx.body.appendChild(n);

    var head = card(null);
    head.appendChild(el('div', { class: 'spread', style: 'margin-bottom:12px' }, [
      el('span', { class: 'label', text: 'Take an Interview' }),
      el('span', { class: 'tag s', text: (THEME[item.theme] || item.theme) + ' · 준비 0초' })
    ]));
    var qv = el('div', { class: 'qtext en', text: item.q });
    head.appendChild(qv);
    head.appendChild(el('button', {
      class: 'btn wide', text: '▶  질문 다시 듣기',
      onclick: function () { Eng.TTS.speak(item.q, {}); }
    }));
    ctx.body.appendChild(head);
    var autoT = setTimeout(function () { Eng.TTS.speak(item.q, { onend: function () {} }); }, 300);
    if (ctx.onCleanup) ctx.onCleanup(function () { clearTimeout(autoT); if (timer) timer.stop(); });

    /* 45초 답변 */
    var tn = el('div', { class: 'timer num', style: 'display:block;text-align:center;font-size:var(--f28)' });
    tn.textContent = '00:45';
    var stage = card(null, [
      el('div', { class: 'label', style: 'margin-bottom:10px', text: '답변 · 45초' }), tn
    ]);
    var startBtn = el('button', {
      class: 'btn pri wide', style: 'margin-top:12px', text: '시작 (녹음 + 45초)',
      onclick: function () {
        startBtn.disabled = true;
        if (Eng.Rec.supported()) Eng.Rec.start(function () {});
        timer = Eng.mkTimer({ sec: 45, node: tn, onEnd: endAnswer });
        stopBtn.disabled = false;
      }
    });
    var stopBtn = el('button', {
      class: 'btn wide', style: 'margin-top:8px', text: '먼저 끝내기', disabled: true,
      onclick: endAnswer
    });
    stage.appendChild(startBtn);
    stage.appendChild(stopBtn);
    ctx.body.appendChild(stage);

    /* IRT 가이드 */
    var g = card('IRT 구조');
    IRT.forEach(function (s) {
      g.appendChild(el('div', { class: 'lrow' }, [
        el('div', { class: 'lt' }, [el('b', { text: s.t }), el('span', { text: s.d })])
      ]));
      g.appendChild(el('div', { class: 'hint en', style: 'margin:-4px 0 8px 2px', text: s.p }));
    });
    if (item.hint) g.appendChild(el('div', { class: 'banner info', style: 'margin:8px 0 0', text: item.hint }));
    ctx.body.appendChild(g);

    var after = el('div');
    ctx.body.appendChild(after);

    function endAnswer() {
      if (phase) return;
      phase = 1;
      if (timer) timer.stop();
      startBtn.disabled = true; stopBtn.disabled = true;
      if (Eng.Rec.active()) {
        Eng.Rec.stop(function (e, url) {
          if (url) { after.insertBefore(el('audio', { controls: true, src: url, style: 'width:100%;margin-bottom:var(--gap)' }), after.firstChild); }
        });
      }
      /* 모의고사 중에는 체크리스트 자기평가(=루브릭 노출)를 봉인 — 밴드는 결과 화면에서 몰아서 자기평가한다 */
      if (ctx.mode === 'mock') {
        after.appendChild(el('div', { class: 'banner info' }, '녹음 완료. 자기평가는 모의고사 결과 화면에서 진행합니다.'));
        Eng.TTS.cancel();
        ctx.done(item, { total: 0, correct: 0, details: [], band: null, self: true });
        return;
      }
      showEval();
    }

    function showEval() {
      var checks = [];
      var c = card('자기 평가 — SpeechRater 관점');
      [
        { t: '0.5초 내 발화를 시작했다', d: '지연은 발화 의지 부족으로 인지된다' },
        { t: '45초를 거의 채웠다', d: '중도 종료는 내용 부족 신호' },
        { t: '필러(um, ah)가 거의 없었다', d: '파형 노이즈 = 유창성 감점' },
        { t: '구(phrase) 끝에서만 숨을 쉬었다', d: '문장 중간 휴지는 단절로 측정됨' },
        { t: '단순문 반복이 아니라 복문을 썼다', d: '통사 복잡도 항목' },
        { t: '근거와 구체적 사례를 모두 제시했다', d: 'IRT의 Reason + Detail' }
      ].forEach(function (o) {
        var cb = el('input', { type: 'checkbox' });
        checks.push(cb);
        c.appendChild(el('label', { class: 'lrow', style: 'cursor:pointer' }, [
          cb, el('div', { class: 'lt' }, [el('b', { text: o.t }), el('span', { text: o.d })])
        ]));
      });
      var out = el('div', { class: 'stat' }, [el('div', { class: 'v num', text: '4.0' }), el('div', { class: 'k', text: '추정 밴드' })]);
      var slider = el('input', { type: 'range', min: '1', max: '6', step: '0.5', value: '4' });
      function sync() {
        var k = checks.filter(function (x) { return x.checked; }).length;
        slider.value = String(Band.fromChecklist(k, checks.length));
        out.firstChild.textContent = Number(slider.value).toFixed(1);
      }
      checks.forEach(function (x) { x.addEventListener('change', sync); });
      slider.addEventListener('input', function () { out.firstChild.textContent = Number(slider.value).toFixed(1); });
      c.appendChild(el('div', { class: 'sep' }));
      c.appendChild(out);
      c.appendChild(slider);
      sync();
      after.appendChild(c);

      if (Eng.ASR.supported()) {
        after.appendChild(el('div', { class: 'meta', style: 'margin-bottom:var(--gap)', text: '팁: 녹음을 다시 들으며 필러 워드 개수를 직접 세어 보세요. 3개 이상이면 유창성 항목을 체크 해제하세요.' }));
      }
      after.appendChild(el('button', {
        class: 'btn pri wide', text: '다음',
        onclick: function () {
          Eng.TTS.cancel();
          ctx.done(item, { total: 0, correct: 0, details: [], band: Number(slider.value), self: true });
        }
      }));
      c.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };
})();
