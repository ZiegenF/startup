import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadPatient, loadCatalog, requestVisit, fmtDate, fmtDateTime } from '../petData';
import { live } from '../liveSocket';
import { UserBadge } from '../userBadge';
import { StatusBadge, VisitDetails, latestVaccinations, vaccineStatus, activePrescriptions, defaultVisitTime } from '../visitParts';
import { VisitForm } from './visitForm';

// Vets: one patient's chart, with the owner's home logs, visits, vaccines, and prescriptions
export function PatientDetail({ user, onLogout }) {
  const { petId } = useParams();
  const [data, setData] = React.useState(null);
  const [catalog, setCatalog] = React.useState(null);
  const [error, setError] = React.useState('');
  const [recording, setRecording] = React.useState(null);
  const [justLogged, setJustLogged] = React.useState(false);

  const [when, setWhen] = React.useState(defaultVisitTime());
  const [type, setType] = React.useState('Wellness');
  const [reason, setReason] = React.useState('');

  function handleError(err) {
    if (err.status === 401) onLogout();
    else setError(err.message);
  }

  function reload() {
    loadPatient(petId).then(setData).catch(handleError);
  }

  React.useEffect(() => {
    reload();
    loadCatalog().then(setCatalog).catch(handleError);
  }, [petId]);

  // The owner's home logs and visit changes show up without refreshing
  React.useEffect(() => {
    return live.subscribe((msg) => {
      if (msg.type === 'visits-changed') reload();
      if (msg.type === 'patient-log' && msg.petId === petId) {
        reload();
        setJustLogged(true);
        setTimeout(() => setJustLogged(false), 4000);
      }
    });
  }, [petId]);

  async function book(e) {
    e.preventDefault();
    try {
      await requestVisit({ petId, scheduledAt: new Date(when).toISOString(), type, reason });
      setReason('');
      reload();
    } catch (err) {
      handleError(err);
    }
  }

  if (error) return <main className="container py-4"><p className="text-danger">{error}</p><Link to="/patients">← Patients</Link></main>;
  if (!data) return <main className="container py-5 text-center">Loading…</main>;

  const { pet, entries, visits } = data;
  const recent = [...entries].reverse().slice(0, 10);
  const vaccinations = latestVaccinations(visits);
  const prescriptions = activePrescriptions(visits);
  const open = visits.filter((v) => v.status === 'Requested' || v.status === 'Scheduled');
  const past = visits.filter((v) => v.status === 'Completed').reverse();

  return (
    <main className="container py-4">
      <UserBadge user={user} />
      <p className="mt-2 mb-2"><Link to="/patients">← All patients</Link></p>

      <section className="pv-card mb-4">
        <h2 className="h3 mb-1">{pet.name}</h2>
        <p className="mb-0">
          {pet.species}{pet.breed && ` · ${pet.breed}`}{pet.birthday && ` · born ${fmtDate(pet.birthday)}`} · Owner: <strong>{pet.ownerName}</strong>
        </p>
      </section>

      <div className="dashboard-grid">
        <div className="d-flex flex-column gap-4">
          <section className={`pv-card ${justLogged ? 'flash' : ''}`}>
            <h3 className="h5">Home Logs from the Owner {justLogged && <span className="badge text-bg-success ms-2">New</span>}</h3>
            {recent.length === 0 ? (
              <p className="mb-0">The owner hasn't logged anything yet.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm mb-0 table-stack">
                  <thead>
                    <tr><th>Date</th><th>Weight</th><th>Meal</th><th>Calories</th></tr>
                  </thead>
                  <tbody>
                    {recent.map((e) => (
                      <tr key={e.id}>
                        <td>{e.date}</td>
                        <td data-label="Weight">{e.weight ? `${e.weight} lbs` : '—'}</td>
                        <td data-label="Meal">{e.meal || '—'}</td>
                        <td data-label="Calories">{e.calories || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="pv-card">
            <h3 className="h5">Visit History</h3>
            {past.length === 0 && <p className="mb-0">No completed visits yet.</p>}
            {past.map((v) => (
              <div key={v.id} className="visit-row">
                <div className="d-flex justify-content-between flex-wrap gap-2">
                  <strong>{fmtDate(v.completedAt || v.scheduledAt)} · {v.type}</strong>
                  <span className="text-muted small">Dr. {v.vetName}</span>
                </div>
                <VisitDetails visit={v} />
              </div>
            ))}
          </section>
        </div>

        <div className="d-flex flex-column gap-4">
          <section className="pv-card">
            <h3 className="h5">Upcoming</h3>
            {open.length === 0 && <p>Nothing scheduled.</p>}
            {open.map((v) => (
              <div key={v.id} className="visit-row d-flex justify-content-between align-items-center gap-2">
                <div>
                  <strong>{fmtDateTime(v.scheduledAt)}</strong>
                  <div className="small">{v.type}{v.reason && ` · ${v.reason}`}</div>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <StatusBadge status={v.status} />
                  {v.status === 'Scheduled' && (
                    <button type="button" className="btn btn-sm btn-pv" onClick={() => setRecording(v)} disabled={!catalog}>Record</button>
                  )}
                </div>
              </div>
            ))}
            {catalog && (
              <form onSubmit={book} className="mt-3">
                <h4 className="h6">Book a visit</h4>
                <div className="d-flex flex-wrap gap-2">
                  <input type="datetime-local" className="form-control form-control-sm w-auto" aria-label="Visit time" value={when} onChange={(e) => setWhen(e.target.value)} required />
                  <select className="form-select form-select-sm w-auto" aria-label="Visit type" value={type} onChange={(e) => setType(e.target.value)}>
                    {catalog.visitTypes.map((t) => <option key={t}>{t}</option>)}
                  </select>
                  <input className="form-control form-control-sm" placeholder="Reason" aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} />
                  <button type="submit" className="btn btn-sm btn-pv">Book</button>
                </div>
              </form>
            )}
          </section>

          <section className="pv-card">
            <h3 className="h5">Vaccinations</h3>
            {vaccinations.length === 0 && <p className="mb-0">None recorded.</p>}
            <ul className="list-unstyled mb-0">
              {vaccinations.map((vac) => {
                const status = vaccineStatus(vac.nextDue);
                return (
                  <li key={vac.name} className="vac-row">
                    <span>💉 {vac.name}</span>
                    <span className={`small ${status.className}`}>{status.label} · {fmtDate(vac.nextDue)}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="pv-card">
            <h3 className="h5">Current Prescriptions</h3>
            {prescriptions.length === 0 && <p className="mb-0">None.</p>}
            <ul className="list-unstyled mb-0">
              {prescriptions.map((p, i) => (
                <li key={i} className="py-1">
                  💊 <strong>{p.medication}</strong> {p.dose} · {p.frequency}
                  <div className="small text-muted">Until {fmtDate(p.endDate)}</div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {recording && catalog && (
        <VisitForm visit={recording} catalog={catalog} onClose={() => setRecording(null)} onSaved={() => { setRecording(null); reload(); }} />
      )}
    </main>
  );
}
