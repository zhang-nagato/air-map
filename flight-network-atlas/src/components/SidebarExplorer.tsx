import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  ChevronLeft,
  Palette,
  Plane,
  Search,
  X,
} from 'lucide-react';
import type {
  AirlineStat,
  AirportRecord,
  DatasetSummary,
  FlightRecord,
  RouteAggregate,
} from '../data/flightData';
import { FlightCard } from './FlightCard';

type ExplorerTab = 'routes' | 'flights' | 'airports' | 'airlines';

interface SidebarExplorerProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  summary: DatasetSummary;
  filteredRoutes: RouteAggregate[];
  filteredFlights: FlightRecord[];
  filteredAirports: AirportRecord[];
  airlineStats: AirlineStat[];
  airportMap: Record<string, AirportRecord>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  yearFilter: string;
  onYearFilterChange: (y: string) => void;
  airlineFilter: string;
  onAirlineFilterChange: (a: string) => void;
  colorMode: 'frequency' | 'airline';
  onColorModeChange: (m: 'frequency' | 'airline') => void;
  selectedRouteKey: string | null;
  selectedAirportIata: string | null;
  onSelectRoute: (routeKey: string) => void;
  onSelectAirport: (iata: string, openTerminalTab?: boolean, highlightGate?: string) => void;
}

