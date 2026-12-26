import express from "express";
import fetch from "node-fetch";
import GtfsRealtimeBindings from "gtfs-realtime-bindings";

const app = express();
const PORT = process.env.PORT || 3000;
const BUS_API_KEY = process.env.MTA_BUS_API_KEY || "";

const ALL_SUBWAY_FEEDS = [
  "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct-v2%2Fgtfs-ace",
  "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct-v2%2Fgtfs-bdfm",
  "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct-v2%2Fgtfs-g",
  "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct-v2%2Fgtfs-jz",
  "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct-v2%2Fgtfs-nqrw",
  "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct-v2%2Fgtfs-l",
  "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct-v2%2Fgtfs",
  "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct-v2%2Fgtfs-si",
];

const LINE_TO_FEED = {
  A: ALL_SUBWAY_FEEDS[0], C: ALL_SUBWAY_FEEDS[0], E: ALL_SUBWAY_FEEDS[0],
  B: ALL_SUBWAY_FEEDS[1], D: ALL_SUBWAY_FEEDS[1], F: ALL_SUBWAY_FEEDS[1], M: ALL_SUBWAY_FEEDS[1],
  G: ALL_SUBWAY_FEEDS[2],
  J: ALL_SUBWAY_FEEDS[3], Z: ALL_SUBWAY_FEEDS[3],
  N: ALL_SUBWAY_FEEDS[4], Q: ALL_SUBWAY_FEEDS[4], R: ALL_SUBWAY_FEEDS[4], W: ALL_SUBWAY_FEEDS[4],
  L: ALL_SUBWAY_FEEDS[5],
  1: ALL_SUBWAY_FEEDS[6], 2: ALL_SUBWAY_FEEDS[6], 3: ALL_SUBWAY_FEEDS[6],
  4: ALL_SUBWAY_FEEDS[6], 5: ALL_SUBWAY_FEEDS[6], 6: ALL_SUBWAY_FEEDS[6],
  7: ALL_SUBWAY_FEEDS[6], S: ALL_SUBWAY_FEEDS[6],
  SI: ALL_SUBWAY_FEEDS[7],
};

const FEED_TTL_MS = 20_000;
const BUS_TTL_MS = 25_000;
const feedCache = new Map();
const busCache = new Map();

app.use(express.json({ limit: "32kb" }));
app.use(express.static("public"));

function normalizeLines(lines) {
  if (!Array.isArray(lines)) return [];
  return [...new Set(lines.map((l) => String(l).trim().toUpperCase()).filter(Boolean))];
}

function feedsForLines(lines) {
  if (!lines.length) return ALL_SUBWAY_FEEDS;
  const urls = new Set();
  for (const line of lines) {
    urls.add(LINE_TO_FEED[line] || ALL_SUBWAY_FEEDS[6]);
  }
  if (lines.some((l) => ["A", "B", "C", "D", "E", "F", "M"].includes(l))) {
    urls.add(ALL_SUBWAY_FEEDS[0]);
    urls.add(ALL_SUBWAY_FEEDS[1]);
  }
  return [...urls];
}

