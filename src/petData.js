// Calls to the PetVitals service endpoints.
// Each function throws an error with the server's message if the call fails.

async function callService(url, method = 'GET', body) {
  const response = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const error = new Error(data.msg || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return response.status === 204 ? null : response.json();
}

// ----- Auth -----

// profile = { role: 'owner' | 'vet', name, clinicId }
export function createAccount(email, password, profile = {}) {
  return callService('/api/auth/create', 'POST', { email, password, ...profile });
}

export function getMe() {
  return callService('/api/auth/me');
}

export function loginAccount(email, password) {
  return callService('/api/auth/login', 'POST', { email, password });
}

export function logoutAccount() {
  return callService('/api/auth/logout', 'DELETE');
}

// ----- Pets and log entries -----

export function loadPets() {
  return callService('/api/pets');
}

export function addPet(pet) {
  return callService('/api/pets', 'POST', pet);
}

export function loadEntries() {
  return callService('/api/entries');
}

export function addEntry(entry) {
  return callService('/api/entries', 'POST', entry);
}

export function setPetClinic(petId, clinicId) {
  return callService(`/api/pets/${petId}/clinic`, 'PUT', { clinicId });
}

// ----- Clinics, vaccines, and medications (loaded once) -----

let catalogPromise = null;
export function loadCatalog() {
  if (!catalogPromise) {
    catalogPromise = callService('/api/catalog').catch((err) => {
      catalogPromise = null;
      throw err;
    });
  }
  return catalogPromise;
}

// ----- Vet visits -----

export function loadVisits() {
  return callService('/api/visits');
}

// { petId, scheduledAt, type, reason }
export function requestVisit(visit) {
  return callService('/api/visits', 'POST', visit);
}

// action: 'confirm' | 'cancel' | 'complete' (complete also sends the exam details)
export function updateVisit(id, changes) {
  return callService(`/api/visits/${id}`, 'PUT', changes);
}

// ----- Clinic (vets) -----

export function loadPatients() {
  return callService('/api/clinic/patients');
}

export function loadPatient(petId) {
  return callService(`/api/clinic/patients/${petId}`);
}

// ----- Formatting -----

export function fmtDateTime(iso) {
  return new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function fmtDate(isoDate) {
  if (!isoDate) return '—';
  const d = new Date(isoDate.length === 10 ? isoDate + 'T12:00:00' : isoDate);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

// ----- Breed info (the service gets this from dogapi.dog) -----

export async function fetchBreedInfo(breed) {
  try {
    const info = await callService(`/api/breed?name=${encodeURIComponent(breed)}`);
    return `${info.name}: typical weight ${info.minWeight}–${info.maxWeight} lbs, lives ${info.lifeMin}–${info.lifeMax} years. ${info.description}`;
  } catch (err) {
    return err.message;
  }
}

export const breedNames = [
  'Labrador Retriever',
  'German Shepherd',
  'Golden Retriever',
  'Beagle',
  'Bulldog',
  'Poodle',
  'Dachshund',
  'Boxer',
];
