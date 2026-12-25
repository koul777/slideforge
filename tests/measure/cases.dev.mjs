// 고정 시험 문항(개발용). 기관 이름, 수치, 사례는 모두 지어낸 것이다.
// 고치기 전에 확정했고, 결과에 맞춰 정답을 바꾸지 않는다. holdout 문항은 cases.holdout.mjs에 따로 둔다.
import { png, slide } from "./lib/case-helpers.mjs";

export const split = "dev";

/** 1. 화면·PPTX·PDF 배치 문항. 편집을 마친 뒤 저장소에 들어 있는 슬라이드 모양 그대로다. */
export const decks = [
  {
    id: "D1", name: "보조금 집행 점검 설명회", theme: "clean-white", font: "Pretendard",
    slides: [
      slide(1, "title", "2027년 상반기 지방보조금 집행 점검 결과와 하반기 정산 지연 예방 대책", { subtitle: "한빛시청 예산과 · 보조사업 담당자 설명회 (2027년 7월 14일, 대강당)" }),
      slide(2, "section", "정산이 늦어진 사업 37건 가운데 29건은 증빙 서류가 빠져 있었다", { subtitle: "점검 대상 412건, 점검 기간 2027년 4월 1일부터 6월 30일까지" }),
      slide(3, "content", "정산 지연의 78%는 증빙 서류 누락에서 시작되며, 담당자가 바뀐 부서에서 두 배 더 자주 나타났다", {
        subtitle: "점검반이 지연 사업 37건의 처리 이력을 하나씩 확인한 결과",
        bullets: [
          "증빙 누락: 세금계산서 대신 거래명세서만 붙인 사업이 17건으로 가장 많았고, 카드 전표가 빠진 사업이 12건이었다",
          "담당자 교체: 상반기에 담당자가 바뀐 부서 14곳에서 지연이 21건 발생했다",
          "기한 착오: 정산 기한을 회계연도 말로 잘못 안 사업이 5건 있었다",
          "시스템 입력: 보조금 통합관리망 입력과 전자결재 문서의 금액이 서로 다른 사업이 3건이었다",
        ],
      }),
      slide(4, "comparison", "사전 점검표를 쓰면 정산 검토 기간이 평균 19일에서 8일로 줄어든다", {
        subtitle: "지금 방식 vs 하반기 방식",
        bullets: [
          "사업이 끝난 뒤 담당자가 증빙을 한꺼번에 모아 제출한다",
          "빠진 서류가 있으면 공문으로 보완을 요청하고 평균 11일을 기다린다",
          "검토자가 사업별로 다른 기준을 적용해 같은 지출도 판단이 갈린다",
          "분기마다 점검표 12개 항목을 채워 빠진 증빙을 미리 확인한다",
          "보완 요청은 통합관리망 알림으로 보내고 3일 안에 답을 받는다",
          "지출 유형 8가지의 인정 기준을 한 장으로 정해 검토자 모두 같은 표를 본다",
        ],
      }),
      slide(5, "kpi", "하반기에는 네 가지 지표로 정산 지연을 관리한다", {
        subtitle: "목표 값은 2027년 12월 31일 기준이며 매월 10일에 점검한다",
        kpiCards: [
          { value: "37건 → 10건", label: "정산 지연 사업 수", description: "상반기 지연 37건을 하반기 10건 이하로 줄인다" },
          { value: "19일 → 8일", label: "평균 정산 검토 기간", description: "접수일부터 확정 통보일까지 걸린 날수로 잰다" },
          { value: "95% 이상", label: "분기 점검표 제출률", description: "보조사업 412건 가운데 기한 안에 점검표를 낸 비율" },
          { value: "1,240백만 원", label: "환수 대상 금액 정리", description: "상반기에 확정된 환수 대상 금액을 9월까지 모두 고지한다" },
        ],
      }),
      slide(6, "chart", "정산 지연은 회계연도 말인 3월과 분기 말인 6월에 몰렸다", {
        subtitle: "2027년 1월부터 6월까지 월별 정산 지연 건수(단위: 건)",
        chart: { chartType: "bar", labels: ["1월", "2월", "3월", "4월", "5월", "6월"], values: [2, 3, 11, 4, 5, 12], unit: "건" },
      }),
      slide(7, "summary", "하반기에는 점검표 제출, 알림 보완, 공통 기준표 세 가지를 먼저 시행한다", {
        subtitle: "부서별로 이번 달 안에 정해야 할 일",
        bullets: [
          "7월 25일까지 부서별 정산 담당자와 대리 담당자를 한 명씩 지정해 예산과에 알린다",
          "8월 5일까지 상반기 지연 사업 37건의 빠진 증빙을 다시 제출한다",
          "분기 점검표 12개 항목을 9월분부터 통합관리망에 입력한다",
          "지출 유형 8가지 인정 기준표를 모든 보조사업자에게 공문으로 보낸다",
          "10월 첫째 주에 중간 점검 회의를 열어 지연 건수와 보완 기간을 함께 확인한다",
        ],
      }),
    ],
  },
  {
    id: "D2", name: "현장 안전관리 교육", theme: "corporate-navy", font: "Pretendard",
    slides: [
      slide(1, "title", "작업 전 10분 점검이 사고를 막는다", { subtitle: "가온공사 안전보건팀 · 현장 책임자 교육" }),
      slide(2, "content", "지난해 사고 26건 가운데 18건은 작업 시작 후 한 시간 안에 일어났다", {
        subtitle: "작업 준비가 덜 된 상태에서 서둘러 시작한 경우가 많았다",
        bullets: [
          "넘어짐 9건은 통로에 자재를 쌓아 둔 상태에서 일어났다",
          "끼임 6건은 방호 덮개를 열어 둔 채 기계를 켠 경우였다",
          "떨어짐 3건은 안전대를 걸 자리를 정하지 않고 작업을 시작했다",
        ],
      }),
      slide(3, "content", "점검은 여섯 가지 순서로 하고, 하나라도 어긋나면 작업을 시작하지 않는다", {
        subtitle: "현장 책임자가 소리 내어 읽고 작업자가 직접 확인한다",
        bullets: [
          "작업 구역: 통로 폭 1.2m를 확보하고 자재는 노란 선 안쪽으로 옮긴다",
          "보호구: 안전모, 안전대, 장갑을 두 사람이 서로 확인한다",
          "장비: 방호 덮개와 비상 정지 버튼을 눌러 보고 기록지에 서명한다",
          "전기: 임시 배선의 누전 차단기를 시험 단추로 확인한다",
          "날씨: 풍속이 초속 10m를 넘으면 높은 곳 작업을 멈춘다",
          "연락: 비상 연락망과 가장 가까운 구급 장비 위치를 다 함께 가리켜 본다",
        ],
      }),
      slide(4, "image_content", "안전대는 허리보다 높은 곳에 걸어야 떨어지는 거리가 짧아진다", {
        subtitle: "걸이 위치에 따른 추락 거리 비교 사진",
        bullets: [
          "발밑에 걸면 추락 거리가 4m를 넘어 바닥에 닿을 수 있다",
          "허리 높이에 걸면 약 2.6m, 머리 위에 걸면 약 1.4m까지 줄어든다",
          "걸이 자리가 없으면 이동식 비계를 쓰고 작업 순서를 바꾼다",
        ],
        imageData: png(1280, 720, [38, 70, 83]),
      }),
      slide(5, "comparison", "사고가 난 날과 아무 일 없던 날은 준비 시간에서 차이가 났다", {
        subtitle: "사고가 난 날 / 아무 일 없던 날",
        bullets: [
          "작업 전 회의를 3분 만에 끝냈다",
          "보호구 확인을 각자에게 맡겼다",
          "위험한 곳을 말로만 알렸다",
          "바뀐 작업 순서를 일부 작업자만 알고 있었다",
          "작업 전 회의에 10분을 썼다",
          "보호구를 두 사람씩 서로 확인했다",
          "위험한 곳에 표지를 세우고 직접 가 보았다",
          "바뀐 작업 순서를 칠판에 적고 모두 서명했다",
        ],
      }),
      slide(6, "chart", "점검을 시작한 뒤 넘어짐과 끼임이 절반 아래로 줄었다", {
        subtitle: "사고 유형별 비중(점검 도입 뒤 6개월)",
        chart: { chartType: "doughnut", labels: ["넘어짐", "끼임", "떨어짐", "부딪힘", "화상"], values: [4, 2, 1, 3, 1], unit: "건" },
      }),
      slide(7, "kpi", "현장마다 이 세 가지 숫자를 매주 월요일에 확인한다", {
        subtitle: "본사 안전보건팀이 주간 보고서로 모아 공유한다",
        kpiCards: [
          { value: "10분", label: "작업 전 점검 시간", description: "점검표 여섯 항목을 모두 읽고 서명하는 데 걸린 시간" },
          { value: "100%", label: "점검표 작성률", description: "작업을 시작한 날 가운데 점검표를 남긴 날의 비율" },
          { value: "0건", label: "덮개 해제 작업", description: "방호 덮개를 연 채로 기계를 켠 횟수" },
        ],
      }),
      slide(8, "summary", "내일 아침부터 10분 점검을 시작한다", {
        subtitle: "현장 책임자가 오늘 안에 준비할 것",
        bullets: ["점검표 30부를 인쇄해 현장 사무실에 둔다", "비상 연락망을 새 번호로 바꾼다", "첫 주는 안전보건팀이 함께 점검한다"],
      }),
    ],
  },
  {
    id: "D3", name: "채용 절차 개편안", theme: "gradient-blue", font: "Noto Sans KR",
    slides: [
      slide(1, "title", "면접 위원 교육과 질문지 표준화로 채용 결과에 대한 이의 제기를 줄인다", {
        subtitle: "가온재단 채용 절차 개편안 (인사위원회 보고용)", imageData: png(1600, 900, [90, 60, 140]),
      }),
      slide(2, "content", "이의 제기 23건은 대부분 면접 질문과 점수 설명에서 나왔다", {
        subtitle: "2026년 채용 6회차 이의 신청서 전체를 분류한 결과",
        bullets: [
          "질문이 직무와 관계없다고 본 지원자가 11명이었다",
          "같은 답에 위원마다 점수가 20점 이상 벌어진 사례가 7건 있었다",
          "점수 산정 이유를 묻는 요청에 답하기까지 평균 16일이 걸렸다",
          "면접 시간이 지원자에 따라 9분에서 27분까지 차이가 났다",
          "블라인드 원칙과 어긋나는 질문이 2건 기록되었다",
        ],
      }),
      slide(3, "comparison", "질문지와 채점 기준을 미리 정하면 위원 사이 점수 차이를 10점 안으로 줄일 수 있다", {
        subtitle: "위원 재량 면접 vs 구조화 면접",
        bullets: [
          "위원이 그 자리에서 질문을 정하고 꼬리 질문의 범위도 스스로 판단한다",
          "채점표에 총점만 적어 어떤 답이 점수에 반영되었는지 나중에 확인하기 어렵다",
          "직무별 핵심 질문 5개와 꼬리 질문 3개를 면접 3일 전에 확정한다",
          "항목마다 1점부터 5점까지 답변 예시를 붙인 채점표를 쓰고 근거를 한 줄씩 적는다",
        ],
      }),
      slide(4, "chart", "위원 사이 점수 차이는 직무에 따라 두 배 넘게 벌어졌다", {
        subtitle: "2026년 면접 위원 사이 최고점과 최저점 차이의 평균(단위: 점)",
        chart: { chartType: "bar", labels: ["행정 일반", "연구 지원", "전산 개발", "시설 관리", "홍보 출판", "회계 결산", "국제 교류"], values: [12.4, 15.1, 9.8, 21.7, 18.3, 8.6, 16.9], unit: "점" },
      }),
      slide(5, "content", "개편은 석 달 동안 세 단계로 진행한다", {
        subtitle: "단계마다 끝내는 기준을 정해 두고 다음 단계로 넘어간다",
        bullets: [
          "1단계(3월): 직무 7개의 질문지와 채점표 초안을 만들고 현업 부서가 검토한다",
          "2단계(4월): 면접 위원 42명이 모의 면접을 두 번 하고 점수 차이를 확인한다",
          "3단계(5월): 상반기 채용 2개 직무에 먼저 적용하고 지원자 설문을 받는다",
        ],
      }),
      slide(6, "kpi", "개편 효과는 여섯 개 숫자로 확인한다", {
        subtitle: "2026년 실적과 2027년 목표",
        kpiCards: [
          { value: "23건 → 8건", label: "이의 제기 건수", description: "채용 회차마다 접수된 이의 신청서 수" },
          { value: "10점 이내", label: "위원 사이 점수 차이", description: "같은 지원자에게 준 최고점과 최저점의 차이" },
          { value: "3일", label: "점수 설명 답변 기간", description: "요청을 받은 날부터 답을 보낸 날까지" },
          { value: "100%", label: "위원 교육 이수율", description: "모의 면접 2회를 모두 마친 위원 비율" },
          { value: "20분 ± 2분", label: "지원자 한 명당 면접 시간", description: "가장 긴 면접과 가장 짧은 면접의 차이를 줄인다" },
          { value: "4.2점 이상", label: "지원자 만족도(5점 만점)", description: "면접이 끝난 뒤 익명으로 받는 설문 결과" },
        ],
      }),
      slide(7, "image_content", "모의 면접에서는 같은 답변 영상을 함께 보고 점수를 맞춰 본다", {
        subtitle: "4월 교육에서 쓸 영상 자료 화면",
        bullets: ["영상 6편을 보고 위원마다 따로 점수를 적는다", "점수가 3점 넘게 벌어지면 이유를 서로 설명한다", "합의한 기준을 채점표 예시에 바로 적어 넣는다", "두 번째 모의 면접에서 차이가 줄었는지 다시 잰다"],
        imageData: png(1024, 1024, [200, 120, 70]),
      }),
      slide(8, "summary", "이번 회의에서는 예산 1,800만 원과 시범 직무 두 개를 정해 주시기 바랍니다", {
        subtitle: "의결을 요청하는 안건",
        bullets: ["시범 직무로 연구 지원과 시설 관리를 선택하는 안", "위원 교육비와 영상 제작비 1,800만 원 집행", "이의 제기 답변 기한을 16일에서 3일로 바꾸는 규정 개정", "하반기 전체 직무 확대 여부는 6월 결과를 보고 결정"],
      }),
    ],
  },
  {
    id: "D4", name: "분기 실적 보고", theme: "modern-dark", font: "Pretendard",
    slides: [
      slide(1, "title", "3분기 매출은 늘었지만 배송비가 이익을 깎았다", { subtitle: "다온유통 경영지원실 · 2027년 10월 이사회 보고" }),
      slide(2, "kpi", "매출은 8.4% 늘고 영업이익은 3.1% 줄었다", {
        subtitle: "2027년 3분기, 전년 같은 기간과 비교(연결 기준, 감사 전 잠정치)",
        kpiCards: [
          { value: "4,382억 원", label: "매출", description: "전년 같은 기간보다 8.4% 늘었다. 온라인 주문이 증가분의 71%를 차지했다" },
          { value: "217억 원", label: "영업이익", description: "전년 같은 기간보다 3.1% 줄었다. 배송비 상승분 46억 원이 가장 큰 이유다" },
          { value: "5.0%", label: "영업이익률", description: "지난해 3분기 5.5%에서 0.5%포인트 낮아졌다" },
        ],
      }),
      slide(3, "chart", "온라인 매출은 열두 달 동안 한 번도 줄지 않았다", {
        subtitle: "2026년 10월부터 2027년 9월까지 온라인 매출(단위: 억 원)",
        chart: {
          chartType: "line",
          labels: ["10월", "11월", "12월", "1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월"],
          values: [412, 431, 468, 470, 472, 489, 503, 517, 529, 548, 561, 583], unit: "억 원",
        },
      }),
      slide(4, "content", "배송비가 오른 이유는 단가보다 작은 주문이 늘었기 때문이다", {
        subtitle: "주문 한 건의 평균 금액은 41,200원에서 33,700원으로 낮아졌다",
        bullets: [
          "주문 수: 분기 주문이 1,064만 건에서 1,287만 건으로 21% 늘었다",
          "작은 주문: 2만 원 미만 주문의 비중이 18%에서 31%로 커졌다",
          "단가: 상자 하나를 보내는 비용은 2,840원에서 2,910원으로 70원 올랐다",
          "반품: 반품 배송비는 분기 38억 원으로 지난해와 비슷했다",
        ],
      }),
      slide(5, "chart", "배송비의 절반은 수도권 당일 배송에서 나온다", {
        subtitle: "3분기 배송비 927억 원의 구성",
        chart: { chartType: "pie", labels: ["수도권 당일", "수도권 일반", "지방 일반", "도서·산간", "반품"], values: [462, 198, 176, 53, 38], unit: "억 원" },
      }),
      slide(6, "comparison", "무료 배송 기준을 올리는 안과 묶음 배송을 권하는 안을 비교했다", {
        subtitle: "무료 배송 기준 인상 | 묶음 배송 할인",
        bullets: [
          "기준을 2만 원에서 3만 원으로 올리면 분기 배송비가 약 58억 원 줄어든다",
          "주문 이탈이 최대 6%까지 생길 수 있어 매출 감소분을 함께 계산해야 한다",
          "이틀 안에 여러 번 주문한 고객 214만 명에게 묶음 배송을 권한다",
          "할인 비용 15억 원을 빼고도 분기 32억 원이 줄고 주문 이탈은 1% 아래로 본다",
        ],
      }),
      slide(7, "content", "4분기에는 묶음 배송을 먼저 시험하고 결과에 따라 기준 인상을 정한다", {
        subtitle: "시험 기간은 11월 1일부터 12월 15일까지다",
        bullets: ["시험 대상: 수도권 고객 30만 명을 두 무리로 나눈다", "확인할 값: 주문 이탈률, 상자당 상품 수, 분기 배송비", "중단 기준: 주문 이탈률이 3%를 넘으면 바로 멈춘다", "예산: 할인 비용 4억 2천만 원을 마케팅 예산에서 옮긴다", "보고: 12월 20일 이사회에서 결과를 보고한다", "책임: 물류본부가 운영하고 경영지원실이 숫자를 확인한다", "고객 안내: 앱 알림과 장바구니 문구로 할인 조건을 알린다", "대안: 효과가 작으면 새벽 배송 지역을 줄이는 안을 검토한다"],
      }),
      slide(8, "summary", "이사회에는 묶음 배송 시험 예산 4억 2천만 원의 승인을 요청한다", {
        subtitle: "결정이 필요한 사항",
        bullets: ["묶음 배송 시험을 11월 1일에 시작한다", "주문 이탈률 3%를 중단 기준으로 정한다", "무료 배송 기준 인상은 12월 20일 결과를 보고 다시 논의한다", "4분기 배송비 목표를 880억 원으로 정한다"],
      }),
    ],
  },
];

