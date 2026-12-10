<div align="center">

# MileDay 🌿

### 목표를 작은 마일스톤으로 나누고,

### 매일의 일정으로 이어주는 Windows · 모바일 플래너

[Windows 0.1.6 설치 파일](https://github.com/joonsang65/MileDay/releases/download/v0.1.6/MileDay-Setup-0.1.6-x64.exe) · [모바일 앱 열기](https://mileday-mobile.onrender.com)

<p align="center">
  <img src="docs/images/main-calendar.png" width="85%" />
</p>

---

## ✨ Preview

<p align="center">
  <img src="docs/images/day-view.png" width="48%" />
  <img src="docs/images/quick-add.png" width="48%" />
</p>

<p align="center">
  <sub>
    하루 보기 · 빠른 추가 및 AI 일정 추천
  </sub>
</p>

<br/>

**Goal → Milestone → Calendar → Today**

목표를 세우는 것에서 끝나지 않고,
실제로 실행할 수 있는 일정으로 만들어주는 데스크톱 위젯 앱입니다.

<br/>

`Windows` · `Electron` · `React` · `FastAPI` · `Supabase` · `Gemini`

</div>

---

## 🧠 AI Engineering Highlights

MileDay의 AI 기능은 LLM을 일정 저장 주체로 쓰지 않고, **편집 가능한 일정 초안 생성기**로 제한했습니다. 날짜 제약, availability, 중복 검증, 저장 payload, DB write는 deterministic application logic이 담당합니다.

| 설계 포인트 | 내용 |
|---|---|
| 모델 평가 | Local SLM과 Gemini Flash Lite를 같은 제품 태스크로 비교 |
| Structured Output | Gemini response schema와 backend parser/validator로 출력 계약 고정 |
| Failure taxonomy | JSON/schema, 날짜 제약, availability, 선호 불일치, 과분해, 제목 품질 실패 분류 |
| 책임 경계 | LLM은 의도 해석과 초안 생성, Application은 검증과 저장 담당 |
| Trade-off | 품질, 사용자 수정 횟수, latency, 비용을 함께 비교 |

1차 재평가 결과, `granite4.1:3b`는 저장 가능한 초안을 일부 만들었지만 한국어 제목 품질과 사용자 수정 비용에서 불리했습니다. 현재 기본 모델은 `gemini-3.5-flash-lite`를 유지합니다.

| Model | Validity | Constraint | Preference | Avg edit | Latency |
|---|---:|---:|---:|---:|---:|
| Local SLM `granite4.1:3b` | 8/10 | 8/10 | 7/10 | 4.7 | 4.183s |
| Gemini Flash Lite | 10/10 | 10/10 | 10/10 | 0.2 | 2.598s |

자세한 기준과 근거는 [`docs/ai.md`](docs/ai.md), [`ADR 0022`](docs/archive/decisions/0022-최종_AI_초안_모델_재평가.md), [`ADR 0023`](docs/archive/decisions/0023-RLS_service_role_보안_구조_검증.md)에 정리했습니다.

---

## ✨ About MileDay

큰 목표를 세웠지만,

> “그래서 오늘은 뭘 해야 하지?”

라는 생각이 들 때가 있습니다.

MileDay는 하나의 목표를 여러 개의 **마일스톤**으로 나누고,
각 마일스톤을 실제 캘린더의 날짜에 배치해서 실행할 수 있도록 만든 플래너입니다.

평소에는 바탕화면 위젯처럼 두고 사용하면서
오늘 해야 할 일과 앞으로의 일정을 빠르게 확인할 수 있습니다.

---

## 🌱 주요 기능

### 🎯 Goal & Milestone

목표와 마감일을 만들고,
목표를 달성하기 위한 세부 작업을 마일스톤으로 관리할 수 있습니다.

```text
AI Engineer Portfolio 완성
│
├─ 프로젝트 정리
├─ README 작성
├─ 포트폴리오 수정
└─ 최종 검토
```

각 마일스톤에는 날짜를 지정할 수 있으며
완료 여부도 바로 변경할 수 있습니다.

---

### 📅 Calendar

월간 캘린더에서 목표와 마일스톤 일정을 확인할 수 있습니다.

날짜를 선택하면 해당 날짜의 작업을 바로 확인하고
수정하거나 완료할 수 있습니다.

---

### ☀️ Today View

오늘 해야 할 마일스톤을 따로 모아서 보여줍니다.

캘린더 전체를 탐색하지 않아도
현재 해야 할 작업에 집중할 수 있도록 구성했습니다.

---

### ✨ AI Schedule

하고 싶은 일을 자연어로 입력하면
MileDay가 목표와 마일스톤 일정 초안을 만들어줍니다.

예를 들어,

> 9월 말까지 AI 엔지니어 포트폴리오를 완성하고 싶어.
> 너무 빡빡하지 않게 일정을 나눠줘.

라고 입력하면,

```text
AI Engineer Portfolio 완성

09/05  프로젝트 정리
09/10  핵심 경험 선별
09/17  포트폴리오 초안 작성
09/24  디자인 및 내용 수정
09/29  최종 검토
```

처럼 편집 가능한 일정 초안을 생성합니다.

AI가 만든 일정은 바로 저장되지 않습니다.

```text
사용자 요청
    ↓
AI 일정 초안 생성
    ↓
날짜 / 마감일 / 중복 일정 검증
    ↓
사용자 확인 및 수정
    ↓
일정 저장
```

사용자가 최종 내용을 확인한 뒤 저장하도록 구성했습니다.

---

## 🖥️ Desktop Widget

Windows에서는 MileDay를 바탕화면 위젯으로 사용할 수 있습니다.

<p align="center">
  <img src="docs/images/settings.png" width="75%" />
</p>

- 창 크기 및 위치 조정
- 글자 크기 설정
- 투명도 설정
- Windows 시작 시 자동 실행
- 로그인 상태 유지

---

## 0.1.6에서 달라진 점

- Windows와 모바일의 캘린더 및 일정 추가 화면을 개편했습니다. 일정과 공휴일을 핀으로 고정하고 위젯에서 고정한 일정의 D-day를 확인할 수 있습니다.
- Windows 위젯이 모니터 작업 영역에 맞게 표시됩니다. 자정이 지나거나 앱으로 돌아오면 오늘 날짜와 일정을 갱신합니다.
- 모바일에서는 캘린더 대화상자 바깥을 눌러 닫을 수 있습니다. 로그인 세션 복원과 푸시 알림 상태 안내도 개선했습니다.

## Windows 설치와 보안 경고

1. Windows 64비트 PC에서 [0.1.6 공식 릴리스](https://github.com/joonsang65/MileDay/releases/tag/v0.1.6)를 열고 **Assets**에서 `MileDay-Setup-0.1.6-x64.exe`를 받습니다.
2. 다운로드한 폴더에서 PowerShell을 열고 아래 명령을 실행합니다. 출력된 `Hash`가 아래 SHA-256과 일치하는지 확인합니다.

   ```powershell
   Get-FileHash .\MileDay-Setup-0.1.6-x64.exe -Algorithm SHA256
   ```

   **SHA-256** `667A733860EC0CFFEBE57120D39F91B812DC94C5743D0E6D47F34A895FFBB562`

3. 설치 파일을 열고 설치 위치를 선택합니다. 설치가 끝나면 시작 메뉴에서 **MileDay**를 실행합니다.

**Windows 보안 경고** — 0.1.6 설치 파일에는 코드 서명이 없어 SmartScreen이 ‘Windows의 PC 보호’ 또는 ‘알 수 없는 게시자’를 표시할 수 있습니다. 공식 릴리스에서 받은 파일이고 해시가 일치하는지 확인한 후, 설치를 원하면 **추가 정보 → 실행**을 선택하세요. 해시가 다르거나 악성코드 탐지 경고가 뜨면 설치를 중단하세요.

## 모바일 홈 화면에 MileDay 추가하기

### 갤럭시 · Chrome

1. 갤럭시에서 **Chrome**을 열고 [MileDay 모바일](https://mileday-mobile.onrender.com)에 접속합니다.
2. 오른쪽 위 **⋮ → 홈 화면에 추가 → 설치**를 누릅니다. 메뉴에 **앱 설치**가 바로 보이면 그 항목을 선택합니다.
3. 설치를 확인한 뒤 홈 화면이나 앱스 화면에서 **MileDay** 아이콘을 누릅니다. 앱스 화면에만 있다면 아이콘을 길게 눌러 **홈 화면에 추가**를 선택합니다.

### 아이폰 · Safari

1. 아이폰에서 **Safari**를 열고 [MileDay 모바일](https://mileday-mobile.onrender.com)에 접속합니다.
2. **공유**(위쪽 화살표가 있는 사각형)를 누릅니다. 도구 막대에 버튼이 보이지 않으면 **페이지 메뉴 → 공유**를 엽니다.
3. 아래로 스크롤해 **홈 화면에 추가**를 누릅니다. 항목이 보이지 않으면 목록 맨 아래 **동작 편집**에서 추가합니다.
4. **웹 앱으로 열기** 옵션이 보이면 켜고 **추가**를 누릅니다. 홈 화면의 **MileDay** 아이콘으로 실행합니다.

브라우저별 설치 안내는 [Google Chrome 고객센터](https://support.google.com/chrome/answer/9658361?hl=ko&co=GENIE.Platform%3DAndroid)와 [Apple 사용 설명서](https://support.apple.com/ko-kr/guide/iphone/iphea86e5236/ios)에서 확인할 수 있습니다.

---

## 🌱 Getting Started

처음 사용하는 사용자도 주요 기능을 바로 이해할 수 있도록
간단한 온보딩 가이드를 제공합니다.

<p align="center">
  <img src="docs/images/onboarding.png" width="75%" />
</p>

---

## 🏗️ Architecture

<p align="center">
  <img src="docs/images/full-Architecture.png" width="60%" />
</p>

MileDay는 Electron 기반 데스크톱 앱과 FastAPI 백엔드를 분리하고,  
인증과 데이터 처리는 Supabase를 통해 관리합니다.

AI 일정 생성도 백엔드 내부 기능으로 분리해  
일반 일정 관리 기능과 같은 API 흐름 안에서 동작하도록 구성했습니다.

### AI Schedule Flow

<p align="center">
  <img src="docs/images/simple-Architecture.png" width="30%" />
</p>

AI는 사용자의 요청을 바탕으로 목표와 마일스톤 초안을 생성합니다.

생성된 결과는 바로 DB에 저장하지 않고,  
일정 검증과 사용자 확인을 거친 뒤 실제 일정에 반영합니다.

---

## 🧠 AI Design

초기에는 로컬 SLM으로 자연어 일정 생성과 수정까지 처리하려 했습니다. 하지만 모델에게 날짜 제약, 기존 일정 보존, partial update, DB mutation까지 맡기면

```text
잘못된 날짜 생성
DB Field 생성
JSON 구조 오류
기존 일정 훼손
```

같은 실패 모드가 커졌습니다. 그래서 기능을 줄인 것이 아니라, AI가 맡을 책임을 다시 설계했습니다.

```text
AI
 └─ 사용자의 의도 이해
 └─ 목표 / 마일스톤 초안 생성

Application
 └─ 날짜 검증
 └─ 마감일 검증
 └─ 중복 검증
 └─ DB Payload 생성
 └─ 실제 저장
```

현재 구조의 핵심은 **AI의 유연성과 Application Logic의 안정성을 분리하는 것**입니다.

AI 기능의 현재 책임 경계는 [`docs/ai.md`](docs/ai.md)에서 확인할 수 있습니다.

---

## ⚡ Performance

사용자 테스트 전 실제 사용 흐름을 기준으로 성능 개선을 진행했습니다.

|           |  Before |     After |
| --------- | ------: | --------: |
| E2E 성공률   |   91.2% | **99.2%** |
| API 호출 수  |     823 |   **246** |
| API 5xx   |   4.37% | **0.41%** |
| 목표 생성 P95 | 4,965ms | **839ms** |
| 완료 토글 P95 | 8,029ms |  **65ms** |
| 날짜 선택 P95 | 4,894ms |  **97ms** |

주요 개선 사항:

`Optimistic UI` · `Client Cache` · `API 호출 최적화` · `Auth Retry` · `Fallback`

자세한 내용은 [`docs/changelog.md`](docs/changelog.md)에서 확인할 수 있습니다.

---

## 🛠 Tech Stack

<div align="center">

| Category       | Stack                                               |
| -------------- | --------------------------------------------------- |
| Desktop        | Electron                                            |
| Frontend       | React · TypeScript · Zustand · Vite                 |
| Backend        | Python · FastAPI · Pydantic                         |
| Database       | Supabase PostgreSQL                                 |
| Authentication | Supabase Auth                                       |
| AI             | Gemini API · Structured Output · Prompt Engineering |
| Test           | Pytest · Vitest · Playwright                        |
| Distribution   | electron-builder · NSIS                             |

</div>

---

## 📂 Project Structure

```text
MileDay
│
├─ frontend
│  ├─ electron
│  └─ src
│
├─ backend
│  └─ app
│     ├─ api
│     ├─ services
│     ├─ repositories
│     └─ infrastructure
│
├─ supabase
├─ tests
├─ scripts
└─ docs
```

각 영역에 대한 자세한 설명은 아래 문서를 참고할 수 있습니다.

* [Frontend](frontend/README.md)
* [Backend](backend/README.md)
* [Project Docs](docs/README.md)

---

## 📚 Documentation

개발 과정에서 발생한 결정과 실험 결과를 문서로 기록하고 있습니다.

| Document | Description |
| --- | --- |
| [Product](docs/product.md) | 제품 목표와 범위 |
| [Architecture](docs/architecture.md) | 시스템 구조와 저장소 |
| [API](docs/api.md) | REST API endpoint |
| [AI](docs/ai.md) | AI 일정 초안 책임 경계 |
| [Operations](docs/operations.md) | 실행, 테스트, 문제 해결 |
| [Changelog](docs/changelog.md) | 변경 이력과 성능 개선 |

---

## 💻 Development

### Requirements

```text
Node.js 18+
Python 3.11+
Supabase Project
Gemini API Key (AI 기능 사용 시)
```

### Run

```bash
.\dev.cmd
```

또는

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\dev.ps1
```

Backend:

```bash
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Frontend:

```bash
cd frontend

npm install
npm run dev
```

---

## 🧪 Test

Backend

```bash
pytest
```

Frontend

```bash
cd frontend
npm test
```

Build

```bash
npm run build
```

CI는 `main`, `ai-draft` 대상 push와 pull request에서 backend test, frontend lint/test/build를 자동 실행합니다.

현재 검증 기준:

```text
Backend   99 passed
Coverage  94.33%

Frontend  37 passed

E2E       99.2%
```

---

<div align="center">

### MileDay

**Turn goals into days.**

목표를 세우는 것에서
오늘 실행하는 것까지.

</div>
