import fs from "node:fs";
import path from "node:path";

function parseCsvLine(line) {
  const out = [];
  let cur = "", inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(cur); cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function readCsv(filePath) {
  const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const lines = raw.split(/\r?\n/).filter(Boolean);
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = parseCsvLine(line);
    const row = {};
    headers.forEach((h, i) => { row[h] = vals[i] ?? ""; });
    return row;
  });
}

function buildSubway(dir) {
  if (!fs.existsSync(dir)) return [];
  const stops = readCsv(path.join(dir, "stops.txt"));
  const routes = readCsv(path.join(dir, "routes.txt"));
  const trips = readCsv(path.join(dir, "trips.txt"));
  const stopTimes = readCsv(path.join(dir, "stop_times.txt"));

  const stopNameById = new Map(stops.map((s) => [s.stop_id, s.stop_name]));
  const parentByStop = new Map(stops.map((s) => [s.stop_id, s.parent_station || s.stop_id]));
  const routeShort = new Map(routes.map((r) => [r.route_id, r.route_short_name || r.route_id]));

  const tripInfo = new Map();
  const sampleTrips = new Map();
  for (const t of trips) {
    const line = routeShort.get(t.route_id) || t.route_id;
    tripInfo.set(t.trip_id, { line, headsign: t.trip_headsign || "" });
    const key = `${line}|${t.direction_id}`;
    if (!sampleTrips.has(key)) sampleTrips.set(key, t.trip_id);
  }
  const wantedTripIds = new Set(sampleTrips.values());

  const stationMap = new Map();
  for (const st of stopTimes) {
    if (!wantedTripIds.has(st.trip_id)) continue;
    const info = tripInfo.get(st.trip_id);
    const stopId = st.stop_id;
    const parentId = parentByStop.get(stopId) || stopId;

    if (!stationMap.has(parentId)) stationMap.set(parentId, new Map());
    const plats = stationMap.get(parentId);
    if (!plats.has(stopId)) plats.set(stopId, { headsigns: new Set(), lines: new Set() });

    plats.get(stopId).lines.add(info.line);
    if (info.headsign) plats.get(stopId).headsigns.add(info.headsign);
  }

  const result = [];
  for (const [parentId, plats] of stationMap.entries()) {
    const baseName = stopNameById.get(parentId) || parentId;
    const allLines = new Set();
    const platforms = [];

    for (const [stopId, data] of plats.entries()) {
      const lines = [...data.lines].sort();
      lines.forEach((l) => allLines.add(l));
      const headsign = [...data.headsigns][0] || (stopId.endsWith("S") ? "Downtown" : "Uptown");
      platforms.push({
        stopId,
        headsign,
        sub: headsign,
        defaultLines: lines
      });
    }

    result.push({
      name: `${baseName} — ${[...allLines].sort().join("/")}`,
      platforms
    });
  }

  return result.sort((a, b) => a.name.localeCompare(b.name));
}

function buildBuses(dirs) {
  const busRoutes = {};

  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    const stops = readCsv(path.join(dir, "stops.txt"));
    const routes = readCsv(path.join(dir, "routes.txt"));
    const trips = readCsv(path.join(dir, "trips.txt"));
    const stopTimes = readCsv(path.join(dir, "stop_times.txt"));

    const stopNameById = new Map(stops.map((s) => [s.stop_id, s.stop_name]));
    const routeShort = new Map(routes.map((r) => [r.route_id, (r.route_short_name || r.route_id).toUpperCase()]));

    const repTrip = new Map();
    for (const t of trips) {
      const rName = routeShort.get(t.route_id);
      if (!rName) continue;
      const key = `${rName}|${t.direction_id}`;
      if (!repTrip.has(key)) {
        repTrip.set(key, { tripId: t.trip_id, route: rName, headsign: t.trip_headsign || "Terminal" });
      }
    }

    const byTripId = new Map([...repTrip.values()].map((x) => [x.tripId, x]));
    const stopsByTrip = new Map();

    for (const st of stopTimes) {
      if (!byTripId.has(st.trip_id)) continue;
      if (!stopsByTrip.has(st.trip_id)) stopsByTrip.set(st.trip_id, []);
      stopsByTrip.get(st.trip_id).push({
        seq: Number(st.stop_sequence),
        stopId: st.stop_id,
        name: stopNameById.get(st.stop_id) || st.stop_id
      });
    }

    for (const info of byTripId.values()) {
      const ordered = (stopsByTrip.get(info.tripId) || [])
        .sort((a, b) => a.seq - b.seq)
        .map(({ stopId, name }) => ({ stopId, name }));
      if (!ordered.length) continue;

      if (!busRoutes[info.route]) busRoutes[info.route] = [];
      busRoutes[info.route].push({ headsign: info.headsign, stops: ordered });
    }
  }

  return busRoutes;
}

const subway = buildSubway(path.join("gtfs", "subway"));
const busDirs = [
  "bus-manhattan",
  "bus-bronx",
  "bus-brooklyn",
  "bus-queens",
  "bus-staten-island",
  "bus-mtabc"
].map((d) => path.join("gtfs", d));

const buses = buildBuses(busDirs);

const out = `export const SUBWAY_STATIONS = ${JSON.stringify(subway)};\n\nexport const BUS_ROUTES = ${JSON.stringify(buses)};\n`;
fs.writeFileSync(path.join("public", "catalog.js"), out, "utf8");
console.log(`Wrote ${subway.length} subway stations and ${Object.keys(buses).length} bus routes to public/catalog.js`);
