// 고정 시험 문항(holdout). 고치는 동안에는 결과를 보지 않고, 마지막에 기준 코드와 고친 코드에 한 번씩만 쓴다.
// 기관 이름, 수치, 사례는 모두 지어낸 것이다.
import { png, slide } from "./lib/case-helpers.mjs";

export const split = "holdout";

export const decks = [
  {
    id: "H1", name: "마을버스 노선 개편 주민 설명회", theme: "nature-green", font: "Pretendard",
    slides: [
      slide(1, "title", "마을버스 9개 노선을 7개로 합치고 배차 간격을 25분에서 15분으로 줄이는 개편안", { subtitle: "누리구 교통과 주민 설명회 · 2027년 9월 3일 저녁 7시, 구민회관 소강당", imageData: png(900, 1200, [90, 120, 80]) }),
      slide(2, "content", "승객의 61%는 세 노선에 몰리고, 나머지 여섯 노선은 한 번 운행에 평균 7명도 태우지 못한다", {
        subtitle: "2027년 6월 한 달 동안 교통카드 기록 184,220건을 분석했다",
        bullets: ["1번, 4번, 7번 노선이 하루 3,780명을 태워 전체 승객의 61%를 차지한다", "2번과 3번 노선은 정류장 14곳 가운데 11곳이 겹친다", "오전 7시부터 9시까지는 배차 간격이 길어 두 대 가운데 한 대꼴로 만차가 된다", "저녁 9시 이후에는 다섯 노선의 승객이 한 번 운행에 3명보다 적다", "어르신 승객이 많은 6번 노선은 병원 앞 정류장을 지나지 않는다"],
      }),
      slide(3, "comparison", "겹치는 노선을 합치면 버스를 더 사지 않고도 배차 간격을 줄일 수 있다", {
        subtitle: "지금 노선 vs 개편 노선",
        bullets: ["9개 노선에 버스 27대를 나누어 배차 간격이 평균 25분이다", "2번과 3번이 같은 길을 달려 정류장 11곳에 버스가 겹쳐 선다", "6번 노선은 한빛병원에서 480m 떨어진 곳에 선다", "환승 안내가 정류장마다 달라 처음 타는 사람이 헷갈린다", "7개 노선에 버스 27대를 그대로 배치해 배차 간격을 평균 15분으로 줄인다", "2번과 3번을 하나로 합치고 남는 버스 4대를 출근 시간에 투입한다", "6번 노선이 한빛병원 정문 앞을 지나도록 길을 바꾼다", "모든 정류장에 같은 모양의 환승 안내판을 단다"],
      }),
      slide(4, "chart", "개편하면 네 구간의 이동 시간이 줄고 한 구간은 2분 늘어난다", { subtitle: "구간별 예상 이동 시간 변화(분, 음수는 줄어든 시간)", chart: { chartType: "bar", labels: ["역~시장", "시장~병원", "학교~역", "주택단지~구청", "공원~시장"], values: [-6, -9, -4, -3, 2] } }),
      slide(5, "kpi", "개편 뒤에는 다섯 가지 값을 달마다 공개한다", {
        subtitle: "공개 자료는 매달 10일 구청 누리집에 올린다",
        kpiCards: [
          { value: "25분 → 15분", label: "평균 배차 간격", description: "출근 시간대는 12분을 목표로 하고, 운행 기록 장치의 값으로 계산한다" },
          { value: "6,200명", label: "하루 평균 승객", description: "개편 전 6,197명보다 줄지 않는지 본다" },
          { value: "480m → 0m", label: "병원 정류장까지 걷는 거리", description: "6번 노선이 정문 앞에 서게 된다" },
          { value: "주당 20건 이하", label: "노선 관련 민원", description: "개편 첫 달에는 주당 60건까지 늘 것으로 본다" },
          { value: "연 1억 8,400만 원", label: "아끼는 연료비", description: "겹치는 구간의 운행 거리 42km를 줄여 얻는 값이다" },
        ],
      }),
      slide(6, "image_content", "새 환승 안내판은 노선 색과 번호를 크게 적어 멀리서도 읽힌다", {
        subtitle: "시안은 정류장 세 곳에 먼저 세운다", imageData: png(700, 1000, [30, 90, 160]),
        bullets: ["글자 높이를 8cm로 키워 20m 밖에서도 노선 번호가 보인다", "환승할 수 있는 노선을 같은 색 띠로 묶는다", "점자와 음성 안내 단추를 바닥에서 1.2m 높이에 둔다"],
      }),
      slide(7, "summary", "9월 20일까지 의견을 받고 11월 1일부터 새 노선을 운행한다", {
        subtitle: "의견은 동 주민센터와 누리집에서 받는다",
        bullets: ["9월 20일까지 동 주민센터 12곳과 누리집에서 의견을 받는다", "10월 5일에 바뀐 노선도를 모든 정류장에 붙인다", "10월 셋째 주에 기사 54명이 새 노선을 미리 달려 본다", "11월 1일 첫차부터 새 노선으로 운행한다", "12월 10일에 첫 달 결과를 공개하고 불편한 구간을 고친다"],
      }),
    ],
  },
  {
    id: "H2", name: "신입 직원 정보보안 교육", theme: "creative-coral", font: "Noto Sans KR",
    slides: [
      slide(1, "title", "신입 직원 정보보안 교육", { subtitle: "입사 첫 주에 꼭 익힐 여섯 가지" }),
      slide(2, "section", "지난 1년 동안 일어난 보안 사고 14건 가운데 11건은 메일 한 통에서 시작됐다", { subtitle: "사고 기록은 정보보호팀이 2026년 7월부터 2027년 6월까지 모았다" }),
      slide(3, "content", "수상한 메일은 열기 전에 네 가지를 본다", {
        subtitle: "", bullets: ["보낸 사람: 이름이 아니라 주소 전체를 확인한다. 숫자 1과 영문 l을 바꿔 쓴 주소가 많다", "재촉하는 말: \"오늘 안에\", \"즉시\" 같은 말이 있으면 전화로 다시 묻는다", "첨부 파일: 압축 파일과 매크로가 든 문서는 열지 않고 정보보호팀(내선 4119)에 보낸다", "링크: 누르기 전에 마우스를 올려 실제 주소를 본다"],
      }),
      slide(4, "chart", "사고 원인의 79%가 메일이었다", { subtitle: "보안 사고 14건의 시작점", chart: { chartType: "pie", labels: ["메일 첨부 파일", "메일 링크", "분실한 저장 장치", "공용 와이파이"], values: [7, 4, 2, 1] } }),
      slide(5, "content", "비밀번호는 길게 만들고 두 단계 인증을 켠다", {
        subtitle: "계정 하나가 뚫리면 결재 시스템까지 이어진다",
        bullets: ["12자 이상으로 만든다", "사이트마다 다르게 쓴다", "비밀번호 관리 프로그램을 쓴다", "두 단계 인증을 켠다", "종이에 적어 두지 않는다", "퇴근할 때 화면을 잠근다", "공용 컴퓨터에 저장하지 않는다"],
      }),
      slide(6, "chart", "모의 훈련에서 신고한 직원이 열 달 만에 네 배로 늘었다", { subtitle: "달마다 모의 메일 1,200통을 보내 신고 비율(%)을 쟀다", chart: { chartType: "line", labels: ["2026년 9월", "10월", "11월", "12월", "2027년 1월", "2월", "3월", "4월", "5월", "6월"], values: [11.5, 13.2, 16.8, 19.1, 22.4, 27.9, 31.3, 36.6, 41.2, 46.0] } }),
      slide(7, "comparison", "사고가 나면 숨기지 말고 10분 안에 알린다", {
        subtitle: "", bullets: ["혼자 해결하려고 컴퓨터를 껐다 켠다", "의심되는 파일을 지운다", "다음 날 팀장에게 말한다", "랜선을 뽑고 와이파이를 끈다", "화면을 그대로 두고 사진을 찍는다", "내선 4119로 바로 전화한다"],
      }),
      slide(8, "summary", "오늘 할 일 세 가지", { subtitle: "교육이 끝나기 전에 자리에서 바로 한다", bullets: ["두 단계 인증을 켠다", "정보보호팀 내선 4119를 저장한다", "모의 메일 신고 단추를 한 번 눌러 본다"] }),
    ],
  },
];

