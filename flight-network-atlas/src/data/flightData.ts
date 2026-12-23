import rawCsv from './flights.csv?raw';
import ourAirportsJson from './ourairports.json';
import terminalsJson from './terminals.json';
import { AIRLINES, getAirline, type AirlineInfo } from './airlines';
import { AIRPORT_META } from './airportMeta';

export interface RunwayInfo {
  ident: string;
  lengthFt: number | null;
  lengthM: number | null;
  widthFt: number | null;
  widthM: number | null;
  surface: string;
  lighted: boolean;
  leLat: number | null;
  leLng: number | null;
  heLat: number | null;
  heLng: number | null;
}

export interface TerminalPolygon {
  name: string;
  nameEn: string;
  ref: string;
  levels: string;
  center: [number, number];
  coords: [number, number][];
}

export interface TerminalGateNode {
  ref: string;
  terminal: string;
  lat: number;
  lng: number;
}

interface RawOurAirport {
  iata: string;
  icao: string;
  name: string;
  type: string;
  lat: number;
  lng: number;
  elevationFt: number | null;
  elevationM: number | null;
  continent: string;
  countryCode: string;
  regionCode: string;
  municipality: string;
  homeLink: string;
  wikipediaLink: string;
  runways: RunwayInfo[];
}

export interface FlightRecord {
  id: string;
  date: string; // YYYY-MM-DD
  year: number;
  airlineIcao: string;
  airline: AirlineInfo;
  flightNum: string;
  displayFlightNo: string; // e.g., MU 595
  from: string;
  to: string;
  depTerminal: string;
  depGate: string;
  arrTerminal: string;
  arrGate: string;
  canceled: boolean;
  divertedTo: string;
  depScheduled: string;
  depActual: string;
  arrScheduled: string;
  arrActual: string;
  depDelayMin: number | null;
  arrDelayMin: number | null;
  durationMin: number | null;
  distanceKm: number;
  aircraft: string;
  tailNumber: string;
  pnr: string;
  seat: string;
  seatType: string;
  cabinClass: string;
  isUpcoming: boolean;
  routeKey: string; // canonical unordered key e.g., AMS-FLR
}

export interface RouteAggregate {
  key: string;
  airportA: string;
  airportB: string;
  count: number;
  aToBCount: number;
  bToACount: number;
  distanceKm: number;
  flights: FlightRecord[];
  airlines: AirlineInfo[];
  primaryAirline: AirlineInfo;
  hasUpcoming: boolean;
  onlyUpcoming: boolean;
  latestDate: string;
}

export interface VisitedGateRecord {
  gate: string;
  terminal: string;
  role: 'dep' | 'arr';
  flight: FlightRecord;
}

export interface AirportRecord {
  iata: string;
  icao: string;
  nameEn: string;
  nameZh: string;
  cityZh: string;
  municipality: string;
  countryZh: string;
  countryCode: string;
  regionGroup: '东亚' | '东南亚' | '欧洲' | '北美';
  timezone: string;
  type: string;
  lat: number;
  lng: number;
  elevationFt: number | null;
  elevationM: number | null;
  homeLink: string;
  wikipediaLink: string;
  runways: RunwayInfo[];
  terminalSummaryZh: string;
  terminals: TerminalPolygon[];
  gates: TerminalGateNode[];
  departures: number;
  arrivals: number;
  totalVisits: number;
  visitedTerminals: string[];
  visitedGates: VisitedGateRecord[];
  connectedAirports: string[];
  airlines: AirlineInfo[];
  flights: FlightRecord[];
}

export interface AirlineStat {
  airline: AirlineInfo;
  flights: number;
  distanceKm: number;
  airports: number;
  routes: number;
}

export interface DatasetSummary {
  totalFlights: number;
  completedFlights: number;
  upcomingFlights: number;
  totalAirports: number;
  totalRoutes: number;
  totalAirlines: number;
  totalCountries: number;
  totalDistanceKm: number;
  earthLaps: number;
  totalDurationMin: number;
  longestFlight: FlightRecord | null;
  topAirport: AirportRecord | null;
  topRoute: RouteAggregate | null;
  years: number[];
}

// Parse RFC-4180 CSV robustly
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  if (rows.length === 0) return [];
  const headers = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim());
  return rows.slice(1).map((cols) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    return obj;
  });
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function localIsoToUtcMs(iso: string, timeZone: string): number | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  let utcMs = Date.UTC(y, mo - 1, d, h, mi, 0);
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    for (let i = 0; i < 2; i++) {
      const parts = fmt.formatToParts(new Date(utcMs));
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
      const renderedAsUtc = Date.UTC(
        get('year'),
        get('month') - 1,
        get('day'),
        get('hour') === 24 ? 0 : get('hour'),
        get('minute'),
        0
      );
      const targetAsUtc = Date.UTC(y, mo - 1, d, h, mi, 0);
      utcMs += targetAsUtc - renderedAsUtc;
    }
    return utcMs;
  } catch {
    return utcMs;
  }
}

