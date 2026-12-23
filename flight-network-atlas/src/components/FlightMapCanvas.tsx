import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps';
import { AlertTriangle } from 'lucide-react';
import type { AirportRecord, RouteAggregate } from '../data/flightData';

export interface CameraTarget {
  id: number;
  type: 'bounds' | 'point';
  bounds?: { north: number; south: number; east: number; west: number };
  center?: { lat: number; lng: number };
  zoom?: number;
}

interface FlightMapCanvasProps {
  routes: RouteAggregate[];
  airports: AirportRecord[];
  airportMap: Record<string, AirportRecord>;
  selectedRouteKey: string | null;
  selectedAirportIata: string | null;
  colorMode: 'frequency' | 'airline';
  cameraTarget: CameraTarget | null;
  onSelectRoute: (routeKey: string) => void;
  onSelectAirport: (iata: string) => void;
  onHoverRoute: (route: RouteAggregate | null) => void;
  onZoomChange: (zoom: number) => void;
  onClearSelection: () => void;
}

// Handles smooth programmatic camera transitions without fighting user drag/zoom
const CameraController: React.FC<{
  cameraTarget: CameraTarget | null;
  onZoomChange: (zoom: number) => void;
}> = ({ cameraTarget, onZoomChange }) => {
  const map = useMap();
  const lastTargetId = useRef<number>(0);

  useEffect(() => {
    if (!map) return;
    const listener = map.addListener('zoom_changed', () => {
      const z = map.getZoom();
      if (typeof z === 'number') onZoomChange(z);
    });
    return () => listener.remove();
  }, [map, onZoomChange]);

  useEffect(() => {
    if (!map || !cameraTarget || cameraTarget.id === lastTargetId.current) return;
    lastTargetId.current = cameraTarget.id;

    if (cameraTarget.type === 'bounds' && cameraTarget.bounds) {
      map.fitBounds(cameraTarget.bounds, {
        top: 76,
        bottom: 72,
        left: 396,
        right: 90,
      });
    } else if (cameraTarget.type === 'point' && cameraTarget.center) {
      map.panTo(cameraTarget.center);
      if (typeof cameraTarget.zoom === 'number') {
        map.setZoom(cameraTarget.zoom);
      }
    }
  }, [map, cameraTarget]);

  return null;
};

