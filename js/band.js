/* band.js — 밴드 점수 산출 (단일 진실 원천) */
(function () {
  'use strict';

  var STEPS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6];

  function roundHalf(x) { return Math.round(x * 2) / 2; }
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

  /* 공식 반올림: 소수 <.25 내림 / .25~.74 → x.5 / ≥.75 올림
     ETS 공식 예시(Teacher FAQ PDF): 5.125 → 5.0, 5.25 → 5.5 */
  function overall(r, l, w, s) {
    var m = (r + l + w + s) / 4;
    var base = Math.floor(m), f = m - base;
    if (f < 0.25) return base;
    if (f >= 0.75) return base + 1;
    return base + 0.5;
  }

  function mean(r, l, w, s) { return (r + l + w + s) / 4; }

  function cefr(b) {
    if (b >= 6) return 'C2';
    if (b >= 5) return 'C1';
    if (b >= 4) return 'B2';
    if (b >= 3) return 'B1';
    if (b >= 2) return 'A2';
    return 'A1';
  }

  /* 구 iBT 총점 대조 — ETS 공식 전 구간 공개
     출처: ets.org/toefl/institutions/ibt/score-scale-update.html (Teacher FAQ PDF) */
  var LEGACY = [
    { band: 6.0, lo: 114, hi: 120 },
    { band: 5.5, lo: 107, hi: 113 },
    { band: 5.0, lo: 95, hi: 106 },
    { band: 4.5, lo: 86, hi: 94 },
    { band: 4.0, lo: 72, hi: 85 },
    { band: 3.5, lo: 58, hi: 71 },
    { band: 3.0, lo: 44, hi: 57 },
    { band: 2.5, lo: 34, hi: 43 },
    { band: 2.0, lo: 24, hi: 33 },
    { band: 1.5, lo: 12, hi: 23 },
    { band: 1.0, lo: 0, hi: 11 }
  ];
  function legacy(b) {
    for (var i = 0; i < LEGACY.length; i++) if (LEGACY[i].band === b) return LEGACY[i].lo + '~' + LEGACY[i].hi;
    return null;
  }

  var DESC = {
    6.0: '최상위 — 연구·학술 토론 완전 구사',
    5.5: '아이비리그 안정권 (Cornell 5.5+ 권장)',
    5.0: 'NYU·USC·Michigan 등 주요 명문대 입학선',
    4.5: '중견 학부·주립대 입학 하한선',
    4.0: '표준 주립대 학부 요구 성적',
    3.5: '학부 지원 최저선 미만 — 보완 필요',
    3.0: '기초 학술 영어 형성 단계'
  };
  function desc(b) { return DESC[b] || '기초 단계'; }

  /* 정답률 → 밴드 추정 (상한 = MST 라우팅 결과) */
  function fromAccuracy(acc, cap) {
    var b = roundHalf(1 + 5 * clamp(acc, 0, 1));
    return clamp(b, 1, cap == null ? 6 : cap);
  }

  /* 체크리스트 충족 비율 → 자기평가 밴드 — 작문(writing.js)·스피킹(speaking.js) 슬라이더 공용 공식 */
  function fromChecklist(n, total) { return roundHalf(2.5 + (n / total) * 3.5); }

  /* 자가진단 부트 체크 */
  function selfTest() {
    var fails = [];
    if (overall(6, 5.5, 5.5, 4) !== 5.5) fails.push('overall(6,5.5,5.5,4)!==5.5');
    if (overall(5.5, 5.5, 5.5, 4) !== 5.0) fails.push('overall(5.5,5.5,5.5,4)!==5.0');
    if (overall(5, 5, 5, 5) !== 5.0) fails.push('overall(5,5,5,5)!==5.0');
    if (overall(6, 6, 6, 5) !== 6.0) fails.push('overall(6,6,6,5)!==6.0');
    if (overall(5.5, 5, 5, 5) !== 5.0) fails.push('overall(5.5,5,5,5)!==5.0 (5.125→5.0)');
    if (overall(5.5, 5.5, 5, 5) !== 5.5) fails.push('overall(5.5,5.5,5,5)!==5.5 (5.25→5.5)');
    if (legacy(3.5) !== '58~71') fails.push('legacy(3.5)!==58~71');
    if (legacy(1.0) !== '0~11') fails.push('legacy(1.0)!==0~11');
    if (fails.length) console.error('[band] 자가검증 실패', fails);
    return fails;
  }

  window.Band = { STEPS: STEPS, roundHalf: roundHalf, overall: overall, mean: mean,
    cefr: cefr, legacy: legacy, desc: desc, fromAccuracy: fromAccuracy, fromChecklist: fromChecklist,
    selfTest: selfTest };
})();
