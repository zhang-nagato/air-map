import React from 'react';
import {
  Armchair,
  Building2,
  Calendar,
  Clock,
  Plane,
  Ticket,
} from 'lucide-react';
import {
  FLIGHT_DATASET,
  formatDuration,
  formatSeatTypeZh,
  formatTimeOnly,
  normalizeTerminalLabel,
  type FlightRecord,
} from '../data/flightData';

interface FlightCardProps {
  flight: FlightRecord;
  onSelectAirport: (iata: string, openTerminalTab?: boolean, highlightGate?: string) => void;
  compact?: boolean;
}

function renderDelayBadge(delayMin: number | null, isUpcoming: boolean) {
  if (isUpcoming) {
    return <span className="badge badge-amber">待起飞</span>;
  }
  if (delayMin === null) {
    return <span className="badge badge-slate">已执飞</span>;
  }
  if (delayMin <= -5) {
    return <span className="badge badge-emerald">提前 {Math.abs(delayMin)}m</span>;
  }
  if (delayMin <= 15) {
    return <span className="badge badge-emerald">准点</span>;
  }
  return <span className="badge badge-coral">延误 +{delayMin}m</span>;
}

export const FlightCard: React.FC<FlightCardProps> = ({
  flight,
  onSelectAirport,
  compact = false,
}) => {
  const fromAirport = FLIGHT_DATASET.airportMap[flight.from];
  const toAirport = FLIGHT_DATASET.airportMap[flight.to];
  const depTerm = normalizeTerminalLabel(flight.depTerminal);
  const arrTerm = normalizeTerminalLabel(flight.arrTerminal);

  const depTimeDisplay = formatTimeOnly(flight.depActual || flight.depScheduled);
  const depSchedDisplay = formatTimeOnly(flight.depScheduled);
  const arrTimeDisplay = formatTimeOnly(flight.arrActual || flight.arrScheduled);
  const arrSchedDisplay = formatTimeOnly(flight.arrScheduled);

  const depChanged = Boolean(
    flight.depActual && flight.depScheduled && depTimeDisplay !== depSchedDisplay
  );
  const arrChanged = Boolean(
    flight.arrActual && flight.arrScheduled && arrTimeDisplay !== arrSchedDisplay
  );

  // Check if arrival date is next day
  const depDay = (flight.depActual || flight.depScheduled).slice(0, 10);
  const arrDay = (flight.arrActual || flight.arrScheduled).slice(0, 10);
  const isNextDay = Boolean(depDay && arrDay && arrDay > depDay);

  return (
    <article className="flight-card">
      <div className="flight-card-head">
        <div className="flight-carrier">
          <div className="flight-carrier-logo" title={flight.airline.nameZh}>
            {flight.airline.logo ? (
              <img src={flight.airline.logo} alt={flight.airline.nameZh} loading="lazy" />
            ) : (
              <span className="mono" style={{ fontWeight: 700, fontSize: 12 }}>
                {flight.airline.iata}
              </span>
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="flight-number-line">
              <span className="mono" style={{ color: flight.airline.color }}>
                {flight.displayFlightNo}
              </span>
              <span className="mono" style={{ fontSize: 11, color: '#94a3b8', fontWeight: 500 }}>
                ({flight.airlineIcao}
                {flight.flightNum})
              </span>
            </div>
            <div className="flight-carrier-name">
              {flight.airline.nameZh}
              {flight.airline.alliance ? ` · ${flight.airline.alliance.split(' ')[0]}` : ''}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
          {renderDelayBadge(flight.arrDelayMin ?? flight.depDelayMin, flight.isUpcoming)}
          <span
            className="mono"
            style={{
              fontSize: 11,
              color: '#64748b',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Calendar size={11} />
            {flight.date}
          </span>
        </div>
      </div>

      <div className="flight-leg-grid">
        <div className="leg-endpoint">
          <button
            type="button"
            className="leg-iata mono"
            onClick={() => onSelectAirport(flight.from, false)}
            title={`查看 ${fromAirport?.nameZh ?? flight.from}`}
          >
            {flight.from}
          </button>
          <div className="leg-city">{fromAirport?.cityZh ?? flight.from}</div>
          <div className="leg-time-main mono">{depTimeDisplay}</div>
          <div className="leg-time-sub mono">
            {depChanged ? `计划 ${depSchedDisplay}` : flight.depActual ? '实际起飞' : '计划起飞'}
          </div>
        </div>

        <div className="leg-mid">
          <span className="leg-duration mono">
            <Clock size={10} style={{ marginRight: 3, verticalAlign: '-1px' }} />
            {formatDuration(flight.durationMin)}
          </span>
          <div className="leg-track">
            <span className="leg-track-bar" />
            <Plane size={13} />
            <span className="leg-track-bar" />
          </div>
          <span className="leg-distance mono">{flight.distanceKm.toLocaleString()} km</span>
        </div>

        <div className="leg-endpoint right">
          <button
            type="button"
            className="leg-iata mono"
            onClick={() => onSelectAirport(flight.to, false)}
            title={`查看 ${toAirport?.nameZh ?? flight.to}`}
          >
            {flight.to}
          </button>
          <div className="leg-city">{toAirport?.cityZh ?? flight.to}</div>
          <div className="leg-time-main mono">
            {arrTimeDisplay}
            {isNextDay && (
              <sup style={{ color: '#e11d48', fontSize: 10, marginLeft: 2 }}>+1</sup>
            )}
          </div>
          <div className="leg-time-sub mono">
            {arrChanged ? `计划 ${arrSchedDisplay}` : flight.arrActual ? '实际到达' : '计划到达'}
          </div>
        </div>
      </div>

      {!compact && (depTerm || flight.depGate || arrTerm || flight.arrGate) && (
        <div className="flight-terminal-row">
          {depTerm || flight.depGate ? (
            <button
              type="button"
              className="gate-jump-btn"
              onClick={() =>
                onSelectAirport(flight.from, true, flight.depGate || undefined)
              }
              title={`打开 ${flight.from} 航站楼平面图`}
            >
              <Building2 size={12} />
              <span>
                出发 {flight.from}
                {depTerm ? ` ${depTerm}` : ''}
                {flight.depGate ? ` · ${flight.depGate}口` : ''}
              </span>
            </button>
          ) : (
            <span />
          )}
          {(arrTerm || flight.arrGate) && (
            <button
              type="button"
              className="gate-jump-btn"
              onClick={() =>
                onSelectAirport(flight.to, true, flight.arrGate || undefined)
              }
              title={`打开 ${flight.to} 航站楼平面图`}
            >
              <Building2 size={12} />
              <span>
                到达 {flight.to}
                {arrTerm ? ` ${arrTerm}` : ''}
                {flight.arrGate ? ` · ${flight.arrGate}口` : ''}
              </span>
            </button>
          )}
        </div>
      )}

      <div className="flight-foot-strip">
        <span className="foot-item">
          <Plane size={12} />
          <strong>{flight.aircraft}</strong>
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {flight.seat && (
            <span className="foot-item mono">
              <Armchair size={12} />
              {flight.seat}
              {flight.seatType ? ` (${formatSeatTypeZh(flight.seatType)})` : ''}
            </span>
          )}
          {flight.pnr && (
            <span className="foot-item mono">
              <Ticket size={12} />
              {flight.pnr}
            </span>
          )}
        </div>
      </div>
    </article>
  );
};
