import React, { useState } from "react";

const colors = [
  ["#78a8e3", "#4b7db6"], ["#b1a4df", "#8174b2"], ["#f2ac92", "#c37b62"],
  ["#7191c8", "#4d6ba2"], ["#d0bce8", "#a389c0"], ["#e9c9ff", "#a783cb"],
];
const radiusX = 105;
const radiusY = 61;
const depth = 18;
const turn = Math.PI * 2;
const point = (angle, offset = 0) =>
  [125 + radiusX * Math.cos(angle), 80 + radiusY * Math.sin(angle) + offset].join(",");

function arc(start, end, offset = 0, direction = 1) {
  const large = Math.abs(end - start) > Math.PI ? 1 : 0;
  return `A ${radiusX} ${radiusY} 0 ${large} ${direction} ${point(end, offset)}`;
}

export default function PieChart({ title, items, format = (n) => n.toLocaleString("en-IN"), note }) {
  const [pinned, setPinned] = useState(null);
  const [hovered, setHovered] = useState(null);
  const visible = items.filter(({ value }) => Number.isFinite(value) && value > 0);
  const total = visible.reduce((sum, { value }) => sum + value, 0);
  let start = -Math.PI / 2;
  const slices = visible.map((item, index) => {
    const end = start + (item.value / total) * turn;
    const slice = { ...item, start, end, color: colors[index % colors.length] };
    start = end;
    return slice;
  });
  const focused = slices.find(({ label }) => label === (hovered ?? pinned));
  const toggle = (label) => setPinned((previous) => previous === label ? null : label);
  return (
    <figure className="dimensional-pie" aria-label={title}>
      <figcaption><h3>{title}</h3>{note && <p>{note}</p>}</figcaption>
      {!slices.length ? <p className="pie-empty">No data for this chart.</p> : (
        <div className="pie-body">
          <div className="pie-visual">
            <svg viewBox="0 0 250 166" aria-hidden="true">
              {slices.map(({ label, start, end, color }) => {
                const frontStart = Math.max(start, 0), frontEnd = Math.min(end, Math.PI);
                if (frontStart >= frontEnd) return null;
                return <path key={label} fill={color[1]}
                  d={`M ${point(frontStart)} ${arc(frontStart, frontEnd)} L ${point(frontEnd, depth)} ${arc(frontEnd, frontStart, depth, 0)} Z`} />;
              })}
              {slices.map(({ label, start, end, color }) => (
                slices.length === 1 ? (
                  <ellipse key={label} cx="125" cy="80" rx={radiusX} ry={radiusY} fill={color[0]}
                    className="pie-slice" onMouseEnter={() => setHovered(label)} onMouseLeave={() => setHovered(null)}
                    onClick={() => toggle(label)} />
                ) : (
                  <path key={label} fill={color[0]} className="pie-slice"
                    opacity={!focused || focused.label === label ? 1 : 0.65}
                    onMouseEnter={() => setHovered(label)} onMouseLeave={() => setHovered(null)}
                    onClick={() => toggle(label)}
                    d={`M 125 80 L ${point(start)} ${arc(start, end)} Z`} />
                )
              ))}
            </svg>
            <div className="pie-selection" aria-live="polite">
              <span>{focused?.label || "Total"}</span>
              <strong>{format(focused?.value ?? total)}</strong>
              {focused && <small>{Math.round(focused.value / total * 1000) / 10}% of total</small>}
            </div>
          </div>
          <ul className="pie-legend" aria-label="Chart categories">
            {slices.map(({ label, value, color }) => (
              <li key={label}>
                <button type="button" aria-pressed={pinned === label}
                  onClick={() => toggle(label)} onFocus={() => setHovered(label)} onBlur={() => setHovered(null)}
                  onMouseEnter={() => setHovered(label)} onMouseLeave={() => setHovered(null)}>
                  <span className="pie-swatch" style={{ background: color[0] }} />
                  <span>{label}</span><strong>{format(value)}</strong>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </figure>
  );
}
