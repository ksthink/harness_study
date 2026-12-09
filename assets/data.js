// 공부 노트의 모든 내용. 새 실험·교훈이 생기면 이 파일만 고치면 된다.
window.STUDY = {
  updated: "2026-12-09",

  // 1. 하네스를 이루는 층 (안쪽 → 바깥쪽)
  layers: [
    {
      id: "instructions", name: "지시·컨텍스트", en: "Instructions & Context",
      what: "모델이 무엇을, 어떤 기준으로 해야 하는지 알려주는 모든 글. 시스템 프롬프트, CLAUDE.md, 과제 설명, 작업 폴더에 놓인 파일까지 포함한다.",
      ours: "tasks/<과제>/prompt.md 가 과제 설명, configs/<설정>/system.md 가 시스템 프롬프트 추가분(--append-system-prompt).",
      levers: ["과제 명세를 얼마나 구체적으로 쓰나", "규칙·원칙을 시스템 프롬프트에 넣나", "참고 파일을 작업 폴더에 미리 두나"],
    },
    {
      id: "tools", name: "도구", en: "Tools",
      what: "모델이 세상에 손을 대는 수단. 파일 읽기/쓰기, 셸 실행, 검색, MCP 서버, 스킬.",
      ours: "Docker 이미지에 Node·Python(uv)·git·gh·ripgrep 을 넣고, Claude Code 기본 도구(Read/Write/Edit/Bash…)를 그대로 쓴다.",
      levers: ["어떤 도구를 허용·차단하나", "검사 명령처럼 피드백을 주는 도구를 주나", "도구 설명을 어떻게 쓰나"],
    },
    {
      id: "loop", name: "실행 루프", en: "Agent Loop",
      what: "모델 호출 → 도구 실행 → 결과를 다시 모델에게. 이 반복을 언제 멈추고, 어디서 사람이나 다른 에이전트가 끼어드는지.",
      ours: "Claude Code 의 헤드리스 모드(claude -p)가 루프를 돌린다. 시간 제한은 run-task.sh 의 timeout(기본 20분).",
      levers: ["최대 턴·시간 제한", "훅(Stop 등)으로 종료 조건 강제", "서브에이전트로 일을 나누기"],
    },
    {
      id: "sandbox", name: "권한·격리", en: "Permissions & Sandbox",
      what: "에이전트가 건드릴 수 있는 범위. 망가져도 괜찮은 곳에서만 일하게 하고, 매번 같은 상태에서 시작하게 한다.",
      ours: "실행마다 새 Docker 컨테이너. 작업 폴더 하나만 연결, root·sudo 없음, CPU 2 / 메모리 4GB, 필요하면 네트워크 차단.",
      levers: ["무엇을 마운트하나", "네트워크 허용 범위", "토큰 권한의 크기"],
    },
    {
      id: "eval", name: "검증·채점", en: "Verification & Grading",
      what: "결과가 맞는지 판정하는 장치. 에이전트 스스로의 검증(실행 중)과 바깥의 채점기(실행 후)가 있다.",
      ours: "tasks/<과제>/check.mjs 를 인터넷 차단·읽기 전용 컨테이너에서 실행. 가상 브라우저(jsdom)로 10개 항목 채점.",
      levers: ["채점 항목과 명세가 일치하나", "에이전트에게 검사 수단을 주나", "자동 채점이 못 보는 것(디자인)을 어떻게 볼까"],
    },
    {
      id: "trace", name: "기록·관찰", en: "Tracing & Observability",
      what: "에이전트가 무엇을 어떤 순서로 왜 했는지 남기는 것. 하네스 개선의 재료는 점수가 아니라 기록이다.",
      ours: "transcript.jsonl(모든 생각·도구 호출), trace.py(요약), watch.sh(실시간), summary.tsv(실행별 점수·비용·시간).",
      levers: ["무엇을 기록하나", "실시간으로 볼 수 있나", "실행끼리 비교하기 쉬운가"],
    },
  ],

  // 2. 한 번의 실행 (bin/run-task.sh)
  runSteps: [
    { title: "과제 정의", file: "tasks/todo-web/", body: "prompt.md(요구사항) + check.mjs(채점기) + reference/(채점기 검증용 정답). 실험 동안 바꾸지 않는다." },
    { title: "실행 폴더 생성", file: "results/<id>/", body: "실행마다 새 폴더. 사용한 설정(config/)을 복사해 두어 나중에 무엇으로 돌렸는지 추적한다." },
    { title: "컨테이너에서 에이전트 실행", file: "run.sh → claude -p", body: "작업 폴더만 보이는 컨테이너에서 에이전트가 혼자 일한다. 채점 기준과 정답은 볼 수 없다(시험지와 답안지 분리)." },
    { title: "기록 저장", file: "transcript.jsonl", body: "stream-json 형식으로 모든 메시지·도구 호출·결과가 한 줄씩 쌓인다. 실행 중에도 읽을 수 있다." },
    { title: "격리된 채점", file: "bin/grade.sh", body: "별도 컨테이너, 인터넷 차단, 결과물은 읽기 전용. 에이전트 코드가 채점을 조작할 수 없다." },
    { title: "요약·비교", file: "summary.tsv", body: "점수 · 턴 수 · 추정 비용 · 시간을 한 줄로 남긴다. 실행끼리 비교하는 표가 된다." },
  ],

  // 3. 개선 루프
  loop: [
    { title: "과제 세트 고정", body: "실제로 시키고 싶은 일과 정답 판정 방법. 채점기부터 검증한다." },
    { title: "기준선 측정", body: "현재 하네스(v0)로 돌려 점수·비용·시간을 기록한다." },
    { title: "기록 읽기", body: "점수가 아니라 행동을 본다. 무엇을 확인했고 무엇을 건너뛰었나." },
    { title: "레버 하나 변경", body: "원인에 맞춰 한 가지만 바꾼다(v1). 두 개를 바꾸면 무엇이 효과였는지 모른다." },
    { title: "반복 재측정", body: "같은 과제로 여러 번. 같은 설정도 결과가 흔들리니 차이가 그 흔들림보다 큰지 본다." },
  ],

  // 4. 실험 기록 (results/summary.tsv + trace)
  experiments: [
    {
      id: "todo-web · v0 · a", task: "todo-web", config: "v0", passed: 10, total: 10, turns: 4, cost: 0.0564, wall: 18,
      trace: ["Write index.html", "Write style.css", "Write app.js", "💬 완료 — 브라우저나 테스트로 확인하지 않음"],
      note: "기준선. 파일 3개를 쓰고 바로 끝냈다. 한 번도 실행해 보지 않았는데 만점 — 과제가 쉽고 명세가 정확했기 때문.",
    },
    {
      id: "todo-web · v1 · a", task: "todo-web", config: "v1", passed: 10, total: 10, turns: 5, cost: 0.0824, wall: 26,
      trace: ["Write index.html", "Write style.css", "Write app.js", "Bash node 로 DOM 흉내 낸 임시 테스트 실행 (/tmp)", "💬 요구사항별 대응표 + 검증 결과 + 확인 못 한 것(디자인) 보고"],
      note: "자기 검증 지시를 넣자 행동이 바뀌었다: 테스트를 만들어 돌리고, 임시 파일은 작업 폴더 밖에 두었다. 점수는 같고 한 턴·8초 더 들었다.",
    },
    {
      id: "todo-web · v0 · b", task: "todo-web", config: "v0", passed: 10, total: 10, turns: 4, cost: 0.0404, wall: 18,
      trace: ["Write index.html", "Write style.css", "Write app.js", "💬 완료 — 실행해 보지 않음"],
      note: "반복 측정. 행동은 a 와 똑같았지만 비용은 $0.056 → $0.040 으로 약 30% 차이. v1 의 '+46%' 결론을 보류하게 만든 실행.",
    },
    {
      id: "todo-vague · v0 · a", task: "todo-vague", config: "v0", passed: 0, total: 10, turns: 5, cost: 0.0642, wall: 22,
      trace: ["Bash ls -la /workspace (빈 폴더 확인)", "Write index.html", "Write style.css", "Write app.js", "💬 완료 — 실행해 보지 않음"],
      note: "과제를 한 줄(“Todo 웹사이트를 만들어줘”)로 바꿨다. 필터·편집·일괄 삭제까지 더 많이 만들었지만 id 가 #input, #list 라서 채점기가 요소를 못 찾아 0점.",
    },
    {
      id: "todo-vague · v0 · b", task: "todo-vague", config: "v0", passed: 0, total: 10, turns: 5, cost: 0.0458, wall: 21,
      trace: ["Bash ls -A /workspace", "Write index.html", "Write style.css", "Write app.js", "💬 완료 — 더블클릭 편집 등 추가 기능 소개"],
      note: "a 와 거의 같은 id·기능. 명세가 비면 무작위가 아니라 모델의 '기본값'으로 채워진다 — 일관되지만 우리가 원한 기본값은 아니다.",
    },
  ],

  configs: [
    { id: "v0", name: "기준선", body: "추가 지시 없음. Claude Code 기본 상태 그대로." },
    { id: "v1", name: "자기 검증", body: "끝내기 전에 요구사항 대응표 작성 → 실제로 테스트 실행 → 임시 파일 정리 → 확인 못 한 것 보고." },
  ],

  // 5. 교훈
  lessons: [
    { title: "에이전트 = 모델 + 하네스", body: "같은 모델이라도 지시·도구·환경·검증이 바뀌면 결과가 달라진다. 하네스 엔지니어링은 모델 바깥을 설계하고 측정하며 개선하는 일.", ref: "" },
    { title: "채점기부터 검증한다", body: "정답 예시는 10/10, 빈 폴더는 0점, 일부러 망가뜨린 코드는 망가진 2개 항목만 실패하는 것을 먼저 확인했다. 채점기가 틀리면 모든 결론이 틀린다.", ref: "" },
    { title: "격리는 안전이자 재현성", body: "컨테이너는 실수를 가두는 동시에 매 실행을 같은 출발선에 세운다. 그래야 두 실행을 공정하게 비교할 수 있다.", ref: "" },
    { title: "점수보다 기록", body: "기준선은 검증 없이 만점을 받았다. 점수만 보면 알 수 없고, 기록을 읽어야 '운 좋게 통과'인지 '확인하고 통과'인지 보인다.", ref: "todo-web · v0 · a" },
    { title: "한 번에 레버 하나", body: "v0 → v1 에서 시스템 프롬프트 한 가지만 바꿨기 때문에, 테스트를 돌리게 된 원인을 그 지시로 돌릴 수 있었다.", ref: "todo-web · v1 · a" },
    { title: "반복 측정 없이는 결론도 없다", body: "같은 v0 도 비용이 약 30% 흔들렸다. 차이가 이 흔들림보다 커야 의미가 있다. 실행 1~2번으로 단정하지 않는다.", ref: "todo-web · v0 · b" },
    { title: "천장 효과", body: "과제가 너무 쉬우면 모든 설정이 만점이라 차이가 점수에 드러나지 않는다. 하네스를 비교하려면 에이전트가 실패하는 과제가 필요하다.", ref: "" },
    { title: "명세는 계약이다 (평가 타당성)", body: "모호한 명세에서 에이전트는 더 많이 만들었지만 0점. 실패 원인은 능력이 아니라 명세와 채점기의 불일치. 점수가 낮을 때 에이전트보다 과제와 채점기를 먼저 의심한다.", ref: "todo-vague · v0 · a" },
    { title: "빈칸은 모델의 기본값으로 채워진다", body: "두 번의 모호한 실행이 거의 같은 이름과 기능을 골랐다. 일관되지만 우리 의도는 아니다. 원하는 기본값이 있다면 명세나 환경으로 알려줘야 한다.", ref: "todo-vague · v0 · b" },
  ],

  // 6. 다음 공부 로드맵 (체크 상태는 이 브라우저에 저장)
  roadmap: [
    { id: "env", title: "격리 실행 환경 구축", lever: "권한·격리", q: "에이전트가 망가뜨려도 괜찮은 곳은 어디인가?", done: true },
    { id: "task", title: "과제 + 채점기 + 채점기 검증", lever: "검증·채점", q: "무엇을 '성공'이라 부를 것인가?", done: true },
    { id: "v1", title: "자기 검증 지시 (v1)", lever: "지시·컨텍스트", q: "부탁하면 행동이 바뀌는가?", done: true },
    { id: "repeat", title: "반복 측정", lever: "기록·관찰", q: "같은 설정은 얼마나 흔들리는가?", done: true },
    { id: "spec", title: "명세의 힘 (모호한 과제)", lever: "지시·컨텍스트", q: "점수는 모델 덕인가 명세 덕인가?", done: true },
    { id: "context", title: "계약을 환경으로 전달", lever: "지시·컨텍스트", q: "프롬프트는 한 줄 그대로, 작업 폴더에 테스트 파일만 두면 스스로 맞출까?", done: false },
    { id: "feedback", title: "피드백 도구 주기", lever: "도구", q: "에이전트가 직접 돌릴 수 있는 검사 명령이 있으면 성공률이 오를까?", done: false },
    { id: "hook", title: "지시 vs 강제 (Stop 훅)", lever: "실행 루프", q: "'테스트해라'는 부탁과, 테스트 실패 시 끝낼 수 없게 막는 훅의 차이는?", done: false },
    { id: "hard", title: "어려운 과제로 천장 효과 해소", lever: "검증·채점", q: "필터·편집처럼 얽힌 요구사항에서 v0 와 v1 의 차이가 점수로 보일까?", done: false },
    { id: "model", title: "모델·비용 트레이드오프", lever: "실행 루프", q: "좋은 하네스는 작은 모델의 부족함을 얼마나 메우나?", done: false },
    { id: "judge", title: "AI 심사위원 (LLM-as-judge)", lever: "검증·채점", q: "자동 채점이 못 보는 디자인·코드 품질을 기준표로 평가할 수 있을까?", done: false },
    { id: "multi", title: "역할 나누기 (계획·실행·리뷰)", lever: "실행 루프", q: "한 에이전트보다 역할을 나눈 여러 에이전트가 나은 지점은?", done: false },
  ],

  glossary: [
    { t: "하네스", en: "harness", d: "모델을 감싸 실제로 일하게 만드는 장치 전체. 지시, 도구, 실행 루프, 권한, 검증, 기록." },
    { t: "런타임 하네스", en: "runtime harness", d: "에이전트가 실제로 그 안에서 일하는 하네스. Claude Code 자체가 하나의 런타임 하네스다." },
    { t: "평가 하네스", en: "evaluation harness", d: "런타임 하네스를 측정하기 위한 장치. 과제, 격리 실행, 채점기, 기록, 비교. 이번에 만든 ~/harness 가 이것." },
    { t: "과제", en: "task", d: "에이전트에게 주는 일과 그 성공 기준의 묶음. 실험 동안 고정한다." },
    { t: "채점기", en: "grader", d: "결과물이 성공 기준을 만족하는지 자동으로 판정하는 프로그램." },
    { t: "정답 예시", en: "reference solution", d: "채점기 자체가 올바른지 확인하려고 사람이 만든 정답. 에이전트에게는 보이지 않는다." },
    { t: "뮤턴트 검사", en: "mutation check", d: "정답을 일부러 망가뜨려 채점기가 정확히 그 부분만 잡아내는지 보는 방법." },
    { t: "기준선", en: "baseline", d: "아무것도 바꾸지 않은 상태의 측정값. 모든 비교의 출발점." },
    { t: "레버", en: "lever", d: "하네스에서 바꿀 수 있는 하나의 요소. 실험마다 하나만 움직인다." },
    { t: "트레이스", en: "trace / transcript", d: "에이전트의 생각·도구 호출·결과를 순서대로 남긴 기록." },
    { t: "천장 효과", en: "ceiling effect", d: "과제가 너무 쉬워 모든 조건이 만점이 되어 차이가 보이지 않는 현상." },
    { t: "분산", en: "variance", d: "같은 조건에서도 실행마다 결과가 흔들리는 정도. 반복 측정으로 크기를 안다." },
    { t: "평가 타당성", en: "evaluation validity", d: "채점이 정말 측정하려던 것을 측정하는가. 명세에 없는 것을 채점하면 타당성이 깨진다." },
    { t: "컨텍스트 엔지니어링", en: "context engineering", d: "프롬프트 문장뿐 아니라 파일·테스트·문서 등 에이전트가 보는 환경 전체를 설계하는 일." },
    { t: "헤드리스 실행", en: "headless (-p)", d: "사람 없이 프롬프트 하나로 끝까지 실행하는 모드. 자동화·반복 측정에 쓴다." },
    { t: "훅", en: "hook", d: "특정 시점(도구 실행 전후, 종료 직전 등)에 하네스가 자동으로 실행하는 명령. 모델의 선택이 아니라 하네스가 보장한다." },
    { t: "LLM 심사위원", en: "LLM-as-judge", d: "다른 모델이 기준표를 가지고 결과물을 평가하는 방식. 자동 채점이 어려운 품질 평가에 쓴다." },
    { t: "샌드박스", en: "sandbox", d: "에이전트의 행동이 바깥에 영향을 주지 못하게 가둔 실행 공간. 여기서는 Docker 컨테이너." },
  ],

  commands: [
    { t: "이미지 빌드", c: "docker build -t harness:latest .", n: "Dockerfile 을 고쳤을 때" },
    { t: "실험 1회 실행", c: "bin/run-task.sh todo-web v1 a", n: "과제 · 설정 · 라벨" },
    { t: "기록 요약 보기", c: "bin/trace.py latest", n: "도구 호출 순서 + 최종 메시지" },
    { t: "실시간으로 따라 보기", c: "bin/trace.py latest --follow", n: "실행 중 다른 창에서" },
    { t: "감시 창 띄우기", c: "bin/watch.sh", n: "새 실행을 자동으로 따라감" },
    { t: "실행 비교표", c: "python3 bin/summarize.py", n: "점수 · 턴 · 비용 · 시간" },
    { t: "채점만 다시", c: "bin/grade.sh todo-web results/<id>/workspace", n: "채점기를 고쳤을 때" },
    { t: "격리된 셸", c: "./run.sh work/demo", n: "컨테이너 안을 직접 둘러보기" },
  ],

  tree: `harness/
├─ Dockerfile          에이전트 이미지 (Claude Code + Node + Python + git)
├─ run.sh              격리 실행: 작업 폴더 하나만 연결, 자원 제한
├─ .env                인증 토큰 (git 제외)
├─ grader/Dockerfile   채점 이미지 (jsdom)
├─ tasks/
│  ├─ todo-web/        prompt.md · check.mjs · reference/
│  └─ todo-vague/      prompt.md (한 줄) · check.mjs → todo-web 과 공유
├─ configs/
│  ├─ v0/              기준선 (추가 지시 없음)
│  └─ v1/system.md     자기 검증 지시
├─ bin/
│  ├─ run-task.sh      실행 → 채점 → 기록
│  ├─ grade.sh         격리 채점
│  ├─ trace.py         기록 읽기 (--follow 실시간)
│  ├─ watch.sh         감시 창
│  └─ summarize.py     비교표
└─ results/<id>/       workspace · transcript.jsonl · grade.json`,
};
