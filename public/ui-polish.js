(function () {
  function isSetupOpen() {
    const setup = document.getElementById("setup");
    if (!setup) return false;
    const cs = getComputedStyle(setup);
    return cs.display !== "none" && cs.visibility !== "hidden" && setup.offsetParent !== null;
  }

  function getTopCourseButtons() {
    return Array.from(document.querySelectorAll("button")).filter((b) => {
      if (b.closest("#setup") || b.closest("#mode-toggle")) return false;
      const txt = (b.textContent || "").trim();
      return txt.includes("→") && !txt.includes("Next") && !txt.includes("Back") && !txt.includes("Copied");
    });
  }

  function isPillActive(b) {
    if (b.classList.contains("active") || b.getAttribute("aria-pressed") === "true") return true;
    const bg = getComputedStyle(b).backgroundColor;
    return bg === "rgb(255, 255, 255)" || bg === "rgb(248, 250, 252)" || bg === "rgb(241, 245, 249)";
  }

  function hasActiveCoursePill() {
    return getTopCourseButtons().some(isPillActive);
  }

  function renameStepPills() {
    const setup = document.getElementById("setup");
    if (!setup) return;
    Array.from(setup.querySelectorAll("button")).forEach((b) => {
      const t = (b.textContent || "").trim();
      if (t === "1. Places") b.textContent = "1. Add Places";
      else if (t === "2. Trips") b.textContent = "2. Add Trips";
      else if (t === "3. Stops") b.textContent = "3. Add Stops";
    });
  }

  function goToStopsStep() {
    const setup = document.getElementById("setup");
    if (!setup) return;
    const stopsBtn = Array.from(setup.querySelectorAll("button")).find((b) => {
      const t = (b.textContent || "").trim();
      return t === "3. Add Stops" || t === "3. Stops";
    });
    if (stopsBtn) stopsBtn.click();
  }

  function buildSlidingToggle() {
    if (document.getElementById("mode-toggle")) return;
    const origBtn = Array.from(document.querySelectorAll("button")).find(
      (b) => !b.closest("#setup") && /^setup$/i.test((b.textContent || "").trim())
    );
    if (!origBtn || !origBtn.parentNode) return;

    if (!document.getElementById("mode-toggle-styles")) {
      const style = document.createElement("style");
      style.id = "mode-toggle-styles";
      style.textContent = `
        #mode-toggle {
          position: relative;
          display: inline-grid;
          grid-template-columns: 1fr 1fr;
          align-items: center;
          padding: 3px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.2);
          cursor: pointer;
          user-select: none;
          min-width: 174px;
        }
        #mode-toggle .toggle-thumb {
          position: absolute;
          top: 3px;
          left: 3px;
          width: calc(50% - 3px);
          height: calc(100% - 6px);
          border-radius: 999px;
          background: #ffffff;
          transition: transform 0.22s ease;
          z-index: 0;
        }
        #mode-toggle.is-setup .toggle-thumb { transform: translateX(100%); }
        #mode-toggle .toggle-opt {
          position: relative;
          z-index: 1;
          padding: 5px 10px;
          text-align: center;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
          border: none;
          background: transparent;
          color: rgba(255, 255, 255, 0.72);
          cursor: pointer;
          transition: color 0.2s ease;
        }
        #mode-toggle:not(.is-setup) .opt-live,
        #mode-toggle.is-setup .opt-setup { color: #111111; }

        #step3-course-bar {
          margin: 8px 0 10px;
          padding: 8px 10px;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.14);
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        #step3-course-bar .editing-label {
          font-size: 12px;
          color: rgba(255, 255, 255, 0.72);
        }
        #step3-course-bar .editing-label strong {
          color: #fff;
        }
        #step3-course-bar .mirror-pills {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }
        #step3-course-bar .mirror-pill {
          padding: 5px 10px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          border: 1px solid rgba(255, 255, 255, 0.22);
          background: rgba(255, 255, 255, 0.06);
          color: #fff;
        }
        #step3-course-bar .mirror-pill.active {
          background: #ffffff;
          color: #111111;
          border-color: #ffffff;
        }
        .leg-edit-btn {
          padding: 2px 8px;
          margin-right: 6px;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.25);
          background: rgba(255, 255, 255, 0.08);
          color: #fff;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
        }
        .leg-edit-btn:hover {
          background: rgba(255, 255, 255, 0.18);
        }
      `;
      document.head.appendChild(style);
    }

    const wrap = document.createElement("div");
    wrap.id = "mode-toggle";
    wrap.setAttribute("role", "group");
    wrap.setAttribute("aria-label", "Switch between Live Board and Setup");
    wrap.innerHTML = `
      <div class="toggle-thumb"></div>
      <button type="button" class="toggle-opt opt-live">Live Board</button>
      <button type="button" class="toggle-opt opt-setup">Setup</button>
    `;

    const [liveBtn, setupBtn] = wrap.querySelectorAll("button");

    function syncToggle() {
      wrap.classList.toggle("is-setup", isSetupOpen());
    }

    liveBtn.addEventListener("click", () => {
      if (isSetupOpen()) {
        origBtn.click();
        setTimeout(syncToggle, 40);
      }
    });

    setupBtn.addEventListener("click", () => {
      if (!isSetupOpen()) {
        const hadCourse = hasActiveCoursePill();
        origBtn.click();
        setTimeout(() => {
          renameStepPills();
          syncToggle();
          if (hadCourse) goToStopsStep();
          setTimeout(() => {
            renderStep3CourseBar();
            injectLegEditButtons();
          }, 80);
        }, 50);
      }
    });

    origBtn.style.display = "none";
    origBtn.parentNode.insertBefore(wrap, origBtn.nextSibling);
    syncToggle();
  }

  // 1. Render "Editing: [Course]" banner + clickable course pills inside Step 3
  function renderStep3CourseBar() {
    const setup = document.getElementById("setup");
    if (!setup || !isSetupOpen()) return;

    const heading = Array.from(setup.querySelectorAll("h1,h2,h3,h4,div,strong")).find(
      (el) => el.children.length === 0 && (el.textContent || "").includes("3. Add trains & buses")
    );
    const existing = document.getElementById("step3-course-bar");

    if (!heading || heading.offsetParent === null) {
      if (existing) existing.remove();
      return;
    }

    const topPills = getTopCourseButtons();
    if (topPills.length === 0) {
      if (existing) existing.remove();
      return;
    }

    const activePill = topPills.find(isPillActive) || topPills[0];
    const activeLabel = (activePill.textContent || "").trim();

    let bar = existing;
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "step3-course-bar";
      const insertAfter = heading.parentElement && heading.parentElement !== setup ? heading.parentElement : heading;
      insertAfter.parentNode.insertBefore(bar, insertAfter.nextSibling);
    }

    bar.innerHTML = `<div class="editing-label">Editing trip: <strong>${activeLabel}</strong> — tap a trip below to switch</div><div class="mirror-pills"></div>`;
    const pillsRow = bar.querySelector(".mirror-pills");

    topPills.forEach((origPill) => {
      const txt = (origPill.textContent || "").trim();
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mirror-pill" + (origPill === activePill ? " active" : "");
      btn.textContent = txt;
      btn.addEventListener("click", () => {
        origPill.click();
        setTimeout(() => {
          renderStep3CourseBar();
          injectLegEditButtons();
        }, 80);
      });
      pillsRow.appendChild(btn);
    });
  }

  // 2. Add an "Edit" button next to each saved stop's "×" delete button inside a Leg
  let pendingDeleteBtn = null;

  function parseOptionRowText(text) {
    // e.g. "A • 14 St — Inwood-207 St" or "M11 • AMSTERDAM AV/W 123 ST — To ..."
    const clean = (text || "").replace(/\s+/g, " ").trim();
    const parts = clean.split("•");
    const route = (parts[0] || "").trim();
    const rest = (parts.slice(1).join("•") || "").trim();
    const segs = rest.split("—");
    const stationName = (segs[0] || "").trim();
    const note = (segs.slice(1).join("—") || "").trim();
    return { route, stationName, note };
  }

  function injectLegEditButtons() {
    const setup = document.getElementById("setup");
    if (!setup || !isSetupOpen()) return;

    const delBtns = Array.from(setup.querySelectorAll("button")).filter((b) => {
      const t = (b.textContent || "").trim();
      return (t === "x" || t === "×") && b.offsetParent !== null && !b.closest("#nearby-finder");
    });

    delBtns.forEach((delBtn) => {
      const row = delBtn.parentElement;
      if (!row || row.querySelector(".leg-edit-btn")) return;

      const rowText = (row.textContent || "").replace(/x|×/gi, "").trim();
      if (!rowText.includes("•")) return; // only leg option rows, not place chips

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "leg-edit-btn";
      editBtn.textContent = "Edit";

      editBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const parsed = parseOptionRowText(rowText);

        // Find the "+ Option" button in the same Leg card
        let legCard = row;
        while (legCard && legCard.id !== "setup") {
          const optBtn = Array.from(legCard.querySelectorAll("button")).find((b) =>
            (b.textContent || "").includes("+ Option")
          );
          if (optBtn) {
            pendingDeleteBtn = delBtn;
            optBtn.click();
            await new Promise((r) => setTimeout(r, 120));

            const isBus = /^[MBQXS]|^SIM|^BXM/i.test(parsed.route);
            const tabLabel = isBus ? /^bus$/i : /^subway$/i;
            const tabBtn = Array.from(setup.querySelectorAll("button")).find(
              (b) => tabLabel.test((b.textContent || "").trim()) && b.offsetParent !== null
            );
            if (tabBtn) {
              tabBtn.click();
              await new Promise((r) => setTimeout(r, 80));
            }

            if (isBus) {
              const busRoute = document.getElementById("bus-route");
              if (busRoute && parsed.route) {
                busRoute.value = parsed.route;
                busRoute.dispatchEvent(new Event("input", { bubbles: true }));
                busRoute.dispatchEvent(new Event("change", { bubbles: true }));
              }
            } else {
              const searchEl = document.getElementById("station-search");
              if (searchEl && parsed.stationName) {
                searchEl.value = parsed.stationName;
                searchEl.dispatchEvent(new Event("input", { bubbles: true }));
                await new Promise((r) => setTimeout(r, 80));
              }
              const selEl = document.getElementById("station-select");
              if (selEl && parsed.stationName) {
                const nLow = parsed.stationName.toLowerCase();
                const match = Array.from(selEl.options).find((o) =>
                  (o.textContent || "").toLowerCase().includes(nLow)
                );
                if (match) {
                  selEl.value = match.value;
                  selEl.dispatchEvent(new Event("change", { bubbles: true }));
                }
              }
            }

            const labelEl = document.getElementById("stop-label");
            const subEl = document.getElementById("stop-sub");
            if (labelEl && parsed.stationName) labelEl.value = parsed.stationName;
            if (subEl && parsed.note) subEl.value = parsed.note;
            break;
          }
          legCard = legCard.parentElement;
        }
      });

      delBtn.parentNode.insertBefore(editBtn, delBtn);
    });
  }

  // When "Save to leg" is clicked after hitting "Edit", remove the old option row automatically
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const t = (btn.textContent || "").trim().toLowerCase();
    if (t === "save to leg" && pendingDeleteBtn) {
      const toRemove = pendingDeleteBtn;
      pendingDeleteBtn = null;
      setTimeout(() => {
        if (toRemove && document.body.contains(toRemove)) toRemove.click();
        setTimeout(injectLegEditButtons, 80);
      }, 100);
    } else if (t === "cancel" && pendingDeleteBtn) {
      pendingDeleteBtn = null;
    }
  });

  function refreshAll() {
    renameStepPills();
    renderStep3CourseBar();
    injectLegEditButtons();
  }

  function init() {
    buildSlidingToggle();
    refreshAll();
    document.addEventListener("click", () => setTimeout(refreshAll, 70));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

// Highlight "Save to leg" clearly whenever the Add/Edit Option form is open
(function () {
  if (!document.getElementById("save-leg-spotlight-styles")) {
    const style = document.createElement("style");
    style.id = "save-leg-spotlight-styles";
    style.textContent = `
      .save-leg-cta {
        background: #22c55e !important;
        color: #052e16 !important;
        border-color: #22c55e !important;
        font-weight: 800 !important;
        box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.28);
        animation: saveLegPulse 1.6s ease-in-out infinite;
      }
      .save-leg-cta:hover {
        background: #16a34a !important;
      }
      @keyframes saveLegPulse {
        0%, 100% { box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.25); }
        50% { box-shadow: 0 0 0 7px rgba(34, 197, 94, 0.45); }
      }
      .save-leg-hint {
        display: inline-flex;
        align-items: center;
        margin-left: 8px;
        font-size: 12px;
        font-weight: 700;
        color: #86efac;
        white-space: nowrap;
      }
      .done-btn-dimmed {
        opacity: 0.4 !important;
        transition: opacity 0.2s ease;
      }
    `;
    document.head.appendChild(style);
  }

  function highlightSaveToLeg() {
    const setup = document.getElementById("setup");
    if (!setup) return;

    const saveBtn = Array.from(setup.querySelectorAll("button")).find(
      (b) => /^save to leg$/i.test((b.textContent || "").trim())
    );
    const doneBtn = Array.from(setup.querySelectorAll("button")).find(
      (b) => /done\s*[—-]\s*view live board/i.test((b.textContent || "").trim())
    );

    const formIsOpen = !!(saveBtn && saveBtn.offsetParent !== null);

    if (saveBtn) {
      saveBtn.classList.toggle("save-leg-cta", formIsOpen);
      const next = saveBtn.nextElementSibling;
      const hasHint = next && next.classList && next.classList.contains("save-leg-hint");
      if (formIsOpen && !hasHint) {
        const hint = document.createElement("span");
        hint.className = "save-leg-hint";
        hint.textContent = "← Click to add this stop";
        saveBtn.parentNode.insertBefore(hint, saveBtn.nextSibling);
      } else if (!formIsOpen && hasHint) {
        next.remove();
      }
    }

    if (doneBtn) {
      doneBtn.classList.toggle("done-btn-dimmed", formIsOpen);
    }
  }

  function startSpotlight() {
    highlightSaveToLeg();
    document.addEventListener("click", () => setTimeout(highlightSaveToLeg, 80));
    const setup = document.getElementById("setup");
    if (setup) {
      const obs = new MutationObserver(() => setTimeout(highlightSaveToLeg, 40));
      obs.observe(setup, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startSpotlight);
  } else {
    startSpotlight();
  }
})();

// Add a green "Choose direction" note on the "Terminal direction" label
(function () {
  function addDirectionHint() {
    const busDir = document.getElementById("bus-dir");
    if (!busDir || busDir.offsetParent === null) return;

    const label =
      document.querySelector('label[for="bus-dir"]') ||
      (busDir.previousElementSibling &&
      (busDir.previousElementSibling.textContent || "").toLowerCase().includes("terminal direction")
        ? busDir.previousElementSibling
        : null);

    if (!label || label.querySelector(".dir-choose-hint")) return;

    const hint = document.createElement("span");
    hint.className = "dir-choose-hint";
    hint.textContent = " — Choose direction";
    hint.style.cssText = "color:#86efac;font-weight:700;";
    label.appendChild(hint);
  }

  function startDirHint() {
    addDirectionHint();
    document.addEventListener("click", () => setTimeout(addDirectionHint, 80));
    const setup = document.getElementById("setup");
    if (setup) {
      const obs = new MutationObserver(() => setTimeout(addDirectionHint, 40));
      obs.observe(setup, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startDirHint);
  } else {
    startDirHint();
  }
})();

// Highlight the "Terminal direction" field beneath Bus route with a green "Choose direction" note
(function () {
  function applyBusDirHint() {
    const busDir = document.getElementById("bus-dir");
    if (!busDir || busDir.offsetParent === null) return;

    // Give the dropdown a subtle green border so it stands out like Save to leg
    busDir.style.borderColor = "#22c55e";
    busDir.style.boxShadow = "0 0 0 2px rgba(34, 197, 94, 0.22)";

    // Find the label element directly above #bus-dir (or by text)
    let label =
      document.querySelector('label[for="bus-dir"]') ||
      busDir.previousElementSibling;

    if (!label && busDir.parentElement) {
      label = Array.from(busDir.parentElement.querySelectorAll("label, div, span")).find(
        (el) => el !== busDir && /terminal direction/i.test((el.textContent || "").trim())
      );
    }

    if (!label) return;
    if (label.querySelector(".dir-choose-hint")) return;

    const hint = document.createElement("span");
    hint.className = "dir-choose-hint";
    hint.textContent = " — Choose direction";
    hint.style.cssText = "color:#86efac;font-weight:700;";
    label.appendChild(hint);
  }

  function startBusDirHint() {
    applyBusDirHint();
    document.addEventListener("click", () => setTimeout(applyBusDirHint, 80));
    const setup = document.getElementById("setup");
    if (setup) {
      const obs = new MutationObserver(() => setTimeout(applyBusDirHint, 40));
      obs.observe(setup, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startBusDirHint);
  } else {
    startBusDirHint();
  }
})();

// Move "+ Add leg" button down below the last Leg card (re-render & mobile safe)
(function () {
  let cachedAddLegBtn = null;

  function relocateAddLegButton() {
    const setup = document.getElementById("setup");
    if (!setup) return;

    // Find "+ Add leg" button inside #setup, or reuse cached reference if a re-render detached it
    let addLegBtn = Array.from(setup.querySelectorAll("button")).find(
      (b) => /^\+\s*add leg$/i.test((b.textContent || "").trim())
    );
    if (addLegBtn) {
      cachedAddLegBtn = addLegBtn;
    } else if (cachedAddLegBtn) {
      addLegBtn = cachedAddLegBtn;
    } else {
      return;
    }

    // Only show when we're on Step 3 (where "+ Option" buttons are visible)
    const optionBtns = Array.from(setup.querySelectorAll("button")).filter(
      (b) => /^\+\s*option$/i.test((b.textContent || "").trim()) && b.offsetParent !== null
    );
    if (optionBtns.length === 0) return;

    const lastOptBtn = optionBtns[optionBtns.length - 1];

    // Walk up from the last "+ Option" button to the top-level Leg card
    let lastLegCard = lastOptBtn;
    while (lastLegCard && lastLegCard.parentElement && lastLegCard.parentElement.id !== "setup") {
      const parent = lastLegCard.parentElement;
      // Stop when the parent contains multiple legs, or the nearby finder, or wizard nav
      const hasNearby = !!parent.querySelector("#nearby-finder");
      const hasNav = !!parent.querySelector(".wizard-nav");
      const legCount = (parent.textContent || "").match(/\bleg\s+\d+\b/gi)?.length || 0;
      if (hasNearby || hasNav || (legCount > optionBtns.length) || parent === setup) break;
      lastLegCard = parent;
    }

    if (!lastLegCard || !lastLegCard.parentNode) return;

    let wrap = document.getElementById("add-leg-bottom-row");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "add-leg-bottom-row";
      wrap.style.cssText = "display:flex;justify-content:flex-start;margin:10px 0 6px;width:100%;";
    }

    addLegBtn.style.display = "inline-flex";
    addLegBtn.style.visibility = "visible";

    if (addLegBtn.parentElement !== wrap) {
      wrap.appendChild(addLegBtn);
    }

    if (lastLegCard.nextElementSibling !== wrap) {
      lastLegCard.parentNode.insertBefore(wrap, lastLegCard.nextSibling);
    }
  }

  function startRelocate() {
    relocateAddLegButton();
    document.addEventListener("click", () => setTimeout(relocateAddLegButton, 80));
    const setup = document.getElementById("setup");
    if (setup) {
      const obs = new MutationObserver(() => setTimeout(relocateAddLegButton, 40));
      obs.observe(setup, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startRelocate);
  } else {
    startRelocate();
  }
})();
// Highlight the "Platform destination" field on Subway with the same green border + "Choose direction" note
(function () {
  function applyPlatformDirHint() {
    const platSel = document.getElementById("platform-select");
    if (!platSel || platSel.offsetParent === null) return;

    platSel.style.borderColor = "#22c55e";
    platSel.style.boxShadow = "0 0 0 2px rgba(34, 197, 94, 0.22)";

    let label =
      document.querySelector('label[for="platform-select"]') ||
      platSel.previousElementSibling;

    if (!label && platSel.parentElement) {
      label = Array.from(platSel.parentElement.querySelectorAll("label, div, span")).find(
        (el) => el !== platSel && /platform destination/i.test((el.textContent || "").trim())
      );
    }

    if (!label || label.querySelector(".dir-choose-hint")) return;

    const hint = document.createElement("span");
    hint.className = "dir-choose-hint";
    hint.textContent = " — Choose direction";
    hint.style.cssText = "color:#86efac;font-weight:700;";
    label.appendChild(hint);
  }

  function startPlatformDirHint() {
    applyPlatformDirHint();
    document.addEventListener("click", () => setTimeout(applyPlatformDirHint, 80));
    const setup = document.getElementById("setup");
    if (setup) {
      const obs = new MutationObserver(() => setTimeout(applyPlatformDirHint, 40));
      obs.observe(setup, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startPlatformDirHint);
  } else {
    startPlatformDirHint();
  }
})();

// Keep Platform destination and Terminal direction green immediately (override browser white :focus ring)
(function () {
  if (!document.getElementById("dir-focus-green-styles")) {
    const style = document.createElement("style");
    style.id = "dir-focus-green-styles";
    style.textContent = `
      #platform-select,
      #platform-select:focus,
      #platform-select:focus-visible,
      #bus-dir,
      #bus-dir:focus,
      #bus-dir:focus-visible {
        border-color: #22c55e !important;
        outline: 2px solid #22c55e !important;
        outline-offset: 0px !important;
        box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.28) !important;
      }
    `;
    document.head.appendChild(style);
  }
})();

// Minimal mode for "1. Add Places" and "2. Add Trips":
// Hide the top course pill bar and the live board trips below #setup
(function () {
  function isSetupVisible() {
    const setup = document.getElementById("setup");
    if (!setup) return false;
    const cs = getComputedStyle(setup);
    return cs.display !== "none" && cs.visibility !== "hidden" && setup.offsetParent !== null;
  }

  function isOnStep1Or2() {
    const setup = document.getElementById("setup");
    if (!setup || !isSetupVisible()) return false;

    const btns = Array.from(setup.querySelectorAll("button"));
    const isBtnActive = (b) => {
      if (!b) return false;
      if (b.classList.contains("active") || b.getAttribute("aria-pressed") === "true") return true;
      const bg = getComputedStyle(b).backgroundColor;
      return bg === "rgb(255, 255, 255)" || bg === "rgb(248, 250, 252)" || bg === "rgb(241, 245, 249)";
    };

    const step1 = btns.find((b) => /^1\.\s*(add\s+)?places$/i.test((b.textContent || "").trim()));
    const step2 = btns.find((b) => /^2\.\s*(add\s+)?trips$/i.test((b.textContent || "").trim()));
    return isBtnActive(step1) || isBtnActive(step2);
  }

  function getTopPillBar() {
    const firstCourseBtn = Array.from(document.querySelectorAll("button")).find((b) => {
      if (b.closest("#setup") || b.closest("#mode-toggle")) return false;
      const txt = (b.textContent || "").trim();
      return txt.includes("→") && !txt.includes("Next") && !txt.includes("Back") && !txt.includes("Copied");
    });
    return firstCourseBtn ? firstCourseBtn.parentElement : null;
  }

  function getBottomLiveBoardElements() {
    const setup = document.getElementById("setup");
    if (!setup) return [];
    const els = [];
    let sib = setup.nextElementSibling;
    while (sib) {
      if (sib.tagName !== "SCRIPT" && sib.tagName !== "STYLE") {
        els.push(sib);
      }
      sib = sib.nextElementSibling;
    }
    return els;
  }

  function syncMinimalSetup() {
    const minimal = isOnStep1Or2();
    const pillBar = getTopPillBar();
    if (pillBar) {
      pillBar.style.display = minimal ? "none" : "";
    }
    getBottomLiveBoardElements().forEach((el) => {
      el.style.display = minimal ? "none" : "";
    });
  }

  function startMinimalSync() {
    syncMinimalSetup();
    document.addEventListener("click", () => setTimeout(syncMinimalSetup, 60));
    const setup = document.getElementById("setup");
    if (setup) {
      const obs = new MutationObserver(() => setTimeout(syncMinimalSetup, 40));
      obs.observe(setup, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startMinimalSync);
  } else {
    startMinimalSync();
  }
})();

// Make "From", "To", and "+ Create course" prominent on Step 2 ("2. Add Trips")
(function () {
  if (!document.getElementById("trip-creator-prominent-styles")) {
    const style = document.createElement("style");
    style.id = "trip-creator-prominent-styles";
    style.textContent = `
      .trip-creator-card {
        margin: 14px 0 12px;
        padding: 12px 14px;
        border-radius: 12px;
        background: rgba(34, 197, 94, 0.08);
        border: 1px solid rgba(34, 197, 94, 0.38);
      }
      #course-from,
      #course-to {
        padding: 9px 12px !important;
        font-size: 14px !important;
        font-weight: 700 !important;
        border-color: #22c55e !important;
        background: rgba(0, 0, 0, 0.45) !important;
        box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.2) !important;
      }
      #course-from:focus,
      #course-to:focus {
        outline: 2px solid #22c55e !important;
        box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.32) !important;
      }
      .create-course-prominent {
        margin-top: 10px !important;
        padding: 9px 18px !important;
        font-size: 13px !important;
        font-weight: 800 !important;
        background: #22c55e !important;
        color: #052e16 !important;
        border: none !important;
        border-radius: 999px !important;
        box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.24) !important;
        cursor: pointer;
      }
      .create-course-prominent:hover {
        background: #16a34a !important;
      }
    `;
    document.head.appendChild(style);
  }

  function enhanceTripCreator() {
    const setup = document.getElementById("setup");
    if (!setup) return;

    const fromEl = document.getElementById("course-from");
    const toEl = document.getElementById("course-to");
    const createBtn = Array.from(setup.querySelectorAll("button")).find(
      (b) => /^\+\s*create course$/i.test((b.textContent || "").trim())
    );

    if (createBtn) {
      createBtn.classList.add("create-course-prominent");
    }

    if (fromEl && toEl && fromEl.offsetParent !== null) {
      // Find the common container that holds From, To, and + Create course
      const row = fromEl.closest(".row, .grid, div")?.parentElement;
      if (row && row.id !== "setup" && !row.classList.contains("trip-creator-card")) {
        // Only apply card wrapper if it contains both dropdowns and doesn't wrap the whole trip list
        if (row.contains(toEl) && !(row.textContent || "").includes("Which trips do you take")) {
          row.classList.add("trip-creator-card");
        }
      }
    }
  }

  function startEnhance() {
    enhanceTripCreator();
    document.addEventListener("click", () => setTimeout(enhanceTripCreator, 60));
    const setup = document.getElementById("setup");
    if (setup) {
      const obs = new MutationObserver(() => setTimeout(enhanceTripCreator, 40));
      obs.observe(setup, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startEnhance);
  } else {
    startEnhance();
  }
})();

// Drag-and-drop reordering for top course pills (desktop + mobile touch, click-safe)
(function () {
  const ORDER_KEY = "nycTransitCourseOrder";
  let isReordering = false;

  if (!document.getElementById("pill-drag-styles")) {
    const style = document.createElement("style");
    style.id = "pill-drag-styles";
    style.textContent = `
      .course-pill-draggable {
        cursor: grab;
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
        transition: transform 0.12s ease, opacity 0.12s ease;
      }
      .course-pill-draggable:active { cursor: grabbing; }
      .course-pill-dragging { opacity: 0.45 !important; }
      .course-pill-drop-target {
        outline: 2px solid #22c55e !important;
        outline-offset: 2px !important;
      }
      .course-pill-touch-active {
        opacity: 0.9 !important;
        transform: scale(1.06) !important;
        outline: 2px solid #22c55e !important;
        box-shadow: 0 6px 18px rgba(34, 197, 94, 0.35) !important;
        z-index: 50 !important;
        position: relative !important;
        touch-action: none !important;
      }
    `;
    document.head.appendChild(style);
  }

  function getTopCourseBar() {
    const first = Array.from(document.querySelectorAll("button")).find((b) => {
      if (b.closest("#setup") || b.closest("#mode-toggle")) return false;
      const txt = (b.textContent || "").trim();
      return txt.includes("→") && !txt.includes("Next") && !txt.includes("Back") && !txt.includes("Copied");
    });
    return first ? first.parentElement : null;
  }

  function getSavedOrder() {
    try {
      const raw = localStorage.getItem(ORDER_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveOrderFromDOM(bar) {
    const labels = Array.from(bar.querySelectorAll("button"))
      .map((b) => (b.textContent || "").trim())
      .filter((t) => t.includes("→"));
    try {
      localStorage.setItem(ORDER_KEY, JSON.stringify(labels));
    } catch {}
  }

  function applySavedOrder(bar) {
    const order = getSavedOrder();
    if (!order.length) return;
    const buttons = Array.from(bar.querySelectorAll("button")).filter((b) =>
      (b.textContent || "").includes("→")
    );
    const current = buttons.map((b) => (b.textContent || "").trim());

    // Build the desired order array
    const byLabel = new Map();
    buttons.forEach((b) => byLabel.set((b.textContent || "").trim(), b));
    const desired = [];
    order.forEach((label) => {
      if (byLabel.has(label)) {
        desired.push(label);
        byLabel.delete(label);
      }
    });
    byLabel.forEach((_, label) => desired.push(label));

    // Only touch the DOM if the order actually differs!
    const same = current.length === desired.length && current.every((v, i) => v === desired[i]);
    if (same) return;

    isReordering = true;
    desired.forEach((label) => {
      const btn = buttons.find((b) => (b.textContent || "").trim() === label);
      if (btn) bar.appendChild(btn);
    });
    setTimeout(() => { isReordering = false; }, 0);
  }

  let draggedBtn = null;

  function setupDrag() {
    if (isReordering) return;
    const bar = getTopCourseBar();
    if (!bar) return;

    applySavedOrder(bar);

    Array.from(bar.querySelectorAll("button")).forEach((btn) => {
      if (!(btn.textContent || "").includes("→")) return;
      if (btn.dataset.dragReady === "1") return;
      btn.dataset.dragReady = "1";
      btn.setAttribute("draggable", "true");
      btn.classList.add("course-pill-draggable");

      // Desktop HTML5 drag & drop
      btn.addEventListener("dragstart", (e) => {
        draggedBtn = btn;
        btn.classList.add("course-pill-dragging");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", (btn.textContent || "").trim());
        }
      });

      btn.addEventListener("dragend", () => {
        if (draggedBtn) draggedBtn.classList.remove("course-pill-dragging");
        draggedBtn = null;
        bar.querySelectorAll(".course-pill-drop-target").forEach((el) =>
          el.classList.remove("course-pill-drop-target")
        );
      });

      btn.addEventListener("dragover", (e) => {
        if (!draggedBtn || draggedBtn === btn) return;
        e.preventDefault();
        btn.classList.add("course-pill-drop-target");
      });

      btn.addEventListener("dragleave", () => {
        btn.classList.remove("course-pill-drop-target");
      });

      btn.addEventListener("drop", (e) => {
        e.preventDefault();
        btn.classList.remove("course-pill-drop-target");
        if (!draggedBtn || draggedBtn === btn) return;

        isReordering = true;
        const rect = btn.getBoundingClientRect();
        const insertAfter = e.clientX > rect.left + rect.width / 2;
        if (insertAfter) bar.insertBefore(draggedBtn, btn.nextSibling);
        else bar.insertBefore(draggedBtn, btn);
        saveOrderFromDOM(bar);
        setTimeout(() => { isReordering = false; }, 0);
      });

      // Mobile touch press-and-hold (250ms) so quick taps still work
      let holdTimer = null;
      let dragging = false;
      let startX = 0;
      let startY = 0;
      let suppressClick = false;

      btn.addEventListener(
        "touchstart",
        (e) => {
          if (e.touches.length !== 1) return;
          const t = e.touches[0];
          startX = t.clientX;
          startY = t.clientY;
          suppressClick = false;
          holdTimer = setTimeout(() => {
            dragging = true;
            suppressClick = true;
            btn.classList.add("course-pill-touch-active");
            if (navigator.vibrate) {
              try { navigator.vibrate(15); } catch {}
            }
          }, 250);
        },
        { passive: true }
      );

      btn.addEventListener(
        "touchmove",
        (e) => {
          const t = e.touches[0];
          if (!dragging) {
            if (Math.hypot(t.clientX - startX, t.clientY - startY) > 10) {
              clearTimeout(holdTimer);
              holdTimer = null;
            }
            return;
          }
          e.preventDefault();
          const el = document.elementFromPoint(t.clientX, t.clientY);
          const target = el ? el.closest("button") : null;
          if (!target || target === btn || target.parentElement !== bar) return;
          if (!(target.textContent || "").includes("→")) return;

          isReordering = true;
          const rect = target.getBoundingClientRect();
          const insertAfter = t.clientX > rect.left + rect.width / 2;
          if (insertAfter) bar.insertBefore(btn, target.nextSibling);
          else bar.insertBefore(btn, target);
          setTimeout(() => { isReordering = false; }, 0);
        },
        { passive: false }
      );

      const endTouch = () => {
        clearTimeout(holdTimer);
        holdTimer = null;
        if (dragging) {
          dragging = false;
          btn.classList.remove("course-pill-touch-active");
          saveOrderFromDOM(bar);
        }
      };

      btn.addEventListener("touchend", endTouch);
      btn.addEventListener("touchcancel", endTouch);

      btn.addEventListener(
        "click",
        (e) => {
          if (suppressClick) {
            e.preventDefault();
            e.stopPropagation();
            suppressClick = false;
          }
        },
        true
      );
    });
  }

  function startWatch() {
    setupDrag();
    document.addEventListener("click", () => setTimeout(setupDrag, 80));
    const obs = new MutationObserver(() => {
      if (!isReordering) setTimeout(setupDrag, 60);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startWatch);
  } else {
    startWatch();
  }
})();


// Make "+ Add leg" green and place "Done — View Live Board" right next to it on Step 3
(function () {
  if (!document.getElementById("add-leg-done-row-styles")) {
    const style = document.createElement("style");
    style.id = "add-leg-done-row-styles";
    style.textContent = `
      .add-leg-green {
        background: #22c55e !important;
        color: #052e16 !important;
        border: 1px solid #22c55e !important;
        font-weight: 800 !important;
        box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.22) !important;
      }
      .add-leg-green:hover {
        background: #16a34a !important;
      }
      #add-leg-bottom-row {
        display: flex !important;
        flex-wrap: wrap !important;
        align-items: center !important;
        gap: 8px !important;
        margin: 10px 0 6px !important;
        width: 100% !important;
      }
    `;
    document.head.appendChild(style);
  }

  let cachedDoneBtn = null;

  function pairAddLegAndDone() {
    const setup = document.getElementById("setup");
    if (!setup) return;

    const addLegBtn = Array.from(setup.querySelectorAll("button")).find(
      (b) => /^\+\s*add leg$/i.test((b.textContent || "").trim())
    );
    let doneBtn = Array.from(setup.querySelectorAll("button")).find(
      (b) => /done\s*[—-]\s*view live board/i.test((b.textContent || "").trim())
    );

    if (doneBtn) cachedDoneBtn = doneBtn;
    else if (cachedDoneBtn) doneBtn = cachedDoneBtn;

    const row = document.getElementById("add-leg-bottom-row");
    const onStep3 = !!(
      row &&
      Array.from(setup.querySelectorAll("button")).some(
        (b) => /^\+\s*option$/i.test((b.textContent || "").trim()) && b.offsetParent !== null
      )
    );

    if (addLegBtn) {
      addLegBtn.classList.add("add-leg-green");
    }

    if (onStep3 && row && doneBtn) {
      if (doneBtn.parentElement !== row) {
        row.appendChild(doneBtn);
      }
    } else if (!onStep3 && doneBtn) {
      // Return "Done — View Live Board" to .wizard-nav when leaving Step 3
      const nav = setup.querySelector(".wizard-nav");
      if (nav && doneBtn.parentElement !== nav) {
        nav.appendChild(doneBtn);
      }
    }
  }

  function startPairing() {
    pairAddLegAndDone();
    document.addEventListener("click", () => setTimeout(pairAddLegAndDone, 90));
    const setup = document.getElementById("setup");
    if (setup) {
      const obs = new MutationObserver(() => setTimeout(pairAddLegAndDone, 50));
      obs.observe(setup, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startPairing);
  } else {
    startPairing();
  }
})();

// Hide "+ Add leg" (and its bottom row wrapper) on "1. Add Places" and "2. Add Trips"
(function () {
  function syncAddLegVisibility() {
    const setup = document.getElementById("setup");
    if (!setup) return;

    const onStep3 = Array.from(setup.querySelectorAll("button")).some(
      (b) => /^\+\s*option$/i.test((b.textContent || "").trim()) && b.offsetParent !== null
    );

    const row = document.getElementById("add-leg-bottom-row");
    if (row) {
      row.style.display = onStep3 ? "flex" : "none";
    }

    const addLegBtn = Array.from(setup.querySelectorAll("button")).find(
      (b) => /^\+\s*add leg$/i.test((b.textContent || "").trim())
    );
    if (addLegBtn) {
      addLegBtn.style.display = onStep3 ? "inline-flex" : "none";
    }
  }

  function startSync() {
    syncAddLegVisibility();
    document.addEventListener("click", () => setTimeout(syncAddLegVisibility, 60));
    const setup = document.getElementById("setup");
    if (setup) {
      const obs = new MutationObserver(() => setTimeout(syncAddLegVisibility, 40));
      obs.observe(setup, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startSync);
  } else {
    startSync();
  }
})();
