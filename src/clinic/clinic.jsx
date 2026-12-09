import React from 'react';
import { Link } from 'react-router-dom';
import { loadVisits, loadPatients, loadCatalog, updateVisit, fmtDateTime } from '../petData';
import { live } from '../liveSocket';
import { UserBadge } from '../userBadge';
import { StatusBadge, latestVaccinations, vaccineStatus, toLocalInput } from '../visitParts';
import { VisitForm } from './visitForm';

// Vets: appointment requests, the schedule, vaccines coming due, and a live feed from patients' owners
export function Clinic({ user, onLogout }) {
  const [visits, setVisits] = React.useState([]);
  const [patients, setPatients] = React.useState([]);
  const [catalog, setCatalog] = React.useState(null);
  const [feed, setFeed] = React.useState([]);
  const [recording, setRecording] = React.useState(null);
  const [times, setTimes] = React.useState({});
  const [error, setError] = React.useState('');

  function handleError(err) {
    if (err.status === 401) onLogout();
    else setError(err.message);
  }

  function reload() {
    Promise.all([loadVisits(), loadPatients()])
      .then(([visits, patients]) => {
        setVisits(visits);
        setPatients(patients);
      })
      .catch(handleError);
  }

  React.useEffect(() => {
    reload();
    loadCatalog().then(setCatalog).catch(handleError);
  }, []);

  // Live updates from owners: new requests, cancellations, home logs, new patients
  React.useEffect(() => {
    return live.subscribe((msg) => {
      if (msg.type === 'visits-changed' || msg.type === 'clinic-changed') reload();
      if (msg.type === 'notify' || msg.type === 'patient-log') {
        setFeed((prev) => [{ id: Date.now() + Math.random(), message: msg.message, time: new Date() }, ...prev].slice(0, 8));
      }
    });
  }, []);

  const requests = visits.filter((v) => v.status === 'Requested');
  const scheduled = visits.filter((v) => v.status === 'Scheduled');
  const todayKey = new Date().toDateString();
  const todayCount = scheduled.filter((v) => new Date(v.scheduledAt).toDateString() === todayKey).length;

  // Vaccines that are overdue or due in the next 30 days, across all patients
  const dueVaccines = patients
    .flatMap((p) =>
      latestVaccinations(visits.filter((v) => v.petId === p.id)).map((vac) => ({ ...vac, pet: p, status: vaccineStatus(vac.nextDue) }))
    )
    .filter((vac) => vac.status.label !== 'Current');

  async function act(visit, action) {
    try {
      const changes = { action };
      if (action === 'confirm' && times[visit.id]) changes.scheduledAt = new Date(times[visit.id]).toISOString();
      const updated = await updateVisit(visit.id, changes);
      setVisits(visits.map((v) => (v.id === updated.id ? updated : v)));
    } catch (err) {
      handleError(err);
    }
  }

  return (
    <main className="container py-4">
      <UserBadge user={user} />
      {error && <p className="text-danger">{error}</p>}

      <div className="stat-row mt-3">
        <div className="stat-tile"><span>{requests.length}</span>Requests</div>
        <div className="stat-tile"><span>{todayCount}</span>Visits today</div>
        <div className="stat-tile"><span>{patients.length}</span>Patients</div>
        <div className="stat-tile"><span>{dueVaccines.length}</span>Vaccines due</div>
      </div>

      <div className="dashboard-grid mt-4">
        <div className="d-flex flex-column gap-4">
          <section className="pv-card">
            <h2 className="h4">Appointment Requests</h2>
            {requests.length === 0 && <p className="mb-0">No new requests. They show up here the moment an owner sends one.</p>}
            {requests.map((v) => (
              <div key={v.id} className="visit-row">
                <div className="d-flex justify-content-between gap-2 flex-wrap">
                  <div>
                    <strong>{v.petName}</strong> ({v.species}) · {v.type}
                    <div className="small text-muted">Owner: {v.ownerName}{v.reason && ` · ${v.reason}`}</div>
                  </div>
                  <StatusBadge status={v.status} />
                </div>
                <div className="d-flex flex-wrap gap-2 mt-2 align-items-center">
                  <input type="datetime-local" className="form-control form-control-sm w-auto" aria-label="Appointment time"
                    value={times[v.id] || toLocalInput(v.scheduledAt)} onChange={(e) => setTimes({ ...times, [v.id]: e.target.value })} />
                  <button type="button" className="btn btn-sm btn-pv" onClick={() => act(v, 'confirm')}>Confirm</button>
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => act(v, 'cancel')}>Decline</button>
                </div>
              </div>
            ))}
          </section>

          <section className="pv-card">
            <h2 className="h4">Schedule</h2>
            {scheduled.length === 0 && <p className="mb-0">No confirmed visits.</p>}
            {scheduled.map((v) => (
              <div key={v.id} className="visit-row d-flex justify-content-between gap-2 flex-wrap align-items-center">
                <div>
                  <strong>{fmtDateTime(v.scheduledAt)}</strong> · <Link to={`/patients/${v.petId}`}>{v.petName}</Link> ({v.species})
                  <div className="small text-muted">{v.type}{v.reason && ` · ${v.reason}`} · Dr. {v.vetName}</div>
                </div>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-sm btn-pv" onClick={() => setRecording(v)} disabled={!catalog}>Record Visit</button>
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => act(v, 'cancel')}>Cancel</button>
                </div>
              </div>
            ))}
          </section>

          <section className="pv-card">
            <h2 className="h4">Vaccines Due</h2>
            {dueVaccines.length === 0 && <p className="mb-0">Every patient is up to date.</p>}
            <ul className="list-unstyled mb-0">
              {dueVaccines.map((vac) => (
                <li key={vac.pet.id + vac.name} className="d-flex justify-content-between gap-2 py-1">
                  <span><Link to={`/patients/${vac.pet.id}`}>{vac.pet.name}</Link> · {vac.name}</span>
                  <span className={`small ${vac.status.className}`}>{vac.status.label}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section id="live-activity" className="pv-card">
          <h2 className="h4">Clinic Live Feed</h2>
          <p className="small text-muted mb-2">Requests and home logs from your patients' owners, as they happen.</p>
          <ul className="list-unstyled mb-0">
            {feed.length === 0 && <li>Waiting for activity…</li>}
            {feed.map((item) => (
              <li key={item.id}>
                {item.message}
                <div className="small text-muted">{item.time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {recording && catalog && (
        <VisitForm
          visit={recording}
          catalog={catalog}
          onClose={() => setRecording(null)}
          onSaved={(saved) => {
            setVisits(visits.map((v) => (v.id === saved.id ? saved : v)));
            setRecording(null);
          }}
        />
      )}
    </main>
  );
}
