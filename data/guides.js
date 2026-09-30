/* guides.js — 전략 가이드 + 8주 플랜 템플릿 + 시험 구조 메타 */

window.EXAM = {
  date: '2026-01-21',
  order: ['reading', 'listening', 'writing', 'speaking'],
  sections: {
    reading: {
      key: 'reading', ko: '리딩', en: 'Reading', cls: 'r', icon: 'R',
      time: '약 27~30분', items: '약 50문항', adaptive: true,
      note: 'MST 2모듈 — 라우터 약 18분 + 상/하위 분기 약 9분',
      types: [
        { key: 'ctw', ko: '단어 완성', en: 'Complete the Words', desc: '약 70단어 학술 문단에서 철자가 빠진 10개 단어를 문맥에 맞게 완성' },
        { key: 'ridl', ko: '일상 속 읽기', en: 'Read in Daily Life', desc: '이메일·공지·SNS·메뉴 등 15~150단어 실용문 + 객관식' },
        { key: 'ap', ko: '학술 지문 읽기', en: 'Read an Academic Passage', desc: '약 200단어 압축 학술 지문 + 객관식 5문항' }
      ]
    },
    listening: {
      key: 'listening', ko: '리스닝', en: 'Listening', cls: 'l', icon: 'L',
      time: '약 25~29분', items: '약 47문항', adaptive: true,
      note: 'MST 2모듈 — 라우터 약 18분 + 하위 7분 / 상위 11분',
      types: [
        { key: 'respond', ko: '듣고 응답 고르기', en: 'Listen and Choose a Response', desc: '한 문장을 듣고 가장 자연스러운 응답 선택. 텍스트 미제공·준비시간 0초' },
        { key: 'conv', ko: '짧은 대화', en: 'Listen to a Conversation', desc: '캠퍼스·일상 대화 + 객관식 2문항' },
        { key: 'announce', ko: '공지 듣기', en: 'Listen to an Announcement', desc: '40~85단어 학내 방송·수업 공지 + 객관식' },
        { key: 'talk', ko: '학문적 강의', en: 'Listen to an Academic Talk', desc: '100~250단어 압축 강의 + 객관식 4문항' }
      ]
    },
    writing: {
      key: 'writing', ko: '라이팅', en: 'Writing', cls: 'w', icon: 'W',
      time: '23분', items: '12문항', adaptive: false,
      note: '선형 출제 — 적응형 아님',
      types: [
        { key: 'bas', ko: '문장 조립', en: 'Build a Sentence', desc: '흩어진 단어 덩어리를 어순에 맞게 재배열 (10문항, 기계 채점)' },
        { key: 'email', ko: '이메일 작성', en: 'Write an Email', desc: '7분 · 1문항 · 3가지 요구사항 충족 + 수신자별 어조(Register)' },
        { key: 'discussion', ko: '학술 토론', en: 'Write for an Academic Discussion', desc: '10분 · 1문항 · 교수 + 학생 2인 게시물에 대한 응답' }
      ]
    },
    speaking: {
      key: 'speaking', ko: '스피킹', en: 'Speaking', cls: 's', icon: 'S',
      time: '8분', items: '11문항', adaptive: false,
      types: [
        { key: 'repeat', ko: '듣고 따라 말하기', en: 'Listen and Repeat', desc: '8~12초 문장을 듣고 그대로 재현 (7문항, 기계 채점)' },
        { key: 'interview', ko: '가상 면접', en: 'Take an Interview', desc: '준비시간 0초 · 약 45초 답변 (4문항)' }
      ]
    }
  }
};

