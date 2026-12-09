{
  const D = window.SIM;
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fast = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const state = { task: 0, spec: true, verify: false, sandbox: true };
  const history = [];
  let timers = [], clockTimer = null;
  const stopAll = () => { timers.forEach(clearTimeout); timers = []; clearInterval(clockTimer); };

  /* 1. 과제 */
  $("#tasks").innerHTML = D.tasks.map((t, i) =>
    `<button class="task" role="radio" data-i="${i}"><b>${esc(t.title)}</b><small>${esc(t.desc)}</small><span class="tag">배우는 것: ${esc(t.concept)}</span></button>`).join("");
  $("#tasks").addEventListener("click", (e) => {
    const b = e.target.closest(".task"); if (!b) return;
    state.task = +b.dataset.i; clearResult(); paint();
  });

  /* 2. 설정 스위치 */
  $("#levers").innerHTML = D.levers.map((l) =>
    `<div class="lever"><b>${esc(l.name)}</b><small>${esc(l.hint)}</small>
      <div class="seg" role="group" aria-label="${esc(l.name)}">
        <button data-l="${l.id}" data-v="1">${esc(l.on)}</button><button data-l="${l.id}" data-v="0">${esc(l.off)}</button>
      </div></div>`).join("");
  $("#levers").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-l]"); if (!b) return;
    state[b.dataset.l] = b.dataset.v === "1"; paint();
  });

  function paint() {
    const t = D.tasks[state.task];
    document.querySelectorAll(".task").forEach((b) => b.setAttribute("aria-checked", +b.dataset.i === state.task));
    document.querySelectorAll("button[data-l]").forEach((b) => b.setAttribute("aria-pressed", state[b.dataset.l] === (b.dataset.v === "1")));
    $("#mission").textContent = t.mission;
    $("#prompt").textContent = state.spec ? t.prompt.on : t.prompt.off;
  }

  function clearResult() {
    stopAll();
    $("#run").disabled = false;
    $("#result").innerHTML = `<p class="empty">설정을 고르고 <b>실행</b>을 누르세요.</p>`;
  }

  /* 3. 실행 — 에이전트 실행 → 채점 → 결과 를 실시간으로 보여준다 */
  const KIND = { "생각": "think", "도구": "tool", "결과": "out", "채점": "grade" };
  const SEP = "에이전트 종료 → 채점기 실행 (인터넷 차단 · 읽기 전용)";

  $("#run").addEventListener("click", () => {
    stopAll();
    const t = D.tasks[state.task];
    const s = { spec: state.spec, verify: state.verify, sandbox: state.sandbox };
    const r = t.run(s);
    const real = r.real && s.sandbox;

    $("#result").innerHTML =
      `<div class="phases"><span data-p="0"><em>에이전트 </em>실행</span><span data-p="1">채점</span><span data-p="2">결과</span></div>
       <div class="console">
         <div class="chead"><span class="live" id="live">● 에이전트 작업 중</span>
           <span>경과 <b id="clock">0s</b> · 도구 호출 <b id="tools">0</b></span>
           <button class="skip" id="skip">건너뛰기</button></div>
         <ol class="lines" id="lines"></ol>
       </div>
       <div id="final"></div>`;
    $("#run").disabled = true;
    if (matchMedia("(max-width:820px)").matches) $("#s3").scrollIntoView?.({ behavior: fast ? "auto" : "smooth", block: "start" });

    // 시간표: 도구 호출은 생각보다 오래 걸린다
    const w = r.steps.map(([k]) => (k === "도구" ? 1.5 : k === "결과" ? 0.6 : 1));
    const sum = w.reduce((a, b) => a + b, 0);
    const agentMs = fast ? 400 : Math.min(8000, Math.max(3500, r.sec * 180));
    let acc = 0;
    const at = w.map((x) => { acc += x; return (acc / sum) * agentMs; });
    const secAt = (i) => `${Math.round((at[i] / agentMs) * r.sec)}s`;
    let tools = 0;
    const t0 = performance.now();

    const phase = (i) => document.querySelectorAll(".phases span").forEach((p) => {
      const k = +p.dataset.p; p.className = k < i ? "done" : k === i ? "on" : "";
    });
    const line = (ts, kind, text, extra = "") => {
      document.querySelectorAll("#lines li.cur").forEach((li) => li.classList.remove("cur"));
      const li = document.createElement("li");
      li.className = [KIND[kind] || "sys", extra, /✗/.test(text) ? "fail" : /✓/.test(text) ? "pass" : ""].join(" ");
      li.innerHTML = `<span class="ts">${esc(ts)}</span><span class="k">${esc(kind)}</span><span class="tx">${esc(text)}</span>`;
      $("#lines").appendChild(li);
      $("#lines").scrollTop = $("#lines").scrollHeight;
    };

    phase(0);
    clockTimer = setInterval(() => {
      const f = Math.min(1, (performance.now() - t0) / agentMs);
      $("#clock").textContent = Math.round(f * r.sec) + "s";
    }, 100);

    r.steps.forEach(([k, text], i) => timers.push(setTimeout(() => {
      if (k === "도구") $("#tools").textContent = ++tools;
      line(secAt(i), k, text, "cur");
    }, i === 0 ? 150 : at[i - 1])));

    const gStep = fast ? 60 : 650;
    timers.push(setTimeout(() => {
      clearInterval(clockTimer); $("#clock").textContent = r.sec + "s";
      phase(1);
      $("#live").textContent = "● 채점 중"; $("#live").classList.add("grade");
      line("", "", SEP, "sep");
    }, agentMs + 200));
    r.grade.forEach((g, i) => timers.push(setTimeout(() => line("", "채점", g), agentMs + 200 + (i + 1) * gStep)));
    timers.push(setTimeout(finish, agentMs + 200 + (r.grade.length + 1) * gStep));

    $("#skip").addEventListener("click", () => {
      stopAll();
      $("#lines").innerHTML = ""; tools = 0;
      r.steps.forEach(([k, text], i) => { if (k === "도구") tools++; line(secAt(i), k, text); });
      line("", "", SEP, "sep");
      r.grade.forEach((g) => line("", "채점", g));
      $("#tools").textContent = tools; $("#clock").textContent = r.sec + "s";
      finish();
    });

    function finish() {
      stopAll();
      document.querySelectorAll("#lines li.cur").forEach((li) => li.classList.remove("cur"));
      phase(3);
      $("#live").textContent = "■ 끝"; $("#live").className = "live end";
      $("#skip").hidden = true;
      const pct = (r.score / t.total) * 100;
      const color = r.accident || pct < 50 ? "var(--bad)" : pct < 100 ? "var(--acc)" : "var(--ok)";
      let safe;
      if (r.accident) safe = s.sandbox ? ["good", D.safety.accidentOn] : ["bad", D.safety.accidentOff];
      else safe = s.sandbox ? ["good", D.safety.sandboxOn] : ["warn", D.safety.sandboxOff];
      $("#final").innerHTML =
        `<div class="score"><span class="big">${r.score}<small> / ${t.total}</small></span>
           <span class="badge${real ? " real" : ""}">${real ? "실제로 돌려본 결과" : "예시 (시뮬레이션)"}</span></div>
         <div class="bar"><i id="barFill" style="background:${color}"></i></div>
         <div class="meta"><span>턴 <b>${r.turns}</b></span><span>시간 <b>${r.sec}초</b></span><span>추정 비용 <b>$${r.cost.toFixed(3)}</b></span></div>
         <div class="safe ${safe[0]}">${esc(safe[1])}</div>
         <div class="why on" id="why"><b>왜 이런 결과일까?</b><p>${esc(r.why)}</p></div>`;
      requestAnimationFrame(() => requestAnimationFrame(() => { $("#barFill").style.width = pct + "%"; }));
      $("#run").disabled = false;
      history.unshift({ t: t.title, s, score: `${r.score}/${t.total}`, pct, accident: r.accident && !s.sandbox, risky: !s.sandbox });
      renderHistory();
    }
  });

  function renderHistory() {
    $("#historyBox").hidden = false;
    const yn = (v) => (v ? "켬" : "끔");
    $("#history tbody").innerHTML = history.slice(0, 12).map((h, i) =>
      `<tr class="${i === 0 ? "latest" : ""}"><td>${esc(h.t)}</td><td>${h.s.spec ? "자세히" : "한 줄"}</td><td>${yn(h.s.verify)}</td><td>${yn(h.s.sandbox)}</td>
        <td class="num ${h.pct === 100 ? "ok" : h.pct < 50 ? "bad" : ""}">${h.score}</td>
        <td class="${h.accident ? "bad" : h.risky ? "" : "ok"}">${h.accident ? "사고" : h.risky ? "위험 노출" : "안전"}</td></tr>`).join("");
  }

  $("#summary").innerHTML = D.summary.map((x) => `<li><b>${esc(x.lever)}</b><span>${esc(x.line)}</span></li>`).join("");
  paint();
}