/** 2. 원문 수치 문항. 모델이 원문을 제대로 옮겼다고 치고(지어낸 응답), 앱이 그 글자를 바꾸거나 빠뜨리는지 본다.
 *  invented: 원문에 없는 숫자(앱이 검토 화면에서 알려야 함). derived: 원문에 있거나 숫자 주장이 아닌 것(알리면 헛알림). */
export const generation = [
  {
    id: "G1", title: "주차장 유료화 시행 계획", slideCount: 5,
    content: "2027년 3월부터 시청 주차장 240면을 유료로 바꾼다. 3개월 시범 운영 뒤 7월에 정식으로 시행한다. 1시간까지 무료이고 이후 30분마다 500원을 받는다. 15% 이상 회전율이 오르면 목표를 이룬 것으로 본다. 예상 수입은 연 1억 2,000만 원이다. 장애인 차량 12면은 계속 무료다.",
    slides: [
      { type: "title", title: "시청 주차장 240면을 3월부터 유료로 바꾼다", subtitle: "2027년 시행 계획", bullets: [] },
      { type: "content", title: "시범 운영을 거쳐 7월에 정식으로 시행한다", subtitle: "시행 순서와 요금 기준을 한 장에 모았다", bullets: ["3개월 시범 운영 뒤 7월에 정식 시행", "1시간까지 무료, 이후 30분마다 500원", "15% 이상 회전율이 오르면 목표 달성", "240면 가운데 장애인 차량 12면은 무료 유지"] },
      { type: "kpi", title: "예상 수입은 연 1억 2,000만 원이다", subtitle: "시행 첫해 예상치이며 분기마다 다시 계산한다", bullets: [], kpiCards: [{ value: "1억 2,000만 원", label: "연간 예상 수입", description: "" }, { value: "15%", label: "회전율 목표", description: "" }, { value: "240면", label: "유료 전환 면수", description: "" }] },
      { type: "comparison", title: "요금은 이용 시간에 따라 달라진다", subtitle: "현재 vs 개선", bullets: ["모든 차량이 시간 제한 없이 무료로 이용한다", "민원인이 자리를 찾지 못하는 일이 잦다", "1시간까지 무료, 이후 30분마다 500원을 낸다", "회전율이 올라 민원인이 자리를 찾기 쉬워진다"] },
      { type: "summary", title: "3월 시범 운영, 7월 정식 시행으로 진행한다", subtitle: "다음에 할 일을 부서별로 나누었다", bullets: ["3월 시범 운영을 시작한다", "7월 정식 시행 전에 요금을 다시 확인한다", "12면 무료 구역을 안내한다"] },
    ],
    derived: ["3개월", "240면", "500원", "1억 2,000만 원"], invented: [],
  },
  {
    id: "G2", title: "청년 창업 지원 결과", slideCount: 5,
    content: "2026년 청년 창업 지원 사업에 183팀이 신청해 40팀을 선정했다. 선정 팀은 평균 1,500만 원을 받았고, 1년 뒤 31팀이 사업을 이어 가고 있다. 새로 생긴 일자리는 96개다.",
    slides: [
      { type: "title", title: "창업 지원 40팀 가운데 31팀이 1년을 넘겼다", subtitle: "2026년 사업 결과 보고", bullets: [] },
      { type: "content", title: "183팀이 신청해 40팀이 뽑혔다", subtitle: "선정 과정과 지원 금액을 함께 정리했다", bullets: ["183팀이 신청해 경쟁률은 약 4.6대 1", "40팀이 평균 1,500만 원씩 받았다", "전국 평균 생존율 62.7%보다 높은 결과"] },
      { type: "kpi", title: "일자리 96개가 새로 생겼다", subtitle: "사업 종료 1년 뒤에 확인한 값이다", bullets: [], kpiCards: [{ value: "96개", label: "새 일자리", description: "" }, { value: "31팀", label: "사업 지속", description: "" }, { value: "89.4%", label: "참여자 만족도", description: "" }] },
      { type: "chart", title: "신청과 선정, 지속 팀 수를 비교했다", subtitle: "단계가 진행될수록 남는 팀 수가 줄어든다", bullets: [], chartType: "bar", chartLabels: ["신청", "선정", "1년 지속"], chartValues: [183, 40, 31] },
      { type: "summary", title: "내년에는 지속 팀의 판로를 돕는다", subtitle: "세 가지 과제를 먼저 추진한다", bullets: ["2027년 예산을 25억 원으로 늘린다", "31팀의 판로 개척을 돕는다", "신청 서류를 줄인다"] },
    ],
    derived: ["183팀", "40팀", "31팀", "96개"], invented: ["62.7%", "89.4%", "25억"],
  },
  {
    id: "G3", title: "도서관 이용 조사", slideCount: 6,
    content: "가온시 도서관 5곳을 2027년 5월 한 달 동안 조사했다. 하루 평균 방문자는 중앙 1,240명, 동부 610명, 서부 480명, 남부 395명, 북부 275명이다. 전자책 대출은 전년보다 38% 늘었다. 응답자 1,052명 가운데 64%가 평일 저녁 운영 연장을 원했다.",
    slides: [
      { type: "title", title: "도서관 5곳의 이용 조사 결과", subtitle: "2027년 5월 조사", bullets: [] },
      { type: "chart", title: "중앙 도서관에 방문자가 몰린다", subtitle: "하루 평균 방문자 수를 도서관별로 비교했다", bullets: [], chartType: "bar", chartLabels: ["중앙", "동부", "서부", "남부", "북부"], chartValues: ["1,240", "610", "480", "395", "275"] },
      { type: "content", title: "전자책 대출이 38% 늘었다", subtitle: "종이책보다 전자책을 찾는 이용자가 늘고 있다", bullets: ["38% 늘어난 전자책 대출", "64%가 평일 저녁 연장을 원함", "1,052명이 조사에 답함", "하루 평균 방문자는 다섯 곳을 더해 3,000명"] },
      { type: "content", title: "저녁 운영을 원하는 응답이 가장 많았다", subtitle: "응답자 1,052명이 고른 개선 과제", bullets: ["1순위: 평일 저녁 운영 연장", "2순위: 전자책 확대", "3순위: 열람석 늘리기"] },
      { type: "comparison", title: "연장 운영은 두 곳에서 먼저 시험한다", subtitle: "지금 vs 시험 운영", bullets: ["평일 오후 6시에 문을 닫는다", "직장인이 이용하기 어렵다", "중앙과 동부에서 오후 10시까지 연다", "세 달 뒤 방문자 수를 다시 조사한다"] },
      { type: "summary", title: "중앙과 동부부터 저녁 운영을 시작한다", subtitle: "결과를 보고 나머지 세 곳으로 넓힌다", bullets: ["1,240명이 찾는 중앙부터 시작", "610명이 찾는 동부로 확대", "방문자 수를 다시 조사"] },
    ],
    derived: ["1,240", "38%", "64%", "1,052명", "3,000명"], invented: ["오후 10시"],
  },
  {
    id: "G4", title: "민원 처리 기간 단축", slideCount: 6,
    content: "민원 처리 기간은 평균 6.8일이다. 부서 확인에 2.9일, 결재에 2.4일, 회신 작성에 1.5일이 든다. 1차 목표는 5일이다. 24시간 안에 담당자를 정하고, 5단계 결재를 3단계로 줄인다. 10건 가운데 7건은 단순 문의다.",
    slides: [
      { type: "title", title: "민원 처리 기간을 6.8일에서 5일로 줄인다", subtitle: "민원 처리 개선안", bullets: [] },
      { type: "chart", title: "부서 확인에 가장 오래 걸린다", subtitle: "평균 6.8일이 걸리는 과정을 나누어 보았다", bullets: [], chartType: "pie", chartLabels: ["부서 확인", "결재", "회신 작성"], chartValues: [2.9, 2.4, 1.5] },
      { type: "content", title: "세 가지를 바꾸면 5일 안에 끝낼 수 있다", subtitle: "시간이 많이 드는 순서대로 손본다", bullets: ["24시간 안에 담당자를 정한다", "5단계 결재를 3단계로 줄인다", "10건 가운데 7건인 단순 문의는 예시 답변으로 보낸다", "1차 목표는 평균 5일", "2.9일 걸리는 부서 확인을 하루로 줄인다", "2.4일 걸리는 결재를 하루로 줄인다", "1.5일 걸리는 회신 작성은 예시 문장을 쓴다", "6.8일이던 평균을 달마다 다시 잰다"] },
      { type: "section", title: "먼저 담당자 지정부터 바꾼다", subtitle: "24시간 기준을 지키는지 매일 확인한다", bullets: [] },
      { type: "content", title: "부서마다 대리 담당자를 둔다", subtitle: "휴가와 출장으로 멈추는 일을 막는다", bullets: ["담당자가 자리를 비우면 대리 담당자가 받는다", "지정 결과를 민원인에게 바로 알린다", "24시간을 넘긴 건은 과장이 직접 확인한다"] },
      { type: "summary", title: "다음 달부터 세 부서가 먼저 시작한다", subtitle: "석 달 동안 결과를 모아 전체로 넓힌다", bullets: ["민원 많은 부서 세 곳을 먼저 정한다", "3단계 결재를 시범 적용한다", "평균 처리 기간을 매달 공개한다"] },
    ],
    derived: ["6.8일", "24시간", "5단계", "2.9일"], invented: [],
  },
  {
    id: "G5", title: "에너지 절약 실적", slideCount: 5,
    content: "본관 전기 사용량은 2025년 412MWh에서 2026년 358MWh로 13.1% 줄었다. 조명 교체로 31MWh, 냉방 온도 조정으로 23MWh를 아꼈다. 전기 요금은 5,870만 원 덜 냈다.",
    slides: [
      { type: "title", title: "본관 전기 사용량을 13.1% 줄였다", subtitle: "2026년 에너지 절약 실적", bullets: [] },
      { type: "chart", title: "조명 교체가 절약분의 절반을 넘었다", subtitle: "절약한 전기 54MWh의 구성", bullets: [], chartType: "doughnut", chartLabels: ["조명 교체", "측정 못 함", "냉방 조정"], chartValues: [31, null, 23] },
      { type: "content", title: "전기 요금은 5,870만 원 줄었다", subtitle: "사용량이 줄고 요금 단가도 함께 확인했다", bullets: ["412MWh에서 358MWh로 감소", "31MWh는 조명 교체로 아낀 양", "23MWh는 냉방 온도 조정으로 아낀 양"] },
      { type: "kpi", title: "세 숫자로 실적을 요약했다", subtitle: "2025년과 2026년을 비교한 값이다", bullets: [], kpiCards: [{ value: 358, label: "2026년 사용량(MWh)", description: "" }, { value: "13.1%", label: "줄어든 비율", description: "" }, { value: "5,870만 원", label: "아낀 요금", description: "" }] },
      { type: "summary", title: "내년에는 별관 조명을 바꾼다", subtitle: "효과가 컸던 방법부터 넓힌다", bullets: ["별관 조명 교체 계획을 세운다", "냉방 온도 기준을 그대로 유지한다", "사용량을 달마다 공개한다"] },
    ],
    derived: ["412MWh", "358MWh", "13.1%", "5,870만"], invented: [],
    chartPairs: { "조명 교체": 31, "냉방 조정": 23 },
  },
];