function normalizeDate(raw: string): string {
  const m = raw.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (!m) return raw;
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
}

export function normalizeTerminalLabel(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (/^\d+$/.test(s)) return `T${s}`;
  if (/^main$/i.test(s)) return 'Main';
  if (/^i$/i.test(s)) return '国际航站楼 (I)';
  return s.toUpperCase();
}

export function formatDuration(mins: number | null): string {
  if (mins === null || mins <= 0) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

export function formatTimeOnly(iso: string): string {
  const m = iso.match(/T(\d{2}:\d{2})/);
  return m ? m[1] : '—';
}

export function formatSeatTypeZh(seatType: string): string {
  switch (seatType.toUpperCase()) {
    case 'WINDOW':
      return '靠窗';
    case 'AISLE':
      return '过道';
    case 'MIDDLE':
      return '中间';
    default:
      return seatType;
  }
}

export function formatAirportTypeZh(type: string): string {
  if (type === 'large_airport') return '大型国际枢纽机场';
  if (type === 'medium_airport') return '中型干线机场';
  return '民用机场';
}

export function formatSurfaceZh(surface: string): string {
  const s = surface.toUpperCase();
  if (s.includes('CON') && s.includes('ASP')) return '沥青/混凝土';
  if (s.includes('CON') || s.includes('PEM')) return '混凝土';
  if (s.includes('ASP') || s.includes('BIT') || s.includes('TAR')) return '沥青';
  return surface || '硬化道面';
}

export function canonicalRouteKey(a: string, b: string): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

function buildDataset() {
  const ourAirports = ourAirportsJson as unknown as Record<string, RawOurAirport>;
  const terminalsMap = terminalsJson as unknown as Record<
    string,
    { terminals: TerminalPolygon[]; gates: TerminalGateNode[] }
  >;

  const rows = parseCsv(rawCsv);
  const EXPORT_DATE = '2026-12-23';

  const flights: FlightRecord[] = rows.map((r, index) => {
    const from = (r['From'] || '').toUpperCase();
    const to = (r['To'] || '').toUpperCase();
    const airlineIcao = (r['Airline'] || '').toUpperCase();
    const airline = getAirline(airlineIcao);
    const flightNum = (r['Flight'] || '').trim();
    const date = normalizeDate(r['Date'] || '');
    const year = Number(date.slice(0, 4)) || 0;

    const fromA = ourAirports[from];
    const toA = ourAirports[to];
    const distanceKm =
      fromA && toA ? haversineKm(fromA.lat, fromA.lng, toA.lat, toA.lng) : 0;

    const depTz = AIRPORT_META[from]?.timezone ?? 'UTC';
    const arrTz = AIRPORT_META[to]?.timezone ?? 'UTC';

    const depScheduled = r['Gate Departure (Scheduled)'] || '';
    const depActual = r['Gate Departure (Actual)'] || '';
    const arrScheduled = r['Gate Arrival (Scheduled)'] || '';
    const arrActual = r['Gate Arrival (Actual)'] || '';

    const depSchedMs = depScheduled ? localIsoToUtcMs(depScheduled, depTz) : null;
    const depActMs = depActual ? localIsoToUtcMs(depActual, depTz) : null;
    const arrSchedMs = arrScheduled ? localIsoToUtcMs(arrScheduled, arrTz) : null;
    const arrActMs = arrActual ? localIsoToUtcMs(arrActual, arrTz) : null;

    const depDelayMin =
      depSchedMs !== null && depActMs !== null
        ? Math.round((depActMs - depSchedMs) / 60000)
        : null;
    const arrDelayMin =
      arrSchedMs !== null && arrActMs !== null
        ? Math.round((arrActMs - arrSchedMs) / 60000)
        : null;

    const startMs = depActMs ?? depSchedMs;
    const endMs = arrActMs ?? arrSchedMs;
    const rawDuration =
      startMs !== null && endMs !== null ? Math.round((endMs - startMs) / 60000) : null;
    const durationMin =
      rawDuration !== null && rawDuration > 15 && rawDuration < 1440 ? rawDuration : null;

    const isUpcoming = date > EXPORT_DATE;

    return {
      id: r['Flight Flighty ID'] || `flight-${index}`,
      date,
      year,
      airlineIcao,
      airline,
      flightNum,
      displayFlightNo: `${airline.iata} ${flightNum}`,
      from,
      to,
      depTerminal: r['Dep Terminal'] || '',
      depGate: r['Dep Gate'] || '',
      arrTerminal: r['Arr Terminal'] || '',
      arrGate: r['Arr Gate'] || '',
      canceled: (r['Canceled'] || '').toUpperCase() === 'TRUE',
      divertedTo: r['Diverted To'] || '',
      depScheduled,
      depActual,
      arrScheduled,
      arrActual,
      depDelayMin,
      arrDelayMin,
      durationMin,
      distanceKm,
      aircraft: r['Aircraft Type Name'] || '未知机型',
      tailNumber: r['Tail Number'] || '',
      pnr: r['PNR'] || '',
      seat: (r['Seat'] || '').toUpperCase(),
      seatType: r['Seat Type'] || '',
      cabinClass: r['Cabin Class'] || '',
      isUpcoming,
      routeKey: canonicalRouteKey(from, to),
    };
  });

  // Sort flights newest first
  flights.sort((a, b) => (b.depScheduled || b.date).localeCompare(a.depScheduled || a.date));

  // Build Airport records
  const airportMap: Record<string, AirportRecord> = {};
  for (const [iata, raw] of Object.entries(ourAirports)) {
    const meta = AIRPORT_META[iata];
    const tData = terminalsMap[iata] ?? { terminals: [], gates: [] };
    airportMap[iata] = {
      iata,
      icao: raw.icao,
      nameEn: raw.name,
      nameZh: meta?.nameZh ?? raw.name,
      cityZh: meta?.cityZh ?? raw.municipality,
      municipality: raw.municipality,
      countryZh: meta?.countryZh ?? raw.countryCode,
      countryCode: raw.countryCode,
      regionGroup: meta?.regionGroup ?? '东亚',
      timezone: meta?.timezone ?? 'UTC',
      type: raw.type,
      lat: raw.lat,
      lng: raw.lng,
      elevationFt: raw.elevationFt,
      elevationM: raw.elevationM,
      homeLink: raw.homeLink,
      wikipediaLink: raw.wikipediaLink,
      runways: raw.runways,
      terminalSummaryZh: meta?.terminalSummaryZh ?? '',
      terminals: tData.terminals,
      gates: tData.gates,
      departures: 0,
      arrivals: 0,
      totalVisits: 0,
      visitedTerminals: [],
      visitedGates: [],
      connectedAirports: [],
      airlines: [],
      flights: [],
    };
  }

  const airportConnected = new Map<string, Set<string>>();
  const airportAirlines = new Map<string, Set<string>>();
  const airportTerminals = new Map<string, Set<string>>();

  for (const fl of flights) {
    const dep = airportMap[fl.from];
    const arr = airportMap[fl.to];
    if (dep) {
      dep.departures += 1;
      dep.totalVisits += 1;
      dep.flights.push(fl);
      if (!airportConnected.has(fl.from)) airportConnected.set(fl.from, new Set());
      airportConnected.get(fl.from)!.add(fl.to);
      if (!airportAirlines.has(fl.from)) airportAirlines.set(fl.from, new Set());
      airportAirlines.get(fl.from)!.add(fl.airlineIcao);
      if (fl.depTerminal) {
        if (!airportTerminals.has(fl.from)) airportTerminals.set(fl.from, new Set());
        airportTerminals.get(fl.from)!.add(normalizeTerminalLabel(fl.depTerminal));
      }
      if (fl.depGate) {
        dep.visitedGates.push({
          gate: fl.depGate.toUpperCase(),
          terminal: normalizeTerminalLabel(fl.depTerminal),
          role: 'dep',
          flight: fl,
        });
      }
    }
    if (arr) {
      arr.arrivals += 1;
      arr.totalVisits += 1;
      arr.flights.push(fl);
      if (!airportConnected.has(fl.to)) airportConnected.set(fl.to, new Set());
      airportConnected.get(fl.to)!.add(fl.from);
      if (!airportAirlines.has(fl.to)) airportAirlines.set(fl.to, new Set());
      airportAirlines.get(fl.to)!.add(fl.airlineIcao);
      if (fl.arrTerminal) {
        if (!airportTerminals.has(fl.to)) airportTerminals.set(fl.to, new Set());
        airportTerminals.get(fl.to)!.add(normalizeTerminalLabel(fl.arrTerminal));
      }
      if (fl.arrGate) {
        arr.visitedGates.push({
          gate: fl.arrGate.toUpperCase(),
          terminal: normalizeTerminalLabel(fl.arrTerminal),
          role: 'arr',
          flight: fl,
        });
      }
    }
  }

  for (const [iata, ap] of Object.entries(airportMap)) {
    ap.connectedAirports = Array.from(airportConnected.get(iata) ?? []).sort();
    ap.airlines = Array.from(airportAirlines.get(iata) ?? []).map(getAirline);
    ap.visitedTerminals = Array.from(airportTerminals.get(iata) ?? []).sort();
  }

  const airports = Object.values(airportMap).sort(
    (a, b) => b.totalVisits - a.totalVisits || a.iata.localeCompare(b.iata)
  );

  // Build route aggregates
  const routeMap = new Map<string, RouteAggregate>();
  for (const fl of flights) {
    const key = fl.routeKey;
    const [a, b] = key.split('-');
    let agg = routeMap.get(key);
    if (!agg) {
      agg = {
        key,
        airportA: a,
        airportB: b,
        count: 0,
        aToBCount: 0,
        bToACount: 0,
        distanceKm: fl.distanceKm,
        flights: [],
        airlines: [],
        primaryAirline: fl.airline,
        hasUpcoming: false,
        onlyUpcoming: true,
        latestDate: fl.date,
      };
      routeMap.set(key, agg);
    }
    agg.count += 1;
    if (fl.from === a) agg.aToBCount += 1;
    else agg.bToACount += 1;
    agg.flights.push(fl);
    if (fl.isUpcoming) agg.hasUpcoming = true;
    else agg.onlyUpcoming = false;
    if (fl.date > agg.latestDate) agg.latestDate = fl.date;
  }

  const routes = Array.from(routeMap.values())
    .map((agg) => {
      const counts = new Map<string, number>();
      for (const f of agg.flights) {
        counts.set(f.airlineIcao, (counts.get(f.airlineIcao) ?? 0) + 1);
      }
      const sortedAirlines = Array.from(counts.entries())
        .sort((x, y) => y[1] - x[1])
        .map(([code]) => getAirline(code));
      agg.airlines = sortedAirlines;
      agg.primaryAirline = sortedAirlines[0] ?? AIRLINES.CES;
      return agg;
    })
    .sort((a, b) => b.count - a.count || b.distanceKm - a.distanceKm);

  // Airline stats
  const airlineStatMap = new Map<
    string,
    { flights: number; distanceKm: number; airports: Set<string>; routes: Set<string> }
  >();
  for (const fl of flights) {
    let st = airlineStatMap.get(fl.airlineIcao);
    if (!st) {
      st = { flights: 0, distanceKm: 0, airports: new Set(), routes: new Set() };
      airlineStatMap.set(fl.airlineIcao, st);
    }
    st.flights += 1;
    st.distanceKm += fl.distanceKm;
    st.airports.add(fl.from);
    st.airports.add(fl.to);
    st.routes.add(fl.routeKey);
  }
  const airlineStats: AirlineStat[] = Array.from(airlineStatMap.entries())
    .map(([icao, st]) => ({
      airline: getAirline(icao),
      flights: st.flights,
      distanceKm: st.distanceKm,
      airports: st.airports.size,
      routes: st.routes.size,
    }))
    .sort((a, b) => b.flights - a.flights || b.distanceKm - a.distanceKm);

  const totalDistanceKm = flights.reduce((sum, f) => sum + f.distanceKm, 0);
  const totalDurationMin = flights.reduce((sum, f) => sum + (f.durationMin ?? 0), 0);
  const longestFlight =
    flights.reduce<FlightRecord | null>(
      (best, f) => (!best || f.distanceKm > best.distanceKm ? f : best),
      null
    ) ?? null;

  const countries = new Set(airports.map((a) => a.countryCode));
  const years = Array.from(new Set(flights.map((f) => f.year))).sort((a, b) => b - a);

  const summary: DatasetSummary = {
    totalFlights: flights.length,
    completedFlights: flights.filter((f) => !f.isUpcoming).length,
    upcomingFlights: flights.filter((f) => f.isUpcoming).length,
    totalAirports: airports.length,
    totalRoutes: routes.length,
    totalAirlines: airlineStats.length,
    totalCountries: countries.size,
    totalDistanceKm,
    earthLaps: Number((totalDistanceKm / 40075).toFixed(2)),
    totalDurationMin,
    longestFlight,
    topAirport: airports[0] ?? null,
    topRoute: routes[0] ?? null,
    years,
  };

  return {
    flights,
    routes,
    airports,
    airportMap,
    airlineStats,
    summary,
  };
}

export const FLIGHT_DATASET = buildDataset();
