import React from 'react';
import { loadPets, loadEntries } from '../petData';
import { UserBadge } from '../userBadge';

export function History({ user, onLogout }) {
  const [pets, setPets] = React.useState([]);
  const [entries, setEntries] = React.useState([]);
  const [petId, setPetId] = React.useState('');

  // Load this user's pets and entries from the service
  React.useEffect(() => {
    Promise.all([loadPets(), loadEntries()])
      .then(([pets, entries]) => {
        setPets(pets);
        setEntries(entries);
        setPetId(pets[0]?.id || '');
      })
      .catch((err) => {
        if (err.status === 401) onLogout();
      });
  }, []);

  const pet = pets.find((p) => p.id === petId);
  const petEntries = entries.filter((entry) => entry.petId === petId);
  const weights = petEntries.filter((entry) => entry.weight).map((entry) => Number(entry.weight));

  return (
    <main className="container py-4">
      <UserBadge user={user} />

      <section className="pv-card mt-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h2 className="h4 mb-0">{pet ? `${pet.name}'s History` : 'History'}</h2>
          {pets.length > 0 && (
            <select className="form-select w-auto" value={petId} onChange={(e) => setPetId(e.target.value)}>
              {pets.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          )}
        </div>

        <div className="table-responsive">
          <table className="table align-middle mb-0 table-stack">
            <thead>
              <tr>
                <th>Date</th>
                <th>Weight (lbs)</th>
                <th>Meal</th>
                <th>Calories</th>
              </tr>
            </thead>
            <tbody>
              {petEntries.length === 0 && (
                <tr>
                  <td colSpan="4">No entries yet. Log one on the Dashboard!</td>
                </tr>
              )}
              {petEntries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.date}</td>
                  <td data-label="Weight">{entry.weight ? `${entry.weight} lbs` : '—'}</td>
                  <td data-label="Meal">{entry.meal || '—'}</td>
                  <td data-label="Calories">{entry.calories || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="pv-card mt-4">
        <h3 className="h5">Weight Trend</h3>
        {weights.length < 2 ? (
          <div className="chart-placeholder">Log at least two weights to see a trend</div>
        ) : (
          <WeightChart weights={weights} />
        )}
      </section>
    </main>
  );
}

// Draws at the real size of its box (measured with ResizeObserver) so the labels stay readable on phones
function WeightChart({ weights }) {
  const boxRef = React.useRef(null);
  const [width, setWidth] = React.useState(600);

  React.useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, []);

  const height = width < 500 ? 190 : 220;
  const padX = 24;
  const padTop = 28;
  const padBottom = 18;
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  const range = max - min || 1;

  const points = weights.map((w, i) => {
    const x = padX + (i / (weights.length - 1)) * (width - padX * 2);
    const y = height - padBottom - ((w - min) / range) * (height - padTop - padBottom);
    return { x, y, w };
  });

  // Label every point if there's room. Otherwise just the first, last, highest, and lowest,
  // skipping any label that would overlap the next one (working back from the newest weight).
  const roomy = (width - padX * 2) / (weights.length - 1) >= 34;
  const candidates = roomy
    ? points.map((_, i) => i)
    : [...new Set([0, weights.indexOf(max), weights.lastIndexOf(min), weights.length - 1])].sort((a, b) => a - b);
  const labeled = new Set();
  let nextX = Infinity;
  for (const i of [...candidates].reverse()) {
    if (nextX - points[i].x >= 30) {
      labeled.add(i);
      nextX = points[i].x;
    }
  }

  return (
    <div ref={boxRef}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="weight-chart" role="img"
        aria-label={`Weight trend from ${weights[0]} to ${weights[weights.length - 1]} lbs`}>
        <polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} />
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="4.5" />
            {labeled.has(i) && (
              <text x={p.x} y={p.y - 10} textAnchor="middle">{p.w}</text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