window.GUIDES = {
  reading: [
    {
      h: 'MST 구조 — Stage 1이 천장을 정한다',
      html: '<p>리딩은 <b>라우터 모듈(Module 1)</b>과 <b>분기 모듈(Module 2)</b>로 구성된다. Module 1의 정답률이 Module 2의 난이도 파라미터를 결정하고, 하위 모듈로 배정되면 <b>Module 2를 다 맞혀도 상위 밴드 진입이 차단</b>된다.</p>' +
        '<p>실전 함의: 균등 시간 배분이 아니라 <b>Module 1에 인지 에너지를 앞당겨 투입</b>한다. 더미 문항(비채점)이 사라져 모든 문항이 점수에 직결되므로 "버리는 문항" 전략도 무효다.</p>'
    },
    {
      h: 'CTW — 8대 철자 패턴',
      html: '<p>Complete the Words는 스펠링 테스트가 아니라 <b>형태론(morphology) 복원 능력</b> 측정이다. 문맥으로 단어를 특정한 뒤, 아래 규칙으로 철자를 확정한다.</p>' +
        '<ol>' +
        '<li><b>-tion / -sion</b> — 어근 종결 자음이 t·d면 주로 <code>-tion</code>(convert→conversion은 예외적 t+sion), l·r·s 뒤에는 <code>-sion</code>. (act→action, tense→tension)</li>' +
        '<li><b>-ence / -ance</b> — 동사형 모음 구조에 따라 결정. <code>-ent</code> 형용사가 있으면 <code>-ence</code>(different→difference), <code>-ant</code>면 <code>-ance</code>(significant→significance).</li>' +
        '<li><b>-able / -ible</b> — 완전한 자립 어근 뒤에는 <code>-able</code>(comfort→comfortable), 의존 어근에는 <code>-ible</code>(vis-→visible).</li>' +
        '<li><b>Silent-e</b> — 모음 접미사 결합 시 e 탈락(write→writing), 자음 접미사에는 유지(hope→hopeful). 단 <code>-ce/-ge</code>는 유지(notice→noticeable).</li>' +
        '<li><b>자음 Doubling</b> — 강세 있는 단모음+단자음 어미 + 모음 접미사 = 자음 중복(refer→referring, occur→occurred). 강세가 앞이면 중복 없음(offer→offering).</li>' +
        '<li><b>y → i</b> — 자음+y 뒤 접미사 결합 시 i로 전환(deny→denial, happy→happily). 모음+y는 유지(play→played).</li>' +
        '<li><b>복합어 결합</b> — 두 형태소가 결합해도 각 철자 원형 유지(room+mate→roommate, 자음 3중 표기 허용).</li>' +
        '<li><b>i before e</b> — c 뒤에는 ei(receive, perceive), 그 외는 ie(believe, achieve). /eɪ/ 발음이면 ei(neighbor, weigh).</li>' +
        '</ol>'
    },
    {
      h: 'RIDL — 선행 스캐닝 3단계 + 의도 추론',
      html: '<p><b>1) 시각 단서 스캔</b> — 정독 전 헤더·굵은 글씨·표·이미지를 훑어 텍스트의 목적을 먼저 규정한다.<br>' +
        '<b>2) 질문 키워드 역추적</b> — 질문이 요구하는 구체 정보(날짜·조건·금액)를 먼저 머리에 넣는다.<br>' +
        '<b>3) 타겟 스캐닝</b> — 수식어를 무시하고 키워드 인접 단락만 포착한다.</p>' +
        '<p><b>조동사 전환이 핵심 함정</b>: <code>can</code>(허가) → <code>must</code>(의무), <code>may</code> → <code>should</code>로의 이동은 요구 강도의 변화를 뜻한다. 부사 단서도 데이터화하라 — <code>strictly</code>(예외 없음) / <code>preferably</code>(선호일 뿐 필수 아님) / <code>ideally</code>(권장).</p>'
    },
    {
      h: 'AP — 4대 구조 패턴과 시그널 워드',
      html: '<p>약 200단어로 압축된 학술 지문은 수식어가 제거되어 <b>문장 간 논리 관계</b>가 곧 정답 근거다.</p>' +
        '<table class="tbl"><tr><th>패턴</th><th>시그널 워드</th></tr>' +
        '<tr><td>Cause-Effect</td><td>because, consequently, as a result, leading to</td></tr>' +
        '<tr><td>Contrast</td><td>however, whereas, conversely, on the contrary</td></tr>' +
        '<tr><td>Exemplification</td><td>for instance, notably, to illustrate, specifically</td></tr>' +
        '<tr><td>Classification</td><td>categorized as, subdivided into, distinguished by</td></tr></table>'
    },
    {
      h: '오답 소거 3대 함정',
      html: '<ul>' +
        '<li><b>부분적 사실(Partial Truth)</b> — 지문에 있는 정보지만 질문이 묻는 논점이 아니다. 가장 많이 걸리는 함정.</li>' +
        '<li><b>무관한 비교(Irrelevant Comparison)</b> — 지문의 개념 두 개를 가져와 지문에 없는 비교 관계를 창조한다. "A가 B보다 더~" 형태를 만나면 지문에 그 비교가 실제로 있었는지 확인.</li>' +
        '<li><b>과도한 일반화(Overgeneralization)</b> — 특정 사례를 보편 현상으로 확대. <code>all</code>, <code>always</code>, <code>never</code>, <code>only</code> 같은 절대 표현이 신호.</li>' +
        '</ul>'
    }
  ],

  listening: [
    {
      h: '전환 비용(Switching Cost)을 줄여라',
      html: '<p>과거 리스닝이 긴 지문을 견디는 <b>지속적 인내력</b>을 요구했다면, 개정 시험은 짧고 압축된 여러 지문을 빠르게 처리하는 <b>인지적 유연성</b>을 시험한다. 맥락이 빠르게 바뀔 때 발생하는 전환 비용을 최소화하고 매 문항 정밀도를 유지하는 것이 핵심.</p>' +
        '<p>더미 문항 배제 + 문항 수 증가(약 47문항) = 밀도 높은 집중력 요구. 리딩과 동일하게 <b>Module 1 정답률이 밴드 상한</b>을 정한다.</p>'
    },
    {
      h: '시그널 워드 기반 구조적 노트테이킹',
      html: '<p>나열식 기록이 아니라 <b>논리 층위를 시각화</b>한다. 연결어는 다음 정보의 성격을 예고하는 지표다.</p>' +
        '<ul>' +
        '<li><b>However / On the other hand</b> (역접) → 태도 변화 또는 대조 논거. 노트에 <code>A ↔ B</code>.</li>' +
        '<li><b>As a result / Consequently</b> (인과) → 논리적 귀결. <code>원인 → 결론</code> 화살표.</li>' +
        '<li><b>For instance / To illustrate</b> (예시) → 상위 개념의 하위 사례. 들여쓰기로 위계 형성.</li>' +
        '<li><b>First / Second / Finally</b> (열거) → 항목 수를 먼저 적고 칸을 비워둔다.</li>' +
        '</ul>' +
        '<p>권장 레이아웃:</p>' +
        '<pre style="font-size:13px;line-height:1.5;overflow-x:auto">[주제 — 화자 핵심 입장]\n ├─ [논거 1] ──(However)── [대조군]\n │    └─ [세부 사례 / 미세 정보]\n └─ [논거 2] ──(As a result)── [결론]\n      └─ [화자 어조: + / − / ?]</pre>'
    },
    {
      h: '오답 덫 제거 3대 수칙',
      html: '<ol>' +
        '<li><b>구조적 매칭</b> — 선택지의 정보가 노트에서 어느 층위(주제 vs 세부 사례)에 있었는지 확인. 층위가 어긋나면 오답.</li>' +
        '<li><b>논조 검증</b> — 노트에 적어둔 화자의 감정 기호(+/−/?)와 선택지의 논조가 충돌하면 즉시 소거.</li>' +
        '<li><b>지엽적 함정 소거</b> — 세부 사례를 전체 주제인 것처럼 일반화한 선택지를 경계.</li>' +
        '</ol>'
    },
    {
      h: '유형별 대처',
      html: '<p><b>듣고 응답 고르기</b> — 텍스트도 준비 시간도 없다. 화자의 <b>사회적 의도</b>(요청인가 불평인가 제안인가)를 먼저 판정하고, 그 화행에 맞는 응답을 고른다. 프롬프트의 단어를 그대로 반복하는 선택지가 대표적 오답.</p>' +
        '<p><b>대화</b> — 갈등 구조와 해결책을 포착. 정보가 휘발되기 전에 "누가 무엇을 곤란해하는가 / 무엇을 하기로 했는가" 두 줄만 남긴다.</p>' +
        '<p><b>공지</b> — 목적(Purpose)과 요구 사항(Requirement) 두 가지만 노린다. 40~85단어라 두 번째 문장 안에 목적이 나온다.</p>' +
        '<p><b>학문적 강의</b> — 논거 밀도가 매우 높다. 핵심 주장과 지지 근거의 위계를 즉시 파악하고, 시그널 워드가 나오는 지점을 표시해 둔다.</p>'
    }
  ],

  writing: [
    {
      h: 'Build a Sentence — 통사 계층 복원 3단계',
      html: '<ol>' +
        '<li><b>주성분 복원(Core Axis)</b> — 어미(-ed, -ing, -s)의 형태 변화로 시제·수를 판정하고 <b>주어 + 정동사(finite verb)</b>를 먼저 놓는다. -s로 끝나는 덩어리가 복수 명사인지 3인칭 단수 동사인지 구별하는 것이 감점 방지의 핵심.</li>' +
        '<li><b>수식어구 배치(Modifier Placement)</b> — 분사구문·관계사절이 수식 대상의 앞인지 뒤인지 통사 계층을 설정한다.</li>' +
        '<li><b>최종 검토(Final Audit)</b> — 관사·어순·전치사를 확인한다. 화면에 주어진 상황에 대한 논리적 응답이 되는지도 본다.</li>' +
        '</ol>'
    },
    {
      h: '이메일 — 7분 타임어택과 Register 설계',
      html: '<p>1문항 7분. <b>주어진 세부 요구사항 3가지를 빠짐없이 언급</b>하는 것이 최우선 감점 방지 과제다. 그 다음이 수신자와의 관계에 따른 사회언어학적 적절성(Register).</p>' +
        '<table class="tbl"><tr><th>상황</th><th>Formal (교수·행정처)</th><th>Informal (동료)</th></tr>' +
        '<tr><td>요청</td><td>I would like to request…</td><td>Can you help me with…</td></tr>' +
        '<tr><td>보고</td><td>Please be advised that…</td><td>I just wanted to let you know…</td></tr>' +
        '<tr><td>사과</td><td>I sincerely apologize for…</td><td>I\'m sorry about…</td></tr>' +
        '<tr><td>마무리</td><td>I appreciate your consideration.</td><td>Thanks a lot!</td></tr></table>' +
        '<p>구조: 목적 한 문장 → 요구사항 1·2·3 각 1~2문장 → 마무리. 인사말과 서명을 잊지 말 것.</p>'
    },
    {
      h: '학술 토론 — e-rater 4단 레이아웃',
      html: '<p>1문항 10분. e-rater는 <b>어휘 다양성(Lexical Diversity)</b>과 <b>문장 간 결속력(Cohesion)</b>을 중점 분석한다. 템플릿 암기는 Redundancy(중복성)로 감점된다.</p>' +
        '<ul>' +
        '<li><b>Hook</b> — 입장 표명. <i>I firmly believe that… / From my perspective…</i></li>' +
        '<li><b>Reason</b> — 핵심 이유. <i>The primary reason is… / One compelling argument is…</i></li>' +
        '<li><b>Example</b> — 구체적 팩트. <i>For instance, / Specifically, / To illustrate,</i></li>' +
        '<li><b>Closing</b> — 수렴하며 "So what?"에 답한다. <i>In conclusion, / Therefore, / Consequently,</i></li>' +
        '</ul>' +
        '<p><b>주의</b>: 같은 단어 반복 금지. important → crucial, essential, pivotal, vital 로 변주하라. 다른 학생의 의견을 명시적으로 언급하면(agree with Maria but…) 결속력 점수가 오른다.</p>'
    },
    {
      h: '표현 뱅크 — 변주·전환어 (암기용)',
      html: '<p><b>어휘 변주</b> — e-rater는 같은 단어 반복을 Redundancy로 감점한다. 세트로 암기해 돌려쓴다.</p>' +
        '<table class="tbl"><tr><th>기본</th><th>변주</th></tr>' +
        '<tr><td>important</td><td>crucial · essential · pivotal · vital</td></tr>' +
        '<tr><td>think</td><td>believe · maintain · contend · hold the view</td></tr>' +
        '<tr><td>show</td><td>demonstrate · reveal · indicate · illustrate</td></tr>' +
        '<tr><td>good</td><td>beneficial · advantageous · favorable · constructive</td></tr>' +
        '<tr><td>bad</td><td>detrimental · adverse · harmful · counterproductive</td></tr>' +
        '<tr><td>many</td><td>numerous · a wide range of · a substantial number of</td></tr></table>' +
        '<p><b>기능별 전환어</b></p>' +
        '<table class="tbl"><tr><th>기능</th><th>표현</th></tr>' +
        '<tr><td>추가</td><td>Furthermore · Moreover · In addition</td></tr>' +
        '<tr><td>대조</td><td>However · Nevertheless · Whereas · On the contrary</td></tr>' +
        '<tr><td>인과</td><td>Consequently · As a result · Therefore · Thus</td></tr>' +
        '<tr><td>예시</td><td>For instance · To illustrate · Specifically · Notably</td></tr>' +
        '<tr><td>양보</td><td>Admittedly · Even though · While it is true that</td></tr>' +
        '<tr><td>결론</td><td>In conclusion · Ultimately · In essence</td></tr></table>' +
        '<p><b>이메일 뼈대</b> — <code>Dear ○○,</code> → 목적 한 문장 <code>I am writing to…</code> → 요구사항 1·2·3 각 1~2문장 → <code>I appreciate your consideration.</code> → <code>Best regards,</code>. 뼈대는 고정하되 요구사항 어휘는 문제 지문에서 끌어와 채울 것 — 통째 복제는 Redundancy 감점.</p>'
    },
    {
      h: '균형 성취가 수학적으로 유리한 이유',
      html: '<p>총점 = 4개 영역 평균 후 반올림. 한 영역의 부진이 전체를 끌어내리는 <b>천장 효과</b>가 발생한다.</p>' +
        '<table class="tbl"><tr><th>시나리오</th><th>R</th><th>L</th><th>S</th><th>W</th><th>평균</th><th>최종</th></tr>' +
        '<tr><td>불균형</td><td>6.0</td><td>5.5</td><td>5.5</td><td>4.0</td><td>5.25</td><td><b>5.5</b></td></tr>' +
        '<tr><td>균형(권장)</td><td>5.5</td><td>5.5</td><td>5.5</td><td>5.5</td><td>5.5</td><td><b>5.5</b></td></tr>' +
        '<tr><td>하향 위험</td><td>5.5</td><td>5.5</td><td>5.5</td><td>4.0</td><td>5.125</td><td><b>5.0</b></td></tr></table>' +
        '<p>리딩 6.0을 만들어도 라이팅 4.0이면 5.0으로 수렴한다. <b>전 영역 5.5 이상 유지</b>가 수학적으로 가장 안전하다.</p>'
    }
  ],

  speaking: [
    {
      h: 'SpeechRater가 실제로 측정하는 것',
      html: '<p>AI 채점기는 인상이 아니라 <b>음향 파형</b>을 데이터로 분석한다. 공략 지점은 네 가지다.</p>' +
        '<table class="tbl"><tr><th>요소</th><th>고득점 패턴</th><th>감점 패턴</th></tr>' +
        '<tr><td>강세 타이밍</td><td>Stress-timed 리듬 — 강세 구간의 명확한 확장</td><td>모든 음절을 같은 길이로 발음</td></tr>' +
        '<tr><td>기능어 처리</td><td>Schwa(/ə/)로 at·of·the 극단 약화</td><td>모든 단어를 또렷하게 발음해 리듬 파괴</td></tr>' +
        '<tr><td>연음</td><td>자음+모음이 하나의 매끄러운 파동</td><td>단어 사이 물리적 단절</td></tr>' +
        '<tr><td>유창성</td><td>의미 단위 내 결속이 강한 연속 파형</td><td>자기 수정·필러로 인한 반복 단절</td></tr></table>' +
        '<p><b>한국어 화자 취약 지점</b>: /θ, ð/의 마찰이 부족하면 AI가 /d, t/로 처리한다. /ɹ/은 혀가 입천장에 닿으면 /l/로 오인되어 인식 신뢰도가 급락하고, 이는 곧 유창성 감점으로 이어진다.</p>'
    },
    {
      h: '섀도잉 3단계',
      html: '<ol>' +
        '<li><b>청취</b> — 텍스트 없이 듣는다. 파동이 어디서 솟구치고 어디서 가라앉는지만 잡는다.</li>' +
        '<li><b>구간 반복(Chunking)</b> — 의미 단위별로 원어민 속도에 0.5초 이내 간격으로 붙어 따라 한다.</li>' +
        '<li><b>동시 발화</b> — 원어민 음성 위에 자기 목소리를 겹쳐 리듬과 음색 흐름을 일치시킨다.</li>' +
        '</ol>' +
        '<p><b>자가 진단</b>: ① 0.5초 이내 동기화되는가 ② 내용어(Content Words)에서 강세를 정확히 타격하는가 ③ 기능어에서 모음 약화가 일어나는가 ④ 12초 이상 장문에서도 호흡이 끊기지 않는가.</p>'
    },
    {
      h: 'IRT 프레임워크 — 준비 시간 0초 대응',
      html: '<p>가상 면접은 준비 시간이 없다. 즉각 반응에 실패하면 인지 과부하가 뒤따르는 40초 전체를 망친다. <b>첫 5초가 사실상 평가를 결정</b>한다.</p>' +
        '<table class="tbl"><tr><th>단계</th><th>시간</th><th>즉시 인출 표현</th></tr>' +
        '<tr><td>Idea</td><td>5초</td><td>That\'s a relevant point. In my view,… / Based on my background,…</td></tr>' +
        '<tr><td>Reason</td><td>15초</td><td>A primary factor is… / The rationale behind this is…</td></tr>' +
        '<tr><td>Detail</td><td>15초</td><td>To elaborate on this,… / A clear instance would be…</td></tr>' +
        '<tr><td>Tie-in</td><td>10초</td><td>Consequently,… / In essence, this confirms why…</td></tr></table>' +
        '<p>질문이 끝나고 <b>0.5초 안에 입을 연다</b>. 지연은 "발화 의지 부족"으로 인지되어 이후 파형 가치를 낮춘다. 마무리는 하강 억양(Falling Intonation)으로 자연스럽게 닫는다.</p>'
    },
    {
      h: '즉답 스타터 — 테마별 첫 문장 (암기용)',
      html: '<p>가상 면접은 준비 0초 — <b>테마별 첫 문장을 미리 장전</b>해 두면 5초 안에 발화가 시작된다. 스타터 뒤는 IRT 순서(Reason → Detail → Tie-in)로 잇는다.</p>' +
        '<table class="tbl"><tr><th>테마</th><th>즉시 인출 스타터</th></tr>' +
        '<tr><td>경험</td><td>Looking back on my experience, … / One moment that stands out is …</td></tr>' +
        '<tr><td>의견</td><td>I firmly believe that … / From my standpoint, …</td></tr>' +
        '<tr><td>선호</td><td>Given the choice, I would opt for … / I lean toward … because …</td></tr>' +
        '<tr><td>가정</td><td>If I were in that situation, I would … / Hypothetically speaking, …</td></tr>' +
        '<tr><td>묘사</td><td>The best way to describe it is … / What makes it distinctive is …</td></tr>' +
        '<tr><td>조언</td><td>My advice would be to … / The first step I would suggest is …</td></tr></table>' +
        '<p>같은 스타터만 반복하면 어색하다 — 테마당 두 개를 번갈아 쓸 것.</p>'
    },
    {
      h: '녹음 자가 점검 5항목',
      html: '<ol>' +
        '<li><b>휴지의 전략적 배치</b> — 문장 중간이 아니라 구(phrase) 끝에서만 숨을 쉬었는가?</li>' +
        '<li><b>필러 워드 소멸</b> — um, ah, like가 파형의 노이즈로 작용하지 않았는가?</li>' +
        '<li><b>리듬 동질성</b> — 원어민 기준 파형과 리듬이 일치하는가? 억양 폭(Pitch Range)이 지나치게 단조롭지 않은가?</li>' +
        '<li><b>인지적 지구력</b> — 마지막 11번째 문항까지 속도와 성량이 유지되는가? (스피킹은 시험 맨 끝에 배치된다)</li>' +
        '<li><b>통사 구조의 완전성</b> — 단순문 반복이 아니라 복문·정교한 구조를 보여주었는가?</li>' +
        '</ol>'
    }
  ]
};

