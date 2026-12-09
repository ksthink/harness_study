(() => {
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const STEPS = ['준비', '작업 지시', '역할 부여', '실행 보기', '결과·검증'];
const NAME = {harness:'하네스', planner:'계획', builder:'구현', reviewer:'검토'};
const S = {step:0, ex:false, role:'planner', scen:'real', seen:new Set([0])};
let timer = null;

const RULES = `/workspace/won.js 에 toKoreanWon(n) 을 만들어 내보내라.
0 ~ 999999999999 정수를 한글 금액으로.

규칙
1. 끝에 '원'. 0 은 '영원'.
2. 큰 단위는 만, 억.
3. 천·백·십 앞의 '일'은 생략.
4. 만·억 묶음이 1이면 '일'을 쓴다.
5. 0 인 자리·묶음은 읽지 않는다.
6. 띄어쓰기 없음.
7. 정수 아님·음수·범위 초과 → Error`;
const EXAMPLES = `

<mark>예시
- 10000 → 일만원
- 100010000 → 일억일만원
- 1.5 → Error  …</mark>`;

const TREE = [
  ['harness/', '하네스 전체. 에이전트를 감싸는 틀', 0],
  ['run.sh', '<b>격리 실행기</b>. 에이전트를 컨테이너 안에서만 움직이게 함', 1],
  ['roles/', '<b>역할 지시문</b>. 계획·구현·검토가 각각 받을 지침', 1],
  ['tasks/', '<b>과제 + 검사</b>. 무엇을 만들지, 무엇으로 확인할지', 1],
  ['bin/run-team.sh', '<b>지휘자</b>. 순서, 넘겨주기, 되돌리기, 중단을 정함', 1],
  ['bin/team-watch.py', '<b>실시간 보기</b>. 모든 역할의 움직임을 한 화면에', 1],
  ['results/', '<b>기록</b>. 실행마다 로그·결과물·보고서가 남음', 1],
];
const ROLES = {
  planner:{t:'계획 담당', q:'TASK.md 를 읽고 할 일과 완료 기준을 적어라. 코드는 쓰지 않는다.',
    tools:['Read','Glob','Grep'], no:['Write','Edit','Bash'], perm:'📖 읽기 전용', in:'TASK.md', out:'PLAN.md'},
  builder:{t:'구현 담당', q:'TASK.md 와 PLAN.md 를 따라 구현하고, 완료 기준을 직접 돌려본 뒤 끝내라.',
    tools:['Read','Write','Edit','Bash','Glob','Grep'], no:[], perm:'✏️ 읽기 + 쓰기', in:'TASK.md, PLAN.md', out:'won.js'},
  reviewer:{t:'검토 담당', q:'규칙을 하나씩 결과물과 대조하라. 마지막 줄은 VERDICT: PASS 또는 FAIL.',
    tools:['Read','Glob','Grep','Bash'], no:['Write','Edit'], perm:'📖 읽기 전용 (실행만 가능)', in:'TASK.md, won.js', out:'판정'},
};
const EV_GUIDE = {
  handoff:'<b>넘겨주기</b>: 계획 담당의 답을 하네스가 PLAN.md 파일로 저장해 다음 역할에 건넨다. 역할끼리 직접 대화하지 않고 <b>파일로 주고받는다</b>.',
  check:'<b>자동 검사</b>: 하네스가 직접 돌리는 테스트. 싸고 빠르니 <b>검토보다 먼저</b>. 실패하면 검토를 건너뛰고 바로 되돌린다.',
  verdict:'<b>판정</b>: 검토 담당의 마지막 줄(VERDICT)을 하네스가 읽고 다음 행동을 정한다.',
  feedback:'<b>되돌리기</b>: 지적 사항을 구현 담당의 <b>같은 세션</b>에 이어서 보낸다. 앞의 작업 맥락을 기억한 채 고친다.',
  final:'<b>최종 채점</b>: 에이전트가 한 번도 못 본 숨겨진 테스트 17개. 팀이 스스로 통과라고 한 것을 <b>밖에서 다시 확인</b>한다.',
  stop:'<b>중단 장치</b>: 최대 라운드에 닿으면 멈추고 사람에게 넘긴다. 끝없는 루프와 비용 폭주를 막는다.',
};

function steps() {
  $('#steps').innerHTML = STEPS.map((s, i) =>
    `<button data-i="${i}" ${i===S.step?'aria-current="step"':''} class="${S.seen.has(i)&&i!==S.step?'done':''}"><b>${i+1}</b>${s}</button>`).join('');
  $('#prev').disabled = S.step === 0;
  $('#next').textContent = S.step === 4 ? '처음으로 ↺' : '다음 →';
}
const guide = h => `<div class="guide" id="guide"><div>${h}</div></div>`;

function stage() {
  clearInterval(timer);
  const st = $('#stage');
  if (S.step === 0) {
    st.innerHTML = `<h2>1. 작업장 준비</h2><p class="lead">하네스는 폴더 하나에서 시작해요. 눌러 보세요.</p>
      <div class="tree">${TREE.map(([n, d, ind], i) => `<button class="${ind?'in':''}" data-t="${i}">${n}</button>`).join('')}</div>
      ${guide('시작 순서: <b>격리된 작업장</b> → <b>과제와 검사</b> → <b>역할</b> → <b>지휘 스크립트</b>. 에이전트보다 <b>틀</b>을 먼저 만든다.')}`;
    st.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      st.querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', x === b));
      $('#guide').outerHTML = guide(TREE[b.dataset.t][1]);
    });
  }
  if (S.step === 1) {
    st.innerHTML = `<h2>2. 작업 지시</h2><p class="lead">에이전트가 받는 건 이 문서 한 장(TASK.md)뿐이에요.</p>
      <div class="toggle">예시 <span class="seg"><button data-ex="1" aria-pressed="${S.ex}">넣기</button><button data-ex="0" aria-pressed="${!S.ex}">빼기</button></span></div>
      <pre class="doc">${esc(RULES)}${S.ex ? EXAMPLES : ''}</pre>
      ${guide(S.ex
        ? '<b>예시</b> = 에이전트가 스스로 확인할 재료. 넣으면 혼자서도 테스트하며 만든다.'
        : '좋은 지시 = <b>무엇을</b> + <b>규칙</b> + <b>완료 기준</b>. 예시를 빼면? → 다음 단계의 <b>계획 담당</b>이 완료 기준을 직접 만든다. 실제 실행은 이 버전으로 했어요.')}`;
    st.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => { S.ex = b.dataset.ex === '1'; stage(); });
  }
  if (S.step === 2) {
    const r = ROLES[S.role];
    st.innerHTML = `<h2>3. 역할 부여</h2><p class="lead">같은 모델, 다른 지시문·도구·권한. 카드를 눌러 보세요.</p>
      <div class="roles">${Object.entries(ROLES).map(([k, v]) => `<button class="role" data-r="${k}" style="--c:var(--${k})" aria-pressed="${k===S.role}">
        <h3>${v.t}</h3><span class="k">도구</span><span class="chips">${v.tools.map(t=>`<span class="chip">${t}</span>`).join('')}${v.no.map(t=>`<span class="chip no">${t}</span>`).join('')}</span>
        <span class="k">권한</span><span class="perm">${v.perm}</span><span class="k">받는 것 → 내는 것</span><span class="perm">${v.in} → <b>${v.out}</b></span></button>`).join('')}</div>
      <div class="guide"><div><b>${r.t} 지시문</b><br>“${esc(r.q)}”</div></div>
      ${S.role==='planner' ? `<details style="margin-top:10px"><summary>실제로 만든 PLAN.md 보기</summary><pre class="doc" style="margin-top:8px">${esc(TEAM.real.plan)}</pre></details>` : ''}
      ${guide(S.role==='reviewer'
        ? '검토 담당은 <b>고칠 수 없다</b>. 만든 사람이 스스로 채점하는 일을 막으려는 <b>권한 분리</b>.'
        : S.role==='planner'
        ? '계획 담당은 <b>쓰기 도구가 없다</b>. 계획에만 집중하고, 완료 기준(테스트 목록)을 만들어 낸다.'
        : '구현 담당만 <b>파일을 바꿀 수 있다</b>. 바꿀 수 있는 역할이 하나여야 누가 무엇을 했는지 분명하다.')}`;
    st.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { S.role = b.dataset.r; stage(); });
  }
  if (S.step === 3) {
    const sc = TEAM[S.scen];
    st.innerHTML = `<h2>4. 실행 보기</h2><p class="lead">서버에서는 이 명령 두 개로 돌리고 지켜봐요.</p>
      <pre class="cmd">bin/run-team.sh korean-won-noex   # 실행
$ bin/team-watch.py latest          # 실시간 보기</pre>
      <div class="bar"><span class="seg">${['real','practice'].map(k=>`<button data-s="${k}" aria-pressed="${k===S.scen}">${TEAM[k].label}</button>`).join('')}</span>
        <button class="go" id="play">▶ 재생</button><button class="ghost" id="skip">끝까지</button>
        <span class="badge ${sc.real?'real':''}">${sc.real?'실제 기록':'예시'}</span><span class="clock" id="clock">0s</span></div>
      <div class="lanes">${['harness','planner','builder','reviewer'].map(r=>`<div class="lane" id="L-${r}" style="--c:var(--${r})"><h4>${NAME[r]}<span id="N-${r}"></span></h4><p id="P-${r}">대기</p></div>`).join('')}</div>
      <div class="log" id="log"></div>
      ${guide('하네스 레인은 <b>지휘자</b>예요. 누구를 언제 부를지, 결과를 어디로 보낼지 정해요. 재생을 눌러 보세요.')}`;
    st.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { S.scen = b.dataset.s; stage(); });
    $('#play').onclick = () => play(false);
    $('#skip').onclick = () => play(true);
  }
  if (S.step === 4) {
    const sc = TEAM[S.scen], ev = sc.events;
    const checks = ev.filter(e => e.k==='check'), verd = ev.filter(e => e.k==='verdict');
    const rounds = Math.max(...ev.map(e => e.n));
    const cost = {}, turns = {};
    ev.filter(e => e.k==='done').forEach(e => { cost[e.r]=(cost[e.r]||0)+e.cost; turns[e.r]=(turns[e.r]||0)+e.turns; });
    const tot = Object.values(cost).reduce((a,b)=>a+b,0), sec = ev[ev.length-1].t;
    const ok = s => /✓/.test(s);
    st.innerHTML = `<h2>5. 결과와 검증</h2><p class="lead">${sc.label} · ${rounds}라운드 · ${Math.round(sec)}초 <span class="badge ${sc.real?'real':''}">${sc.real?'실제 기록':'예시'}</span></p>
      <div class="gates">
        <div class="gate"><span class="ic">🛠</span><b>구현 담당의 자기 확인</b><small>PLAN.md 완료 기준을 직접 실행</small><span class="v">${rounds}회</span></div>
        <div class="arrow">↓</div>
        <div class="gate"><span class="ic">🧪</span><b>자동 검사</b><small>하네스가 돌리는 테스트 8개</small><span class="v">${checks.map(c=>`<span class="${ok(c.x)?'ok':'bad'}">${ok(c.x)?'✓':'✗'}</span>`).join(' ')}</span></div>
        <div class="arrow">↓</div>
        <div class="gate"><span class="ic">⚖</span><b>검토 담당의 판정</b><small>규칙을 하나씩 대조, 고칠 권한 없음</small><span class="v">${verd.map(c=>`<span class="${ok(c.x)?'ok':'bad'}">${ok(c.x)?'PASS':'FAIL'}</span>`).join(' → ')}</span></div>
        <div class="arrow">↓</div>
        <div class="gate"><span class="ic">🏁</span><b>최종 채점 (숨겨진 테스트)</b><small>팀이 한 번도 못 본 17개</small><span class="v ok">${sc.grade[0]}/${sc.grade[1]}</span></div>
      </div>
      <table><tr><th>역할</th><th>턴</th><th>비용</th></tr>
      ${Object.keys(cost).map(r=>`<tr><td>${NAME[r]}</td><td>${turns[r]}</td><td>$${cost[r].toFixed(3)}</td></tr>`).join('')}
      <tr><th>합계</th><th>${Object.values(turns).reduce((a,b)=>a+b,0)}</th><th>$${tot.toFixed(3)}</th></tr></table>
      ${guide(sc.real
        ? '검증은 <b>겹겹이</b>: 자기 확인 → 자동 검사 → 다른 역할의 검토 → 숨겨진 채점. 이번엔 한 번에 통과했지만, 역할을 나눈 만큼 <b>비용은 약 2.7배</b>(혼자 $0.036 → 팀 $0.095)예요.'
        : '검토가 <b>자동 검사가 놓친 것</b>(범위 초과)을 잡아냈어요. 되돌리기 한 번으로 고쳐졌어요. 이게 <b>루프의 가치</b>예요.')}
      <p class="lead" style="margin-top:14px">${S.scen==='real'?'4단계에서 <b>반려 연습</b>을 골라 실패했을 때의 흐름도 보세요.':'4단계의 <b>실제 실행</b>과 비교해 보세요.'}</p>`;
  }
}

