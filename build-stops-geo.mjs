import fs from "fs";
import path from "path";

function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function readCsvMap(filePath, keyCol, valCol) {
  const map = new Map();
  if (!fs.existsSync(filePath)) return map;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return map;
  const h = parseCsvLine(lines[0]);
  const ki = h.indexOf(keyCol);
  const vi = h.indexOf(valCol);
  if (ki < 0 || vi < 0) return map;
  for (let i = 1; i < lines.length; i++) {
    const c = parseCsvLine(lines[i]);
    const k = (c[ki] || "").trim();
    const v = (c[vi] || "").trim();
    if (k && v) map.set(k, v);
  }
  return map;
}

function attachRoutesFromFeed(folder, stopRoutesMap, parentMap) {
  const tripsPath = path.join(folder, "trips.txt");
  const stopTimesPath = path.join(folder, "stop_times.txt");
  if (!fs.existsSync(tripsPath) || !fs.existsSync(stopTimesPath)) return;

  const tripToRoute = readCsvMap(tripsPath, "trip_id", "route_id");
  const routesMap = readCsvMap(path.join(folder, "routes.txt"), "route_id", "route_short_name");

  const lines = fs.readFileSync(stopTimesPath, "utf8").split(/\r?\n/);
  if (lines.length < 2) return;
  const h = parseCsvLine(lines[0]);
  const ti = h.indexOf("trip_id");
  const si = h.indexOf("stop_id");
  if (ti < 0 || si < 0) return;

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i]) continue;
    const c = parseCsvLine(lines[i]);
    const tid = (c[ti] || "").trim();
    const sid = (c[si] || "").trim();
    if (!tid || !sid) continue;
    const rid = tripToRoute.get(tid);
    if (!rid) continue;
    const routeLabel = routesMap.get(rid) || rid;
    const targetId = (parentMap && parentMap.get(sid)) || sid;
    if (!stopRoutesMap.has(targetId)) stopRoutesMap.set(targetId, new Set());
    stopRoutesMap.get(targetId).add(routeLabel);
  }
}

function readStops(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const raw = fs.readFileSync(filePath, "utf8").split(/\r?\n/).filter(Boolean);
  if (raw.length < 2) return [];
  const headers = parseCsvLine(raw[0]);
  const idxId = headers.indexOf("stop_id");
  const idxName = headers.indexOf("stop_name");
  const idxLat = headers.indexOf("stop_lat");
  const idxLon = headers.indexOf("stop_lon");
  const idxLocType = headers.indexOf("location_type");
  const idxParent = headers.indexOf("parent_station");

  const results = [];
  for (let i = 1; i < raw.length; i++) {
    const cols = parseCsvLine(raw[i]);
    const id = (cols[idxId] || "").trim();
    const name = (cols[idxName] || "").trim();
    const lat = parseFloat(cols[idxLat]);
    const lon = parseFloat(cols[idxLon]);
    const locType = idxLocType >= 0 ? (cols[idxLocType] || "").trim() : "";
    const parent = idxParent >= 0 ? (cols[idxParent] || "").trim() : "";
    if (!id || !name || Number.isNaN(lat) || Number.isNaN(lon)) continue;
    results.push({ id, name, lat: Math.round(lat * 100000) / 100000, lon: Math.round(lon * 100000) / 100000, locType, parent });
  }
  return results;
}

// 1. Subway stations + train lines
const subwayAll = readStops(path.join("gtfs", "subway", "stops.txt"));
const subwayParentMap = new Map();
for (const s of subwayAll) {
  if (s.parent) subwayParentMap.set(s.id, s.parent);
}
const subwayRoutesMap = new Map();
console.log("Scanning subway routes (takes a few seconds)...");
attachRoutesFromFeed(path.join("gtfs", "subway"), subwayRoutesMap, subwayParentMap);

const subway = subwayAll
  .filter((s) => s.locType === "1" || !s.parent)
  .map((s) => ({
    id: s.id,
    name: s.name,
    lat: s.lat,
    lon: s.lon,
    routes: Array.from(subwayRoutesMap.get(s.id) || []).sort(),
  }));

// 2. Bus stops + bus routes
const busFolders = ["bus-manhattan", "bus-brooklyn", "bus-queens", "bus-bronx", "bus-staten-island", "bus-mtabc"];
const busMap = new Map();
const busRoutesMap = new Map();

console.log("Scanning bus routes (takes ~10-20 seconds)...");
for (const folder of busFolders) {
  const full = path.join("gtfs", folder);
  for (const s of readStops(path.join(full, "stops.txt"))) {
    if (!busMap.has(s.id)) busMap.set(s.id, { id: s.id, name: s.name, lat: s.lat, lon: s.lon });
  }
  attachRoutesFromFeed(full, busRoutesMap, null);
}

const bus = Array.from(busMap.values()).map((s) => ({
  ...s,
  routes: Array.from(busRoutesMap.get(s.id) || []).sort(),
}));

fs.writeFileSync(path.join("public", "stops-geo.json"), JSON.stringify({ subway, bus }));
console.log(`Done! Wrote public/stops-geo.json (${subway.length} subway stations, ${bus.length} bus stops)`);