/* 8주 정밀 로드맵 — 주당 체크리스트 */
window.PLAN_TEMPLATE = [
  { n: 1, phase: 'Phase 1 · 기초 진단', title: '베이스라인 구축', milestone: '취약 유형 식별 + 8대 철자 패턴 1회독',
    tasks: ['4개 영역 진단 모의 1세트 응시', 'AWL 학술 어휘 100단어 1회독', 'CTW 8대 철자 패턴 규칙 정독',
      '일일 15분 정밀 섀도잉 (5일 이상)', '리스닝 라우터 모듈 집중 훈련 3세션', 'Build a Sentence 기본 구문 분해 10문항',
      '오답노트 태그 체계 확인'] },
  { n: 2, phase: 'Phase 1 · 기초 진단', title: '기초 체력 완성', milestone: '형태학적 분석으로 철자 복원율 100%',
    tasks: ['AWL 어휘 {N}단어 누적 (라이트너 2박스 이상)', 'CTW 드릴 3세션 — 패턴별 오답 0 목표',
      '섀도잉 15분 × 5일 (th/r 교정 5분 루틴 포함)', 'RIDL 실용문 6지문 정독', '학술 지문 4대 구조 패턴 식별 연습',
      '라이팅 진단 — 이메일 1편 작성 후 모범답안 대조', '주말 리딩 섹션 모의 1회'] },
  { n: 3, phase: 'Phase 2 · 패턴 자동화', title: 'CTW 60% 집중', milestone: 'CTW 오답 원인이 어휘 부족으로만 남을 것',
    tasks: ['CTW 드릴 전 지문 1회씩 (오답 패턴 태그별 집계)', '8대 철자 패턴 중 오답 상위 3개 집중 재훈련',
      'IRT 45초 답변 훈련 매일 10회 이상', 'Build a Sentence 15문항 (수식어구 배치 중심)',
      '리스닝 시그널 워드 노트테이킹 5세션', 'RIDL 조동사 전환 함정 문항 전수 점검', '주말 리딩+리스닝 섹션 모의'] },
  { n: 4, phase: 'Phase 2 · 패턴 자동화', title: '출력 자동화', milestone: '준비 0초에서 첫 5초 발화 지연 없음',
    tasks: ['IRT 훈련 매일 15회 — 단계별 전환 표현 무의식 인출', 'Listen and Repeat 20문장 전수 녹음·재청취',
      'Build a Sentence 30문항 완주', '이메일 4편 작성 (formal 2 / informal 2)', '학술 토론 2편 작성 후 4단 레이아웃 자가 점검',
      '리스닝 4유형 전부 1회씩', '주말 풀 모의 1회 — 라우팅 결과 기록'] },
  { n: 5, phase: 'Phase 3 · 속도·정밀', title: '액티브 리딩', milestone: '실용 지문 문항당 45초 이내',
    tasks: ['타이머 켜고 RIDL 전 지문 — 문항당 45초 목표', '학술 지문 60~90초 스캔 후 정답 추출 훈련',
      'CTW 시간 압박 드릴 (지문당 3분)', '스피킹 주 3회 모의 — 녹음 후 필러/휴지 점검',
      '리스닝 라우터 모듈만 반복 (초반 집중력 훈련)', '오답노트 태그별 정답률 확인 후 하위 2개 재도전', '주말 풀 모의 1회'] },
  { n: 6, phase: 'Phase 3 · 속도·정밀', title: '상위 모듈 진입', milestone: '모의 라우팅에서 상위 모듈 연속 2회 진입',
    tasks: ['리딩 섹션 모의 3회 — 전부 상위 라우팅 목표', '리스닝 섹션 모의 3회 — Module 1 정답률 80%+',
      '이메일 7분 / 토론 10분 엄수하며 각 3편', 'IRT 답변에 복문 구조 의도적으로 삽입', 'AWL 라이트너 4박스 이상으로 이동',
      '취약 태그 집중 재도전 세션 2회', '주말 풀 모의 1회 — 밴드 추정 기록'] },
  { n: 7, phase: 'Phase 4 · 풀 시뮬레이션', title: '무휴식 통제', milestone: '85~90분 무휴식 완주 시 후반 정확도 하락 10%p 이내',
    tasks: ['풀 모의 매일 1세트 (실제 타이머)', '에러 로그 분석 — 철자 오류 / 집중력 저하 / 지식 부족 분류',
      '스피킹 마지막 문항까지 성량 유지 점검', '모의 직후 오답 즉시 복기 (24시간 넘기지 않기)',
      '이메일 요구사항 누락 0건 확인', '학술 토론 어휘 다양성 점검 (반복 단어 색출)', '주간 밴드 추이 확인'] },
  { n: 8, phase: 'Phase 4 · 풀 시뮬레이션', title: '최종 최적화', milestone: '전 영역 목표 밴드 이상 · 최저 영역 격차 0.5 이내',
    tasks: ['풀 모의 3회 (격일)', '8대 철자 패턴 최종 통합 복습', 'IRT 템플릿 + 전환 표현 최종 점검',
      '이메일 Register 표 암송 수준으로 복습', '오답노트 전체 스캔 — 미해결 태그 없는지 확인',
      '시험 전날: 신규 학습 금지, 가벼운 섀도잉만', '백업 내보내기 후 컨디션 관리'] }
];

window.PLAN_PROTOCOL = [
  { d: '월 ~ 목', t: '과목별 심층 드릴', m: '유형별 집중 공략 + 어휘 암기' },
  { d: '금', t: '재작성 및 AI 피드백 대조', m: '작성물을 AI에 넣어 SpeechRater/e-rater 평가 요소로 점검' },
  { d: '토 / 일', t: '실전 타이머 풀 모의', m: '85~90분 집중력과 페이싱 조율' },
  { d: '격주', t: '베이스라인 갱신', m: '취약 과목 우선순위 재조정' },
  { d: '매일', t: '단어 암기 (플래시카드 20장)', m: '라이트너 박스 복습 — 세션 20장 완주 시 자동 체크' }
];