function play(skip) {
  clearInterval(timer);
  const ev = TEAM[S.scen].events, log = $('#log'); log.innerHTML = '';
  const tools = {}; ['harness','planner','builder','reviewer'].forEach(r => { $('#P-'+r).textContent='대기'; $('#N-'+r).textContent=''; $('#L-'+r).classList.remove('on'); });
  let i = 0, t = 0;
  const show = e => {
    const r = e.r; tools[r] = (tools[r]||0) + (e.k==='tool'?1:0);
    document.querySelectorAll('.lane').forEach(l => l.classList.toggle('on', l.id==='L-'+(e.k==='start'?e.x.split(' ')[0]:r)));
    const txt = e.k==='done' ? `끝 · ${e.turns}턴 · $${e.cost}` : e.x.split('\n')[0];
    $('#P-'+r).textContent = txt.slice(0, 70);
    if (tools[r]) $('#N-'+r).textContent = `🔧${tools[r]}`;
    log.insertAdjacentHTML('beforeend', `<div><span class="t">${String(Math.round(e.t)).padStart(3)}s </span><span class="${r}">${NAME[r]}</span> ${esc(txt.slice(0,120))}</div>`);
    log.scrollTop = log.scrollHeight;
    $('#clock').textContent = Math.round(e.t) + 's';
    if (EV_GUIDE[e.k]) $('#guide').outerHTML = guide(EV_GUIDE[e.k]);
  };
  if (skip) { ev.forEach(show); return; }
  timer = setInterval(() => {
    t += 0.5;
    while (i < ev.length && ev[i].t <= t) show(ev[i++]);
    if (i >= ev.length) clearInterval(timer);
  }, 160);
}

function go(i) { S.step = (i + 5) % 5; S.seen.add(S.step); steps(); stage(); window.scrollTo({top:0, behavior:'smooth'}); }
$('#steps').onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.i); };
$('#prev').onclick = () => go(S.step - 1);
$('#next').onclick = () => go(S.step + 1);
steps(); stage();
})();
