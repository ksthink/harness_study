(() => {
const $ = s => document.querySelector(s);
const wait = ms => new Promise(r => setTimeout(r, ms));
const MAX = 3;
const COST = {planner: .024, builder: .035, fix: .016, reviewer: .035, check: 0};
const NAME = {planner:'계획', builder:'구현', reviewer:'검토', harness:'하네스', you:'나(하네스)'};
// 숨겨진 버그: decimal(1.5 → Error 누락)은 자동 검사가 잡고, range(범위 초과)는 검토만 잡는다
let G;

function reset() {
  G = {round: 0, cost: 0, bugs: new Set(), log: [], notes: []};
  $('#game').innerHTML = `<div class="feed" id="feed"></div><div id="slot"></div>`;
  hud(); run();
}
function hud(status = '진행 중') {
  $('#hud').innerHTML = `라운드 <b>${G.round}/${MAX}</b> · 비용 <b>$${G.cost.toFixed(3)}</b> · 상태 <b>${status}</b>`;
}
async function say(role, text, ms = 450) {
  await wait(ms);
  $('#feed').insertAdjacentHTML('beforeend', `<div><span class="${role}">${NAME[role]}</span> ${text}</div>`);
  $('#feed').scrollTop = 1e9;
}
function ask(title, sub, opts, extra = '') {
  return new Promise(res => {
    $('#slot').innerHTML = `<div class="ask"><h3>🎛 ${title}</h3><p>${sub}</p>${extra}<div class="choices">${
      opts.map((o, i) => `<button data-i="${i}">${o.t}<small>${o.s}</small></button>`).join('')}</div></div>`;
    $('#slot').querySelectorAll('button').forEach(b => b.onclick = () => {
      const o = opts[b.dataset.i]; $('#slot').innerHTML = '';
      G.notes.push({good: o.good, t: `${title} → <b>${o.t}</b>. ${o.why}`});
      say('you', o.t, 0); res(o.k);
    });
  });
}
const pay = (k) => { G.cost += COST[k]; hud(); };

async function builder(fix) {
  G.round++; hud();
  if (G.round > MAX) return false;
  await say('harness', `구현 담당 호출 (라운드 ${G.round})`);
  await say('builder', fix ? 'Edit /workspace/won.js — 지적 사항 수정' : 'Read TASK.md, PLAN.md');
  if (!fix) await say('builder', 'Write /workspace/won.js');
  await say('builder', 'Bash node -e "…완료 기준 확인…"');
  pay(fix ? 'fix' : 'builder');
  return true;
}
async function check() {
  await say('harness', '자동 검사 실행 (테스트 8개)');
  const fail = G.bugs.has('decimal');
  await say('harness', fail ? '자동 검사 ✗ 7/8 — 1.5 가 Error 를 던지지 않음' : '자동 검사 ✓ 8/8', 600);
  return !fail;
}
async function reviewer() {
  await say('harness', '검토 담당 호출 (읽기 전용)');
  await say('reviewer', 'Read TASK.md · Bash node -e "…규칙 7개 대조…"', 700);
  pay('reviewer');
  const found = [...G.bugs];
  if (!found.length) { await say('reviewer', 'VERDICT: PASS'); return []; }
  for (const b of found) await say('reviewer', b === 'range' ? '- 1000000000000 → 기대 Error / 실제 \'일조원\'' : '- 1.5 → 기대 Error / 실제 \'일원\'');
  await say('reviewer', 'VERDICT: FAIL');
  return found;
}

async function run() {
  await say('harness', '과제 접수: korean-won (예시 없는 버전)', 200);
  await say('harness', '계획 담당 호출 (읽기 전용)');
  await say('planner', 'Read /workspace/TASK.md');
  pay('planner');
  await say('planner', 'PLAN.md 작성 완료 — 완료 기준 12개');

  // 갈림길 1: 계획 검토
  const p = await ask('계획이 도착했어요', '완료 기준을 훑어보니 <b>에러 규칙(7번)</b>에 대한 항목이 없어요.', [
    {k:'pass', t:'그대로 넘기기', s:'빠르게 진행', good:false, why:'빠진 기준은 그대로 빈틈이 돼요. 계획 단계의 구멍은 뒤에서 더 비싸게 메워요.'},
    {k:'fix', t:'완료 기준 2줄 추가하고 넘기기', s:'1.5 → Error, 1000000000000 → Error', good:true, why:'사람이 계획에 개입하는 게 가장 싼 품질 관리예요 (사람 승인 게이트).'},
  ], `<pre class="doc">## 완료 기준
- 0 → 영원
- 10000 → 일만원
- 100010000 → 일억일만원
- …(9개 더)</pre>`);
  if (p === 'pass') G.bugs = new Set(['decimal', 'range']);
  await say('harness', 'PLAN.md 저장 → 구현 담당에게 전달');

  let fix = false, feedback = null;
  while (true) {
    if (!await builder(fix)) { await say('harness', `최대 ${MAX}라운드 초과 → 자동 중단`); G.stopped = true; break; }
    if (feedback) feedback.forEach(b => G.bugs.delete(b));
    let ok = await check();
    if (!ok) {
      const c = await ask('자동 검사에서 실패했어요', '1개 실패 (1.5 → Error). 어떻게 할까요?', [
        {k:'back', t:'실패 내용을 구현 담당에게 되돌리기', s:'같은 세션에 이어서 전달', good:true, why:'싼 검사에서 실패하면 바로 되돌리는 게 기본이에요.'},
        {k:'review', t:'무시하고 검토 담당에게 넘기기', s:'검토가 알아서 보겠지', good:false, why:'검토는 비싸요. 이미 아는 실패를 비싼 단계로 넘기면 돈만 더 들어요.'},
        {k:'stop', t:'여기서 중단', s:'사람이 직접 처리', good:false, why:'되돌리면 고칠 수 있는 실패였어요. 중단은 반복해도 안 될 때 써요.'},
      ]);
      if (c === 'stop') { G.stopped = true; break; }
      if (c === 'back') { fix = true; feedback = ['decimal']; await say('harness', '실패 내용 → 구현 담당 (--resume)'); continue; }
    }
    const found = await reviewer();
    if (!found.length) break;
    const r = await ask('검토 담당이 반려했어요', `지적 ${found.length}개. 남은 라운드 ${MAX - G.round}회.`, [
      {k:'back', t:'지적 사항을 되돌려 다시 시키기', s:'라운드 1회 사용', good:true, why:'판정을 따르는 게 검토 역할을 둔 이유예요.'},
      {k:'force', t:'내가 통과 처리하기', s:'시간이 없으니 이대로', good:false, why:'판정을 무시하면 검토가 있으나 마나예요. 숨겨진 채점에서 드러나요.'},
      {k:'stop', t:'중단하고 사람에게 넘기기', s:'보고서만 남김', good: G.round >= MAX, why: G.round >= MAX ? '라운드를 다 썼으니 멈추는 게 맞아요 (중단 장치).' : '아직 라운드가 남아 있었어요.'},
    ]);
    if (r === 'force') { G.forced = true; break; }
    if (r === 'stop') { G.stopped = true; break; }
    fix = true; feedback = found; await say('harness', '지적 사항 → 구현 담당 (--resume)');
  }
  await finish();
}

async function finish() {
  const lost = (G.bugs.has('decimal') ? 1 : 0) + (G.bugs.has('range') ? 1 : 0);
  const score = 17 - lost;
  await say('harness', `숨겨진 채점 ${score}/17`, 700);
  hud(G.stopped ? '중단됨' : score === 17 ? '완료 ✓' : '완료 (문제 남음)');
  const lesson = G.forced ? '<b>판정을 무시</b>하면 검증 장치가 있어도 소용없어요.'
    : G.stopped ? '<b>중단</b>은 실패가 아니라 안전 장치예요. 다만 고칠 수 있을 때 멈추면 손해예요.'
    : G.cost < .1 ? '<b>계획 단계에 개입</b>하면 가장 싸게 끝나요.'
    : '되돌리기를 거쳐 끝까지 해냈어요. <b>루프</b>가 일한 거예요.';
  $('#slot').innerHTML = `<div class="ask" style="border-color:var(--line)">
    <div style="display:flex;gap:18px;align-items:baseline;flex-wrap:wrap"><span class="big">${score}<small>/17</small></span>
    <span>라운드 ${Math.min(G.round, MAX)} · $${G.cost.toFixed(3)}</span></div>
    <div class="guide"><div>${lesson}</div></div>
    <div class="review">${G.notes.map(n => `<div class="${n.good ? 'good' : 'meh'}">${n.good ? '👍' : '🤔'} ${n.t}</div>`).join('')}</div>
    <div class="choices" style="margin-top:14px"><button id="again">↺ 다른 선택으로 다시 하기<small>같은 과제, 다른 판단</small></button></div></div>`;
  $('#again').onclick = reset;
}
reset();
})();
