import { SUBWAY_STATIONS, BUS_ROUTES } from "/catalog.js";

const STORAGE_KEY = "nyc-transit-courses-v1";

const LINE_COLORS = {
  A: { bg: "#0039A6", fg: "#FFFFFF" }, C: { bg: "#0039A6", fg: "#FFFFFF" }, E: { bg: "#0039A6", fg: "#FFFFFF" },
  B: { bg: "#FF6319", fg: "#FFFFFF" }, D: { bg: "#FF6319", fg: "#FFFFFF" }, F: { bg: "#FF6319", fg: "#FFFFFF" }, M: { bg: "#FF6319", fg: "#FFFFFF" },
  G: { bg: "#6CBE45", fg: "#FFFFFF" }, J: { bg: "#996633", fg: "#FFFFFF" }, Z: { bg: "#996633", fg: "#FFFFFF" },
  L: { bg: "#A7A9AC", fg: "#FFFFFF" },
  N: { bg: "#FCCC0A", fg: "#111111" }, Q: { bg: "#FCCC0A", fg: "#111111" }, R: { bg: "#FCCC0A", fg: "#111111" }, W: { bg: "#FCCC0A", fg: "#111111" },
  "1": { bg: "#EE352E", fg: "#FFFFFF" }, "2": { bg: "#EE352E", fg: "#FFFFFF" }, "3": { bg: "#EE352E", fg: "#FFFFFF" },
  "4": { bg: "#00933C", fg: "#FFFFFF" }, "5": { bg: "#00933C", fg: "#FFFFFF" }, "6": { bg: "#00933C", fg: "#FFFFFF" },
  "7": { bg: "#B933AD", fg: "#FFFFFF" }, S: { bg: "#808183", fg: "#FFFFFF" }
};

function badgeStyle(line, mode) {
  if (mode === "bus") return "background:#0078C8;color:#FFFFFF;";
  const c = LINE_COLORS[String(line).toUpperCase()] || { bg: "#263042", fg: "#FFFFFF" };
  return `background:${c.bg};color:${c.fg};`;
}

const DEFAULT_CONFIG = {
  version: 1,
  maxStops: 20,
  places: [],
  courses: []
};

let config = loadConfig();
let activeCourseId = config.courses[0]?.id || "";
let formMode = "subway";
let targetLegId = null;

const el = (id) => document.getElementById(id);

function loadConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_CONFIG));
  return structuredClone(DEFAULT_CONFIG);
}

function saveConfig() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

function placeLabel(id) {
  return config.places.find((p) => p.id === id)?.label || id;
}

function activeCourse() {
  return config.courses.find((c) => c.id === activeCourseId) || config.courses[0];
}

function totalSavedStops() {
  let n = 0;
  for (const c of config.courses) for (const l of c.legs) n += l.options.length;
  return n;
}

function renderCoursePills() {
  const wrap = el("course-pills");
  wrap.innerHTML = "";
  for (const c of config.courses) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = `${placeLabel(c.from)} → ${placeLabel(c.to)}`;
    btn.className = c.id === activeCourseId ? "active" : "";
    btn.onclick = () => {
      activeCourseId = c.id;
      renderCoursePills();
      renderSetup();
      refreshBoard();
    };
    wrap.appendChild(btn);
  }
}

