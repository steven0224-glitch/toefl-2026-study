/* store.js — localStorage 상태 + 뱅크 무결성 검사 */
(function () {
  'use strict';

  var KEY = 'toefl2026', VER = 1;

  function blank() {
    return {
      v: VER,
      settings: { ttsRate: 1.0, voiceA: null, voiceB: null, timer: true, examDate: null, goalBand: null },
      streak: { last: null, days: 0, history: {} },
      progress: {},   // itemId -> {seen, correct, total, last}
      errors: [],     // {ts, section, type, itemId, qIdx, my, ans, tag, q}
      plan: { startDate: null, checks: {}, daily: {} },   // daily: 날짜별 루틴 체크 {dateKey:{p0:true,...}}
      mocks: [],
      writings: [],
      vocabBox: {},
      vocabDaily: {},  // 날짜별 오늘 학습한 단어 카드 수 {dateKey: n} — 단어장·플래시카드 공용
      typing: [],     // 타이핑 스프린트 {ts, wpm, acc}
      readWpm: [],    // AP 지문 읽기 속도(wpm) 최근 기록
      srs: {},        // 간격 복습 itemId -> {box, due} — 오답·찍맞 문항의 라이트너 스케줄
      notes: [],      // 강의 노트테이킹 보관 {ts, id, topic, text}
      sessions: [],   // 세션 로그 {ts, section, type, title, total, correct, band, mode} — 날짜별 회고용
      _updated: 0     // 마지막 저장 시각 — 기기 간 동기화 LWW 기준
    };
  }

  /* 누락·손상된 키를 기본 형태로 채운다 — load 와 import 가 공용.
     부분 백업(중첩 키 없는 JSON)을 가져와도 렌더러가 죽지 않아야 한다. */
  function normalize(o) {
    var d = blank(), k;
    for (k in d) {
      var bad = !(k in o) || o[k] === null ||
        (Array.isArray(d[k]) ? !Array.isArray(o[k]) : typeof o[k] !== typeof d[k]);
      if (bad) o[k] = d[k];
    }
    ['settings', 'streak', 'plan'].forEach(function (g) {
      for (var s in d[g]) if (!(s in o[g])) o[g][s] = d[g][s];
    });
    if (!o.streak.history || typeof o.streak.history !== 'object') o.streak.history = {};
    if (!o.plan.checks || typeof o.plan.checks !== 'object') o.plan.checks = {};
    if (!o.plan.daily || typeof o.plan.daily !== 'object') o.plan.daily = {};
    return o;
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { return blank(); }
    if (!raw) return blank();
    try {
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') throw new Error('shape');
      return normalize(o);
    } catch (e) {
      // 손상 백업 후 초기화 — 조용한 데이터 손실 방지
      try { localStorage.setItem(KEY + '_corrupt_' + Date.now(), raw); } catch (e2) {}
      console.warn('[store] 상태 파싱 실패 — 백업 후 초기화', e);
      return blank();
    }
  }

  var S = load();

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { console.warn('[store] 저장 실패', e); }
  }

  function save() {
    S._updated = Date.now();
    persist();
    pushState();
  }

  /* ---- 기기 간 동기화 (로컬 서버의 state.json 경유) ----
     http(localhost·LAN)에서만 활성. https 웹 배포판은 서버가 없어 자동 비활성 —
     혼합 콘텐츠 차단 때문에 https 페이지는 http PC 서버에 닿을 수도 없다.
     전략: 전체 상태 last-write-wins(_updated). 단일 사용자 전제 —
     두 기기에서 동시에 풀면 나중에 저장한 쪽이 이긴다. */
  var SYNC = location.protocol === 'http:';
  var pushT = null;

  /* 외부에서 온 상태를 S 에 통째로 적용 — 가져오기·동기화 공용.
     프로토타입 키는 건너뛴다(오염 방지). S 객체 정체성은 유지된다. */
  function applyState(o) {
    normalize(o);
    var k;
    for (k in S) delete S[k];
    for (k in o) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      S[k] = o[k];
    }
  }

  function pushState() {
    if (!SYNC) return;
    clearTimeout(pushT);
    pushT = setTimeout(function () {
      try { fetch('state.json', { method: 'PUT', body: JSON.stringify(S) }).catch(function () {}); }
      catch (e) {}
    }, 1200);
  }

  /* 서버 상태가 더 새로우면 받아서 적용. cb(적용여부) */
  function pull(cb) {
    if (!SYNC) { if (cb) cb(false); return; }
    fetch('state.json', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw 0;
      return r.json();
    }).then(function (o) {
      if (!o || typeof o !== 'object' || !('progress' in o)) throw 0;
      var newer = (o._updated || 0) > (S._updated || 0);
      if (newer) { applyState(o); persist(); }   // persist 만 — _updated 를 건드리면 핑퐁이 된다
      if (cb) cb(newer);
    }).catch(function () { if (cb) cb(false); });
  }

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  function dayDiff(a, b) {
    return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
  }

  /* 플랜 진행 주차 1~8 — 유일한 계산처. startDate 가 미래(백업 가져오기·수동 편집)여도
     1로 클램프해 PLAN_TEMPLATE[-1] 참조로 홈이 죽는 것을 막는다 */
  function planWeek() {
    var s = S.plan.startDate;
    return s ? Math.max(1, Math.min(8, Math.floor(dayDiff(s, today()) / 7) + 1)) : 1;
  }

  /* 학습 활동 1건 기록 → 스트릭 갱신 */
  function touchStreak(n) {
    var t = today(), st = S.streak;
    if (st.last !== t) {
      st.days = (st.last && dayDiff(st.last, t) === 1) ? st.days + 1 : 1;
      st.last = t;
    }
    st.history[t] = (st.history[t] || 0) + (n || 1);
    save();
  }

  /* 단어 카드 1장 판정 — 단어장·플래시카드 공용, 오늘 학습한 카드 수 집계(오답·통계 탭) */
  function touchVocab() {
    var t = today();
    S.vocabDaily[t] = (S.vocabDaily[t] || 0) + 1;
  }
  /* touchVocab 롤백 — 플래시카드 '이전 카드' 되돌리기 */
  function untouchVocab() {
    var t = today();
    S.vocabDaily[t] = Math.max(0, (S.vocabDaily[t] || 0) - 1);
  }

  /* 문항 정오답 누적 */
  function recordAnswer(itemId, ok) {
    var p = S.progress[itemId] || { seen: 0, correct: 0, total: 0, last: null };
    p.total += 1;
    if (ok) p.correct += 1;
    p.last = new Date().toISOString();
    S.progress[itemId] = p;
  }

  function markSeen(itemId) {
    var p = S.progress[itemId] || { seen: 0, correct: 0, total: 0, last: null };
    p.seen += 1; p.last = new Date().toISOString();
    S.progress[itemId] = p;
  }

  function addError(e) {
    e.ts = Date.now();
    S.errors.unshift(e);
    if (S.errors.length > 500) S.errors.length = 500;
  }

  /* 세션 1건 기록 — 날짜별 회고의 "무엇을 했나". 오답은 errors 가 따로 남긴다 */
  function addSession(s) {
    s.ts = Date.now();
    S.sessions.unshift(s);
    if (S.sessions.length > 300) S.sessions.length = 300;
  }

  /* ---- 간격 복습 (라이트너) ----
     오답·찍맞 문항이 박스 0으로 들어와 1·3·7·14일 간격으로 재출제된다.
     문항 전체를 다 맞히면 승급, 박스 4 통과 시 졸업(삭제). 단어장 vocabBox 와 별개. */
  var SRS_INT = [0, 1, 3, 7, 14];

  function addDays(dateStr, n) {
    var d = new Date(dateStr + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  function srsUpdate(itemId, failed) {
    if (failed) { S.srs[itemId] = { box: 0, due: today() }; return; }
    var e = S.srs[itemId];
    if (!e) return;
    var nb = (e.box || 0) + 1;
    if (nb > 4) { delete S.srs[itemId]; return; }   // 졸업
    S.srs[itemId] = { box: nb, due: addDays(today(), SRS_INT[nb]) };
  }

  /* 만기 도래 id 목록 — due(YYYY-MM-DD)는 문자열 비교로 충분 */
  function srsDue() {
    var t = today(), out = [];
    for (var id in S.srs) if (S.srs[id].due <= t) out.push(id);
    return out;
  }

  /* 뱅크에서 미학습 우선으로 n개 뽑기 */
  function pick(bank, n, filter) {
    var pool = bank.filter(filter || function () { return true; });
    var scored = pool.map(function (it) {
      var p = S.progress[it.id];
      return { it: it, seen: p ? p.seen : 0, last: p && p.last ? Date.parse(p.last) : 0 };
    });
    scored.sort(function (a, b) { return a.seen - b.seen || a.last - b.last; });
    return scored.slice(0, n == null ? scored.length : n).map(function (x) { return x.it; });
  }

  function sectionProgress(bank) {
    var done = 0;
    bank.forEach(function (it) { if (S.progress[it.id] && S.progress[it.id].seen > 0) done++; });
    return { done: done, total: bank.length, pct: bank.length ? Math.round(done / bank.length * 100) : 0 };
  }

  function exportJSON() {
    var blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'toefl2026-backup-' + today() + '.json';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function importJSON(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var o = JSON.parse(fr.result);
        if (!o || typeof o !== 'object' || !('progress' in o)) throw new Error('형식이 올바르지 않습니다');
        applyState(o);
        save();   // _updated 갱신 → 서버에도 전파
        cb(null);
      } catch (e) { cb(e); }
    };
    fr.onerror = function () { cb(new Error('파일을 읽지 못했습니다')); };
    fr.readAsText(file);
  }

  function reset() {
    var d = blank(), k;
    for (k in S) delete S[k];
    for (k in d) S[k] = d[k];
    save();
  }

  /* ---- 부트 무결성 검사 (console.warn 만, 앱은 계속 동작) ---- */
  function validateBanks() {
    var bad = [];
    function mcq(id, qs) {
      (qs || []).forEach(function (q, i) {
        if (!q.opts || q.opts.length !== 4) bad.push(id + ' q' + i + ' 보기 수');
        if (!(q.a >= 0 && q.a < 4)) bad.push(id + ' q' + i + ' 정답 인덱스');
      });
    }
    (window.DATA_CTW || []).forEach(function (p) {
      if (typeof p.text !== 'string') { bad.push(p.id + ' text 없음'); return; }
      if (!p.blanks || p.blanks.length !== 10) bad.push(p.id + ' 빈칸 ' + (p.blanks || []).length);
      for (var i = 0; i < 10; i++) {
        if (p.text.split('{' + i + '}').length - 1 !== 1) bad.push(p.id + ' 자리표시자 {' + i + '}');
      }
      (p.blanks || []).forEach(function (b, i) {
        /* 검증기는 데이터가 기형이어도 던지지 않는다 — 던지면 boot 가 죽는다 */
        if (!b || typeof b.full !== 'string' || typeof b.given !== 'string') { bad.push(p.id + ' 빈칸' + i + ' 형식'); return; }
        if (b.full.toLowerCase().indexOf(b.given.toLowerCase()) !== 0) bad.push(p.id + ' 빈칸' + i + ' stem 불일치');
      });
    });
    (window.DATA_RIDL || []).forEach(function (p) { mcq(p.id, p.qs); });
    (window.DATA_AP || []).forEach(function (p) {
      if (!p.qs || p.qs.length !== 5) bad.push(p.id + ' 문항 수');
      mcq(p.id, p.qs);
    });
    var L = window.DATA_LIS || {};
    (L.respond || []).forEach(function (x) {
      if (!x.opts || x.opts.length !== 4 || !(x.a >= 0 && x.a < 4)) bad.push(x.id + ' 보기/정답');
    });
    (L.conv || []).forEach(function (c) { mcq(c.id, c.qs); });
    (L.announce || []).forEach(function (a) { mcq(a.id, a.qs); });
    (L.talk || []).forEach(function (t) { mcq(t.id, t.qs); });
    var W = window.DATA_WRI || {};
    (W.bas || []).forEach(function (b) {
      var joined = b.chips.slice().sort().join(' ').length;
      var target = b.sentence.replace(/\s+/g, ' ').length;
      if (Math.abs(joined + b.chips.length - 1 - target) > b.chips.length)
        bad.push(b.id + ' 칩 길이 의심');
    });
    var seen = {};
    (window.DATA_VOCAB || []).forEach(function (v) {
      if (seen[v.w]) bad.push('단어 중복 ' + v.w);
      seen[v.w] = 1;
    });
    /* 정답 인덱스 편중 — 구조 실패가 아니라 품질 신호. 렌더 셔플이 실전 영향은 상쇄한다 */
    var skew = [];
    function spreadWarn(name, qs) {
      if (qs.length < 8) return;
      var m = [0, 0, 0, 0];
      qs.forEach(function (q) { m[q.a]++; });
      var mx = Math.max.apply(null, m);
      if (mx / qs.length > 0.6) skew.push(name + ' ' + JSON.stringify(m));
    }
    spreadWarn('RIDL', (window.DATA_RIDL || []).reduce(function (a, p) { return a.concat(p.qs); }, []));
    spreadWarn('AP', (window.DATA_AP || []).reduce(function (a, p) { return a.concat(p.qs); }, []));
    if (window.DATA_LIS) {
      spreadWarn('respond', L.respond || []);
      ['conv', 'announce', 'talk'].forEach(function (k) {
        spreadWarn(k, (L[k] || []).reduce(function (a, p) { return a.concat(p.qs); }, []));
      });
    }
    if (skew.length) console.info('[bank] 정답 인덱스 편중(렌더 셔플로 완화됨): ' + skew.join(' · '));

    if (bad.length) console.warn('[bank] 검사 실패 ' + bad.length + '건\n' + bad.slice(0, 30).join('\n'));
    return bad;
  }

  window.Store = {
    S: S, save: save, today: today, dayDiff: dayDiff, planWeek: planWeek,
    touchStreak: touchStreak, touchVocab: touchVocab, untouchVocab: untouchVocab, recordAnswer: recordAnswer, markSeen: markSeen,
    addError: addError, addSession: addSession, srsUpdate: srsUpdate, srsDue: srsDue,
    pick: pick, sectionProgress: sectionProgress,
    exportJSON: exportJSON, importJSON: importJSON, reset: reset,
    validateBanks: validateBanks, pull: pull
  };
})();