// Imperatively manages geodesic flight route polylines cleanly via useRef
const GeodesicRoutesLayer: React.FC<{
  routes: RouteAggregate[];
  airportMap: Record<string, AirportRecord>;
  selectedRouteKey: string | null;
  selectedAirportIata: string | null;
  colorMode: 'frequency' | 'airline';
  isTerminalZoom: boolean;
  onSelectRoute: (routeKey: string) => void;
  onHoverRoute: (route: RouteAggregate | null) => void;
}> = ({
  routes,
  airportMap,
  selectedRouteKey,
  selectedAirportIata,
  colorMode,
  isTerminalZoom,
  onSelectRoute,
  onHoverRoute,
}) => {
  const map = useMap();
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const onSelectRef = useRef(onSelectRoute);
  const onHoverRef = useRef(onHoverRoute);

  useEffect(() => {
    onSelectRef.current = onSelectRoute;
    onHoverRef.current = onHoverRoute;
  });

  // Serialize route keys into a stable primitive key to prevent unnecessary redraws
  const routesSignature = useMemo(
    () => routes.map((r) => `${r.key}:${r.count}`).join('|'),
    [routes]
  );

  useEffect(() => {
    if (!map) return;

    // Clean previous overlays
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (isTerminalZoom) return;

    const hasFocus = Boolean(selectedRouteKey || selectedAirportIata);

    const created: google.maps.Polyline[] = [];

    for (const route of routes) {
      const a = airportMap[route.airportA];
      const b = airportMap[route.airportB];
      if (!a || !b) continue;

      const isSelected = selectedRouteKey === route.key;
      const isConnectedToAirport =
        Boolean(selectedAirportIata) &&
        (route.airportA === selectedAirportIata || route.airportB === selectedAirportIata);
      const isEmphasized = isSelected || isConnectedToAirport;

      let strokeColor = '#2563eb';
      if (isSelected) {
        strokeColor = '#e11d48';
      } else if (route.onlyUpcoming) {
        strokeColor = '#d97706';
      } else if (colorMode === 'airline') {
        strokeColor = route.primaryAirline.color;
      } else if (route.count >= 4) {
        strokeColor = '#1e3a8a';
      } else if (route.count >= 2) {
        strokeColor = '#1d4ed8';
      } else {
        strokeColor = '#3b82f6';
      }

      const baseWeight = Math.min(2 + route.count * 0.55, 4.6);
      const strokeWeight = isSelected ? 4.4 : isConnectedToAirport ? Math.max(baseWeight, 3.2) : baseWeight;
      const strokeOpacity = isSelected
        ? 0.96
        : isConnectedToAirport
          ? 0.88
          : hasFocus
            ? 0.22
            : route.onlyUpcoming
              ? 0
              : 0.72;

      const icons: google.maps.IconSequence[] = [];
      if (route.onlyUpcoming && !isSelected) {
        icons.push({
          icon: {
            path: 'M 0,-1 0,1',
            strokeOpacity: hasFocus && !isEmphasized ? 0.28 : 0.9,
            strokeColor: '#d97706',
            scale: 3,
          },
          offset: '0',
          repeat: '14px',
        });
      }
      if (isSelected) {
        icons.push({
          icon: {
            path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
            scale: 3.2,
            strokeColor: '#ffffff',
            strokeWeight: 1,
            fillColor: '#e11d48',
            fillOpacity: 1,
          },
          offset: '50%',
        });
      }

      const poly = new google.maps.Polyline({
        path: [
          { lat: a.lat, lng: a.lng },
          { lat: b.lat, lng: b.lng },
        ],
        geodesic: true,
        strokeColor,
        strokeOpacity,
        strokeWeight,
        icons: icons.length > 0 ? icons : undefined,
        zIndex: isSelected ? 40 : isConnectedToAirport ? 25 : 10 + route.count,
        clickable: true,
        map,
      });

      poly.addListener('mouseover', () => {
        if (!isSelected) {
          poly.setOptions({
            strokeWeight: strokeWeight + 1.6,
            strokeOpacity: route.onlyUpcoming ? 0 : 0.98,
            zIndex: 45,
          });
        }
        onHoverRef.current(route);
      });

      poly.addListener('mouseout', () => {
        if (!isSelected) {
          poly.setOptions({
            strokeWeight,
            strokeOpacity,
            zIndex: isConnectedToAirport ? 25 : 10 + route.count,
          });
        }
        onHoverRef.current(null);
      });

      poly.addListener('click', () => {
        onSelectRef.current(route.key);
      });

      created.push(poly);
    }

    polylinesRef.current = created;

    return () => {
      created.forEach((p) => p.setMap(null));
    };
  }, [
    map,
    routesSignature,
    selectedRouteKey,
    selectedAirportIata,
    colorMode,
    isTerminalZoom,
    airportMap,
    routes,
  ]);

  return null;
};