async function getSubwayFeedEntities(url) {
  const now = Date.now();
  const cached = feedCache.get(url);
  if (cached && cached.expiresAt > now) return cached.entities;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Subway feed ${url} returned ${res.status}`);

  const bytes = new Uint8Array(await res.arrayBuffer());
  const decoded = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(bytes);
  const entities = decoded.entity || [];

  feedCache.set(url, { expiresAt: now + FEED_TTL_MS, entities });
  return entities;
}

async function resolveSubwayStop(stop) {
  const wantedLines = normalizeLines(stop.lines);
  const wantedSet = wantedLines.length ? new Set(wantedLines) : null;
  const urls = feedsForLines(wantedLines);
  const nowSec = Math.floor(Date.now() / 1000);

  const byLine = new Map();
  for (const line of wantedLines) byLine.set(line, []);

  const results = await Promise.allSettled(urls.map(getSubwayFeedEntities));
  for (const result of results) {
    if (result.status !== "fulfilled") {
      console.error(result.reason.message);
      continue;
    }
    for (const entity of result.value) {
      const tu = entity.tripUpdate;
      const routeId = tu?.trip?.routeId?.toUpperCase();
      if (!routeId) continue;
      if (wantedSet && !wantedSet.has(routeId)) continue;

      for (const stu of tu.stopTimeUpdate || []) {
        if (stu.stopId !== stop.stopId) continue;
        const rawTime = stu.arrival?.time || stu.departure?.time;
        if (!rawTime) continue;

        const ts = Number(rawTime);
        if (ts < nowSec - 30) continue;

        const mins = Math.max(0, Math.round((ts - nowSec) / 60));
        if (!byLine.has(routeId)) byLine.set(routeId, []);
        byLine.get(routeId).push(mins);
      }
    }
  }

  const arrivals = [...byLine.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([line, mins]) => ({
      line,
      mins: mins.sort((a, b) => a - b).slice(0, 3),
    }));

  return {
    id: stop.id,
    mode: "subway",
    stopId: stop.stopId,
    label: stop.label,
    sub: stop.sub || "",
    arrivals,
  };
}

async function getBusStopVisits(stopId) {
  if (!BUS_API_KEY) return [];

  const now = Date.now();
  const cached = busCache.get(stopId);
  if (cached && cached.expiresAt > now) return cached.visits;

  const url = new URL("https://bustime-classic.mta.info/api/siri/stop-monitoring.json");
  url.searchParams.set("key", BUS_API_KEY);
  url.searchParams.set("version", "2");
  url.searchParams.set("MonitoringRef", stopId);
  url.searchParams.set("MaximumStopVisits", "20");

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Bus stop ${stopId} returned ${res.status}`);

  const json = await res.json();
  const visits =
    json?.Siri?.ServiceDelivery?.StopMonitoringDelivery?.[0]?.MonitoredStopVisit || [];

  busCache.set(stopId, { expiresAt: now + BUS_TTL_MS, visits });
  return visits;
}

async function resolveBusStop(stop) {
  const routeName = String(stop.route || "").trim().toUpperCase();
  const visits = await getBusStopVisits(stop.stopId);
  const nowMs = Date.now();

  const mins = visits
    .filter((v) => {
      const rawLine = v.MonitoredVehicleJourney?.PublishedLineName;
      const lineName = String(Array.isArray(rawLine) ? rawLine[0] : rawLine || "")
        .trim()
        .toUpperCase();
      return !routeName || lineName === routeName;
    })
    .map((v) => {
      const call = v.MonitoredVehicleJourney?.MonitoredCall;
      const eta =
        call?.ExpectedArrivalTime ||
        call?.ExpectedDepartureTime ||
        call?.AimedArrivalTime ||
        call?.AimedDepartureTime;
      if (!eta) return null;
      const diffMs = new Date(eta).getTime() - nowMs;
      return diffMs >= -30_000 ? Math.max(0, Math.round(diffMs / 60_000)) : null;
    })
    .filter((m) => m !== null)
    .sort((a, b) => a - b)
    .slice(0, 3);

  return {
    id: stop.id,
    mode: "bus",
    stopId: stop.stopId,
    route: routeName,
    label: stop.label,
    sub: stop.sub || "",
    arrivals: [{ line: routeName, mins }],
  };
}

app.post("/api/transit", async (req, res) => {
  const rawStops = Array.isArray(req.body?.stops) ? req.body.stops.slice(0, 20) : [];

  const results = await Promise.all(
    rawStops.map(async (stop) => {
      try {
        if (stop?.mode === "subway" && stop.stopId) return await resolveSubwayStop(stop);
        if (stop?.mode === "bus" && stop.stopId) return await resolveBusStop(stop);
        return null;
      } catch (err) {
        console.error(`Stop ${stop?.stopId} failed:`, err.message);
        return {
          id: stop?.id,
          mode: stop?.mode,
          stopId: stop?.stopId,
          label: stop?.label || stop?.stopId || "Stop",
          sub: stop?.sub || "",
          arrivals: [],
          error: true,
        };
      }
    })
  );

  res.json({
    updatedAt: new Date().toISOString(),
    results: results.filter(Boolean),
  });
});

app.listen(PORT, () => {
  console.log(`NYC Transit Board running at http://localhost:${PORT}`);
});
