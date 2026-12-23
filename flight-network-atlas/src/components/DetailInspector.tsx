import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  Clock,
  Compass,
  ExternalLink,
  Globe2,
  Info,
  LocateFixed,
  Plane,
  Ruler,
  X,
} from 'lucide-react';
import {
  formatAirportTypeZh,
  formatSurfaceZh,
  type AirportRecord,
  type RouteAggregate,
} from '../data/flightData';
import { FlightCard } from './FlightCard';
import { TerminalBlueprint } from './TerminalBlueprint';

export type AirportSubTab = 'terminal' | 'profile' | 'flights';

interface DetailInspectorProps {
  selectedRoute: RouteAggregate | null;
  selectedAirport: AirportRecord | null;
  airportTab: AirportSubTab;
  highlightGate?: string;
  airportMap: Record<string, AirportRecord>;
  onAirportTabChange: (tab: AirportSubTab) => void;
  onSelectAirport: (iata: string, openTerminalTab?: boolean, highlightGate?: string) => void;
  onFocusRouteOnMap: (route: RouteAggregate) => void;
  onFocusTerminalOnMap: (lat: number, lng: number, zoom: number, label: string) => void;
  onClose: () => void;
}

function getLocalClock(timezone: string): string {
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    }).format(new Date());
  } catch {
    return '';
  }
}

