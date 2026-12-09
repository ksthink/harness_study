{
  const S = window.STUDY;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };

  /* ---------- 1. 장치 도면 (층) ---------- */
  const svg = $("#rigSvg"), C = 280, R0 = 72, R1 = 272, n = S.layers.length, th = (R1 - R0) / n;
  let parts = "";
  for (let i = n - 1; i >= 0; i--) {
    const ro = R0 + th * (i + 1), rm = R0 + th * (i + 0.5);
    parts += `<circle class="ring" data-i="${i}" cx="${C}" cy="${C}" r="${ro}" tabindex="-1"></circle>`;
    parts += `<path id="arc${i}" d="M ${C - rm} ${C} A ${rm} ${rm} 0 0 1 ${C + rm} ${C}" fill="none"></path>`;
  }
  parts += `<circle class="core" cx="${C}" cy="${C}" r="${R0 - 6}"></circle>`;
  parts += `<text class="core-t" x="${C}" y="${C}" text-anchor="middle" dominant-baseline="central">모델</text>`;
  S.layers.forEach((l, i) => {
    parts += `<text data-t="${i}" dominant-baseline="central"><textPath href="#arc${i}" startOffset="50%" text-anchor="middle">${esc(l.name)}</textPath></text>`;
  });
  svg.innerHTML = parts;
  $("#layerTabs").innerHTML = S.layers.map((l, i) => `<button class="chip" role="tab" data-i="${i}">${i + 1}. ${esc(l.name)}</button>`).join("");

  function showLayer(i) {
    const l = S.layers[i];
    svg.querySelectorAll(".ring").forEach((r) => r.classList.toggle("on", +r.dataset.i === i));
    svg.querySelectorAll("text[data-t]").forEach((t) => t.classList.toggle("on", +t.dataset.t === i));
    document.querySelectorAll("#layerTabs .chip").forEach((b) => { const on = +b.dataset.i === i; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
    $("#layerPanel").innerHTML =
      `<div class="en">${String(i + 1).padStart(2, "0")} · ${esc(l.en)}</div><h3>${esc(l.name)}</h3><p>${esc(l.what)}</p>` +
      `<div class="ours"><small>우리 서버에서는</small>${esc(l.ours)}</div>` +
      `<ul>${l.levers.map((v) => `<li>${esc(v)}</li>`).join("")}</ul>`;
  }
  svg.addEventListener("click", (e) => { const r = e.target.closest(".ring"); if (r) showLayer(+r.dataset.i); });
  $("#layerTabs").addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (b) showLayer(+b.dataset.i); });
  showLayer(0);

  /* ---------- 2·3. 단계 진행기 ---------- */
  function stepper(listEl, detailEl, items, render, opts = {}) {
    listEl.style.setProperty("--n", items.length);
    listEl.innerHTML = items.map((it, i) => `<button class="step" data-i="${i}"><span class="num">${String(i + 1).padStart(2, "0")}</span><span class="tt">${esc(it.title)}</span></button>`).join("") +
      (opts.loopBack ? `<div class="loop-back">↺ 결론이 다음 가설이 되어 1단계로</div>` : "");
    let cur = 0, timer = null;
    const select = (i) => {
      cur = i;
      listEl.querySelectorAll(".step").forEach((b) => { const k = +b.dataset.i; b.classList.toggle("on", k === i); b.classList.toggle("past", k < i); });
      detailEl.innerHTML = render(items[i], i);
      if (opts.meter) opts.meter.style.width = ((i + 1) / items.length) * 100 + "%";
    };
    const stop = () => { clearInterval(timer); timer = null; if (opts.btn) opts.btn.textContent = opts.label; };
    listEl.addEventListener("click", (e) => { const b = e.target.closest(".step"); if (b) { stop(); select(+b.dataset.i); } });
    if (opts.btn) opts.btn.addEventListener("click", () => {
      if (timer) return stop();
      opts.btn.textContent = "■ 멈춤";
      select(0);
      timer = setInterval(() => { if (cur >= items.length - 1) stop(); else select(cur + 1); }, reduced ? 2400 : 1500);
    });
    select(0);
  }
  stepper($("#flowSteps"), $("#flowDetail"), S.runSteps,
    (s, i) => `<div><span class="k">${i + 1}단계</span><h3>${esc(s.title)}</h3><p style="margin-top:8px">${esc(s.body)}</p></div><div><span class="k">파일·명령</span><code>${esc(s.file)}</code></div>`,
    { btn: $("#flowPlay"), label: "▶ 재생", meter: $("#flowMeter") });
  stepper($("#loopSteps"), $("#loopDetail"), S.loop,
    (s, i) => `<div><span class="k">${i + 1} / ${S.loop.length}</span><h3>${esc(s.title)}</h3><p style="margin-top:8px">${esc(s.body)}</p></div><div><span class="k">이번 공부에서</span>${esc(["todo-web 과제 + 채점기, 정답·빈 폴더·뮤턴트로 채점기 검증", "v0 → 10/10 · 4턴 · 18초", "검증 없이 파일 3개만 쓰고 끝낸 것을 발견", "v1: 시스템 프롬프트에 자기 검증 지시 하나만 추가", "v0 을 한 번 더 → 비용이 약 30% 흔들림 확인"][i] || "")}</div>`,
    { btn: $("#loopPlay"), label: "▶ 한 바퀴", loopBack: true });

  /* ---------- 4. 실험 기록 ---------- */
  const E = S.experiments, maxCost = Math.max(...E.map((e) => e.cost));
  const tasks = ["전체", ...new Set(E.map((e) => e.task))];
  let filter = "전체";
  const open = new Set();
  $("#expFilters").innerHTML = tasks.map((t) => `<button class="chip" data-t="${esc(t)}">${esc(t)}</button>`).join("");
  $("#expFilters").addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (b) { filter = b.dataset.t; renderExp(); } });

  function renderExp() {
    document.querySelectorAll("#expFilters .chip").forEach((b) => b.classList.toggle("on", b.dataset.t === filter));
    const rows = E.filter((e) => filter === "전체" || e.task === filter);
    const groups = {};
    rows.forEach((e) => { (groups[e.task + " · " + e.config] ||= []).push(e); });
    const avg = (a, k) => a.reduce((s, e) => s + e[k], 0) / a.length;
    $("#expAgg").innerHTML = Object.entries(groups).map(([k, a]) =>
      `<div><span class="k">${esc(k)} · ${a.length}회</span><div class="big">${avg(a, "passed").toFixed(0)}<small>/${a[0].total} 평균</small></div><span class="k" style="margin-top:6px">$${avg(a, "cost").toFixed(3)} · ${avg(a, "wall").toFixed(0)}초 · ${avg(a, "turns").toFixed(1)}턴</span></div>`).join("");
    $("#expRuns").innerHTML = rows.map((e) => {
      const i = E.indexOf(e), isOpen = open.has(i);
      return `<button class="run" data-i="${i}" aria-expanded="${isOpen}">
          <span class="id">${isOpen ? "▾" : "▸"} ${esc(e.id)}</span>
          <span class="bar score${e.passed ? "" : " zero"}"><span><i style="width:${(e.passed / e.total) * 100}%"></i></span><b>${e.passed}/${e.total}</b></span>
          <span class="r" data-l="턴">${e.turns}</span>
          <span class="bar cost"><span><i style="width:${(e.cost / maxCost) * 100}%"></i></span>$${e.cost.toFixed(3)}</span>
          <span class="r" data-l="시간">${e.wall}s</span>
        </button>` +
        (isOpen ? `<div class="run-x"><div><span class="k">에이전트가 한 일</span><ol>${e.trace.map((t) => `<li>${esc(t)}</li>`).join("")}</ol></div><div><span class="k">관찰</span><p>${esc(e.note)}</p></div></div>` : "");
    }).join("");
  }
  $("#expRuns").addEventListener("click", (e) => {
    const b = e.target.closest(".run"); if (!b) return;
    const i = +b.dataset.i; open.has(i) ? open.delete(i) : open.add(i); renderExp();
  });
  $("#expCfg").innerHTML = S.configs.map((c) => `<div><b>${esc(c.id)}</b> ${esc(c.name)}<br><span class="k" style="margin:4px 0 0">${esc(c.body)}</span></div>`).join("");
  renderExp();

  /* ---------- 5. 기록 나란히 ---------- */
  const opts = E.map((e, i) => `<option value="${i}">${esc(e.id)}</option>`).join("");
  $("#repA").innerHTML = opts; $("#repB").innerHTML = opts;
  $("#repA").value = "0"; $("#repB").value = "1";
  const key = (t) => t.startsWith("💬") ? null : t.split(" ").slice(0, 2).join(" ");
  let repTimers = [];
  function lane(el, e, other, shown) {
    const ok = new Set(other.trace.map(key));
    el.innerHTML = `<h3>${esc(e.id)}</h3><ol>${e.trace.map((t, i) => {
      const k = key(t), cls = [t.startsWith("💬") ? "say" : "", k && !ok.has(k) ? "diff" : "", shown ? "show" : ""].join(" ");
      return `<li class="${cls}" data-s="${i}">${esc(t)}</li>`;
    }).join("")}</ol><div class="res">${shown ? `${e.passed}/${e.total} · ${e.turns}턴 · $${e.cost.toFixed(3)} · ${e.wall}s` : ""}</div>`;
  }
  function renderReplay(shown) {
    const a = E[+$("#repA").value], b = E[+$("#repB").value];
    lane($("#laneA"), a, b, shown); lane($("#laneB"), b, a, shown);
  }
  function playReplay() {
    repTimers.forEach(clearTimeout); repTimers = [];
    renderReplay(false);
    const a = E[+$("#repA").value], b = E[+$("#repB").value], m = Math.max(a.trace.length, b.trace.length);
    for (let s = 0; s < m; s++) repTimers.push(setTimeout(() => {
      document.querySelectorAll(`.lane li[data-s="${s}"]`).forEach((li) => li.classList.add("show"));
    }, (s + 1) * (reduced ? 300 : 750)));
    repTimers.push(setTimeout(() => renderReplay(true), (m + 1) * (reduced ? 300 : 750)));
  }
  $("#repPlay").addEventListener("click", playReplay);
  $("#repA").addEventListener("change", () => renderReplay(true));
  $("#repB").addEventListener("change", () => renderReplay(true));
  renderReplay(true);

  /* ---------- 6. 교훈 ---------- */
  $("#lessonList").innerHTML = S.lessons.map((l, i) =>
    `<article class="lesson"><span class="n">교훈 ${String(i + 1).padStart(2, "0")}</span><h3>${esc(l.title)}</h3><p>${esc(l.body)}</p>${l.ref ? `<button class="ref" data-ref="${esc(l.ref)}">근거: ${esc(l.ref)} →</button>` : ""}</article>`).join("");
  $("#lessonList").addEventListener("click", (e) => {
    const b = e.target.closest(".ref"); if (!b) return;
    const i = E.findIndex((x) => x.id === b.dataset.ref); if (i < 0) return;
    filter = "전체"; open.add(i); renderExp();
    const row = $(`#expRuns .run[data-i="${i}"]`);
    if (row) { row.scrollIntoView?.({ block: "center" }); row.focus({ preventScroll: true }); }
  });

  /* ---------- 7. 로드맵 ---------- */
  const RK = "harness-study-roadmap";
  function renderRoad() {
    const saved = store.get(RK, {});
    const items = S.roadmap.map((r) => ({ ...r, done: r.id in saved ? saved[r.id] : r.done }));
    const nextId = (items.find((r) => !r.done) || {}).id;
    const done = items.filter((r) => r.done).length;
    $("#progTxt").textContent = `${done} / ${items.length} 완료`;
    $("#progBar").style.width = (done / items.length) * 100 + "%";
    $("#roadList").innerHTML = items.map((r) =>
      `<li class="${r.done ? "done" : ""} ${r.id === nextId ? "next" : ""}"><input type="checkbox" id="rd-${r.id}" data-id="${r.id}" ${r.done ? "checked" : ""}>
        <label for="rd-${r.id}"><span class="tt">${esc(r.title)}</span>${r.id === nextId ? `<span class="tag">다음</span>` : ""}<div class="q">${esc(r.q)}</div></label>
        <span class="lv">${esc(r.lever)}</span></li>`).join("");
  }
  $("#roadList").addEventListener("change", (e) => {
    const c = e.target.closest("input[data-id]"); if (!c) return;
    const saved = store.get(RK, {}); saved[c.dataset.id] = c.checked; store.set(RK, saved); renderRoad();
  });
  renderRoad();

  /* ---------- 8. 용어 ---------- */
  function renderGloss() {
    const q = $("#glossQ").value.trim().toLowerCase();
    const list = S.glossary.filter((g) => !q || (g.t + " " + g.en + " " + g.d).toLowerCase().includes(q));
    $("#glossList").innerHTML = list.length
      ? list.map((g) => `<div><dt>${esc(g.t)}<small>${esc(g.en)}</small></dt><dd>${esc(g.d)}</dd></div>`).join("")
      : `<p class="empty">'${esc(q)}' 에 해당하는 용어가 없어요.</p>`;
  }
  $("#glossQ").addEventListener("input", renderGloss);
  renderGloss();

  /* ---------- 9. 명령어 ---------- */
  $("#cmdList").innerHTML = S.commands.map((c, i) =>
    `<div class="cmd"><b>${esc(c.t)}</b> <small>${esc(c.n)}</small><div class="row"><pre><code id="cmd${i}">${esc(c.c)}</code></pre><button class="copy" data-i="${i}">복사</button></div></div>`).join("");
  $("#cmdList").addEventListener("click", async (e) => {
    const b = e.target.closest(".copy"); if (!b) return;
    const text = S.commands[+b.dataset.i].c;
    try { await navigator.clipboard.writeText(text); b.textContent = "복사됨"; }
    catch { const r = document.createRange(); r.selectNodeContents($("#cmd" + b.dataset.i)); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = "선택됨"; }
    setTimeout(() => (b.textContent = "복사"), 1500);
  });
  $("#tree").textContent = S.tree;
  $("#updated").textContent = S.updated;

  /* ---------- 내비게이션 현재 위치 ---------- */
  const links = [...document.querySelectorAll("#nav a")];
  const navObs = new IntersectionObserver((ents) => {
    ents.forEach((en) => { if (en.isIntersecting) links.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id)); });
  }, { rootMargin: "-45% 0px -50% 0px" });
  links.forEach((a) => { const s = document.querySelector(a.getAttribute("href")); if (s) navObs.observe(s); });
}