function renderSetup() {
  const count = totalSavedStops();
  el("count").textContent = `Saved stops: ${count} / ${config.maxStops}`;
  el("cap-note").classList.toggle("hidden", count < config.maxStops);

  // Places
  const pList = el("places-list");
  pList.innerHTML = "";
  for (const p of config.places) {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = p.label + " ";
    const del = document.createElement("button");
    del.type = "button";
    del.className = "small";
    del.textContent = "×";
    del.onclick = () => {
      config.places = config.places.filter((x) => x.id !== p.id);
      config.courses = config.courses.filter((c) => c.from !== p.id && c.to !== p.id);
      if (!config.courses.some((c) => c.id === activeCourseId)) activeCourseId = config.courses[0]?.id || "";
      saveConfig();
      renderCoursePills();
      renderSetup();
      refreshBoard();
    };
    chip.appendChild(del);
    pList.appendChild(chip);
  }

  for (const selId of ["course-from", "course-to"]) {
    const sel = el(selId);
    sel.innerHTML = "";
    for (const p of config.places) {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.label;
      sel.appendChild(opt);
    }
  }

  // Courses list
  const cList = el("courses-list");
  cList.innerHTML = "";
  for (const c of config.courses) {
    const row = document.createElement("div");
    row.className = "option";
    row.innerHTML = `<span>${placeLabel(c.from)} → ${placeLabel(c.to)} <span class="muted">(${c.legs.length} leg${c.legs.length === 1 ? "" : "s"})</span></span>`;
    const del = document.createElement("button");
    del.type = "button";
    del.className = "small";
    del.textContent = "Delete";
    del.onclick = () => {
      config.courses = config.courses.filter((x) => x.id !== c.id);
      if (activeCourseId === c.id) activeCourseId = config.courses[0]?.id || "";
      saveConfig();
      renderCoursePills();
      renderSetup();
      refreshBoard();
    };
    row.appendChild(del);
    cList.appendChild(row);
  }

  // Active course legs
  const course = activeCourse();
  const editor = el("leg-editor");
  editor.innerHTML = "";
  el("active-course-name").textContent = course ? `${placeLabel(course.from)} → ${placeLabel(course.to)}` : "No course selected";
  if (!course) return;

  course.legs.forEach((leg, idx) => {
    const box = document.createElement("div");
    box.className = "leg-box";
    const head = document.createElement("div");
    head.className = "row";
    head.innerHTML = `<strong>${leg.label || `Leg ${idx + 1}`}</strong>`;
    const btns = document.createElement("div");
    btns.className = "row";

    const addOpt = document.createElement("button");
    addOpt.type = "button";
    addOpt.className = "small";
    addOpt.textContent = "+ Option";
    addOpt.disabled = count >= config.maxStops;
    addOpt.onclick = () => {
      targetLegId = leg.id;
      el("form-heading").textContent = `Add option to ${leg.label || `Leg ${idx + 1}`}`;
      el("stop-form").classList.remove("hidden");
      setMode("subway");
    };
    btns.appendChild(addOpt);

    if (course.legs.length > 1) {
      const rmLeg = document.createElement("button");
      rmLeg.type = "button";
      rmLeg.className = "small";
      rmLeg.textContent = "Remove leg";
      rmLeg.onclick = () => {
        course.legs = course.legs.filter((l) => l.id !== leg.id);
        saveConfig();
        renderSetup();
        refreshBoard();
      };
      btns.appendChild(rmLeg);
    }

    head.appendChild(btns);
    box.appendChild(head);

    for (const opt of leg.options) {
      const row = document.createElement("div");
      row.className = "option";
      const badge = opt.mode === "bus" ? opt.route : (opt.lines?.join("/") || "All");
      row.innerHTML = `<span class="muted"><strong>${badge}</strong> • ${opt.label}${opt.sub ? ` — ${opt.sub}` : ""}</span>`;
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "small";
      rm.textContent = "×";
      rm.onclick = () => {
        leg.options = leg.options.filter((o) => o.id !== opt.id);
        saveConfig();
        renderSetup();
        refreshBoard();
      };
      row.appendChild(rm);
      box.appendChild(row);
    }
    editor.appendChild(box);
  });
}

function populateStations() {
  const q = el("station-search").value.trim().toLowerCase();
  const matches = SUBWAY_STATIONS.filter((s) => s.name.toLowerCase().includes(q));
  const sel = el("station-select");
  sel.innerHTML = "";
  for (const st of matches) {
    const opt = document.createElement("option");
    opt.value = st.name;
    opt.textContent = st.name;
    sel.appendChild(opt);
  }
  populatePlatforms();
}

function populatePlatforms() {
  const st = SUBWAY_STATIONS.find((s) => s.name === el("station-select").value) || SUBWAY_STATIONS[0];
  const sel = el("platform-select");
  sel.innerHTML = "";
  if (!st) return;
  for (const p of st.platforms) {
    const opt = document.createElement("option");
    opt.value = p.stopId;
    opt.textContent = `${p.stopId} — ${p.headsign}`;
    sel.appendChild(opt);
  }
  syncPlatformDefaults();
}

function syncPlatformDefaults() {
  const st = SUBWAY_STATIONS.find((s) => s.name === el("station-select").value);
  const p = st?.platforms.find((x) => x.stopId === el("platform-select").value);
  if (!st || !p) return;
  el("stop-label").value = st.name.split(" — ")[0];
  el("stop-sub").value = p.sub;
  const box = el("line-checks");
  box.innerHTML = "";
  for (const line of p.defaultLines) {
    const lbl = document.createElement("label");
    lbl.innerHTML = `<input type="checkbox" value="${line}" checked /> ${line}`;
    box.appendChild(lbl);
  }
}

