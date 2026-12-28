(function () {
  const STORAGE_KEY = "nyc-transit-courses-v1";
  const BOARD_PREFIX = "#share=";
  const COURSE_PREFIX = "#share-course=";

  let lastClickedCourseLabel = null;

  function normalizeArrow(str) {
    return (str || "").replace(/\s+/g, " ").replace(/->/g, "→").trim();
  }

  function getCoursePlaceIds(c) {
    if (!c) return { fromId: "", toId: "" };
    const fromId = c.fromId || c.from || (typeof c.id === "string" && c.id.includes("->") ? c.id.split("->")[0] : "");
    const toId = c.toId || c.to || (typeof c.id === "string" && c.id.includes("->") ? c.id.split("->")[1] : "");
    return { fromId: String(fromId).trim(), toId: String(toId).trim() };
  }

  function getCourseLabel(state, c) {
    const placeMap = new Map((state.places || []).map((p) => [p.id, p.name]));
    const { fromId, toId } = getCoursePlaceIds(c);
    const fromName = placeMap.get(fromId) || fromId || "Start";
    const toName = placeMap.get(toId) || toId || "End";
    return `${fromName} → ${toName}`;
  }

  // Track whichever course pill the user clicks directly
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const txt = normalizeArrow(btn.textContent);
    if (txt.includes("→") && !txt.includes("Next") && !txt.includes("Back") && !txt.includes("Copied")) {
      lastClickedCourseLabel = txt;
    }
  }, true);

  function encodeData(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeData(str) {
    let b64 = str.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  }

  function findCourseByLabel(state, label) {
    if (!label || !state || !Array.isArray(state.courses)) return null;
    const target = normalizeArrow(label).toLowerCase();
    return state.courses.find((c) => {
      const courseLabel = normalizeArrow(getCourseLabel(state, c)).toLowerCase();
      if (courseLabel === target) return true;
      const { fromId, toId } = getCoursePlaceIds(c);
      return normalizeArrow(`${fromId} → ${toId}`).toLowerCase() === target;
    }) || null;
  }

  function getActiveCourse(state) {
    if (!state || !Array.isArray(state.courses) || state.courses.length === 0) return null;

    // 1. Check the exact active course label shown inside Setup Step 3 (e.g. "Home → Work")
    const setup = document.getElementById("setup");
    if (setup) {
      const labelEl = Array.from(setup.querySelectorAll("div, p, span, strong"))
        .find((el) => el.children.length === 0 && (el.textContent || "").includes("→") && !el.closest("button"));
      if (labelEl) {
        const bySetupText = findCourseByLabel(state, labelEl.textContent);
        if (bySetupText) return bySetupText;
      }
    }

    // 2. Use the exact pill the user clicked most recently
    if (lastClickedCourseLabel) {
      const byClick = findCourseByLabel(state, lastClickedCourseLabel);
      if (byClick) return byClick;
    }

    // 3. Fallback to explicit activeCourseId in state
    if (state.activeCourseId) {
      const byId = state.courses.find((c) => c.id === state.activeCourseId);
      if (byId) return byId;
    }

    return state.courses[0];
  }

  // 1. Auto-import if opened with #share=... or #share-course=...
  function checkForImport() {
    const hash = window.location.hash;

    if (hash.startsWith(COURSE_PREFIX)) {
      const encoded = hash.slice(COURSE_PREFIX.length);
      try {
        const payload = decodeData(encoded);
        if (!payload || !payload.course) return false;

        const placesList = Array.isArray(payload.places) ? payload.places : [];
        const tempState = { places: placesList };
        const label = getCourseLabel(tempState, payload.course);

        const ok = window.confirm(
          `Add "${label}" to your NYC Transit Board?\n\nYour existing places and trips will stay untouched.`
        );
        if (!ok) {
          history.replaceState(null, "", window.location.pathname + window.location.search);
          return false;
        }

        let state = loadState() || {
          version: 1,
          maxStops: 20,
          places: [],
          courses: [],
        };
        state.places = Array.isArray(state.places) ? state.places : [];
        state.courses = Array.isArray(state.courses) ? state.courses : [];

        const existingPlaceIds = new Set(state.places.map((p) => p.id));
        placesList.forEach((p) => {
          if (p && p.id && !existingPlaceIds.has(p.id)) {
            state.places.push(p);
            existingPlaceIds.add(p.id);
          }
        });

        const existingCourseIds = new Set(state.courses.map((c) => c.id));
        const newCourse = JSON.parse(JSON.stringify(payload.course));
        if (existingCourseIds.has(newCourse.id)) {
          newCourse.id = `${newCourse.id}-${Date.now().toString(36).slice(-4)}`;
        }
        state.courses.push(newCourse);
        state.activeCourseId = newCourse.id;

        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        history.replaceState(null, "", window.location.pathname + window.location.search);
        window.location.reload();
        return true;
      } catch {
        alert("Sorry, that shared trip link looks incomplete or corrupted.");
        history.replaceState(null, "", window.location.pathname + window.location.search);
        return false;
      }
    }

    if (hash.startsWith(BOARD_PREFIX)) {
      const encoded = hash.slice(BOARD_PREFIX.length);
      try {
        const payload = decodeData(encoded);
        if (!payload || typeof payload !== "object") return false;

        const ok = window.confirm(
          "Load this shared NYC Transit Board?\n\nThis will replace any places, trips, and stops currently saved on this device."
        );
        if (!ok) {
          history.replaceState(null, "", window.location.pathname + window.location.search);
          return false;
        }

        localStorage.clear();
        Object.entries(payload).forEach(([k, v]) => {
          localStorage.setItem(k, v);
        });

        history.replaceState(null, "", window.location.pathname + window.location.search);
        window.location.reload();
        return true;
      } catch {
        alert("Sorry, that shared board link looks incomplete or corrupted.");
        history.replaceState(null, "", window.location.pathname + window.location.search);
        return false;
      }
    }

    return false;
  }

  async function copyLink(url, btn, doneText) {
    try {
      await navigator.clipboard.writeText(url);
      const orig = btn.textContent;
      btn.textContent = doneText;
      setTimeout(() => (btn.textContent = orig), 2200);
    } catch {
      window.prompt("Copy this shareable link:", url);
    }
  }

  function addShareButtons() {
    const setup = document.getElementById("setup");
    if (!setup || document.getElementById("share-actions")) return;

    const wrap = document.createElement("div");
    wrap.id = "share-actions";
    wrap.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center;";

    const btnStyle =
      "padding:8px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.25);background:rgba(255,255,255,0.08);color:#fff;font-size:13px;font-weight:600;cursor:pointer;";

    const courseBtn = document.createElement("button");
    courseBtn.id = "share-course-btn";
    courseBtn.type = "button";
    courseBtn.textContent = "Share This Trip";
    courseBtn.style.cssText = btnStyle;

    courseBtn.addEventListener("click", () => {
      const state = loadState();
      const course = getActiveCourse(state);
      if (!course) {
        alert("Create a trip first before sharing.");
        return;
      }
      const label = getCourseLabel(state, course);
      const { fromId, toId } = getCoursePlaceIds(course);
      const neededIds = new Set([fromId, toId].filter(Boolean));
      const places = (state.places || []).filter((p) => neededIds.has(p.id));
      const encoded = encodeData({ course, places });
      const url = `${window.location.origin}${window.location.pathname}${COURSE_PREFIX}${encoded}`;
      copyLink(url, courseBtn, `Copied: ${label}`);
    });

    const boardBtn = document.createElement("button");
    boardBtn.id = "share-board-btn";
    boardBtn.type = "button";
    boardBtn.textContent = "Share Board";
    boardBtn.style.cssText = btnStyle;

    boardBtn.addEventListener("click", () => {
      if (localStorage.length === 0) {
        alert("Add at least one place and stop before sharing a board.");
        return;
      }
      const data = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        data[key] = localStorage.getItem(key);
      }
      const encoded = encodeData(data);
      const url = `${window.location.origin}${window.location.pathname}${BOARD_PREFIX}${encoded}`;
      copyLink(url, boardBtn, "Board link copied!");
    });

    wrap.appendChild(courseBtn);
    wrap.appendChild(boardBtn);

    const nav = setup.querySelector(".wizard-nav");
    if (nav) {
      nav.insertBefore(wrap, nav.firstChild.nextSibling);
    } else {
      setup.appendChild(wrap);
    }
  }

  if (checkForImport()) return;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", addShareButtons);
  } else {
    addShareButtons();
  }
})();
