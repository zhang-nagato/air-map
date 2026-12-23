import React, { useCallback, useMemo, useState } from 'react';
import {
  Building2,
  Globe2,
  Layers,
  Menu,
  RotateCcw,
} from 'lucide-react';
import {
  FLIGHT_DATASET,
  canonicalRouteKey,
  type RouteAggregate,
} from './data/flightData';
import { FlightMapCanvas, type CameraTarget } from './components/FlightMapCanvas';
import { SidebarExplorer } from './components/SidebarExplorer';
import { DetailInspector, type AirportSubTab } from './components/DetailInspector';

type RegionPresetKey = 'WORLD' | 'EAST_ASIA' | 'EUROPE' | 'TRANSATLANTIC';

const REGION_PRESETS: Record<
  RegionPresetKey,
  { label: string; bounds: { north: number; south: number; east: number; west: number } }
> = {
  WORLD: {
    label: '全球全景',
    bounds: { north: 62, south: 10, east: 140, west: -78 },
  },
  EAST_ASIA: {
    label: '东亚与东南亚',
    bounds: { north: 51, south: 12, east: 138, west: 98 },
  },
  EUROPE: {
    label: '欧洲网络',
    bounds: { north: 61, south: 39, east: 27, west: -8 },
  },
  TRANSATLANTIC: {
    label: '欧美跨洋',
    bounds: { north: 57, south: 38, east: 12, west: -77 },
  },
};