export const FlightMapCanvas: React.FC<FlightMapCanvasProps> = ({
  routes,
  airports,
  airportMap,
  selectedRouteKey,
  selectedAirportIata,
  colorMode,
  cameraTarget,
  onSelectRoute,
  onSelectAirport,
  onHoverRoute,
  onZoomChange,
  onClearSelection,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';
  const [authError, setAuthError] = useState<string | null>(null);
  const [currentZoom, setCurrentZoom] = useState<number>(3);

  useEffect(() => {
    const win = window as unknown as { gm_authFailure?: () => void };
    win.gm_authFailure = () => {
      setAuthError(
        'Google Maps 鉴权失败（gm_authFailure），请检查 API 密钥与域名白名单限制。'
      );
    };
    return () => {
      delete win.gm_authFailure;
    };
  }, []);

  const handleZoom = (z: number) => {
    setCurrentZoom(z);
    onZoomChange(z);
  };

  const isTerminalZoom = currentZoom >= 14.5;

  const selectedRoute = selectedRouteKey
    ? routes.find((r) => r.key === selectedRouteKey) ?? null
    : null;
  const selectedAirport = selectedAirportIata ? airportMap[selectedAirportIata] ?? null : null;

  // Match visited gates with real OSM coordinates for on-map pins when zoomed into an airport terminal
  const activeVisitedGatePins = useMemo(() => {
    if (!isTerminalZoom || !selectedAirport) return [];
    const visitedRefs = new Set(
      selectedAirport.visitedGates.map((vg) =>
        vg.gate.trim().toUpperCase().replace(/^0+(\d)/, '$1')
      )
    );
    return selectedAirport.gates.filter((g) => {
      const norm = g.ref.trim().toUpperCase().replace(/^0+(\d)/, '$1');
      const strip = norm.replace(/^([A-Z]+)0+(\d)/, '$1$2');
      for (const vr of visitedRefs) {
        const vrStrip = vr.replace(/^([A-Z]+)0+(\d)/, '$1$2');
        if (norm === vr || strip === vrStrip) return true;
      }
      return false;
    });
  }, [isTerminalZoom, selectedAirport]);

  if (!apiKey) {
    return (
      <div className="map-stage" style={{ display: 'grid', placeItems: 'center' }}>
        <div role="alert" className="maps-alert-banner">
          <AlertTriangle size={20} style={{ flexShrink: 0 }} />
          <div>
            <strong>缺少 Google Maps API 密钥</strong>
            <div>请配置环境变量 VITE_GOOGLE_MAPS_API_KEY 后重新构建应用。</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="map-stage">
      {authError && (
        <div role="alert" className="maps-alert-banner">
          <AlertTriangle size={20} style={{ flexShrink: 0 }} />
          <div>
            <strong>地图加载受限</strong>
            <div>{authError}</div>
          </div>
        </div>
      )}

      <APIProvider apiKey={apiKey} language="zh-CN" region="GB">
        <GoogleMap
          defaultCenter={{ lat: 37.5, lng: 64 }}
          defaultZoom={3}
          minZoom={2}
          maxZoom={20}
          mapTypeId="roadmap"
          mapId={mapId}
          internalUsageAttributionIds={['gmp_git_agentskills_v1']}
          gestureHandling="greedy"
          mapTypeControl={true}
          streetViewControl={false}
          fullscreenControl={false}
          clickableIcons={true}
          onClick={() => {
            if (!isTerminalZoom) onClearSelection();
          }}
          style={{ width: '100%', height: '100%' }}
        >
          <CameraController cameraTarget={cameraTarget} onZoomChange={handleZoom} />

          <GeodesicRoutesLayer
            routes={routes}
            airportMap={airportMap}
            selectedRouteKey={selectedRouteKey}
            selectedAirportIata={selectedAirportIata}
            colorMode={colorMode}
            isTerminalZoom={isTerminalZoom}
            onSelectRoute={onSelectRoute}
            onHoverRoute={onHoverRoute}
          />

          {/* Airport Markers (hidden at deep terminal zoom so Google Maps' indoor floor plan is unobstructed) */}
          {!isTerminalZoom &&
            airports.map((ap) => {
              const isSelected = selectedAirportIata === ap.iata;
              const isOnSelectedRoute =
                selectedRoute &&
                (selectedRoute.airportA === ap.iata || selectedRoute.airportB === ap.iata);
              const isConnected =
                selectedAirport && selectedAirport.connectedAirports.includes(ap.iata);
              const hasFocus = Boolean(selectedRouteKey || selectedAirportIata);
              const isDimmed = hasFocus && !isSelected && !isOnSelectedRoute && !isConnected;
              const isHub = ap.totalVisits >= 5;

              return (
                <AdvancedMarker
                  key={ap.iata}
                  position={{ lat: ap.lat, lng: ap.lng }}
                  title={`${ap.nameZh} (${ap.iata} / ${ap.icao}) · ${ap.totalVisits} 次起降`}
                  zIndex={isSelected || isOnSelectedRoute ? 60 : isHub ? 35 : 20}
                  onClick={() => onSelectAirport(ap.iata)}
                >
                  <div
                    className={`airport-marker-pill ${isHub ? 'hub' : ''} ${
                      isSelected || isOnSelectedRoute ? 'selected' : ''
                    } ${isDimmed ? 'dimmed' : ''}`}
                  >
                    <span>{ap.iata}</span>
                    {ap.totalVisits >= 2 && (
                      <span className="marker-visit-count">{ap.totalVisits}</span>
                    )}
                  </div>
                </AdvancedMarker>
              );
            })}

          {/* Terminal Floor Plan Mode: Show Terminal Building Labels & User's Actual Visited Gate Pins */}
          {isTerminalZoom &&
            selectedAirport &&
            selectedAirport.terminals.slice(0, 12).map((t, idx) =>
              t.name && t.name !== 'Terminal' ? (
                <AdvancedMarker
                  key={`term-${idx}`}
                  position={{ lat: t.center[0], lng: t.center[1] }}
                  zIndex={30}
                >
                  <div className="map-terminal-tag">{t.name}</div>
                </AdvancedMarker>
              ) : null
            )}

          {isTerminalZoom &&
            activeVisitedGatePins.map((g, idx) => (
              <AdvancedMarker
                key={`gate-pin-${g.ref}-${idx}`}
                position={{ lat: g.lat, lng: g.lng }}
                title={`我的历史登机/到达口：${g.ref}`}
                zIndex={55}
              >
                <div className="map-gate-pin">Gate {g.ref}</div>
              </AdvancedMarker>
            ))}
        </GoogleMap>
      </APIProvider>
    </div>
  );
};
