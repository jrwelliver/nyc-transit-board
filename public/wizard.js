(function () {
  let currentStep = 1;

  const STEP_HELP = {
    1: "Add the places you regularly leave from or head to — like Home, Work, or School. You'll pair them into trips next.",
    2: "Pick a starting place and destination to create a commute (for example, Home → Work). You can also add a return trip.",
    3: "Add the subway or bus stops you use for this trip. For transfers, add a second leg so every step shows live times together."
  };

  function enhanceSetup() {
    const setup = document.getElementById("setup");
    if (!setup || setup.dataset.wizardReady === "1") return;
    setup.dataset.wizardReady = "1";

    // Group all original direct children into Step 1, 2, or 3 by spotting "1.", "2.", "3." headings
    const children = Array.from(setup.children);
    const groups = { 1: [], 2: [], 3: [] };
    let bucket = 1;

    children.forEach((node) => {
      const txt = (node.textContent || "").trim();
      if (/^1\.\s*(Locations|Where do you go)/i.test(txt)) bucket = 1;
      else if (/^2\.\s*(Courses|Which trips)/i.test(txt)) bucket = 2;
      else if (/^3\.\s*(Edit active course|Add trains)/i.test(txt)) bucket = 3;
      groups[bucket].push(node);
    });

    // Brief overall orientation blurb
    const intro = document.createElement("p");
    intro.style.cssText = "margin:0 0 12px;font-size:13px;line-height:1.45;color:rgba(255,255,255,0.72);";
    intro.textContent = "Build your personal NYC departure board. Save the places you travel between, pair them into trips, and pick the subway or bus stops you want live arrival times for.";
    setup.prepend(intro);

    // Create top progress bar
    const bar = document.createElement("div");
    bar.className = "wizard-bar";
    bar.innerHTML = [
      { n: 1, label: "1. Places" },
      { n: 2, label: "2. Trips" },
      { n: 3, label: "3. Stops" }
    ].map(s => `<button type="button" class="wizard-tab" data-step="${s.n}">${s.label}</button>`).join("");
    intro.after(bar);

    // Per-step helper text
    const stepHelp = document.createElement("p");
    stepHelp.id = "wiz-step-help";
    stepHelp.style.cssText = "margin:-4px 0 14px;font-size:13px;line-height:1.45;color:rgba(255,255,255,0.82);background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:8px;padding:8px 10px;";
    bar.after(stepHelp);

    // Create bottom Back / Next / Done bar
    const nav = document.createElement("div");
    nav.className = "wizard-nav";
    nav.innerHTML = `
      <button type="button" id="wiz-back">← Back</button>
      <div style="display:flex;gap:8px;">
        <button type="button" id="wiz-next" class="btn-primary">Next →</button>
        <button type="button" id="wiz-done" class="btn-primary" style="display:none;">Done — View Live Board</button>
      </div>
    `;
    setup.append(nav);

    function applyStep(n) {
      currentStep = Math.max(1, Math.min(3, n));
      bar.querySelectorAll(".wizard-tab").forEach(btn => {
        btn.classList.toggle("active", Number(btn.dataset.step) === currentStep);
      });
      stepHelp.textContent = STEP_HELP[currentStep];

      [1, 2, 3].forEach((step) => {
        groups[step].forEach((el) => {
          el.style.display = step === currentStep ? "" : "none";
        });
      });

      document.getElementById("wiz-back").style.visibility = currentStep === 1 ? "hidden" : "visible";
      document.getElementById("wiz-next").style.display = currentStep < 3 ? "" : "none";
      document.getElementById("wiz-done").style.display = currentStep === 3 ? "" : "none";
    }

    bar.addEventListener("click", (e) => {
      const btn = e.target.closest(".wizard-tab");
      if (btn) applyStep(Number(btn.dataset.step));
    });

    document.getElementById("wiz-back").addEventListener("click", () => applyStep(currentStep - 1));
    document.getElementById("wiz-next").addEventListener("click", () => applyStep(currentStep + 1));
    document.getElementById("wiz-done").addEventListener("click", () => {
      setup.classList.add("hidden");
    });

    // Quick-add place chips in Step 1
    const locInput = Array.from(setup.querySelectorAll("input"))
      .find(i => (i.placeholder || "").toLowerCase().includes("gym") || (i.placeholder || "").toLowerCase().includes("location"));
    if (locInput && !setup.querySelector(".quick-chips")) {
      const chips = document.createElement("div");
      chips.className = "quick-chips";
      ["Home", "Work", "School", "Gym"].forEach(label => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = `+ ${label}`;
        b.addEventListener("click", () => {
          locInput.value = label;
          locInput.focus();
          const addBtn = Array.from(setup.querySelectorAll("button"))
            .find(x => (x.textContent || "").trim() === "+ Add");
          if (addBtn) addBtn.click();
        });
        chips.appendChild(b);
      });
      locInput.parentElement.insertBefore(chips, locInput);
    }

    // Friendly wording in headings
    setup.querySelectorAll("strong").forEach(s => {
      if (s.textContent.trim() === "1. Locations") s.textContent = "1. Where do you go?";
      if (s.textContent.trim() === "2. Courses") s.textContent = "2. Which trips do you take?";
      if (s.textContent.trim() === "3. Edit active course") s.textContent = "3. Add trains & buses for your trip";
    });

    applyStep(1);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", enhanceSetup);
  } else {
    enhanceSetup();
  }
})();
