import React from 'react';
import { loadPets, loadVisits, loadCatalog, requestVisit, updateVisit, setPetClinic, fmtDate, fmtDateTime } from '../petData';
import { live } from '../liveSocket';
import { UserBadge } from '../userBadge';
import { StatusBadge, VisitDetails, vaccineStatus, activePrescriptions, latestVaccinations, defaultVisitTime } from '../visitParts';

// Owners: pick a clinic for each pet, request appointments, and see visits, vaccines, and prescriptions
export function VetCare({ user, onLogout }) {
  const [pets, setPets] = React.useState([]);
  const [visits, setVisits] = React.useState([]);
  const [catalog, setCatalog] = React.useState({ clinics: [], visitTypes: [] });
  const [petId, setPetId] = React.useState('');
  const [error, setError] = React.useState('');

  const [when, setWhen] = React.useState(defaultVisitTime());
  const [type, setType] = React.useState('Wellness');
  const [reason, setReason] = React.useState('');
  const [message, setMessage] = React.useState('');

  function handleError(err) {
    if (err.status === 401) onLogout();
    else setError(err.message);
  }

  React.useEffect(() => {
    Promise.all([loadPets(), loadVisits(), loadCatalog()])
      .then(([pets, visits, catalog]) => {
        setPets(pets);
        setVisits(visits);
        setCatalog(catalog);
        setPetId(pets[0]?.id || '');
      })
      .catch(handleError);
  }, []);

  // When the clinic confirms or completes a visit, reload right away
  React.useEffect(() => {
    return live.subscribe((msg) => {
      if (msg.type === 'visits-changed') loadVisits().then(setVisits).catch(handleError);
    });
  }, []);

  const pet = pets.find((p) => p.id === petId);
  const clinic = catalog.clinics.find((c) => c.id === pet?.clinicId);
  const petVisits = visits.filter((v) => v.petId === petId);
  const upcoming = petVisits.filter((v) => v.status === 'Requested' || v.status === 'Scheduled');
  const past = petVisits.filter((v) => v.status === 'Completed').reverse();
  const vaccinations = latestVaccinations(petVisits);
  const prescriptions = activePrescriptions(petVisits);

  async function changeClinic(clinicId) {
    try {
      const updated = await setPetClinic(pet.id, clinicId);
      setPets(pets.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      handleError(err);
    }
  }

  async function submitRequest(e) {
    e.preventDefault();
    try {
      const visit = await requestVisit({ petId: pet.id, scheduledAt: new Date(when).toISOString(), type, reason });
      setVisits([...visits, visit]);
      setReason('');
      setMessage(`Request sent to ${clinic.name}. You'll get a notification when it's confirmed.`);
    } catch (err) {
      handleError(err);
    }
  }

  async function cancel(visit) {
    try {
      const updated = await updateVisit(visit.id, { action: 'cancel' });
      setVisits(visits.map((v) => (v.id === updated.id ? updated : v)));
    } catch (err) {
      handleError(err);
    }
  }

  return (
    <main className="container py-4">
      <UserBadge user={user} />
      {error && <p className="text-danger">{error}</p>}

      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3 mb-3">
        <h2 className="h3 mb-0">{pet ? `${pet.name}'s Vet Care` : 'Vet Care'}</h2>
        {pets.length > 0 && (
          <select className="form-select w-auto" value={petId} onChange={(e) => { setPetId(e.target.value); setMessage(''); }}>
            {pets.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.species})</option>)}
          </select>
        )}
      </div>

      {!pet ? (
        <section className="pv-card">Add a pet on the Dashboard first.</section>
      ) : (
        <div className="dashboard-grid">
          <div className="d-flex flex-column gap-4">
            <section className="pv-card">
              <h3 className="h5">Clinic</h3>
              <select className="form-select mb-2" value={pet.clinicId || ''} onChange={(e) => changeClinic(e.target.value)}>
                <option value="">No clinic yet</option>
                {catalog.clinics.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.city})</option>)}
              </select>
              {clinic ? (
                <p className="mb-0 small text-muted">📞 {clinic.phone} · {clinic.city}. The clinic can see {pet.name}'s home logs.</p>
              ) : (
                <p className="mb-0 small text-muted">Pick a clinic so you can book visits and share {pet.name}'s logs.</p>
              )}
            </section>

            {clinic && (
              <section className="pv-card">
                <h3 className="h5">Request an Appointment</h3>
                <form onSubmit={submitRequest}>
                  <div className="row g-3">
                    <div className="col-12 col-sm-6">
                      <label htmlFor="when" className="form-label">Date and time</label>
                      <input type="datetime-local" id="when" className="form-control" value={when}
                        onChange={(e) => { setWhen(e.target.value); setMessage(''); }} required />
                    </div>
                    <div className="col-12 col-sm-6">
                      <label htmlFor="visitType" className="form-label">Visit type</label>
                      <select id="visitType" className="form-select" value={type} onChange={(e) => setType(e.target.value)}>
                        {catalog.visitTypes.map((t) => <option key={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="col-12">
                      <label htmlFor="reason" className="form-label">Reason</label>
                      <input type="text" id="reason" className="form-control" placeholder="Annual checkup, limping, …"
                        value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-pv mt-3" disabled={!when}>Send Request</button>
                  {message && <p className="text-success mt-2 mb-0">{message}</p>}
                </form>
              </section>
            )}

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
              {upcoming.length === 0 && <p className="mb-0">Nothing scheduled.</p>}
              <ul className="list-unstyled mb-0">
                {upcoming.map((v) => (
                  <li key={v.id} className="visit-row">
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <strong>{fmtDateTime(v.scheduledAt)}</strong>
                        <div className="small">{v.type}{v.reason && ` · ${v.reason}`}</div>
                        {v.vetName && <div className="small text-muted">with Dr. {v.vetName}</div>}
                      </div>
                      <StatusBadge status={v.status} />
                    </div>
                    <button type="button" className="btn btn-link btn-sm p-0 text-danger" onClick={() => cancel(v)}>Cancel</button>
                  </li>
                ))}
              </ul>
            </section>

            <section className="pv-card">
              <h3 className="h5">Vaccinations</h3>
              {vaccinations.length === 0 && <p className="mb-0">No vaccines recorded yet.</p>}
              <ul className="list-unstyled mb-0">
                {vaccinations.map((vac) => {
                  const status = vaccineStatus(vac.nextDue);
                  return (
                    <li key={vac.name} className="d-flex justify-content-between gap-2 py-1">
                      <span>💉 {vac.name}</span>
                      <span className={`small ${status.className}`}>{status.label} · due {fmtDate(vac.nextDue)}</span>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="pv-card">
              <h3 className="h5">Current Prescriptions</h3>
              {prescriptions.length === 0 && <p className="mb-0">None right now.</p>}
              <ul className="list-unstyled mb-0">
                {prescriptions.map((p, i) => (
                  <li key={i} className="py-1">
                    💊 <strong>{p.medication}</strong> {p.dose} · {p.frequency}
                    <div className="small text-muted">Until {fmtDate(p.endDate)}{p.instructions && ` · ${p.instructions}`}</div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