export const SidebarExplorer: React.FC<SidebarExplorerProps> = ({
  collapsed,
  onToggleCollapse,
  summary,
  filteredRoutes,
  filteredFlights,
  filteredAirports,
  airlineStats,
  airportMap,
  searchQuery,
  onSearchChange,
  yearFilter,
  onYearFilterChange,
  airlineFilter,
  onAirlineFilterChange,
  colorMode,
  onColorModeChange,
  selectedRouteKey,
  selectedAirportIata,
  onSelectRoute,
  onSelectAirport,
}) => {
  const [activeTab, setActiveTab] = useState<ExplorerTab>('routes');

  const maxAirlineFlights = useMemo(
    () => Math.max(...airlineStats.map((s) => s.flights), 1),
    [airlineStats]
  );

  const totalHours = Math.round(summary.totalDurationMin / 60);

  return (
    <aside className={`left-dock ${collapsed ? 'collapsed' : ''}`} aria-label="飞行网络导航">
      <div className="dock-header">
        <div className="dock-title-row">
          <div className="brand-group">
            <div className="brand-mark">
              <Plane size={18} />
            </div>
            <div>
              <h1 className="brand-title">个人飞行网络图</h1>
              <p className="brand-subtitle">
                2012–2027 · {summary.totalCountries} 个国家/地区 · 绕地球 {summary.earthLaps} 圈
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleCollapse}
            title="收起侧边栏"
            aria-label="收起侧边栏"
          >
            <ChevronLeft size={16} />
          </button>
        </div>

        <div className="kpi-strip">
          <div className="kpi-cell">
            <div className="kpi-value mono">{filteredFlights.length}</div>
            <div className="kpi-label">航段数</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-value mono">{filteredAirports.length}</div>
            <div className="kpi-label">机场数</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-value mono">
              {(
                filteredFlights.reduce((s, f) => s + f.distanceKm, 0) / 1000
              ).toFixed(1)}
              k
            </div>
            <div className="kpi-label">总里程 km</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-value mono">{totalHours}h</div>
            <div className="kpi-label">飞行时长</div>
          </div>
        </div>

        <div className="search-box">
          <Search size={14} />
          <input
            type="text"
            className="search-input"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="搜索机场代码、城市、航班号、航司、机型..."
            aria-label="搜索飞行记录"
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear"
              onClick={() => onSearchChange('')}
              aria-label="清空搜索"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="filter-row">
          <select
            className="filter-select"
            value={yearFilter}
            onChange={(e) => onYearFilterChange(e.target.value)}
            aria-label="按年份筛选"
          >
            <option value="ALL">全部年份</option>
            {summary.years.map((y) => (
              <option key={y} value={String(y)}>
                {y} 年
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            value={airlineFilter}
            onChange={(e) => onAirlineFilterChange(e.target.value)}
            aria-label="按航空公司筛选"
          >
            <option value="ALL">全部航司 ({airlineStats.length})</option>
            {airlineStats.map((st) => (
              <option key={st.airline.icao} value={st.airline.icao}>
                {st.airline.iata} {st.airline.nameZh} ({st.flights})
              </option>
            ))}
          </select>

          <button
            type="button"
            className={`pill-toggle ${colorMode === 'airline' ? 'active' : ''}`}
            onClick={() =>
              onColorModeChange(colorMode === 'frequency' ? 'airline' : 'frequency')
            }
            title="切换航线配色方案"
          >
            <Palette size={13} />
            {colorMode === 'airline' ? '航司色' : '频次色'}
          </button>
        </div>
      </div>

      <div className="dock-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'routes'}
          className={`dock-tab ${activeTab === 'routes' ? 'active' : ''}`}
          onClick={() => setActiveTab('routes')}
        >
          航线 <span className="tab-count mono">{filteredRoutes.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'flights'}
          className={`dock-tab ${activeTab === 'flights' ? 'active' : ''}`}
          onClick={() => setActiveTab('flights')}
        >
          航班 <span className="tab-count mono">{filteredFlights.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'airports'}
          className={`dock-tab ${activeTab === 'airports' ? 'active' : ''}`}
          onClick={() => setActiveTab('airports')}
        >
          机场 <span className="tab-count mono">{filteredAirports.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'airlines'}
          className={`dock-tab ${activeTab === 'airlines' ? 'active' : ''}`}
          onClick={() => setActiveTab('airlines')}
        >
          航司 <span className="tab-count mono">{airlineStats.length}</span>
        </button>
      </div>

      <div className="dock-body">
        {activeTab === 'routes' &&
          filteredRoutes.map((route) => {
            const a = airportMap[route.airportA];
            const b = airportMap[route.airportB];
            const isSelected = selectedRouteKey === route.key;
            return (
              <button
                key={route.key}
                type="button"
                className={`list-card ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelectRoute(route.key)}
              >
                <div className="route-card-top">
                  <div className="route-pair mono">
                    <span>{route.airportA}</span>
                    <ArrowRight size={13} color="#64748b" />
                    <span>{route.airportB}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    {route.onlyUpcoming && <span className="badge badge-amber">待飞</span>}
                    <span className="badge badge-cobalt mono">{route.count} 次</span>
                  </div>
                </div>
                <div className="route-cities">
                  <span>
                    {a?.cityZh ?? route.airportA} ↔ {b?.cityZh ?? route.airportB}
                  </span>
                  <span className="mono">{route.distanceKm.toLocaleString()} km</span>
                </div>
                <div className="route-meta-bar">
                  <div className="airline-logo-stack">
                    {route.airlines.slice(0, 3).map((al) => (
                      <span key={al.icao} className="mini-logo-chip">
                        {al.logo && (
                          <img src={al.logo} alt={al.nameZh} className="mini-logo-img" />
                        )}
                        <span className="mono">{al.iata}</span>
                      </span>
                    ))}
                  </div>
                  <span className="mono" style={{ fontSize: 10.5, color: '#94a3b8' }}>
                    {route.latestDate}
                  </span>
                </div>
              </button>
            );
          })}

        {activeTab === 'flights' &&
          filteredFlights.map((flight) => (
            <div
              key={flight.id}
              onClick={() => onSelectRoute(flight.routeKey)}
              style={{ cursor: 'pointer' }}
            >
              <FlightCard
                flight={flight}
                compact={true}
                onSelectAirport={(iata, openTerm, gate) => {
                  onSelectAirport(iata, openTerm, gate);
                }}
              />
            </div>
          ))}

        {activeTab === 'airports' &&
          filteredAirports.map((ap) => {
            const isSelected = selectedAirportIata === ap.iata;
            return (
              <div
                key={ap.iata}
                className={`list-card ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelectAirport(ap.iata, false)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectAirport(ap.iata, false);
                  }
                }}
              >
                <div className="airport-row-head">
                  <div className="airport-code-box">
                    <span className="airport-iata mono">{ap.iata}</span>
                    <span className="airport-icao mono">{ap.icao}</span>
                    <span className="badge badge-slate">{ap.regionGroup}</span>
                  </div>
                  <span className="badge badge-cobalt mono">{ap.totalVisits} 次起降</span>
                </div>
                <div className="airport-name-line">{ap.nameZh}</div>
                <div className="airport-sub-line">
                  <span>
                    {ap.cityZh} · {ap.countryZh} · {ap.runways.length} 条跑道
                  </span>
                  <button
                    type="button"
                    className="gate-jump-btn"
                    style={{ padding: '2px 7px', fontSize: 10.5 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectAirport(ap.iata, true);
                    }}
                  >
                    <Building2 size={11} />
                    航站楼图
                  </button>
                </div>
              </div>
            );
          })}

        {activeTab === 'airlines' &&
          airlineStats.map((st) => {
            const isActive = airlineFilter === st.airline.icao;
            const pct = Math.round((st.flights / maxAirlineFlights) * 100);
            return (
              <button
                key={st.airline.icao}
                type="button"
                className={`airline-stat-card ${isActive ? 'active' : ''}`}
                onClick={() =>
                  onAirlineFilterChange(isActive ? 'ALL' : st.airline.icao)
                }
              >
                <div className="airline-stat-top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <div className="airline-logo-box">
                      {st.airline.logo ? (
                        <img src={st.airline.logo} alt={st.airline.nameZh} loading="lazy" />
                      ) : (
                        <span className="mono">{st.airline.iata}</span>
                      )}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: '#0f172a',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {st.airline.nameZh}
                      </div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        <span className="mono">{st.airline.iata}</span> /{' '}
                        <span className="mono">{st.airline.icao}</span> · {st.airline.alliance || st.airline.country}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div className="mono" style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a' }}>
                      {st.flights} 次
                    </div>
                    <div className="mono" style={{ fontSize: 10.5, color: '#64748b' }}>
                      {st.distanceKm.toLocaleString()} km
                    </div>
                  </div>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${pct}%`, background: st.airline.color }}
                  />
                </div>
              </button>
            );
          })}

        {activeTab === 'routes' && filteredRoutes.length === 0 && (
          <div style={{ textAlign: 'center', padding: '32px 16px', color: '#64748b', fontSize: 13 }}>
            没有匹配当前筛选条件的航线
          </div>
        )}
      </div>
    </aside>
  );
};
