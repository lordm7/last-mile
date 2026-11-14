'use client';

import { useId, useState } from 'react';

export interface BarRow {
  label: string;
  value: number;
}

/**
 * Single-measure horizontal bars. One hue (ink), identity carried by the text label,
 * the count printed at the bar end, share-of-total on hover, and a table view.
 */
export function BarChart({ title, rows }: { title: string; rows: BarRow[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const tipId = useId();
  const max = Math.max(0, ...rows.map((r) => r.value));
  const total = rows.reduce((s, r) => s + r.value, 0);

  return (
    <figure className="panel chart">
      <figcaption className="panel-title">{title}</figcaption>
      {rows.length === 0 || max === 0 ? (
        <p className="muted">No failed deliveries in this period.</p>
      ) : (
        <>
          <ul className="bars">
            {rows.map((r, i) => (
              <li
                key={r.label}
                className="bar-row"
                tabIndex={0}
                aria-describedby={hover === i ? tipId : undefined}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
              >
                <span className="bar-label">{r.label}</span>
                <span className="bar-track">
                  <span className="bar-fill" data-testid="bar" style={{ width: `${(r.value / max) * 100}%` }} />
                  <span className="bar-value">{r.value}</span>
                </span>
                {hover === i && (
                  <span role="tooltip" id={tipId} className="tip">
                    {r.value} failure{r.value === 1 ? '' : 's'}, {Math.round((r.value / total) * 100)}% of all
                  </span>
                )}
              </li>
            ))}
          </ul>
          <details className="as-table">
            <summary>Show as table</summary>
            <table>
              <thead>
                <tr>
                  <th scope="col">{title}</th>
                  <th scope="col">Failures</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label}>
                    <td>{r.label}</td>
                    <td>{r.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </figure>
  );
}