export default function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [yearFilter, setYearFilter] = useState('ALL');
  const [airlineFilter, setAirlineFilter] = useState('ALL');
  const [colorMode, setColorMode] = useState<'frequency' | 'airline'>('frequency');
  const [activeRegion, setActiveRegion] = useState<RegionPresetKey>('WORLD');

  const [selectedRouteKey, setSelectedRouteKey] = useState<string | null>(null);
  const [selectedAirportIata, setSelectedAirportIata] = useState<string | null>(null);
  const [airportTab, setAirportTab] = useState<AirportSubTab>('terminal');
  const [highlightGate, setHighlightGate] = useState<string | undefined>(undefined);
  const [hoveredRoute, setHoveredRoute] = useState<RouteAggregate | null>(null);

  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null);
  const [mapZoom, setMapZoom] = useState<number>(3);
  const [terminalFocusLabel, setTerminalFocusLabel] = useState<string | null>(null);

  const triggerCamera = useCallback((next: Omit<CameraTarget, 'id'>) => {
    setCameraTarget({ ...next, id: Date.now() + Math.random() });
  }, []);

  // Filter flights based on search, year, and airline
  const filteredFlights = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FLIGHT_DATASET.flights.filter((fl) => {
      if (yearFilter !== 'ALL' && String(fl.year) !== yearFilter) return false;
      if (airlineFilter !== 'ALL' && fl.airlineIcao !== airlineFilter) return false;
      if (!q) return true;
      const fromAp = FLIGHT_DATASET.airportMap[fl.from];
      const toAp = FLIGHT_DATASET.airportMap[fl.to];
      const haystack = [
        fl.from,
        fl.to,
        fl.displayFlightNo,
        fl.airlineIcao,
        fl.flightNum,
        fl.airline.nameZh,
        fl.airline.nameEn,
        fl.aircraft,
        fl.date,
        fromAp?.nameZh,
        fromAp?.cityZh,
        fromAp?.icao,
        toAp?.nameZh,
        toAp?.cityZh,
        toAp?.icao,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [searchQuery, yearFilter, airlineFilter]);

  const filteredRoutes = useMemo(() => {
    const activeIds = new Set(filteredFlights.map((f) => f.id));
    return FLIGHT_DATASET.routes
      .map((route) => {
        const subFlights = route.flights.filter((f) => activeIds.has(f.id));
        if (subFlights.length === 0) return null;
        return {
          ...route,
          count: subFlights.length,
          aToBCount: subFlights.filter((f) => f.from === route.airportA).length,
          bToACount: subFlights.filter((f) => f.from === route.airportB).length,
          flights: subFlights,
          hasUpcoming: subFlights.some((f) => f.isUpcoming),
          onlyUpcoming: subFlights.every((f) => f.isUpcoming),
        };
      })
      .filter((r): r is RouteAggregate => r !== null);
  }, [filteredFlights]);

  const filteredAirports = useMemo(() => {
    const activeIatas = new Set<string>();
    for (const fl of filteredFlights) {
      activeIatas.add(fl.from);
      activeIatas.add(fl.to);
    }
    return FLIGHT_DATASET.airports.filter((a) => activeIatas.has(a.iata));
  }, [filteredFlights]);

  const selectedRoute = useMemo(
    () =>
      selectedRouteKey
        ? filteredRoutes.find((r) => r.key === selectedRouteKey) ??
          FLIGHT_DATASET.routes.find((r) => r.key === selectedRouteKey) ??
          null
        : null,
    [selectedRouteKey, filteredRoutes]
  );

  const selectedAirport = useMemo(
    () =>
      selectedAirportIata
        ? FLIGHT_DATASET.airportMap[selectedAirportIata] ?? null
        : null,
    [selectedAirportIata]
  );

  const handleSelectRegion = (key: RegionPresetKey) => {
    setActiveRegion(key);
    setTerminalFocusLabel(null);
    triggerCamera({ type: 'bounds', bounds: REGION_PRESETS[key].bounds });
  };

  const handleFocusRouteOnMap = useCallback(
    (route: RouteAggregate) => {
      const a = FLIGHT_DATASET.airportMap[route.airportA];
      const b = FLIGHT_DATASET.airportMap[route.airportB];
      if (!a || !b) return;
      setTerminalFocusLabel(null);
      const padLat = Math.max(Math.abs(a.lat - b.lat) * 0.25, 2.2);
      const padLng = Math.max(Math.abs(a.lng - b.lng) * 0.25, 3.0);
      triggerCamera({
        type: 'bounds',
        bounds: {
          north: Math.min(82, Math.max(a.lat, b.lat) + padLat),
          south: Math.max(-75, Math.min(a.lat, b.lat) - padLat),
          east: Math.min(179, Math.max(a.lng, b.lng) + padLng),
          west: Math.max(-179, Math.min(a.lng, b.lng) - padLng),
        },
      });
    },
    [triggerCamera]
  );

  const handleSelectRoute = useCallback(
    (routeKey: string) => {
      setSelectedAirportIata(null);
      setSelectedRouteKey(routeKey);
      setHighlightGate(undefined);
      const route = FLIGHT_DATASET.routes.find((r) => r.key === routeKey);
      if (route) handleFocusRouteOnMap(route);
    },
    [handleFocusRouteOnMap]
  );

  const handleSelectAirport = useCallback(
    (iata: string, openTerminalTab = false, gate?: string) => {
      const ap = FLIGHT_DATASET.airportMap[iata];
      if (!ap) return;
      setSelectedRouteKey(null);
      setSelectedAirportIata(iata);
      setAirportTab(openTerminalTab ? 'terminal' : 'profile');
      setHighlightGate(gate);

      if (openTerminalTab) {
        const matchedGate = gate
          ? ap.gates.find(
              (g) =>
                g.ref.toUpperCase().replace(/^0+(\d)/, '$1') ===
                gate.toUpperCase().replace(/^0+(\d)/, '$1')
            )
          : undefined;
        const targetLat = matchedGate?.lat ?? ap.terminals[0]?.center[0] ?? ap.lat;
        const targetLng = matchedGate?.lng ?? ap.terminals[0]?.center[1] ?? ap.lng;
        const zoomLevel = matchedGate ? 18.5 : 17.5;
        setTerminalFocusLabel(
          matchedGate
            ? `${ap.nameZh} (${ap.iata}) · ${matchedGate.ref} 登机口`
            : `${ap.nameZh} (${ap.iata}) · 航站楼平面图`
        );
        triggerCamera({
          type: 'point',
          center: { lat: targetLat, lng: targetLng },
          zoom: zoomLevel,
        });
      } else {
        setTerminalFocusLabel(null);
        // Smoothly focus airport at city/regional zoom unless already zoomed in
        triggerCamera({
          type: 'point',
          center: { lat: ap.lat, lng: ap.lng },
          zoom: 8,
        });
      }
    },
    [triggerCamera]
  );

  const handleFocusTerminalOnMap = useCallback(
    (lat: number, lng: number, zoom: number, label: string) => {
      setTerminalFocusLabel(zoom >= 15 ? label : null);
      triggerCamera({ type: 'point', center: { lat, lng }, zoom });
    },
    [triggerCamera]
  );

  const handleClearSelection = useCallback(() => {
    setSelectedRouteKey(null);
    setSelectedAirportIata(null);
    setHighlightGate(undefined);
    setTerminalFocusLabel(null);
  }, []);

  const isTerminalMode = mapZoom >= 14.5;

  return (
    <main className="app-shell">
      <FlightMapCanvas
        routes={filteredRoutes}
        airports={filteredAirports}
        airportMap={FLIGHT_DATASET.airportMap}
        selectedRouteKey={selectedRouteKey}
        selectedAirportIata={selectedAirportIata}
        colorMode={colorMode}
        cameraTarget={cameraTarget}
        onSelectRoute={handleSelectRoute}
        onSelectAirport={(iata) => handleSelectAirport(iata, false)}
        onHoverRoute={setHoveredRoute}
        onZoomChange={setMapZoom}
        onClearSelection={handleClearSelection}
      />

      {/* Reopen Sidebar Button when collapsed */}
      {sidebarCollapsed && (
        <button
          type="button"
          className="dock-reopen-btn"
          onClick={() => setSidebarCollapsed(false)}
        >
          <Menu size={16} />
          <span>航迹导航 ({filteredFlights.length})</span>
        </button>
      )}

      {/* Top Floating Region & Terminal Mode Control Bar */}
      <nav className="map-top-bar" aria-label="地图视角切换">
        {isTerminalMode ? (
          <>
            <span
              className="region-pill"
              style={{ cursor: 'default', color: '#be123c', fontWeight: 700 }}
            >
              <Building2 size={14} />
              {terminalFocusLabel ?? '航站楼平面图模式'}
            </span>
            <button
              type="button"
              className="region-pill terminal-mode-pill"
              onClick={() => handleSelectRegion('WORLD')}
            >
              <RotateCcw size={13} />
              返回全球航线全景
            </button>
          </>
        ) : (
          <>
            {(Object.keys(REGION_PRESETS) as RegionPresetKey[]).map((key) => (
              <button
                key={key}
                type="button"
                className={`region-pill ${activeRegion === key ? 'active' : ''}`}
                onClick={() => handleSelectRegion(key)}
              >
                {key === 'WORLD' && <Globe2 size={13} />}
                {REGION_PRESETS[key].label}
              </button>
            ))}
          </>
        )}
      </nav>

      {/* Left Explorer Sidebar */}
      <SidebarExplorer
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(true)}
        summary={FLIGHT_DATASET.summary}
        filteredRoutes={filteredRoutes}
        filteredFlights={filteredFlights}
        filteredAirports={filteredAirports}
        airlineStats={FLIGHT_DATASET.airlineStats}
        airportMap={FLIGHT_DATASET.airportMap}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        yearFilter={yearFilter}
        onYearFilterChange={setYearFilter}
        airlineFilter={airlineFilter}
        onAirlineFilterChange={setAirlineFilter}
        colorMode={colorMode}
        onColorModeChange={setColorMode}
        selectedRouteKey={selectedRouteKey}
        selectedAirportIata={selectedAirportIata}
        onSelectRoute={handleSelectRoute}
        onSelectAirport={handleSelectAirport}
      />

      {/* Right Route / Airport / Terminal Inspector */}
      <DetailInspector
        selectedRoute={selectedRoute}
        selectedAirport={selectedAirport}
        airportTab={airportTab}
        highlightGate={highlightGate}
        airportMap={FLIGHT_DATASET.airportMap}
        onAirportTabChange={setAirportTab}
        onSelectAirport={handleSelectAirport}
        onFocusRouteOnMap={handleFocusRouteOnMap}
        onFocusTerminalOnMap={handleFocusTerminalOnMap}
        onClose={handleClearSelection}
      />

      {/* Hover Route Toast */}
      {hoveredRoute && !isTerminalMode && (
        <div className="map-hover-toast" role="status">
          <span className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
            {hoveredRoute.airportA} ↔ {hoveredRoute.airportB}
          </span>
          <span style={{ opacity: 0.85 }}>
            {FLIGHT_DATASET.airportMap[hoveredRoute.airportA]?.cityZh} ↔{' '}
            {FLIGHT_DATASET.airportMap[hoveredRoute.airportB]?.cityZh}
          </span>
          <span className="mono" style={{ color: '#93c5fd' }}>
            {hoveredRoute.count} 班 · {hoveredRoute.distanceKm.toLocaleString()} km
          </span>
        </div>
      )}

      {/* Compact Bottom Legend */}
      <div className="map-legend-pill">
        <span className="legend-item">
          <Layers size={13} color="#1d4ed8" />
          <strong>Google Maps 默认图层</strong>
        </span>
        <span className="legend-item">
          <span className="legend-line flown" />
          已执飞航线
        </span>
        <span className="legend-item">
          <span className="legend-line upcoming" />
          待起飞航线
        </span>
        <span className="legend-item">
          <span className="legend-line selected" />
          选中航线
        </span>
        <span className="legend-item">
          <span className="legend-dot" />
          常飞枢纽
        </span>
      </div>
    </main>
  );
}
