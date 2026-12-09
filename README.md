# 하네스 공부 노트

하네스 엔지니어링(모델 바깥을 설계·측정·개선하는 일)을 직접 실험하며 배우는 개인 공부 사이트.

사이트: https://blog.metaphr.dev/harness_study/

## 페이지
- `index.html` — **하네스 시뮬레이터**. 과제 3개(Todo 만들기 · 버그 고치기 · 디스크 정리) × 스위치 3개(명세 · 스스로 확인 · 격리 환경)를 바꿔 실행하고, 에이전트가 일하는 모습을 실시간 콘솔로 본 뒤 채점 결과와 이유를 확인한다.
- `notes.html` — 자세한 공부 노트 (개념 도면, 실행 흐름, 실제 실험 기록, 교훈, 로드맵, 용어).

## 파일
- `assets/sim-data.js` — 시뮬레이터 내용: 과제, 스위치, 조합별 에이전트 단계(`steps`)·채점(`grade`)·이유(`why`). `real: true` 는 실제로 돌려본 결과.
- `assets/sim.js`, `assets/sim.css` — 시뮬레이터 동작과 디자인.
- `assets/data.js` — 공부 노트 내용. 새 실험은 여기 `experiments` 에 추가.
- `assets/app.js`, `assets/style.css` — 공부 노트 동작과 디자인.

빌드 과정 없음. push 하면 GitHub Pages 가 그대로 배포한다.
