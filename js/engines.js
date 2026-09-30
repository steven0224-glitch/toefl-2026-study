/* engines.js — DOM 헬퍼 · 타이머 · TTS · 녹음 · 음성인식 · 채점 유틸 */
(function () {
  'use strict';

  /* ================= DOM ================= */
  /* range 왼쪽 진행 채움 — appearance:none 이후 css 가 --fill(커스텀 프로퍼티)로 그린다(app.css 참고).
     el() 생성 시 1회(초기 페인트) + 아래 문서 위임 리스너(드래그 중 계속)로 모든 range 슬라이더에 공용 적용 —
     호출부마다 따로 챙길 필요 없다(현재는 TTS 배속 + 자기평가 슬라이더 2곳, 앞으로 늘어도 자동 적용) */
  function rangeFill(n) {
    var min = parseFloat(n.min) || 0, max = parseFloat(n.max), v = parseFloat(n.value);
    if (!(max > min)) return;
    n.style.setProperty('--fill', Math.max(0, Math.min(100, (v - min) / (max - min) * 100)) + '%');
  }
  document.addEventListener('input', function (e) {
    if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'range') rangeFill(e.target);
  });

  function el(tag, attrs, kids) {
    var n = document.createElement(tag), k;
    if (attrs) for (k in attrs) {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'html') n.innerHTML = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] === true) n.setAttribute(k, '');
      else if (attrs[k] != null && attrs[k] !== false) n.setAttribute(k, attrs[k]);
    }
    (Array.isArray(kids) ? kids : kids != null ? [kids] : []).forEach(function (c) {
      if (c == null || c === false) return;
      n.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(c) : c);
    });
    if (tag === 'input' && attrs && attrs.type === 'range') rangeFill(n);
    return n;
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }
  function card(title, kids, cls) {
    var c = el('div', { class: 'card' + (cls ? ' ' + cls : '') });
    if (title) c.appendChild(typeof title === 'string' ? el('div', { class: 'ctitle' }, title) : title);
    (Array.isArray(kids) ? kids : [kids]).forEach(function (k) { if (k) c.appendChild(k); });
    return c;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (m) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function mmss(sec) {
    sec = Math.max(0, Math.round(sec));
    return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  }

  /* ================= 타이머 ================= */
  /* Date.now 기준 — setInterval 드리프트 무시 */
  function mkTimer(opts) {
    var total = opts.sec, t0 = Date.now(), iv = null, done = false;
    function tick() {
      var left = total - (Date.now() - t0) / 1000;
      if (left <= 0) { left = 0; }
      if (opts.onTick) opts.onTick(left);
      if (opts.node) {
        opts.node.textContent = mmss(left);
        opts.node.className = 'timer num' + (left <= 10 ? ' crit' : left <= 60 ? ' warn' : '');
      }
      if (left <= 0 && !done) { done = true; stop(); if (opts.onEnd) opts.onEnd(); }
    }
    function stop() { if (iv) { clearInterval(iv); iv = null; } }
    tick(); iv = setInterval(tick, 250);
    return { stop: stop, left: function () { return Math.max(0, total - (Date.now() - t0) / 1000); },
      elapsed: function () { return (Date.now() - t0) / 1000; } };
  }

  /* ================= TTS ================= */
  var TTS = (function () {
    var voices = [], ready = false, warned = false;
    var synth = window.speechSynthesis || null;

    function loadVoices() {
      if (!synth) return;
      voices = synth.getVoices() || [];
      ready = voices.length > 0;
    }
    if (synth) {
      loadVoices();
      if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', loadVoices);
      else synth.onvoiceschanged = loadVoices;
    }

    function englishVoices() {
      return voices.filter(function (v) { return /^en(-|_|$)/i.test(v.lang || ''); });
    }
    /* 우선순위: Google US → MS Natural(en-US) → en-US → en-* → 없음 */
    function bestVoice(pref) {
      var en = englishVoices();
      if (!en.length) return null;
      var byName = function (re) { return en.filter(function (v) { return re.test(v.name || ''); }); };
      var chain = [
        byName(/Google US English/i),
        byName(/Natural/i).filter(function (v) { return /en-US/i.test(v.lang); }),
        byName(/Google/i),
        en.filter(function (v) { return /en-US/i.test(v.lang); }),
        en
      ];
      for (var i = 0; i < chain.length; i++) if (chain[i].length) {
        if (pref) {
          var m = chain[i].filter(function (v) { return pref.test(v.name || ''); });
          if (m.length) return m[0];
        }
        return chain[i][0];
      }
      return null;
    }
    var FEMALE = /Zira|Aria|Jenny|Samantha|Female|Google US English/i;
    var MALE = /David|Guy|Mark|Alex|Male|Google UK English Male/i;

    function pickPair() {
      var st = window.Store.S.settings, en = englishVoices();
      function byURI(u) { for (var i = 0; i < voices.length; i++) if (voices[i].voiceURI === u) return voices[i]; return null; }
      var a = (st.voiceA && byURI(st.voiceA)) || bestVoice(FEMALE) || bestVoice(null);
      var b = (st.voiceB && byURI(st.voiceB)) || bestVoice(MALE) || null;
      if (!b || (a && b.voiceURI === a.voiceURI)) b = null;   // 같은 음성 → 피치로 구분
      return { a: a, b: b, only: en.length };
    }

    function hasEnglish() { return englishVoices().length > 0; }
    function list() { return voices.slice(); }

    /* 긴 문장은 잘림 — 문장 단위로 쪼개 체이닝 */
    function split(text, max) {
      max = max || 180;
      var parts = String(text).replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]*\s*/g) || [text];
      var out = [], buf = '';
      parts.forEach(function (p) {
        if ((buf + p).length > max && buf) { out.push(buf.trim()); buf = p; }
        else buf += p;
      });
      if (buf.trim()) out.push(buf.trim());
      // 한 조각이 여전히 너무 길면 쉼표 기준 2차 분할
      var fin = [];
      out.forEach(function (s) {
        if (s.length <= max * 1.6) { fin.push(s); return; }
        var chunk = '', words = s.split(' ');
        words.forEach(function (w) {
          if ((chunk + ' ' + w).length > max && chunk) { fin.push(chunk); chunk = w; }
          else chunk = chunk ? chunk + ' ' + w : w;
        });
        if (chunk) fin.push(chunk);
      });
      return fin;
    }

    /* 세대 카운터 — cancel/새 speak 가 이전 세션의 체인·감시 타이머를 확실히 죽인다.
       공유 boolean 은 이전 세션의 비동기 콜백이 새 세션 상태를 오염시킨다. */
    var seq = 0;

    function cancel() {
      seq++;
      if (synth) { try { synth.cancel(); } catch (e) {} }
    }

    /* speak(text, {voice, pitch, rate, onend, onstart}) */
    function speak(text, o) {
      o = o || {};
      if (!synth) { if (o.onend) o.onend(); return; }
      cancel();
      var gen = seq;
      var chunks = split(text), i = 0;
      var rate = o.rate != null ? o.rate : (window.Store.S.settings.ttsRate || 1);
      if (!hasEnglish() && !warned) {
        warned = true;
        console.warn('[tts] 영어 음성 없음 — 시스템 기본 음성으로 발화합니다');
      }
      if (o.onstart) o.onstart();
      var wd = null;
      function next() {
        if (wd) { clearTimeout(wd); wd = null; }
        if (gen !== seq) return;
        if (i >= chunks.length) { if (o.onend) o.onend(); return; }
        var piece = chunks[i++], fired = false;
        function once() { if (fired) return; fired = true; next(); }
        var u = new SpeechSynthesisUtterance(piece);
        if (o.voice) u.voice = o.voice;
        u.lang = (o.voice && o.voice.lang) || 'en-US';
        u.rate = rate;
        u.pitch = o.pitch != null ? o.pitch : 1;
        u.onend = once;
        u.onerror = once;
        /* 감시 타이머 — 일부 엔진(특히 장문)에서 onend 가 유실되면 문항이 영영 안 뜬다.
           예상 소요의 3배 + 여유를 두고 강제 진행. */
        var budget = Math.max(9000, (piece.length * 110) / Math.max(0.5, rate) * 3 + 6000);
        function watch() {
          if (fired || gen !== seq) return;
          if (synth.speaking || synth.pending) { wd = setTimeout(watch, 4000); return; }
          once();
        }
        wd = setTimeout(watch, budget);
        try { synth.speak(u); } catch (e) { once(); }
      }
      next();
    }

    /* 대화: [{s:'A',t:'..'}] 순차 발화 */
    function speakTurns(turns, o) {
      o = o || {};
      var pair = pickPair(), i = 0;
      cancel();
      function next() {
        if (i >= turns.length) { if (o.onend) o.onend(); return; }
        var t = turns[i++];
        var isA = t.s === 'A';
        var v = isA ? pair.a : (pair.b || pair.a);
        var pitch = pair.b ? 1 : (isA ? 1.12 : 0.86);
        if (o.onturn) o.onturn(i - 1);
        speak(t.t, { voice: v, pitch: pitch, rate: o.rate, onend: next });
      }
      next();
    }

    return { speak: speak, speakTurns: speakTurns, cancel: cancel, hasEnglish: hasEnglish,
      list: list, bestVoice: bestVoice, pickPair: pickPair, isReady: function () { return ready; },
      split: split };
  })();

  /* ================= 녹음 ================= */
  var Rec = (function () {
    var mr = null, chunks = [], stream = null;
    function supported() {
      return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
    }
    function discard() {
      /* 이전 세션의 고아 녹음 정리 — 마이크 끄고 데이터 폐기 */
      if (mr) { try { mr.onstop = null; mr.stop(); } catch (e) {} }
      if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); }
      mr = null; stream = null; chunks = [];
    }
    function start(cb) {
      if (!supported()) { cb(new Error('이 환경에서는 녹음을 지원하지 않습니다')); return; }
      discard();
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
        stream = s; chunks = [];
        mr = new MediaRecorder(s);
        mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        mr.start();
        cb(null);
      }).catch(function (e) { cb(e); });
    }
    function stop(cb) {
      var m = mr, s = stream;
      mr = null; stream = null;               // 이중 호출 즉시 무해화
      if (!m) { cb(null, null); return; }
      m.onstop = function () {
        var blob = new Blob(chunks, { type: m.mimeType || 'audio/webm' });
        if (s) s.getTracks().forEach(function (t) { t.stop(); });
        cb(null, URL.createObjectURL(blob));
      };
      try { m.stop(); } catch (e) {
        if (s) s.getTracks().forEach(function (t) { t.stop(); });
        cb(e, null);
      }
    }
    function active() { return !!mr; }
    return { supported: supported, start: start, stop: stop, active: active };
  })();

  /* ================= 음성 인식 (선택적) ================= */
  var ASR = (function () {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var r = null;
    function supported() { return !!SR; }
    function listen(cb) {
      if (!SR) { cb(new Error('음성 인식 미지원')); return; }
      try {
        r = new SR();
        r.lang = 'en-US'; r.interimResults = false; r.maxAlternatives = 1; r.continuous = false;
        r.onresult = function (e) { cb(null, e.results[0][0].transcript); };
        r.onerror = function (e) { cb(new Error(e.error || '인식 실패')); };
        r.onend = function () { r = null; };
        r.start();
      } catch (e) { cb(e); }
    }
    function abort() { if (r) { try { r.abort(); } catch (e) {} r = null; } }
    return { supported: supported, listen: listen, abort: abort };
  })();

  /* ================= 채점 유틸 ================= */
  function words(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);
  }
  /* 단어 단위 LCS 일치율 0~1 */
  function lcsRatio(a, b) {
    var A = words(a), B = words(b);
    if (!A.length || !B.length) return 0;
    var prev = new Array(B.length + 1).fill(0), cur;
    for (var i = 1; i <= A.length; i++) {
      cur = new Array(B.length + 1).fill(0);
      for (var j = 1; j <= B.length; j++) {
        cur[j] = A[i - 1] === B[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
      }
      prev = cur;
    }
    return prev[B.length] / Math.max(A.length, B.length);
  }
  function norm(s) { return String(s).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function countWords(s) { var w = String(s).trim(); return w ? w.split(/\s+/).length : 0; }

  /* Chrome/Edge 는 localhost·file:// 모두 secure context — clipboard API 상존, 레거시 폴백 불필요 */
  function copyText(t, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () { done(true); }, function () { done(false); });
    } else done(false);
  }

  var isFile = location.protocol === 'file:';

  window.UI = { el: el, $: $, clear: clear, card: card, esc: esc, shuffle: shuffle, mmss: mmss, rangeFill: rangeFill };
  window.Eng = { mkTimer: mkTimer, TTS: TTS, Rec: Rec, ASR: ASR,
    lcsRatio: lcsRatio, words: words, norm: norm, countWords: countWords,
    copyText: copyText, isFile: isFile };
})();