/** 3. 깨진 모델 응답 문항. expect: recover = 받은 내용으로 이어 간다, message = 멈추고 이유와 할 일을 한국어로 알린다. */
const okSlides = [
  { slideNumber: 1, type: "title", title: "회의실 예약 규칙을 바꾼다", subtitle: "총무팀 안내", bullets: [], notes: "근거: 이용 기록", sourceRefs: [], imagePrompt: "", chartType: "none", chartLabels: [], chartValues: [], kpiCards: [] },
  { slideNumber: 2, type: "content", title: "빈 예약이 전체의 셋 가운데 하나였다", subtitle: "예약하고 쓰지 않은 회의실을 두 달 동안 세었다", bullets: ["예약 312건 가운데 104건이 비어 있었다", "월요일 오전에 빈 예약이 가장 많았다", "취소 방법을 모르는 직원이 많았다"], notes: "근거: 이용 기록", sourceRefs: ["이용 기록"], imagePrompt: "", chartType: "none", chartLabels: [], chartValues: [], kpiCards: [] },
  { slideNumber: 3, type: "content", title: "10분 안에 오지 않으면 예약을 푼다", subtitle: "문 앞 화면에서 도착을 확인하는 방식이다", bullets: ["도착 확인 버튼을 누른다", "10분이 지나면 자동으로 예약이 풀린다", "풀린 회의실은 바로 다시 예약할 수 있다"], notes: "근거: 개선안", sourceRefs: ["개선안"], imagePrompt: "", chartType: "none", chartLabels: [], chartValues: [], kpiCards: [] },
  { slideNumber: 4, type: "summary", title: "다음 달 1일부터 시작한다", subtitle: "첫 달에는 안내만 하고 예약은 풀지 않는다", bullets: ["안내문을 문 앞에 붙인다", "첫 달은 알림만 보낸다", "둘째 달부터 자동으로 푼다"], notes: "근거: 시행 계획", sourceRefs: ["시행 계획"], imagePrompt: "", chartType: "none", chartLabels: [], chartValues: [], kpiCards: [] },
];
const okJson = JSON.stringify({ designSystem: "", slides: okSlides });
export const broken = [
  { id: "B1", name: "코드 울타리와 맺음말이 붙음", raw: "```json\n" + okJson + "\n```\n요청하신 슬라이드입니다.", expect: "recover", keep: okSlides.map((s) => s.title) },
  { id: "B2", name: "앞말에 중괄호가 있음", raw: "아래는 {4장} 분량의 결과입니다.\n" + okJson, expect: "recover", keep: okSlides.map((s) => s.title) },
  { id: "B3", name: "마지막 쉼표가 남음", raw: okJson.replace(/\]\}$/, ",]}").replace('"bullets":["안내문을', '"bullets":["안내문을'), expect: "recover", keep: okSlides.map((s) => s.title) },
  { id: "B4", name: "문자열 안에 줄바꿈이 그대로 들어감", raw: okJson.replace("월요일 오전에 빈 예약이", "월요일 오전에\n빈 예약이"), expect: "recover", keep: okSlides.map((s) => s.title) },
  { id: "B5", name: "세 번째 장을 쓰다가 끊김", partial: true, raw: okJson.slice(0, okJson.indexOf("자동으로 예약이 풀린다")), expect: "recover", keep: okSlides.slice(0, 2).map((s) => s.title) },
  { id: "B6", name: "빈 슬라이드 목록", raw: '{"designSystem":"","slides":[]}', expect: "message" },
  { id: "B7", name: "slides가 null", raw: '{"designSystem":"","slides":null}', expect: "message" },
  { id: "B8", name: "아무 글자도 없이 끝남", raw: "", expect: "message" },
  { id: "B9", name: "거절하는 문장만 옴", raw: "죄송합니다. 요청을 처리할 수 없습니다.", expect: "message" },
  { id: "B10", name: "bullets가 목록이 아니라 한 문자열", raw: JSON.stringify({ designSystem: "", slides: okSlides.map((s) => ({ ...s, bullets: s.bullets.join("\n") })) }), expect: "recover", keep: ["예약 312건 가운데 104건이 비어 있었다", "도착 확인 버튼을 누른다", "안내문을 문 앞에 붙인다"] },
  { id: "B11", name: "bullets가 객체 목록", raw: JSON.stringify({ designSystem: "", slides: okSlides.map((s) => ({ ...s, bullets: s.bullets.map((text) => ({ text })) })) }), expect: "recover", keep: ["예약 312건 가운데 104건이 비어 있었다", "도착 확인 버튼을 누른다", "안내문을 문 앞에 붙인다"] },
  { id: "B12", name: "차트 장에 값이 없고 글만 있음", raw: JSON.stringify({ designSystem: "", slides: okSlides.map((s, i) => (i === 1 ? { ...s, type: "chart", chartType: "bar", chartLabels: ["1월"], chartValues: [] } : s)) }), expect: "recover", keep: ["예약 312건 가운데 104건이 비어 있었다"] },
  { id: "B13", name: "사용량 한도 오류로 끝남", raw: "", exit: 1, stderr: "ERROR: You've hit your usage limit.", expect: "message" },
  { id: "B14", name: "한 장이 통째로 null", partial: true, raw: JSON.stringify({ designSystem: "", slides: [okSlides[0], null, okSlides[2], okSlides[3]] }), expect: "recover", keep: [okSlides[0].title, okSlides[2].title, okSlides[3].title] },
  { id: "B15", name: "아웃라인 한 줄에 제목이 없음", endpoint: "outline", raw: JSON.stringify({ outline: [{ slideNumber: 1, type: "title", title: "회의실 예약 규칙을 바꾼다", summary: "배경" }, { slideNumber: 2, type: "content", summary: "빈 예약이 많다" }, { slideNumber: 3, type: "content", title: "10분 안에 오지 않으면 예약을 푼다", summary: "방법" }, { slideNumber: 4, type: "summary", title: "다음 달 1일부터 시작한다", summary: "일정" }] }), expect: "recover", keep: ["회의실 예약 규칙을 바꾼다", "10분 안에 오지 않으면 예약을 푼다"] },
  { id: "B16", name: "아웃라인이 빈 목록", endpoint: "outline", raw: '{"outline":[]}', expect: "message" },
];