export const generation = [
  {
    id: "HG1", title: "급식 만족도 조사 결과", slideCount: 5,
    content: "학생 846명에게 급식 만족도를 물었다. 만족한다는 답은 71%로 지난 학기 58%보다 13%포인트 올랐다. 4가지 메뉴를 고를 수 있게 한 뒤 남기는 음식이 하루 92kg에서 61kg으로 줄었다. 2학기에는 채식 메뉴를 주 1회에서 주 3회로 늘린다. 한 끼 단가는 5,340원이다.",
    slides: [
      { type: "title", title: "급식에 만족한 학생이 71%로 늘었다", subtitle: "1학기 만족도 조사", bullets: [] },
      { type: "content", title: "메뉴를 고르게 하자 남기는 음식이 줄었다", subtitle: "선택 메뉴를 넣기 전과 후를 비교했다", bullets: ["4가지 메뉴 가운데 고를 수 있다", "92kg이던 남긴 음식이 61kg으로 줄었다", "846명이 조사에 답했다", "13%포인트 오른 만족도"] },
      { type: "comparison", title: "2학기에는 채식 메뉴를 늘린다", subtitle: "1학기 vs 2학기", bullets: ["1회 채식 메뉴를 매주 낸다", "고기 없는 날을 싫어하는 학생이 있었다", "3회로 채식 메뉴를 늘린다", "고를 수 있게 해 불만을 줄인다"] },
      { type: "kpi", title: "단가는 그대로 두고 만족도를 높인다", subtitle: "2학기 목표", bullets: [], kpiCards: [{ value: 5340, label: "한 끼 단가(원)", description: "" }, { value: "75%", label: "2학기 만족도 목표", description: "" }, { value: "61kg", label: "하루 남긴 음식", description: "" }] },
      { type: "summary", title: "채식 메뉴와 선택 메뉴를 함께 넓힌다", subtitle: "다음 조사는 12월에 한다", bullets: ["4가지 선택 메뉴를 유지한다", "3회로 채식 메뉴를 늘린다", "학생 의견을 다시 묻는다"] },
    ],
    derived: ["71%", "846명", "61kg", "13%포인트"], invented: ["75%"],
  },
  {
    id: "HG2", title: "창고 재고 정리", slideCount: 6,
    content: "창고 재고 8,412개를 조사하니 1,906개가 1년 넘게 나가지 않았다. 보관 비용은 한 달에 640만 원이다. A동 3,120개, B동 2,875개, C동 2,417개다. 오래된 재고를 먼저 팔고 6개월마다 다시 조사한다.",
    slides: [
      { type: "title", title: "움직이지 않는 재고 1,906개를 정리한다", subtitle: "창고 재고 조사 결과", bullets: [] },
      { type: "chart", title: "재고는 A동에 가장 많다", subtitle: "동마다 보관한 개수를 비교했다", bullets: [], chartType: "bar", chartLabels: ["A동", "B동", "C동"], chartValues: ["3,120", null, "2,417"] },
      { type: "content", title: "보관 비용이 한 달에 640만 원 든다", subtitle: "오래된 재고가 자리를 차지하고 있다", bullets: "1,906개가 1년 넘게 나가지 않았다\n640만 원이 달마다 보관 비용으로 나간다\n3,120개를 둔 A동부터 정리한다" },
      { type: "content", title: "재고를 네 단계로 정리한다", subtitle: "단계마다 맡을 사람을 정한다", bullets: ["1단계: 오래된 재고를 표시한다", "2단계: 값을 낮춰 판다", "3단계: 남은 것은 기부한다", "4단계: 빈자리에 잘 나가는 물건을 둔다", "6개월마다 다시 조사한다", "담당자를 동마다 한 명씩 둔다", "결과를 사내 게시판에 올린다"] },
      { type: "section", title: "정리하면 보관 비용이 22% 줄어든다", subtitle: "빈자리를 새 상품에 쓴다", bullets: [] },
      { type: "summary", title: "이번 달 안에 A동을 끝낸다", subtitle: "B동과 C동은 다음 달에 한다", bullets: ["1,906개에 표시를 붙인다", "할인 행사를 연다", "6개월 뒤 다시 조사한다"] },
    ],
    derived: ["1,906개", "640만 원", "8,412", "6개월"], invented: ["22%"],
  },
];

