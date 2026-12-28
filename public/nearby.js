(function () {
  let geoData = null;

  const LINE_COLORS = {
    "1": "#EE352E", "2": "#EE352E", "3": "#EE352E",
    "4": "#00933C", "5": "#00933C", "6": "#00933C", "6X": "#00933C",
    "7": "#B933AD", "7X": "#B933AD",
    "A": "#0039A6", "C": "#0039A6", "E": "#0039A6",
    "B": "#FF6319", "D": "#FF6319", "F": "#FF6319", "FX": "#FF6319", "M": "#FF6319",
    "G": "#6CBE45",
    "J": "#996633", "Z": "#996633",
    "L": "#A7A9AC",
    "N": "#FCCC0A", "Q": "#FCCC0A", "R": "#FCCC0A", "W": "#FCCC0A",
    "S": "#808183", "FS": "#808183", "GS": "#808183", "H": "#808183",
    "SI": "#0039A6", "SIR": "#0039A6"
  };

  async function loadGeo() {
    if (geoData) return geoData;
    const res = await fetch("/stops-geo.json?v=2");
    if (!res.ok) throw new Error("Could not load stops-geo.json");
    geoData = await res.json();
    return geoData;
  }

  function milesBetween(lat1, lon1, lat2, lon2) {
    const R = 3958.8;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  function findNearest(list, lat, lon, limit) {
    return list
      .map((s) => ({ ...s, dist: milesBetween(lat, lon, s.lat, s.lon) }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, limit);
  }

  async function geocodeNYC(query) {
    const url =
      "https://nominatim.openstreetmap.org/search?format=json&limit=1" +
      "&viewbox=-74.26,40.92,-73.70,40.49&bounded=1" +
      "&q=" + encodeURIComponent(query + ", New York, NY");
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error("Address not found in NYC. Try adding a cross street or neighborhood.");
    }
    return {
      lat: parseFloat(data[0].lat),
      lon: parseFloat(data[0].lon),
      label: data[0].display_name.split(",").slice(0, 2).join(", "),
    };
  }

  function makeBadge(route, isSubway) {
    const span = document.createElement("span");
    span.textContent = route;
    if (isSubway) {
      const bg = LINE_COLORS[route] || "#555";
      const fg = ["N", "Q", "R", "W"].includes(route) ? "#111" : "#fff";
      span.style.cssText =
        `display:inline-flex;align-items:center;justify-content:center;min-width:19px;height:19px;padding:0 4px;border-radius:999px;background:${bg};color:${fg};font-size:11px;font-weight:800;margin-right:3px;line-height:1;`;
    } else {
      span.style.cssText =
        "display:inline-flex;align-items:center;padding:1px 5px;border-radius:5px;background:rgba(59,130,246,0.22);border:1px solid rgba(96,165,250,0.4);color:#bfdbfe;font-size:10px;font-weight:700;margin-right:3px;line-height:1.3;";
    }
    return span;
  }

  function isOnStopsStep() {
    const setup = document.getElementById("setup");
    if (!setup) return false;
    const activeTab = Array.from(setup.querySelectorAll("button")).find((b) => {
      const t = (b.textContent || "").trim();
      if (!t.includes("3. Stops")) return false;
      const bg = getComputedStyle(b).backgroundColor;
      return b.classList.contains("active") || bg === "rgb(255, 255, 255)";
    });
    if (activeTab) return true;
    return !!Array.from(setup.querySelectorAll("button")).find(
      (b) => (b.textContent || "").includes("+ Option") && b.offsetParent !== null
    );
  }

  function syncVisibility() {
    const box = document.getElementById("nearby-finder");
    if (!box) return;
    box.style.display = isOnStopsStep() ? "block" : "none";
  }

  function wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function selectOptionByMatch(selectEl, id, name, routes) {
    if (!selectEl) return false;
    const opts = Array.from(selectEl.options);
    let match = opts.find((o) => o.value === id || (o.value || "").startsWith(id));
    if (!match && name) {
      const nLower = name.toLowerCase();
      match = opts.find((o) => {
        const txt = (o.textContent || "").toLowerCase();
        if (!txt.includes(nLower)) return false;
        if (routes && routes.length > 0) {
          return routes.some((r) => new RegExp(`\\b${r}\\b`, "i").test(o.textContent || ""));
        }
        return true;
      });
    }
    if (!match && name) {
      const nLower = name.toLowerCase();
      match = opts.find((o) => (o.textContent || "").toLowerCase().includes(nLower));
    }
    if (match) {
      selectEl.value = match.value;
      selectEl.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }
    return false;
  }

  async function openOptionModalIfClosed() {
    const stationSearch = document.getElementById("station-search");
    const busRoute = document.getElementById("bus-route");
    const isVisible =
      (stationSearch && stationSearch.offsetParent !== null) ||
      (busRoute && busRoute.offsetParent !== null);
    if (isVisible) return true;

    const setup = document.getElementById("setup");
    if (!setup) return false;
    const optionBtns = Array.from(setup.querySelectorAll("button"))
      .filter((b) => (b.textContent || "").includes("+ Option") && b.offsetParent !== null);
    if (optionBtns.length === 0) return false;
    optionBtns[optionBtns.length - 1].click();
    await wait(120);
    return true;
  }

  function findOptionPanel() {
    const stationSearch = document.getElementById("station-search");
    const busRoute = document.getElementById("bus-route");
    const anchor =
      stationSearch && stationSearch.offsetParent !== null
        ? stationSearch
        : busRoute && busRoute.offsetParent !== null
        ? busRoute
        : null;
    if (!anchor) return null;

    let el = anchor;
    while (el && el.id !== "setup" && el.parentElement && el.parentElement.id !== "setup") {
      if (
        (el.textContent || "").includes("Add option to Leg") &&
        (el.textContent || "").includes("Save to leg")
      ) {
        return el;
      }
      el = el.parentElement;
    }
    return anchor.parentElement;
  }

  function movePanelBelowFinder() {
    const finder = document.getElementById("nearby-finder");
    const panel = findOptionPanel();
    if (!finder || !panel) return;
    if (panel.compareDocumentPosition(finder) & Node.DOCUMENT_POSITION_FOLLOWING) {
      finder.parentNode.insertBefore(panel, finder.nextSibling);
    }
    panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function addStopToLeg(stop, isSubway, chosenRoute) {
    const opened = await openOptionModalIfClosed();
    if (!opened) return false;

    if (isSubway) {
      const subwayTab = Array.from(document.querySelectorAll("#setup button")).find(
        (b) => /^subway$/i.test((b.textContent || "").trim()) && b.offsetParent !== null
      );
      if (subwayTab) {
        subwayTab.click();
        await wait(60);
      }

      const searchEl = document.getElementById("station-search");
      const selectEl = document.getElementById("station-select");
      if (searchEl) {
        searchEl.value = stop.name;
        searchEl.dispatchEvent(new Event("input", { bubbles: true }));
        await wait(80);
      }
      if (selectEl) {
        selectOptionByMatch(selectEl, stop.id, stop.name, stop.routes);
        await wait(80);
      }
      movePanelBelowFinder();
      const platformEl = document.getElementById("platform-select");
      if (platformEl) platformEl.focus();
      return !!(searchEl || selectEl);
    } else {
      const busTab = Array.from(document.querySelectorAll("#setup button")).find(
        (b) => /^bus$/i.test((b.textContent || "").trim()) && b.offsetParent !== null
      );
      if (busTab) {
        busTab.click();
        await wait(60);
      }

      const routeToUse = chosenRoute || (stop.routes && stop.routes[0]) || "";
      const routeEl = document.getElementById("bus-route");
      const stopEl = document.getElementById("bus-stop");
      if (routeEl && routeToUse) {
        routeEl.value = routeToUse;
        routeEl.dispatchEvent(new Event("input", { bubbles: true }));
        routeEl.dispatchEvent(new Event("change", { bubbles: true }));
        await wait(140);
      }
      if (stopEl) {
        selectOptionByMatch(stopEl, stop.id, stop.name, routeToUse ? [routeToUse] : stop.routes);
      }
      movePanelBelowFinder();
      if (stopEl) stopEl.focus();
      return !!(routeEl || stopEl);
    }
  }

  function renderResults(container, label, subway, bus) {
    const fmt = (mi) => (mi < 0.1 ? `${Math.round(mi * 5280)} ft` : `${mi.toFixed(2)} mi`);
    container.innerHTML = "";

    const title = document.createElement("div");
    title.style.cssText = "font-size:12px;color:rgba(255,255,255,0.7);margin:8px 0 6px;";
    title.textContent = `Nearest stops to ${label} (tap any stop to add):`;
    container.appendChild(title);

    const makeSection = (heading, items, isSubway) => {
      const h = document.createElement("div");
      h.style.cssText = "font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:rgba(255,255,255,0.55);margin:8px 0 4px;font-weight:700;";
      h.textContent = heading;
      container.appendChild(h);

      items.forEach((s) => {
        const card = document.createElement("div");
        card.style.cssText =
          "border-radius:8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);margin-bottom:4px;overflow:hidden;";

        const row = document.createElement("button");
        row.type = "button";
        row.style.cssText =
          "width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;background:transparent;border:none;color:#fff;font-size:12px;text-align:left;cursor:pointer;";

        const left = document.createElement("div");
        left.style.cssText = "display:flex;flex-direction:column;gap:4px;min-width:0;";

        const nameLine = document.createElement("div");
        nameLine.style.cssText = "font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
        nameLine.textContent = s.name;

        const badges = document.createElement("div");
        badges.style.cssText = "display:flex;flex-wrap:wrap;gap:2px;align-items:center;";
        (s.routes || []).slice(0, 8).forEach((r) => badges.appendChild(makeBadge(r, isSubway)));
        if (!s.routes || s.routes.length === 0) {
          const none = document.createElement("span");
          none.style.cssText = "font-size:10px;opacity:0.55;";
          none.textContent = isSubway ? `ID ${s.id}` : `Stop #${s.id}`;
          badges.appendChild(none);
        }

        left.appendChild(nameLine);
        left.appendChild(badges);

        const dist = document.createElement("span");
        dist.style.cssText = "font-size:11px;opacity:0.8;white-space:nowrap;";
        dist.textContent = fmt(s.dist);

        row.appendChild(left);
        row.appendChild(dist);

        const drawer = document.createElement("div");
        drawer.style.cssText =
          "display:none;padding:6px 9px 8px;border-top:1px solid rgba(255,255,255,0.08);background:rgba(0,0,0,0.2);font-size:11px;gap:6px;flex-wrap:wrap;align-items:center;";

        const idTag = document.createElement("span");
        idTag.style.cssText = "opacity:0.75;margin-right:auto;";
        idTag.textContent = isSubway ? `Station ID: ${s.id}` : `Bus Stop #: ${s.id}`;

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.textContent = "Copy ID";
        copyBtn.style.cssText =
          "padding:4px 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.25);background:rgba(255,255,255,0.1);color:#fff;font-size:11px;font-weight:600;cursor:pointer;";
        copyBtn.addEventListener("click", async (e) => {
          e.stopPropagation();
          try { await navigator.clipboard.writeText(s.id); } catch {}
          copyBtn.textContent = "Copied!";
          setTimeout(() => (copyBtn.textContent = "Copy ID"), 1500);
        });

        drawer.appendChild(idTag);
        drawer.appendChild(copyBtn);

        if (!isSubway && Array.isArray(s.routes) && s.routes.length > 1) {
          // One explicit button per bus route at this stop
          s.routes.forEach((rt) => {
            const rtBtn = document.createElement("button");
            rtBtn.type = "button";
            rtBtn.textContent = `Add ${rt}`;
            rtBtn.style.cssText =
              "padding:4px 8px;border-radius:6px;border:none;background:#fff;color:#111;font-size:11px;font-weight:700;cursor:pointer;";
            rtBtn.addEventListener("click", async (e) => {
              e.stopPropagation();
              try { await navigator.clipboard.writeText(s.id); } catch {}
              const ok = await addStopToLeg(s, false, rt);
              rtBtn.textContent = ok ? `${rt} Ready!` : "ID Copied";
              setTimeout(() => (rtBtn.textContent = `Add ${rt}`), 2000);
            });
            drawer.appendChild(rtBtn);
          });
        } else {
          const addBtn = document.createElement("button");
          addBtn.type = "button";
          addBtn.textContent = "Add to Leg";
          addBtn.style.cssText =
            "padding:4px 8px;border-radius:6px;border:none;background:#fff;color:#111;font-size:11px;font-weight:700;cursor:pointer;";
          addBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            try { await navigator.clipboard.writeText(s.id); } catch {}
            const ok = await addStopToLeg(s, isSubway, !isSubway && s.routes ? s.routes[0] : null);
            addBtn.textContent = ok ? "Selected! Pick direction" : "ID Copied";
            setTimeout(() => (addBtn.textContent = "Add to Leg"), 2200);
          });
          drawer.appendChild(addBtn);
        }

        row.addEventListener("click", () => {
          const open = drawer.style.display === "flex";
          drawer.style.display = open ? "none" : "flex";
        });

        card.appendChild(row);
        card.appendChild(drawer);
        container.appendChild(card);
      });
    };

    makeSection("Subway Stations", subway, true);
    makeSection("Bus Stops", bus, false);
  }

  function mountUI() {
    const setup = document.getElementById("setup");
    if (!setup || document.getElementById("nearby-finder")) return;

    const box = document.createElement("div");
    box.id = "nearby-finder";
    box.style.cssText =
      "margin:10px 0;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.04);";

    const header = document.createElement("div");
    header.style.cssText = "font-size:13px;font-weight:700;margin-bottom:6px;color:#fff;";
    header.textContent = "Don't know your stop? Find nearby stops";
    box.appendChild(header);

    const row = document.createElement("div");
    row.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;align-items:center;";

    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Address or cross street (e.g. 125 St & Broadway)";
    input.style.cssText =
      "flex:1;min-width:180px;padding:7px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);background:rgba(0,0,0,0.25);color:#fff;font-size:13px;";

    const btnStyle =
      "padding:7px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.25);background:rgba(255,255,255,0.1);color:#fff;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;";

    const searchBtn = document.createElement("button");
    searchBtn.type = "button";
    searchBtn.textContent = "Search";
    searchBtn.style.cssText = btnStyle;

    const gpsBtn = document.createElement("button");
    gpsBtn.type = "button";
    gpsBtn.textContent = "Use My GPS";
    gpsBtn.style.cssText = btnStyle;

    const results = document.createElement("div");
    results.id = "nearby-results";

    async function runLookup(lat, lon, label) {
      results.innerHTML = `<div style="font-size:12px;opacity:0.7;margin-top:6px;">Finding closest stops...</div>`;
      try {
        const data = await loadGeo();
        const sub = findNearest(data.subway, lat, lon, 5);
        const bus = findNearest(data.bus, lat, lon, 5);
        renderResults(results, label, sub, bus);
      } catch (err) {
        results.innerHTML = `<div style="font-size:12px;color:#fca5a5;margin-top:6px;">${err.message}</div>`;
      }
    }

    searchBtn.addEventListener("click", async () => {
      const q = input.value.trim();
      if (!q) return;
      results.innerHTML = `<div style="font-size:12px;opacity:0.7;margin-top:6px;">Looking up address...</div>`;
      try {
        const loc = await geocodeNYC(q);
        await runLookup(loc.lat, loc.lon, loc.label);
      } catch (err) {
        results.innerHTML = `<div style="font-size:12px;color:#fca5a5;margin-top:6px;">${err.message}</div>`;
      }
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        searchBtn.click();
      }
    });

    gpsBtn.addEventListener("click", () => {
      if (!navigator.geolocation) {
        results.innerHTML = `<div style="font-size:12px;color:#fca5a5;margin-top:6px;">GPS is not available on this device/browser.</div>`;
        return;
      }
      results.innerHTML = `<div style="font-size:12px;opacity:0.7;margin-top:6px;">Getting your GPS location...</div>`;
      navigator.geolocation.getCurrentPosition(
        (pos) => runLookup(pos.coords.latitude, pos.coords.longitude, "your location"),
        () => {
          results.innerHTML = `<div style="font-size:12px;color:#fca5a5;margin-top:6px;">Location permission denied. Try typing an address instead.</div>`;
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });

    row.appendChild(input);
    row.appendChild(searchBtn);
    row.appendChild(gpsBtn);
    box.appendChild(row);
    box.appendChild(results);

    const nav = setup.querySelector(".wizard-nav");
    if (nav) {
      setup.insertBefore(box, nav);
    } else {
      setup.appendChild(box);
    }

    syncVisibility();
    setup.addEventListener("click", () => setTimeout(syncVisibility, 50));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountUI);
  } else {
    mountUI();
  }
})();

