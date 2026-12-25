# 사용 안내

처음 켜는 법은 [README](../README.md)에 있습니다. 여기에는 화면 순서, 로그인, 문제 해결을 적었습니다.

## 화면 순서

### 1. 주제와 출력 방식 선택

![기본 설정 화면](../public/readme/slideforge-step1-setup.png)

주제, 대상과 목적, 분량, 출력 방식, AI 공급자를 정합니다. Codex CLI 또는 Claude Code 로그인 상태를 확인한 뒤 다음 단계로 갑니다.

### 2. 내용과 디자인 지시 입력

![콘텐츠 입력 화면](../public/readme/slideforge-step2-content.png)

발표 키워드나 원문을 넣고, YouTube, 웹 페이지, 자료 파일을 가져옵니다. 디자인 시스템, 테마, 서체, 브랜드도 여기서 고릅니다.

### 3. 슬라이드 편집

![슬라이드 편집 화면](images/editor.jpg)

슬라이드를 골라 제목, 본문, 차트, KPI, 발표자 노트를 고칩니다. 위쪽 품질 체크에서 확인할 곳을 볼 수 있습니다.

"이 슬라이드 프로 보강"과 "팩트체크"는 고른 AI 공급자를 다시 부르므로 구독 사용량을 씁니다.

### 4. PPTX 또는 PDF 내보내기

![내보내기 옵션 화면](../public/readme/slideforge-export-options.png)

파일명, 형식, 슬라이드 크기, 발표자 노트 포함 여부를 정한 뒤 내려받습니다.

1, 2, 4번 그림은 이전 판에서 찍은 것이라 문구가 조금 다를 수 있습니다.

## 동작 방식

```text
브라우저(127.0.0.1)
        │
        ▼
SlideForge의 로컬 Next.js 서버
        │
        ├── Codex CLI ─────── ChatGPT 구독 계정
        └── Claude Code ───── Claude 구독 계정
```

화면의 로그인 단추는 설치된 공식 CLI의 로그인 절차를 시작합니다. 로그인 화면은 공급자의 공식 브라우저 페이지에서 열립니다. SlideForge는 Codex가 운영체제의 자격 증명 저장소를 쓰도록 강제하고, Claude 자격 증명은 Claude Code가 자체 보안 정책에 따라 관리합니다.

## Codex 로그인

```bash
npm install -g @openai/codex
codex login
```

브라우저에서 본인의 ChatGPT 계정으로 로그인합니다. 상태는 `codex login status`로 확인하고, 공용 PC에서는 쓰고 나서 `codex logout`으로 로그아웃하세요. 터미널에서 이미 로그인했다면 같은 사용자 계정으로 실행한 SlideForge가 그 상태를 씁니다.

## Claude Code 로그인

[공식 설치 안내](https://docs.anthropic.com/en/docs/claude-code/overview)에 따라 CLI를 설치한 뒤 로그인합니다.

```bash
claude auth login
claude auth status
```

그다음 SlideForge의 AI 공급자에서 **Claude Code**를 고릅니다. 조직이 관리하는 계정이라면 관리자의 Claude Code 사용 정책이 우선합니다.

ChatGPT나 Claude 웹 구독이 모든 계정에서 같은 권한을 보장하지는 않습니다. 구독 종류, 조직 정책, 사용량 제한에 따라 CLI 사용 여부와 한도가 달라질 수 있습니다.

## 환경 변수

꼭 설정해야 하는 환경 변수는 없습니다. `.env.example`에는 주의 사항만 적혀 있어 `.env.local`로 복사하지 않아도 됩니다. `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` 같은 API 키를 `.env` 파일에 넣지 마세요. SlideForge는 CLI를 실행할 때 API 키 환경 변수를 넘기지 않고, 공식 구독 로그인만 쓰도록 만들었습니다.

## 문제 해결

### Codex가 설치되지 않았다고 나올 때

터미널에서 `codex --version`을 실행하세요. 명령을 찾지 못하면 Codex CLI를 설치하고 터미널과 SlideForge를 모두 다시 시작합니다.

### Codex 로그인이 끝나지 않을 때

터미널에서 `codex login status`를 확인하고 필요하면 `codex login`을 다시 실행합니다. 브라우저 팝업 차단, 회사 프록시, 조직의 Codex 정책도 확인하세요.

### Claude Code가 API 결제를 요구할 때

`ANTHROPIC_API_KEY` 등 API용 환경 변수가 설정되어 있지 않은지 보고, `claude auth status`에서 Claude 계정 로그인을 확인합니다. 구독에 포함된 사용량을 모두 썼다면 다음 한도 갱신까지 기다려야 할 수 있습니다.

### 다른 컴퓨터에서 접속할 수 없을 때

정상입니다. 보안을 위해 서버는 이 컴퓨터의 `127.0.0.1` 주소만 씁니다. `0.0.0.0` 바인딩이나 포트 포워딩은 지원하지 않습니다.

## 다른 곳에 배포하려면

인터넷에 공개된 서버나 여러 사용자가 함께 쓰는 서비스로 운영하도록 만든 프로젝트가 아닙니다. 외부 호스트에 배포하려면 사용자 인증, 세션 격리, CSRF 방어, 요청 제한, 감사 로그, 비밀 관리와 공급자별 이용 약관 검토가 따로 필요합니다. 자세한 내용은 [SECURITY.md](../SECURITY.md)를 보세요.