const okSlides = [
  { slideNumber: 1, type: "title", title: "출장비 정산을 하루 안에 끝낸다", subtitle: "재무팀 안내", bullets: [], notes: "근거: 정산 기록", sourceRefs: [], imagePrompt: "", chartType: "none", chartLabels: [], chartValues: [], kpiCards: [] },
  { slideNumber: 2, type: "content", title: "영수증을 늦게 내서 정산이 밀린다", subtitle: "지난 석 달 동안 들어온 신청을 살펴보았다", bullets: ["신청 268건 가운데 97건이 늦었다", "영수증이 빠진 신청이 절반을 넘었다", "출장 다음 주에 몰아서 낸다"], notes: "근거: 정산 기록", sourceRefs: ["정산 기록"], imagePrompt: "", chartType: "none", chartLabels: [], chartValues: [], kpiCards: [] },
  { slideNumber: 3, type: "content", title: "휴대전화로 찍어 그 자리에서 낸다", subtitle: "사진을 올리면 금액이 자동으로 채워진다", bullets: ["영수증을 찍어 올린다", "금액과 날짜를 확인한다", "신청 단추를 누른다"], notes: "근거: 개선안", sourceRefs: ["개선안"], imagePrompt: "", chartType: "none", chartLabels: [], chartValues: [], kpiCards: [] },
  { slideNumber: 4, type: "summary", title: "다음 주 월요일부터 바뀐다", subtitle: "한 달 동안 예전 방식도 함께 받는다", bullets: ["앱을 새로 받는다", "안내 영상을 본다", "궁금한 점은 재무팀에 묻는다"], notes: "근거: 시행 계획", sourceRefs: ["시행 계획"], imagePrompt: "", chartType: "none", chartLabels: [], chartValues: [], kpiCards: [] },
];
const okJson = JSON.stringify({ designSystem: "", slides: okSlides });
export const broken = [
  { id: "HB1", name: "앞뒤에 설명이 붙고 뒤쪽 설명에도 중괄호가 있음", raw: `결과입니다.\n${okJson}\n위 {slides}를 그대로 쓰시면 됩니다.`, expect: "recover", keep: okSlides.map((s) => s.title) },
  { id: "HB2", name: "목록 가운데 쉼표가 남고 탭 문자가 섞임", raw: okJson.replace('"출장 다음 주에 몰아서 낸다"]', '"출장 다음 주에\t몰아서 낸다",]'), expect: "recover", keep: okSlides.map((s) => s.title) },
  { id: "HB3", name: "마지막 장의 제목을 쓰다가 끊김", partial: true, raw: okJson.slice(0, okJson.indexOf("월요일부터 바뀐다")), expect: "recover", keep: okSlides.slice(0, 3).map((s) => s.title) },
  { id: "HB4", name: "slides 없이 목록만 옴", raw: JSON.stringify(okSlides), expect: "recover", keep: okSlides.map((s) => s.title) },
  { id: "HB5", name: "KPI 장에 카드가 없고 글만 있음", raw: JSON.stringify({ designSystem: "", slides: okSlides.map((s, i) => (i === 1 ? { ...s, type: "kpi", kpiCards: [] } : s)) }), expect: "recover", keep: ["신청 268건 가운데 97건이 늦었다"] },
  { id: "HB6", name: "모든 장이 빈 객체", raw: '{"designSystem":"","slides":[{},{},{},{}]}', expect: "message" },
  { id: "HB7", name: "아웃라인이 null", endpoint: "outline", raw: '{"outline":null}', expect: "message" },
];