function populateBusDirs() {
  const route = el("bus-route").value.trim().toUpperCase();
  const dirs = BUS_ROUTES[route] || BUS_ROUTES[route + "+"] || BUS_ROUTES[route + "-SBS"] || [];
  const dirSel = el("bus-dir");
  dirSel.innerHTML = "";
  dirs.forEach((d, idx) => {
    const opt = document.createElement("option");
    opt.value = String(idx);
    opt.textContent = d.headsign;
    dirSel.appendChild(opt);
  });
  populateBusStops();
}

function populateBusStops() {
  const route = el("bus-route").value.trim().toUpperCase();
  const dir = (BUS_ROUTES[route] || BUS_ROUTES[route + "+"] || BUS_ROUTES[route + "-SBS"] || [])[Number(el("bus-dir").value || 0)];
  const stopSel = el("bus-stop");
  stopSel.innerHTML = "";
  if (!dir) return;
  for (const s of dir.stops) {
    const opt = document.createElement("option");
    opt.value = s.stopId;
    opt.textContent = `${s.name} (${s.stopId})`;
    stopSel.appendChild(opt);
  }
  syncBusDefaults();
}

function syncBusDefaults() {
  const route = el("bus-route").value.trim().toUpperCase();
  const dir = (BUS_ROUTES[route] || BUS_ROUTES[route + "+"] || BUS_ROUTES[route + "-SBS"] || [])[Number(el("bus-dir").value || 0)];
  const stop = dir?.stops.find((s) => s.stopId === el("bus-stop").value);
  if (!dir || !stop) return;
  el("stop-label").value = stop.name;
  el("stop-sub").value = `To ${dir.headsign}`;
}

function setMode(mode) {
  formMode = mode;
  el("mode-subway").classList.toggle("active", mode === "subway");
  el("mode-bus").classList.toggle("active", mode === "bus");
  el("subway-fields").classList.toggle("hidden", mode !== "subway");
  el("bus-fields").classList.toggle("hidden", mode !== "bus");
  el("form-error").textContent = "";
  if (mode === "subway") populateStations();
  else populateBusDirs();
}

async function refreshBoard() {
  const course = activeCourse();
  const board = el("board");
  if (!course) {
    board.innerHTML = `<div class="leg" style="padding:20px 0;"><div style="font-weight:600;margin-bottom:6px;">Welcome to NYC Transit Board</div><div class="muted">Use Setup above to add your locations (like Home, Work, or School), create a course, and pick your subway or bus options.</div></div>`;
    return;
  }

  const flatStops = course.legs.flatMap((leg) => leg.options);
  if (!flatStops.length) {
    board.innerHTML = `<div class="leg muted">No routes added to this course yet. Open Setup to add options.</div>`;
    return;
  }

  try {
    const res = await fetch("/api/transit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stops: flatStops })
    });
    const data = await res.json();
    const byId = new Map((data.results || []).map((r) => [r.id, r]));
    el("status").textContent = `Updated ${new Date(data.updatedAt).toLocaleTimeString()}`;

    board.innerHTML = "";
    course.legs.forEach((leg, idx) => {
      const sec = document.createElement("div");
      sec.className = "leg";
      if (course.legs.length > 1) {
        const title = document.createElement("div");
        title.className = "leg-title";
        title.textContent = leg.label || `Leg ${idx + 1}`;
        sec.appendChild(title);
      }
      for (const opt of leg.options) {
        const live = byId.get(opt.id);
        const arrivals = live?.arrivals || [];
        if (!arrivals.length) {
          sec.innerHTML += `
            <div class="option">
              <div class="option-left">
                <span class="badge ${opt.mode === "bus" ? "bus" : ""}" style="${badgeStyle(opt.mode === "bus" ? opt.route : (opt.lines?.[0] || "?"), opt.mode)}">${opt.mode === "bus" ? opt.route : (opt.lines?.[0] || "?")}</span>
                <div>
                  <div><strong>${opt.label}</strong></div>
                  <div class="muted">${opt.sub || ""}</div>
                </div>
              </div>
              <span class="mins muted">${opt.mode === "bus" ? "No buses" : "No trains"}</span>
            </div>`;
        } else {
          for (const a of arrivals) {
            const text = a.mins.length
              ? a.mins.map((m) => (m === 0 ? "Now" : `${m} min`)).join(" • ")
              : (opt.mode === "bus" ? "No buses" : "No trains");
            sec.innerHTML += `
              <div class="option">
                <div class="option-left">
                  <span class="badge ${opt.mode === "bus" ? "bus" : ""}" style="${badgeStyle(a.line, opt.mode)}">${a.line}</span>
                  <div>
                    <div><strong>${opt.label}</strong></div>
                    <div class="muted">${opt.sub || ""}</div>
                  </div>
                </div>
                <span class="mins">${text}</span>
              </div>`;
          }
        }
      }
      board.appendChild(sec);
    });
  } catch {
    el("status").textContent = "Could not reach local server";
  }
}

