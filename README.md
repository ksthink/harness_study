# 하네스 공부 노트

하네스 엔지니어링(모델 바깥을 설계·측정·개선하는 일)을 직접 실험하며 정리하는 개인 공부 노트.

사이트: https://ksthink.github.io/harness_study/

## 구성
- `index.html` — 페이지 구조
- `assets/data.js` — **모든 내용** (층, 실행 흐름, 실험 기록, 교훈, 로드맵, 용어, 명령어)
- `assets/app.js` — 상호작용 (도면, 단계 재생, 실험 필터, 기록 비교, 로드맵 체크)
- `assets/style.css` — 디자인 (라이트/다크 자동)

## 새 실험을 추가할 때
`assets/data.js` 만 고친다.
1. `experiments` 에 한 줄 추가 (점수·턴·비용·시간은 `python3 bin/summarize.py`, 행동은 `bin/trace.py <run>`)
2. 새로 배운 게 있으면 `lessons` 에 추가 (`ref` 에 근거 실험 id)
3. `roadmap` 의 해당 항목 `done: true`
4. `updated` 날짜 갱신 후 push → GitHub Pages 자동 배포

빌드 과정 없음. 정적 파일 그대로 배포된다.
