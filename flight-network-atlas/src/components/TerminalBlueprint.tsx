import React, { useMemo, useState } from 'react';
import {
  Building2,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
} from 'lucide-react';
import type { AirportRecord, TerminalGateNode, TerminalPolygon, VisitedGateRecord } from '../data/flightData';

interface TerminalBlueprintProps {
  airport: AirportRecord;
  highlightGate?: string;
  onFocusTerminalOnMap: (lat: number, lng: number, zoom: number, label: string) => void;
}

function normalizeGateRef(raw: string): string {
  return raw.trim().toUpperCase().replace(/^GATE\s*/i, '').replace(/^0+(\d)/, '$1');
}

function gateMatches(osmRef: string, flightGate: string): boolean {
  const a = normalizeGateRef(osmRef);
  const b = normalizeGateRef(flightGate);
  if (!a || !b) return false;
  if (a === b) return true;
  // Match cases like "A09" vs "A9"
  const stripZero = (s: string) => s.replace(/^([A-Z]+)0+(\d)/, '$1$2');
  return stripZero(a) === stripZero(b);
}

export const TerminalBlueprint: React.FC<TerminalBlueprintProps> = ({
  airport,
  highlightGate,
  onFocusTerminalOnMap,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [selectedTerminalIdx, setSelectedTerminalIdx] = useState<number | null>(null);
  const [selectedGate, setSelectedGate] = useState<{
    ref: string;
    lat: number;
    lng: number;
    terminal?: string;
    visitedRecords: VisitedGateRecord[];
  } | null>(null);

  // Deduplicate & sort terminal buildings by footprint size
  const namedTerminals = useMemo(() => {
    const seen = new Set<string>();
    return airport.terminals
      .map((t, idx) => ({ ...t, idx }))
      .filter((t) => {
        const key = `${t.name}-${t.center[0].toFixed(3)}-${t.center[1].toFixed(3)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 18);
  }, [airport]);

  // Map visited gates to OSM gate nodes
  const visitedGateLookup = useMemo(() => {
    const map = new Map<string, VisitedGateRecord[]>();
    for (const vg of airport.visitedGates) {
      const k = normalizeGateRef(vg.gate);
      const list = map.get(k) ?? [];
      list.push(vg);
      map.set(k, list);
    }
    return map;
  }, [airport.visitedGates]);

  // Compute local Mercator projection bounds centered on terminals + gates (or airport center fallback)
  const projection = useMemo(() => {
    const cosLat = Math.cos((airport.lat * Math.PI) / 180);
    const toMeters = (lat: number, lng: number) => ({
      x: (lng - airport.lng) * 111320 * cosLat,
      y: -(lat - airport.lat) * 110540,
    });

    const pts: { x: number; y: number }[] = [];
    for (const t of airport.terminals) {
      for (const [lat, lng] of t.coords) {
        pts.push(toMeters(lat, lng));
      }
    }
    for (const g of airport.gates) {
      pts.push(toMeters(g.lat, g.lng));
    }

    // If no terminal geometry or gates, include runway endpoints
    if (pts.length < 3) {
      for (const rw of airport.runways) {
        if (rw.leLat && rw.leLng) pts.push(toMeters(rw.leLat, rw.leLng));
        if (rw.heLat && rw.heLng) pts.push(toMeters(rw.heLat, rw.heLng));
      }
    }

    if (pts.length === 0) {
      pts.push({ x: -500, y: -500 }, { x: 500, y: 500 });
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const spanX = Math.max(maxX - minX, 320);
    const spanY = Math.max(maxY - minY, 220);
    const padX = spanX * 0.14;
    const padY = spanY * 0.14;
    minX -= padX;
    maxX += padX;
    minY -= padY;
    maxY += padY;

    const width = 440;
    const height = 292;
    const scale = Math.min(width / (maxX - minX), height / (maxY - minY));
    const offsetX = (width - (maxX - minX) * scale) / 2;
    const offsetY = (height - (maxY - minY) * scale) / 2;

    const project = (lat: number, lng: number) => {
      const m = toMeters(lat, lng);
      return {
        x: offsetX + (m.x - minX) * scale,
        y: offsetY + (m.y - minY) * scale,
      };
    };

    const metersPer100Px = Math.round(100 / Math.max(scale, 0.001));
    return { project, width, height, metersPer100Px };
  }, [airport]);

  const matchedGates = useMemo(() => {
    return airport.gates.map((g) => {
      const visited: VisitedGateRecord[] = [];
      for (const vg of airport.visitedGates) {
        if (gateMatches(g.ref, vg.gate)) {
          visited.push(vg);
        }
      }
      const isHighlighted = Boolean(highlightGate && gateMatches(g.ref, highlightGate));
      return { ...g, visited, isVisited: visited.length > 0, isHighlighted };
    });
  }, [airport.gates, airport.visitedGates, highlightGate]);

  const terminalCenter = useMemo(() => {
    if (airport.terminals.length > 0) {
      const lat =
        airport.terminals.reduce((s, t) => s + t.center[0], 0) / airport.terminals.length;
      const lng =
        airport.terminals.reduce((s, t) => s + t.center[1], 0) / airport.terminals.length;
      return { lat, lng };
    }
    if (airport.gates.length > 0) {
      const lat = airport.gates.reduce((s, g) => s + g.lat, 0) / airport.gates.length;
      const lng = airport.gates.reduce((s, g) => s + g.lng, 0) / airport.gates.length;
      return { lat, lng };
    }
    return { lat: airport.lat, lng: airport.lng };
  }, [airport]);

  const handleSelectTerminal = (t: TerminalPolygon, idx: number) => {
    setSelectedTerminalIdx(idx);
    onFocusTerminalOnMap(t.center[0], t.center[1], 17.5, `${airport.iata} · ${t.name}`);
  };

  const handleGateClick = (g: TerminalGateNode & { visited: VisitedGateRecord[] }) => {
    setSelectedGate({
      ref: g.ref,
      lat: g.lat,
      lng: g.lng,
      terminal: g.terminal,
      visitedRecords: g.visited,
    });
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const scaleDisplay = Math.max(20, Math.round(projection.metersPer100Px / zoom));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Primary Google Maps Indoor Floor Plan Launcher */}
      <div
        className="section-card"
        style={{
          background: 'linear-gradient(135deg, #eff6ff 0%, #ffffff 100%)',
          borderColor: 'rgba(29, 78, 216, 0.22)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
              Google Maps 默认图层室内平面图
            </div>
            <p style={{ margin: '4px 0 0', fontSize: 11.5, color: '#475569', lineHeight: 1.5 }}>
              一键缩放左侧 Google Maps 至航站楼近景（Zoom 17.5），即可在默认图层直接浏览官方航站楼室内平面、登机口与楼层切换。
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="primary-action-btn"
            onClick={() =>
              onFocusTerminalOnMap(
                terminalCenter.lat,
                terminalCenter.lng,
                17.5,
                `${airport.nameZh} 航站楼区`
              )
            }
          >
            <LocateFixed size={14} />
            进入 Google 地图航站楼平面图
          </button>
          <a
            className="secondary-action-btn"
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              `${airport.nameEn} terminal`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Navigation size={13} />
            在 Google Maps 打开
          </a>
        </div>
      </div>

      {/* Real-Geometry Architectural Blueprint */}
      <div className="blueprint-shell">
        <div className="blueprint-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Building2 size={14} color="#1d4ed8" />
            <span style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>
              航站楼实测平面轮廓图
            </span>
            <span className="badge badge-slate mono">
              {airport.terminals.length} 建筑 · {airport.gates.length} 登机口
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 26, height: 26 }}
              onClick={() => setZoom((z) => Math.min(z * 1.35, 5))}
              title="放大平面图"
            >
              <Plus size={13} />
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 26, height: 26 }}
              onClick={() => setZoom((z) => Math.max(z / 1.35, 0.7))}
              title="缩小平面图"
            >
              <Minus size={13} />
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 26, height: 26 }}
              onClick={resetView}
              title="重置视图"
            >
              <RotateCcw size={12} />
            </button>
          </div>
        </div>

        <div className="blueprint-canvas-wrap">
          <svg
            className="blueprint-svg"
            viewBox={`0 0 ${projection.width} ${projection.height}`}
            onMouseDown={(e) => {
              setDragging(true);
              setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
            }}
            onMouseMove={(e) => {
              if (!dragging) return;
              setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
            }}
            onMouseUp={() => setDragging(false)}
            onMouseLeave={() => setDragging(false)}
          >
            <g
              transform={`translate(${projection.width / 2 + pan.x}, ${
                projection.height / 2 + pan.y
              }) scale(${zoom}) translate(${-projection.width / 2}, ${-projection.height / 2})`}
            >
              {/* Nearby Runway Axes */}
              {airport.runways.map((rw) => {
                if (!rw.leLat || !rw.leLng || !rw.heLat || !rw.heLng) return null;
                const p1 = projection.project(rw.leLat, rw.leLng);
                const p2 = projection.project(rw.heLat, rw.heLng);
                return (
                  <g key={rw.ident} opacity={0.45}>
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke="#64748b"
                      strokeWidth={6 / zoom}
                      strokeLinecap="butt"
                    />
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke="#ffffff"
                      strokeWidth={1 / zoom}
                      strokeDasharray={`${5 / zoom} ${4 / zoom}`}
                    />
                  </g>
                );
              })}

              {/* Terminal Building Polygons */}
              {airport.terminals.map((t, idx) => {
                const points = t.coords
                  .map(([lat, lng]) => {
                    const p = projection.project(lat, lng);
                    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                  })
                  .join(' ');
                const center = projection.project(t.center[0], t.center[1]);
                const isSelected = selectedTerminalIdx === idx;
                return (
                  <g
                    key={`${t.name}-${idx}`}
                    style={{ cursor: 'pointer' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectTerminal(t, idx);
                    }}
                  >
                    <polygon
                      points={points}
                      fill={isSelected ? 'rgba(29, 78, 216, 0.28)' : 'rgba(59, 130, 246, 0.16)'}
                      stroke={isSelected ? '#1d4ed8' : '#2563eb'}
                      strokeWidth={(isSelected ? 2 : 1.2) / zoom}
                      strokeLinejoin="round"
                    />
                    {t.name && t.name !== 'Terminal' && (
                      <text
                        x={center.x}
                        y={center.y}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={8.5 / zoom}
                        fontWeight={700}
                        fill="#0f172a"
                        stroke="#ffffff"
                        strokeWidth={2.2 / zoom}
                        paintOrder="stroke"
                        style={{ pointerEvents: 'none' }}
                      >
                        {t.name.length > 16 ? `${t.name.slice(0, 15)}…` : t.name}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Regular Real Gates */}
              {matchedGates
                .filter((g) => !g.isVisited && !g.isHighlighted)
                .map((g, idx) => {
                  const p = projection.project(g.lat, g.lng);
                  return (
                    <g
                      key={`g-${g.ref}-${idx}`}
                      style={{ cursor: 'pointer' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleGateClick(g);
                      }}
                    >
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={2.5 / zoom}
                        fill="#475569"
                        stroke="#ffffff"
                        strokeWidth={0.8 / zoom}
                        opacity={0.75}
                      />
                      {zoom >= 1.7 && (
                        <text
                          x={p.x}
                          y={p.y - 4 / zoom}
                          textAnchor="middle"
                          fontSize={6.5 / zoom}
                          fontFamily="JetBrains Mono, monospace"
                          fill="#475569"
                          style={{ pointerEvents: 'none' }}
                        >
                          {g.ref}
                        </text>
                      )}
                    </g>
                  );
                })}

              {/* User's Visited Gates (Highlighted in Coral!) */}
              {matchedGates
                .filter((g) => g.isVisited || g.isHighlighted)
                .map((g, idx) => {
                  const p = projection.project(g.lat, g.lng);
                  return (
                    <g
                      key={`vg-${g.ref}-${idx}`}
                      style={{ cursor: 'pointer' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleGateClick(g);
                      }}
                    >
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={(g.isHighlighted ? 9 : 7) / zoom}
                        fill="rgba(225, 29, 72, 0.2)"
                      />
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={(g.isHighlighted ? 4.8 : 4) / zoom}
                        fill="#e11d48"
                        stroke="#ffffff"
                        strokeWidth={1.3 / zoom}
                      />
                      <text
                        x={p.x}
                        y={p.y - 6.5 / zoom}
                        textAnchor="middle"
                        fontSize={8.5 / zoom}
                        fontWeight={700}
                        fontFamily="JetBrains Mono, monospace"
                        fill="#be123c"
                        stroke="#ffffff"
                        strokeWidth={2.5 / zoom}
                        paintOrder="stroke"
                        style={{ pointerEvents: 'none' }}
                      >
                        {g.ref}
                      </text>
                    </g>
                  );
                })}
            </g>
          </svg>

          <div className="blueprint-compass" title="上北下南">
            N
          </div>
          <div className="blueprint-scale mono">比例尺 ≈ {scaleDisplay} m</div>
        </div>

        <div className="blueprint-legend">
          <span className="legend-item">
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: 3,
                background: 'rgba(59, 130, 246, 0.2)',
                border: '1.5px solid #2563eb',
                display: 'inline-block',
              }}
            />
            航站楼建筑轮廓
          </span>
          <span className="legend-item">
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                background: '#e11d48',
                border: '1.5px solid #ffffff',
                boxShadow: '0 0 0 1px #e11d48',
                display: 'inline-block',
              }}
            />
            我的登机/到达口
          </span>
          <span className="legend-item">
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: '#64748b',
                display: 'inline-block',
              }}
            />
            机场其它登机口
          </span>
        </div>
      </div>

      {/* Selected Gate Callout */}
      {selectedGate && (
        <div
          className="section-card"
          style={{ borderColor: 'rgba(225, 29, 72, 0.35)', background: '#fff8f9' }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <div>
              <span className="badge badge-coral mono">登机口 {selectedGate.ref}</span>
              {selectedGate.terminal && (
                <span style={{ fontSize: 11.5, color: '#64748b', marginLeft: 8 }}>
                  区域 {selectedGate.terminal}
                </span>
              )}
            </div>
            <button
              type="button"
              className="secondary-action-btn"
              style={{ padding: '4px 9px', fontSize: 11 }}
              onClick={() =>
                onFocusTerminalOnMap(
                  selectedGate.lat,
                  selectedGate.lng,
                  18.5,
                  `${airport.iata} · ${selectedGate.ref} 登机口`
                )
              }
            >
              <MapPin size={12} />
              在地图精确定位
            </button>
          </div>
          {selectedGate.visitedRecords.length > 0 ? (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
              {selectedGate.visitedRecords.map((vr, i) => (
                <div
                  key={`${vr.flight.id}-${i}`}
                  style={{ fontSize: 11.5, color: '#334155', display: 'flex', gap: 6 }}
                >
                  <span className="mono" style={{ fontWeight: 700, color: '#be123c' }}>
                    {vr.flight.displayFlightNo}
                  </span>
                  <span>
                    {vr.role === 'dep' ? '出发登机' : '到达停靠'} · {vr.flight.from} → {vr.flight.to}
                  </span>
                  <span className="mono" style={{ color: '#64748b', marginLeft: 'auto' }}>
                    {vr.flight.date}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ marginTop: 6, fontSize: 11.5, color: '#64748b' }}>
              机场实测登机口坐标：{selectedGate.lat.toFixed(5)}, {selectedGate.lng.toFixed(5)}
            </div>
          )}
        </div>
      )}

      {/* Terminal Layout Summary */}
      {airport.terminalSummaryZh && (
        <div className="section-card">
          <h4 className="section-title">航站楼布局与中转结构</h4>
          <p style={{ margin: 0, fontSize: 12, color: '#334155', lineHeight: 1.6 }}>
            {airport.terminalSummaryZh}
          </p>
        </div>
      )}

      {/* Quick Jump Terminal Chips */}
      {namedTerminals.length > 0 && (
        <div className="section-card">
          <h4 className="section-title">
            <span>航站楼建筑快速定位</span>
            <span style={{ fontSize: 11, fontWeight: 500, color: '#64748b' }}>
              点击切换地图定位
            </span>
          </h4>
          <div className="terminal-chip-list">
            {namedTerminals.map((t) => (
              <button
                key={`${t.name}-${t.idx}`}
                type="button"
                className={`terminal-chip ${selectedTerminalIdx === t.idx ? 'active' : ''}`}
                onClick={() => handleSelectTerminal(t, t.idx)}
              >
                <Building2 size={12} />
                <span>{t.name}</span>
                {t.levels && (
                  <span className="mono" style={{ fontSize: 10, opacity: 0.75 }}>
                    {t.levels}F
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* User's Actual Visited Terminals & Gates from Flighty CSV */}
      <div className="section-card">
        <h4 className="section-title">
          <span>我的历史航站楼与登机口足迹</span>
          <span className="badge badge-coral mono">{airport.visitedGates.length} 条记录</span>
        </h4>
        {airport.visitedTerminals.length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 9 }}>
            {airport.visitedTerminals.map((t) => (
              <span key={t} className="badge badge-cobalt">
                曾使用：{t}
              </span>
            ))}
          </div>
        )}
        {airport.visitedGates.length > 0 ? (
          <div className="visited-gate-grid">
            {Array.from(visitedGateLookup.entries()).map(([gateKey, records]) => {
              const matchedNode = airport.gates.find((g) => gateMatches(g.ref, gateKey));
              const latest = records[0];
              return (
                <button
                  key={gateKey}
                  type="button"
                  className="visited-gate-card"
                  onClick={() => {
                    if (matchedNode) {
                      setSelectedGate({
                        ref: matchedNode.ref,
                        lat: matchedNode.lat,
                        lng: matchedNode.lng,
                        terminal: matchedNode.terminal,
                        visitedRecords: records,
                      });
                      onFocusTerminalOnMap(
                        matchedNode.lat,
                        matchedNode.lng,
                        18.5,
                        `${airport.iata} · ${gateKey}口`
                      );
                    } else {
                      onFocusTerminalOnMap(
                        terminalCenter.lat,
                        terminalCenter.lng,
                        17.5,
                        `${airport.iata} 航站楼 (${gateKey}口)`
                      );
                    }
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 4,
                    }}
                  >
                    <span className="mono" style={{ fontSize: 13, fontWeight: 700, color: '#be123c' }}>
                      Gate {gateKey}
                    </span>
                    {latest.terminal && (
                      <span className="mono" style={{ fontSize: 10, color: '#64748b' }}>
                        {latest.terminal}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: '#475569', marginTop: 3 }}>
                    {latest.flight.displayFlightNo} · {latest.role === 'dep' ? '出发' : '到达'}
                    {records.length > 1 ? ` 等${records.length}次` : ''}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>
            该机场的早期飞行记录未包含具体登机口编号，可点击上方按钮直接在 Google 地图默认图层查看航站楼平面图。
          </p>
        )}
      </div>
    </div>
  );
};