// Smart direction labels for Platform destination:
// East-west lines (like 7 / L) show "Manhattan-bound" / "Queens-bound" / "Brooklyn-bound"
(function () {
  function smartDirection(dirCode, dest) {
    const d = (dest || "").toLowerCase();
    // 7 train
    if (d.includes("flushing") || d.includes("main st")) return "Queens-bound";
    if (d.includes("hudson yards")) return "Manhattan-bound";
    // L train
    if (d.includes("canarsie") || d.includes("rockaway pkwy")) return "Brooklyn-bound";
    if (d.includes("8 av") && !d.includes("145")) return "Manhattan-bound";
    // Default North/South for north-south lines
    return dirCode === "N" ? "North" : "South";
  }

  function formatPlatformOptions() {
    const sel = document.getElementById("platform-select");
    if (!sel) return;
    Array.from(sel.options).forEach((opt) => {
      const val = (opt.value || "").trim();
      const txt = (opt.textContent || "").trim();

      // Strip any previously added prefix / repeated "— bound" loops first
      const cleanDest = txt
        .replace(/^(?:(?:North|South|Manhattan-bound|Queens-bound|Brooklyn-bound)\s*—\s*)+/i, "")
        .replace(/^(?:bound\s*—\s*)+/i, "")
        .replace(/^[A-Z0-9]+[NS]\s*(?:—|\s-\s)\s*/i, "")
        .trim();

      if (!cleanDest) return;

      const dirCode = /N$/i.test(val) ? "N" : /S$/i.test(val) ? "S" : null;
      const dirWord = dirCode
        ? smartDirection(dirCode, cleanDest)
        : smartDirection("N", cleanDest);

      const formatted = `${dirWord} — ${cleanDest}`;
      if (opt.textContent !== formatted) {
        opt.textContent = formatted;
      }
    });
  }

  function startWatching() {
    formatPlatformOptions();
    const sel = document.getElementById("platform-select");
    if (sel) {
      const obs = new MutationObserver(formatPlatformOptions);
      obs.observe(sel, { childList: true });
    }
    document.addEventListener("change", (e) => {
      if (e.target && e.target.id === "station-select") {
        setTimeout(formatPlatformOptions, 30);
      }
    });
    document.addEventListener("click", () => {
      setTimeout(formatPlatformOptions, 80);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startWatching);
  } else {
    startWatching();
  }
})();

// Dock #nearby-finder INSIDE the "Add option to Leg" panel right below the Subway / Bus toggle
(function () {
  function dockFinder() {
    const finder = document.getElementById("nearby-finder");
    const setup = document.getElementById("setup");
    if (!finder || !setup) return;

    const stationSelect = document.getElementById("station-select");
    const busRoute = document.getElementById("bus-route");
    const anchor =
      stationSelect && stationSelect.offsetParent !== null
        ? stationSelect
        : busRoute && busRoute.offsetParent !== null
        ? busRoute
        : null;

    if (anchor) {
      // Find the Subway/Bus toggle row inside "Add option to Leg"
      let panel = anchor;
      while (panel && panel.id !== "setup" && panel.parentElement && panel.parentElement.id !== "setup") {
        if ((panel.textContent || "").includes("Save to leg")) break;
        panel = panel.parentElement;
      }

      const toggleBtn = Array.from(panel.querySelectorAll("button")).find((b) =>
        /^(subway|bus)$/i.test((b.textContent || "").trim())
      );

      if (toggleBtn && toggleBtn.parentElement && toggleBtn.parentElement.parentElement) {
        const toggleRow = toggleBtn.parentElement;
        if (finder.previousElementSibling !== toggleRow) {
          toggleRow.parentNode.insertBefore(finder, toggleRow.nextSibling);
        }
        return;
      }
    }

    // Fallback when "Add option to Leg" is closed: keep finder right above the wizard nav
    const nav = setup.querySelector(".wizard-nav");
    if (nav && finder.nextElementSibling !== nav) {
      setup.insertBefore(finder, nav);
    }
  }

  function startDocking() {
    dockFinder();
    document.addEventListener("click", () => setTimeout(dockFinder, 60));
    const setup = document.getElementById("setup");
    if (setup) {
      const obs = new MutationObserver(() => setTimeout(dockFinder, 40));
      obs.observe(setup, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startDocking);
  } else {
    startDocking();
  }
})();