el("toggle-setup").onclick = () => el("setup").classList.toggle("hidden");
el("add-place-btn").onclick = () => {
  const label = el("new-place").value.trim();
  if (!label) return;
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now().toString(36).slice(-3);
  config.places.push({ id, label });
  el("new-place").value = "";
  saveConfig();
  renderSetup();
};
el("add-course-btn").onclick = () => {
  const from = el("course-from").value;
  const to = el("course-to").value;
  if (!from || !to || from === to) {
    el("course-error").textContent = "Pick two different locations.";
    return;
  }
  const id = `${from}->${to}`;
  if (config.courses.some((c) => c.id === id)) {
    el("course-error").textContent = "That course already exists.";
    return;
  }
  el("course-error").textContent = "";
  config.courses.push({ id, from, to, legs: [{ id: `leg-${Date.now()}`, label: "Leg 1", options: [] }] });
  activeCourseId = id;
  saveConfig();
  renderCoursePills();
  renderSetup();
  refreshBoard();
};
el("add-leg-btn").onclick = () => {
  const course = activeCourse();
  if (!course) return;
  course.legs.push({ id: `leg-${Date.now()}`, label: `Leg ${course.legs.length + 1}`, options: [] });
  saveConfig();
  renderSetup();
  refreshBoard();
};
el("cancel-form").onclick = () => el("stop-form").classList.add("hidden");
el("mode-subway").onclick = () => setMode("subway");
el("mode-bus").onclick = () => setMode("bus");
el("station-search").oninput = populateStations;
el("station-select").onchange = populatePlatforms;
el("platform-select").onchange = syncPlatformDefaults;
el("bus-route").oninput = populateBusDirs;
el("bus-dir").onchange = populateBusStops;
el("bus-stop").onchange = syncBusDefaults;

el("stop-form").onsubmit = (e) => {
  e.preventDefault();
  const course = activeCourse();
  const leg = course?.legs.find((l) => l.id === targetLegId);
  if (!leg) return;
  if (totalSavedStops() >= config.maxStops) {
    el("form-error").textContent = "20-stop limit reached.";
    return;
  }

  let entry;
  if (formMode === "subway") {
    const all = [...el("line-checks").querySelectorAll("input")];
    const checked = all.filter((i) => i.checked).map((i) => i.value);
    if (!checked.length) {
      el("form-error").textContent = "Pick at least one line.";
      return;
    }
    entry = {
      id: `opt-${Date.now()}`,
      mode: "subway",
      stopId: el("platform-select").value,
      lines: checked,
      label: el("stop-label").value.trim() || el("platform-select").value,
      sub: el("stop-sub").value.trim()
    };
  } else {
    const route = el("bus-route").value.trim().toUpperCase();
    const stopId = el("bus-stop").value;
    if (!route || !stopId) {
      el("form-error").textContent = "Enter M11 or Q28 and pick a stop.";
      return;
    }
    entry = {
      id: `opt-${Date.now()}`,
      mode: "bus",
      stopId,
      route,
      label: el("stop-label").value.trim() || stopId,
      sub: el("stop-sub").value.trim()
    };
  }

  leg.options.push(entry);
  saveConfig();
  el("stop-form").classList.add("hidden");
  renderSetup();
  refreshBoard();
};

if (!config.courses.length) {
  el("setup").classList.remove("hidden");
}
renderCoursePills();
renderSetup();
refreshBoard();
setInterval(() => {
  if (!document.hidden) refreshBoard();
}, 30_000);



