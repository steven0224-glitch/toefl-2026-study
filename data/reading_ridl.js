window.DATA_RIDL = [
  { id:"ridl-01", kind:"email", level:"router", title:"Dorm Maintenance Notice",
    text:"Dear Residents of Building C,\n\nThe heating system in rooms 210-220 will be serviced this Thursday between 9 a.m. and 1 p.m. Residents should be present if possible, but if you cannot attend, you must leave your door unlocked so the maintenance team can enter. Rooms left locked without prior notice will not be serviced until next month.\n\nThank you,\nHousing Office",
    qs:[
      { q:"Why was this email sent to residents?",
        opts:["To announce a permanent heating system upgrade","To inform residents of a scheduled repair and entry requirements","To apologize for a heating outage caused by residents","To ask residents to repair the heating themselves"],
        a:1, why:"본문은 예정된 수리 작업과 출입 조건을 안내하는 것이 목적이며, 영구 교체나 사과, 자가 수리 요청은 언급되지 않았다." },
      { q:"If a resident will not be home during the repair, what must they do?",
        opts:["Call the housing office to reschedule","Leave a note on the door","Leave the door unlocked","Turn off the heater before leaving"],
        a:2, why:"'must leave your door unlocked'는 강한 의무를 나타내는 표현으로, 부재 시 반드시 해야 하는 행동은 문을 잠그지 않는 것이다. 'should be present'는 권장일 뿐 의무가 아니다." }
    ] },

  { id:"ridl-02", kind:"notice", level:"router", title:"Library Extended Hours",
    text:"Central Library Notice\n\nDuring final exam week (May 12-18), the library will remain open 24 hours a day. Silence must be strictly maintained on the third and fourth floors, which are reserved for individual study. Group discussions are allowed only in the first-floor commons area. Food is permitted, but strong-smelling meals are discouraged.",
    qs:[
      { q:"What is the purpose of this notice?",
        opts:["To announce the library's permanent closure","To advertise a new study room reservation system","To inform students of extended hours and study rules during exam week","To recruit student volunteers for the library"],
        a:2, why:"공지는 시험 기간 동안의 연장 운영 시간과 층별 이용 규칙을 안내하고 있다." },
      { q:"A group of students wants to discuss a project loudly on the third floor. What does the notice suggest about this?",
        opts:["It is fine as long as they finish before midnight","It is not appropriate there because silence must be strictly maintained","It is allowed only during final exam week","It is allowed if they reserve the floor in advance"],
        a:1, why:"'strictly maintained'라는 표현은 예외를 두지 않는 엄격한 규칙임을 의미하므로, 3층에서는 큰 소리로 토론할 수 없고 1층 공용 공간을 이용해야 한다." }
    ] },

  { id:"ridl-03", kind:"sns", level:"lower", title:"Hiking Club Post",
    text:"Hey everyone! Our hiking club is going to Bukhan Mountain this Saturday. Meet at the main gate at 8 AM. Bring snacks and water - we probably won't be back until 5 PM. Comment below if you're coming so we know how many rides to arrange!",
    qs:[
      { q:"What does the club want readers who plan to join to do?",
        opts:["Pay a membership fee in advance","Comment below to confirm attendance","Bring a tent for overnight camping","Arrive by 5 p.m."],
        a:1, why:"글쓴이는 인원 파악과 차량 준비를 위해 참가자들이 댓글로 알려주기를 요청하고 있다." }
    ] },

  { id:"ridl-04", kind:"menu", level:"router", title:"Sunrise Cafe Specials",
    text:"Sunrise Cafe - Weekly Specials\n\nIced Americano - $3.00\nBagel with cream cheese - $2.50\nChicken Caesar wrap - $5.50 (add avocado for $1 more)\nSoup of the day - $4.00, served with bread\n\nSpecials are available from 7 a.m. to 11 a.m. only. After 11 a.m., regular menu prices apply.",
    qs:[
      { q:"What is true about the cafe's special prices?",
        opts:["They apply all day, every day","They apply only from 7 a.m. to 11 a.m.","They apply only on weekends","They apply only to drinks, not food"],
        a:1, why:"공지에 따르면 스페셜 가격은 오전 7시부터 11시까지만 적용된다." },
      { q:"If a customer buys a bagel and soup at 1 p.m., what price will they pay?",
        opts:["The special discounted price","A price 50% higher than the special","The regular menu price","No charge, since it's after hours"],
        a:2, why:"오전 11시 이후에는 일반 메뉴 가격이 적용되므로 스페셜 가격은 받을 수 없다." }
    ] },

  { id:"ridl-05", kind:"schedule", level:"upper", title:"Midterm Schedule Update",
    text:"Midterm Exam Schedule Update - Department of Economics\n\nThe ECON 201 midterm originally set for Tuesday has been moved to Wednesday, 2 p.m., Hall B, due to a room conflict. Students are encouraged to arrive 15 minutes early. Calculators are allowed, but phones must be turned off and placed in bags, not left on desks. Students who ideally want extra scratch paper should request it from the proctor before the exam begins, not during.",
    qs:[
      { q:"Why was this update sent to students?",
        opts:["To cancel the ECON 201 midterm","To inform students of a new exam date, room, and rules","To announce a new grading policy","To ask students to vote on a new exam time"],
        a:1, why:"본문은 변경된 시험 날짜, 장소, 준수 사항을 안내하는 것이 목적이다." },
      { q:"According to the update, what must students do with their phones during the exam?",
        opts:["Set them to silent mode on the desk","Turn them off and place them in their bags","Leave them with the proctor at the door","Keep them off but visible on the desk"],
        a:1, why:"'must be turned off and placed in bags'는 무음 설정이 아니라 완전히 끄고 가방에 보관해야 하는 강한 의무를 나타낸다." },
      { q:"When should a student request extra scratch paper if they ideally want some?",
        opts:["During the exam, by raising a hand","Before the exam begins","After the exam ends","By emailing the professor the night before"],
        a:1, why:"본문은 여분의 연습지가 필요하면 시험이 시작되기 전에 감독관에게 요청해야 한다고 명시한다." }
    ] },

  { id:"ridl-06", kind:"email", level:"lower", title:"Office Hours Change",
    text:"Hi class,\n\nJust a quick note that my office hours this week will move from Monday to Thursday, 3-4 p.m., because of a faculty meeting. Same room, 305 Baker Hall. If Thursday doesn't work for you, email me and we can find another time.\n\nProf. Alvarez",
    qs:[
      { q:"Why did the professor send this email?",
        opts:["To cancel office hours for the rest of the semester","To inform students that this week's office hours moved to a new day","To assign new homework","To change the location of office hours"],
        a:1, why:"이번 주 오피스아워가 월요일에서 목요일로 변경되었음을 알리는 것이 목적이며, 장소는 그대로이다." }
    ] },

  { id:"ridl-07", kind:"notice", level:"upper", title:"Fire Safety Drill",
    text:"Fire Safety Drill - Wednesday, 10 a.m.\n\nAll occupants of Redwood Hall must evacuate the building immediately when the alarm sounds. Do not use the elevators. Students with mobility needs may wait in the stairwell on each floor, where staff will assist them within five minutes. This is a mandatory drill; attendance will be recorded by floor wardens.",
    qs:[
      { q:"Why was this notice posted?",
        opts:["To cancel all classes on Wednesday","To inform occupants of a mandatory fire drill and evacuation procedure","To report a real fire in Redwood Hall","To recruit floor wardens"],
        a:1, why:"본문은 의무적으로 참여해야 하는 화재 대피 훈련과 그 절차를 안내하고 있다." },
      { q:"What is the difference between general occupants and students with mobility needs during the drill?",
        opts:["General occupants may stay in their rooms; others must evacuate","General occupants must evacuate immediately; students with mobility needs may wait in the stairwell for help","Both groups must use the elevators","Both groups may choose whether to participate"],
        a:1, why:"'must evacuate'는 전체 인원에게 예외 없이 적용되는 의무이고, 'may wait'는 이동이 어려운 학생에게만 허용된 선택 사항이므로 두 집단의 지침이 다르다." }
    ] },

  { id:"ridl-08", kind:"sns", level:"router", title:"Lost Umbrella Post",
    text:"Lost and Found - Union Building\n\nFound: a black umbrella left in Room 102 after the 3 p.m. lecture yesterday. If it's yours, message this page with a description of the handle before Friday. After Friday, unclaimed items go to the campus lost-and-found box near the front desk.",
    qs:[
      { q:"What is the purpose of this post?",
        opts:["To sell a black umbrella","To help reunite a found umbrella with its owner","To warn students about theft in Room 102","To advertise a new lost-and-found service"],
        a:1, why:"분실물을 찾아 주인에게 돌려주기 위한 목적으로 작성된 게시물이다." },
      { q:"What must someone claiming the umbrella do before Friday?",
        opts:["Pay a small fee","Visit Room 102 in person","Message the page with a description of the handle","Bring a receipt as proof of purchase"],
        a:2, why:"게시물은 금요일 전까지 손잡이 특징을 설명하며 메시지를 보내야 한다고 명시하고 있다." }
    ] },

  { id:"ridl-09", kind:"menu", level:"lower", title:"Grounds Coffee Promo",
    text:"NEW at Grounds Coffee! Try our maple donut, freshly baked every morning. Buy one coffee and get 50% off a donut - today only! Regular price $3.50, today's price $1.75.",
    qs:[
      { q:"What is today's discounted price for a donut with a coffee purchase?",
        opts:["$3.50","$1.75","Free","$0.50"],
        a:1, why:"공지에는 오늘만 커피 구매 시 도넛이 50% 할인되어 정가 $3.50가 아닌 $1.75에 제공된다고 나와 있다." }
    ] },

  { id:"ridl-10", kind:"schedule", level:"router", title:"Shuttle Schedule Change",
    text:"Campus Shuttle Schedule Change - Starting Monday\n\nThe East Loop shuttle will now run every 20 minutes instead of every 15. Riders should arrive at the stop a few minutes early to avoid missing a pickup. Riders must show a valid student ID when boarding; drivers will not admit passengers without one.",
    qs:[
      { q:"Why was this schedule change announced?",
        opts:["To cancel the East Loop shuttle permanently","To inform riders of a new interval and a boarding requirement","To raise the shuttle fare","To add a new shuttle route"],
        a:1, why:"본문은 변경된 운행 간격과 탑승 시 필요한 요건을 안내하고 있다." },
      { q:"What must riders do to board the shuttle?",
        opts:["Arrive exactly on time","Show a valid student ID","Pay in cash","Reserve a seat online"],
        a:1, why:"'must show a valid student ID'는 필수 조건이며, 'should arrive early'는 단순 권장 사항이므로 탑승을 위해 반드시 필요한 것은 학생증 제시이다." },
      { q:"What can be inferred about a rider who has no student ID?",
        opts:["They will be admitted if they pay extra","They will not be allowed to board","They can board after showing any photo ID","They must wait for the next driver's approval"],
        a:1, why:"운전기사는 학생증이 없는 승객을 태우지 않는다고 명시했으므로 학생증이 없으면 탑승이 거부된다." }
    ] },

  { id:"ridl-11", kind:"email", level:"router", title:"Roommate Match Result",
    text:"Dear Ms. Kim,\n\nThank you for submitting your roommate preference form. Based on your answers, we have matched you with a roommate who shares your preferred sleep schedule and study habits. You may request a change within the first two weeks of the semester if needed, but requests after that period will only be considered in exceptional cases.\n\nHousing Office",
    qs:[
      { q:"Why was this email sent to Ms. Kim?",
        opts:["To ask her to choose a new roommate","To inform her of her roommate match and the change policy","To inform her that no roommate was found","To request payment for housing fees"],
        a:1, why:"본문은 배정된 룸메이트 결과와 변경 요청 정책을 안내하고 있다." },
      { q:"Within what time frame can Ms. Kim request a roommate change without special justification?",
        opts:["The first two weeks of the semester","The entire first semester","Only before the semester starts","Any time, with no restriction"],
        a:0, why:"본문에 따르면 학기 시작 후 첫 2주 이내에는 별도 사유 없이 변경을 요청할 수 있고, 이후에는 예외적인 경우에만 고려된다." }
    ] },

  { id:"ridl-12", kind:"notice", level:"lower", title:"Parking Lot Closure",
    text:"Notice: Lot D Closed for Repaving\n\nParking Lot D will be closed this weekend (Saturday-Sunday) for repaving. Please use Lot E or the visitor garage instead. Normal parking resumes Monday morning.",
    qs:[
      { q:"What should drivers do this weekend because of the notice?",
        opts:["Avoid coming to campus entirely","Use Lot E or the visitor garage instead of Lot D","Pay for repaving costs","Park only after Monday morning"],
        a:1, why:"Lot D는 이번 주말 재포장 공사로 폐쇄되므로 Lot E나 방문자 주차장을 이용해야 한다." }
    ] }
];
