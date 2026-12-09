import React from 'react';
import Modal from 'react-bootstrap/Modal';
import { updateVisit, fmtDateTime } from '../petData';

const emptyRx = { medication: '', dose: '', frequency: 'Twice a day', days: 7, instructions: '' };

// Vets record the exam, vaccines given, and prescriptions to complete a visit
export function VisitForm({ visit, catalog, onClose, onSaved }) {
  const [weight, setWeight] = React.useState('');
  const [temperature, setTemperature] = React.useState('');
  const [diagnosis, setDiagnosis] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [vaccines, setVaccines] = React.useState([]);
  const [prescriptions, setPrescriptions] = React.useState([]);
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  // Only show vaccines for this pet's species (or all of them for other animals)
  const speciesVaccines = catalog.vaccines.filter((v) => v.species === visit.species);
  const vaccineChoices = speciesVaccines.length > 0 ? speciesVaccines : catalog.vaccines;

  function toggleVaccine(name) {
    setVaccines(vaccines.includes(name) ? vaccines.filter((v) => v !== name) : [...vaccines, name]);
  }

  function updateRx(index, field, value) {
    setPrescriptions(prescriptions.map((rx, i) => (i === index ? { ...rx, [field]: value } : rx)));
  }

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await updateVisit(visit.id, {
        action: 'complete',
        weight,
        temperature,
        diagnosis,
        notes,
        vaccines,
        prescriptions: prescriptions.filter((rx) => rx.medication),
      });
      onSaved(saved);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal show onHide={onClose} centered size="lg" fullscreen="sm-down">
      <form onSubmit={save}>
        <Modal.Header closeButton>
          <Modal.Title as="h2" className="h5">
            Record Visit: {visit.petName} ({visit.species}) · {visit.type}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <p className="small text-muted">
            {fmtDateTime(visit.scheduledAt)} · Owner: {visit.ownerName}{visit.reason && ` · Reason: ${visit.reason}`}
          </p>

          <div className="row g-3 mb-3">
            <div className="col-6 col-md-3">
              <label htmlFor="examWeight" className="form-label">Weight (lbs)</label>
              <input type="number" step="0.1" min="0" id="examWeight" className="form-control" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </div>
            <div className="col-6 col-md-3">
              <label htmlFor="examTemp" className="form-label">Temp (°F)</label>
              <input type="number" step="0.1" min="90" max="110" id="examTemp" className="form-control" value={temperature} onChange={(e) => setTemperature(e.target.value)} />
            </div>
            <div className="col-12 col-md-6">
              <label htmlFor="diagnosis" className="form-label">Diagnosis</label>
              <input type="text" id="diagnosis" className="form-control" placeholder="Healthy, mild ear infection, …" maxLength={200}
                value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} required />
            </div>
            <div className="col-12">
              <label htmlFor="examNotes" className="form-label">Notes for the owner</label>
              <textarea id="examNotes" className="form-control" rows="2" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>

          <h3 className="h6">Vaccines given today</h3>
          <div className="d-flex flex-wrap gap-3 mb-3">
            {vaccineChoices.map((v) => (
              <label key={v.name} className="form-check-label d-flex align-items-center gap-1">
                <input type="checkbox" className="form-check-input mt-0" checked={vaccines.includes(v.name)} onChange={() => toggleVaccine(v.name)} />
                {v.name} <span className="small text-muted">({v.boosterMonths} mo)</span>
              </label>
            ))}
          </div>

          <div className="d-flex justify-content-between align-items-center">
            <h3 className="h6 mb-0">Prescriptions</h3>
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setPrescriptions([...prescriptions, { ...emptyRx }])}>
              + Add medication
            </button>
          </div>
          {prescriptions.map((rx, i) => (
            <div key={i} className="row g-2 mt-1 align-items-end rx-row">
              <div className="col-12 col-md-4">
                <select className="form-select" aria-label="Medication" value={rx.medication} onChange={(e) => updateRx(i, 'medication', e.target.value)}>
                  <option value="">Medication…</option>
                  {catalog.medications.map((m) => <option key={m.name} value={m.name}>{m.name} ({m.use})</option>)}
                </select>
              </div>
              <div className="col-4 col-md-2">
                <input className="form-control" aria-label="Dose" placeholder="Dose" value={rx.dose} onChange={(e) => updateRx(i, 'dose', e.target.value)} />
              </div>
              <div className="col-5 col-md-3">
                <input className="form-control" aria-label="Frequency" value={rx.frequency} onChange={(e) => updateRx(i, 'frequency', e.target.value)} />
              </div>
              <div className="col-3 col-md-2">
                <input type="number" min="1" className="form-control" aria-label="Days" value={rx.days} onChange={(e) => updateRx(i, 'days', e.target.value)} />
              </div>
              <div className="col-12 col-md-1 text-end">
                <button type="button" className="btn btn-sm btn-link text-danger" onClick={() => setPrescriptions(prescriptions.filter((_, j) => j !== i))}>
                  Remove
                </button>
              </div>
              <div className="col-12">
                <input className="form-control form-control-sm" placeholder="Instructions (give with food, …)" value={rx.instructions}
                  onChange={(e) => updateRx(i, 'instructions', e.target.value)} />
              </div>
            </div>
          ))}
          {error && <p className="text-danger mt-3 mb-0">{error}</p>}
        </Modal.Body>

        <Modal.Footer>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-pv" disabled={saving}>{saving ? 'Saving…' : 'Complete Visit'}</button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
