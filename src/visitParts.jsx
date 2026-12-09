import React from 'react';

// Small pieces shared by the owner's Vet Care page and the vet's Clinic pages

const statusClass = {
  Requested: 'status-requested',
  Scheduled: 'status-scheduled',
  Completed: 'status-completed',
  Cancelled: 'status-cancelled',
};

export function StatusBadge({ status }) {
  return <span className={`status-badge ${statusClass[status] || ''}`}>{status}</span>;
}

// Exam results, vaccines, and prescriptions from a completed visit
export function VisitDetails({ visit }) {
  return (
    <div className="small mt-1">
      {visit.reason && <div>Reason: {visit.reason}</div>}
      {(visit.weight || visit.temperature) && (
        <div>
          {visit.weight && <>Weight {visit.weight} lbs</>}
          {visit.weight && visit.temperature && ' · '}
          {visit.temperature && <>Temp {visit.temperature} °F</>}
        </div>
      )}
      {visit.diagnosis && <div><strong>Diagnosis:</strong> {visit.diagnosis}</div>}
      {visit.notes && <div className="text-muted">{visit.notes}</div>}
      {visit.vaccinations?.length > 0 && <div>💉 {visit.vaccinations.map((v) => v.name).join(', ')}</div>}
      {visit.prescriptions?.length > 0 && (
        <div>💊 {visit.prescriptions.map((p) => `${p.medication} ${p.dose} ${p.frequency} for ${p.days} days`).join('; ')}</div>
      )}
    </div>
  );
}

function todayIso() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function addDays(isoDate, days) {
  const d = new Date(isoDate + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// Current / due soon (within 30 days) / overdue
export function vaccineStatus(nextDue) {
  const today = todayIso();
  if (nextDue < today) return { label: 'Overdue', className: 'text-danger fw-bold' };
  if (nextDue <= addDays(today, 30)) return { label: 'Due soon', className: 'text-warning-emphasis fw-bold' };
  return { label: 'Current', className: 'text-success' };
}

// The most recent dose of each vaccine across all completed visits
export function latestVaccinations(visits) {
  const latest = {};
  visits
    .filter((v) => v.status === 'Completed')
    .flatMap((v) => v.vaccinations || [])
    .forEach((vac) => {
      if (!latest[vac.name] || vac.givenOn > latest[vac.name].givenOn) latest[vac.name] = vac;
    });
  return Object.values(latest).sort((a, b) => a.nextDue.localeCompare(b.nextDue));
}

// Prescriptions that haven't run out yet
export function activePrescriptions(visits) {
  const today = todayIso();
  return visits
    .filter((v) => v.status === 'Completed')
    .flatMap((v) => v.prescriptions || [])
    .map((p) => ({ ...p, endDate: addDays(p.startDate, p.days - 1) }))
    .filter((p) => p.endDate >= today);
}

// Tomorrow at 9:00 AM, formatted for <input type="datetime-local">
export function defaultVisitTime() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

// Turns an ISO time into the value a datetime-local input expects
export function toLocalInput(iso) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