export const DetailInspector: React.FC<DetailInspectorProps> = ({
  selectedRoute,
  selectedAirport,
  airportTab,
  highlightGate,
  airportMap,
  onAirportTabChange,
  onSelectAirport,
  onFocusRouteOnMap,
  onFocusTerminalOnMap,
  onClose,
}) => {
  const [clockTick, setClockTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setClockTick((t) => t + 1), 30000);
    return () => window.clearInterval(id);
  }, []);

  if (!selectedRoute && !selectedAirport) return null;

  // MODE A: Route & Flights Inspector
  if (selectedRoute && !selectedAirport) {
    const a = airportMap[selectedRoute.airportA];
    const b = airportMap[selectedRoute.airportB];

    return (
      <section className="right-inspector" aria-label="航线详情">
        <div className="inspector-header">
          <div className="inspector-top-row">
            <div>
              <h2 className="inspector-title">
                <span className="mono">{selectedRoute.airportA}</span>
                <ArrowLeftRight size={16} color="#e11d48" />
                <span className="mono">{selectedRoute.airportB}</span>
                <span className="badge badge-coral mono">{selectedRoute.count} 次执飞</span>
              </h2>
              <p className="inspector-subtitle">
                {a?.nameZh ?? selectedRoute.airportA} ↔ {b?.nameZh ?? selectedRoute.airportB}
              </p>
              <p className="inspector-subtitle mono" style={{ marginTop: 2 }}>
                大圆航距 {selectedRoute.distanceKm.toLocaleString()} km · {selectedRoute.airportA}→
                {selectedRoute.airportB} {selectedRoute.aToBCount} 次 / {selectedRoute.airportB}→
                {selectedRoute.airportA} {selectedRoute.bToACount} 次
              </p>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="关闭详情面板"
            >
              <X size={16} />
            </button>
          </div>

          <div className="inspector-actions">
            <button
              type="button"
              className="primary-action-btn"
              onClick={() => onFocusRouteOnMap(selectedRoute)}
            >
              <LocateFixed size={13} />
              聚焦航线
            </button>
            <button
              type="button"
              className="secondary-action-btn"
              onClick={() => onSelectAirport(selectedRoute.airportA, true)}
            >
              <Building2 size={13} />
              {selectedRoute.airportA} 航站楼图
            </button>
            <button
              type="button"
              className="secondary-action-btn"
              onClick={() => onSelectAirport(selectedRoute.airportB, true)}
            >
              <Building2 size={13} />
              {selectedRoute.airportB} 航站楼图
            </button>
          </div>
        </div>

        <div className="inspector-body">
          {/* Participating airlines strip */}
          <div className="section-card" style={{ padding: '10px 12px' }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#64748b', marginBottom: 7 }}>
              执飞航空公司
            </div>
            <div className="airline-logo-stack">
              {selectedRoute.airlines.map((al) => (
                <div
                  key={al.icao}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '4px 9px',
                    borderRadius: 8,
                    background: '#f8fafc',
                    border: '1px solid rgba(15, 23, 42, 0.08)',
                  }}
                >
                  {al.logo && (
                    <img
                      src={al.logo}
                      alt={al.nameZh}
                      style={{ height: 16, width: 'auto', maxWidth: 52, objectFit: 'contain' }}
                    />
                  )}
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#0f172a' }}>
                    {al.nameZh}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {selectedRoute.flights.map((fl) => (
            <FlightCard
              key={fl.id}
              flight={fl}
              onSelectAirport={(iata, openTerm, gate) =>
                onSelectAirport(iata, openTerm, gate)
              }
            />
          ))}
        </div>
      </section>
    );
  }

  // MODE B: Airport Details & Terminal Floor Plan Inspector
  if (!selectedAirport) return null;

  const localTime = clockTick >= 0 ? getLocalClock(selectedAirport.timezone) : '';
  const maxRunwayLen = Math.max(
    ...selectedAirport.runways.map((r) => r.lengthM ?? 0),
    1000
  );

  return (
    <section className="right-inspector" aria-label="机场与航站楼详情">
      <div className="inspector-header">
        <div className="inspector-top-row">
          <div>
            <h2 className="inspector-title">
              <span className="mono" style={{ fontSize: 21 }}>
                {selectedAirport.iata}
              </span>
              <span className="badge badge-slate mono">{selectedAirport.icao}</span>
              <span className="badge badge-cobalt mono">
                {selectedAirport.totalVisits} 次起降
              </span>
            </h2>
            <p className="inspector-subtitle" style={{ fontWeight: 600, color: '#0f172a' }}>
              {selectedAirport.nameZh}
            </p>
            <p className="inspector-subtitle">
              {selectedAirport.nameEn} · {selectedAirport.cityZh}，{selectedAirport.countryZh}
            </p>
            {localTime && (
              <div
                className="mono"
                style={{
                  marginTop: 5,
                  fontSize: 11,
                  color: '#64748b',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Clock size={11} />
                当地时间 {localTime} ({selectedAirport.timezone})
              </div>
            )}
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="关闭详情面板"
          >
            <X size={16} />
          </button>
        </div>

        <div className="inspector-actions">
          <button
            type="button"
            className="primary-action-btn"
            onClick={() => {
              onAirportTabChange('terminal');
              const t0 = selectedAirport.terminals[0];
              onFocusTerminalOnMap(
                t0 ? t0.center[0] : selectedAirport.lat,
                t0 ? t0.center[1] : selectedAirport.lng,
                17.5,
                `${selectedAirport.nameZh} 航站楼`
              );
            }}
          >
            <Building2 size={13} />
            查看航站楼平面图
          </button>
          <button
            type="button"
            className="secondary-action-btn"
            onClick={() =>
              onFocusTerminalOnMap(
                selectedAirport.lat,
                selectedAirport.lng,
                13,
                `${selectedAirport.nameZh} 机场全景`
              )
            }
          >
            <LocateFixed size={13} />
            定位机场
          </button>
        </div>
      </div>

      <div className="inspector-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={airportTab === 'terminal'}
          className={`inspector-tab ${airportTab === 'terminal' ? 'active' : ''}`}
          onClick={() => onAirportTabChange('terminal')}
        >
          <Building2 size={13} />
          航站楼平面图
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={airportTab === 'profile'}
          className={`inspector-tab ${airportTab === 'profile' ? 'active' : ''}`}
          onClick={() => onAirportTabChange('profile')}
        >
          <Info size={13} />
          机场详细数据
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={airportTab === 'flights'}
          className={`inspector-tab ${airportTab === 'flights' ? 'active' : ''}`}
          onClick={() => onAirportTabChange('flights')}
        >
          <Plane size={13} />
          起降航班 ({selectedAirport.flights.length})
        </button>
      </div>

      <div className="inspector-body">
        {airportTab === 'terminal' && (
          <TerminalBlueprint
            airport={selectedAirport}
            highlightGate={highlightGate}
            onFocusTerminalOnMap={onFocusTerminalOnMap}
          />
        )}

        {airportTab === 'profile' && (
          <>
            <div className="spec-grid">
              <div className="spec-box">
                <div className="spec-label">IATA / ICAO 代码</div>
                <div className="spec-val mono">
                  {selectedAirport.iata} / {selectedAirport.icao}
                </div>
              </div>
              <div className="spec-box">
                <div className="spec-label">机场等级</div>
                <div className="spec-val">{formatAirportTypeZh(selectedAirport.type)}</div>
              </div>
              <div className="spec-box">
                <div className="spec-label">地理坐标 (WGS-84)</div>
                <div className="spec-val mono" style={{ fontSize: 12 }}>
                  {selectedAirport.lat.toFixed(4)}°, {selectedAirport.lng.toFixed(4)}°
                </div>
              </div>
              <div className="spec-box">
                <div className="spec-label">标高海拔</div>
                <div className="spec-val mono">
                  {selectedAirport.elevationM !== null
                    ? `${selectedAirport.elevationM} m (${selectedAirport.elevationFt} ft)`
                    : '—'}
                </div>
              </div>
              <div className="spec-box">
                <div className="spec-label">个人起降统计</div>
                <div className="spec-val mono">
                  出发 {selectedAirport.departures} · 到达 {selectedAirport.arrivals}
                </div>
              </div>
              <div className="spec-box">
                <div className="spec-label">已通航目的地</div>
                <div className="spec-val mono">
                  {selectedAirport.connectedAirports.length} 座机场
                </div>
              </div>
            </div>

            {/* Runways */}
            <div className="section-card">
              <h4 className="section-title">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Ruler size={14} color="#1d4ed8" />
                  跑道详细数据
                </span>
                <span className="badge badge-slate mono">
                  {selectedAirport.runways.length} 条跑道
                </span>
              </h4>
              <div className="runway-list">
                {selectedAirport.runways.map((rw) => {
                  const pct = rw.lengthM
                    ? Math.max(18, Math.round((rw.lengthM / maxRunwayLen) * 100))
                    : 50;
                  return (
                    <div key={rw.ident} className="runway-row">
                      <span className="runway-ident mono">
                        <Compass size={12} color="#64748b" />
                        {rw.ident}
                      </span>
                      <div className="runway-bar-wrap">
                        <div className="runway-bar" style={{ width: `${pct}%` }} />
                        <span className="mono" style={{ fontSize: 10.5, color: '#64748b' }}>
                          {rw.lengthM ? `${rw.lengthM.toLocaleString()} m` : '—'}
                          {rw.widthM ? ` × ${rw.widthM} m` : ''}
                        </span>
                      </div>
                      <span className="badge badge-slate">{formatSurfaceZh(rw.surface)}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Connected Airports */}
            <div className="section-card">
              <h4 className="section-title">直飞连通机场</h4>
              <div className="terminal-chip-list">
                {selectedAirport.connectedAirports.map((code) => {
                  const target = airportMap[code];
                  return (
                    <button
                      key={code}
                      type="button"
                      className="terminal-chip"
                      onClick={() => onSelectAirport(code, false)}
                    >
                      <span className="mono" style={{ fontWeight: 700 }}>
                        {code}
                      </span>
                      <span style={{ fontWeight: 500, color: '#64748b' }}>
                        {target?.cityZh ?? code}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Airlines Flown Here */}
            <div className="section-card">
              <h4 className="section-title">在此起降的航空公司</h4>
              <div className="airline-logo-stack">
                {selectedAirport.airlines.map((al) => (
                  <div
                    key={al.icao}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '5px 9px',
                      borderRadius: 8,
                      background: '#f8fafc',
                      border: '1px solid rgba(15, 23, 42, 0.08)',
                    }}
                  >
                    {al.logo && (
                      <img
                        src={al.logo}
                        alt={al.nameZh}
                        style={{ height: 15, width: 'auto', maxWidth: 48, objectFit: 'contain' }}
                      />
                    )}
                    <span style={{ fontSize: 12, fontWeight: 600 }}>{al.nameZh}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Official Links */}
            <div className="section-card">
              <h4 className="section-title">官方与参考链接</h4>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {selectedAirport.homeLink && (
                  <a
                    className="secondary-action-btn"
                    href={selectedAirport.homeLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Globe2 size={13} />
                    机场官网
                    <ExternalLink size={11} />
                  </a>
                )}
                {selectedAirport.wikipediaLink && (
                  <a
                    className="secondary-action-btn"
                    href={selectedAirport.wikipediaLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Wikipedia
                    <ExternalLink size={11} />
                  </a>
                )}
                <a
                  className="secondary-action-btn"
                  href={`https://www.google.com/maps/search/?api=1&query=${selectedAirport.lat},${selectedAirport.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Google Maps
                  <ExternalLink size={11} />
                </a>
              </div>
            </div>
          </>
        )}

        {airportTab === 'flights' &&
          selectedAirport.flights.map((fl) => (
            <FlightCard
              key={fl.id}
              flight={fl}
              onSelectAirport={(iata, openTerm, gate) =>
                onSelectAirport(iata, openTerm, gate)
              }
            />
          ))}
      </div>
    </section>
  );
};
