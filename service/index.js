const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const express = require('express');
const uuid = require('uuid');
const DB = require('./database.js');
const catalog = require('./catalog.js');
const { peerProxy, broadcast, sendToUser, sendToClinic } = require('./peerProxy.js');
const app = express();

const authCookieName = 'token';

// Users, pets, log entries, and vet visits are stored in MongoDB (see database.js).
// There are two kinds of users: pet owners and veterinarians. Each vet works at one clinic.

// The service port. In production the frontend is served by this service on the same port.
const port = process.argv.length > 2 ? process.argv[2] : 4000;

// JSON body parsing
app.use(express.json());

// Cookie parser for the auth token
app.use(cookieParser());

// Serve the React frontend
app.use(express.static('public'));

// Router for the service endpoints
const apiRouter = express.Router();
app.use('/api', apiRouter);

function findClinic(id) {
  return catalog.clinics.find((c) => c.id === id) || null;
}

// What the frontend gets to know about the logged in user
function userInfo(user) {
  const role = user.role || 'owner';
  return {
    email: user.email,
    name: user.name || user.email,
    role,
    clinic: role === 'vet' ? findClinic(user.clinicId) : null,
  };
}

// ----- Reference data (clinics, vaccines, medications) -----

apiRouter.get('/catalog', (_req, res) => {
  res.send(catalog);
});

// ----- Auth endpoints -----

// Create a new user. Vets also pick the clinic they work at.
apiRouter.post('/auth/create', async (req, res) => {
  const { email, password } = req.body;
  const role = req.body.role === 'vet' ? 'vet' : 'owner';
  const name = (req.body.name || '').trim();
  if (!email || !password) {
    res.status(400).send({ msg: 'Username and password are required' });
  } else if (role === 'vet' && (!name || !findClinic(req.body.clinicId))) {
    res.status(400).send({ msg: 'Vets need a name and a clinic' });
  } else if (await findUser('email', email)) {
    res.status(409).send({ msg: 'That username is already taken' });
  } else {
    const user = await createUser(email, password, { role, name, clinicId: role === 'vet' ? req.body.clinicId : null });
    setAuthCookie(res, user.token);
    res.send(userInfo(user));
  }
});

// Login an existing user
apiRouter.post('/auth/login', async (req, res) => {
  const user = await findUser('email', req.body.email);
  if (user && (await bcrypt.compare(req.body.password, user.password))) {
    user.token = uuid.v4();
    await DB.updateUserToken(user.email, user.token);
    setAuthCookie(res, user.token);
    res.send(userInfo(user));
    return;
  }
  res.status(401).send({ msg: 'Wrong username or password' });
});

// Logout a user
apiRouter.delete('/auth/logout', async (req, res) => {
  const user = await findUser('token', req.cookies[authCookieName]);
  if (user) {
    await DB.clearUserToken(user.email);
  }
  res.clearCookie(authCookieName);
  res.status(204).end();
});

// Middleware that only lets logged in users through
async function verifyAuth(req, res, next) {
  const user = await findUser('token', req.cookies[authCookieName]);
  if (user) {
    req.user = user;
    req.user.role = user.role || 'owner';
    next();
  } else {
    res.status(401).send({ msg: 'Unauthorized' });
  }
}

// Only lets vets through (use after verifyAuth)
function verifyVet(req, res, next) {
  if (req.user.role === 'vet') next();
  else res.status(403).send({ msg: 'Only veterinarians can do that' });
}

// Only lets pet owners through (use after verifyAuth)
function verifyOwner(req, res, next) {
  if (req.user.role === 'owner') next();
  else res.status(403).send({ msg: 'Only pet owners can do that' });
}

// Who am I? Used when the app loads to restore the login
apiRouter.get('/auth/me', verifyAuth, (req, res) => {
  res.send(userInfo(req.user));
});

// ----- Pet endpoints (owners) -----

apiRouter.get('/pets', verifyAuth, verifyOwner, async (req, res) => {
  res.send(await DB.getPets(req.user.email));
});

apiRouter.post('/pets', verifyAuth, verifyOwner, async (req, res) => {
  const { name, species, breed, birthday, weight } = req.body;
  if (!name) {
    res.status(400).send({ msg: 'Pet name is required' });
    return;
  }
  const clinicId = findClinic(req.body.clinicId) ? req.body.clinicId : null;
  const pet = { id: uuid.v4(), owner: req.user.email, name, species, breed, birthday, weight, clinicId };
  res.send(await DB.addPet(pet));
  broadcast({ type: 'activity', message: `Someone just added a new ${describeSpecies(species)}` }, req.user.email);
  if (clinicId) {
    sendToClinic(clinicId, { type: 'notify', message: `New patient: ${pet.name} (${pet.species || 'pet'}) joined your clinic` });
    sendToClinic(clinicId, { type: 'clinic-changed' });
  }
});

// Pick (or clear) the clinic that cares for a pet. That clinic can then see the pet's records.
apiRouter.put('/pets/:id/clinic', verifyAuth, verifyOwner, async (req, res) => {
  const pet = await DB.getPet(req.user.email, req.params.id);
  if (!pet) {
    res.status(404).send({ msg: 'Pet not found' });
    return;
  }
  const clinicId = req.body.clinicId || null;
  if (clinicId && !findClinic(clinicId)) {
    res.status(400).send({ msg: 'Unknown clinic' });
    return;
  }
  const updated = await DB.setPetClinic(req.user.email, pet.id, clinicId);
  res.send(updated);
  if (clinicId && clinicId !== pet.clinicId) {
    sendToClinic(clinicId, { type: 'notify', message: `New patient: ${pet.name} (${pet.species || 'pet'}) joined your clinic` });
  }
  sendToClinic(clinicId, { type: 'clinic-changed' });
  sendToClinic(pet.clinicId, { type: 'clinic-changed' });
});

// ----- Log entry endpoints (owners) -----

apiRouter.get('/entries', verifyAuth, verifyOwner, async (req, res) => {
  res.send(await DB.getEntries(req.user.email));
});

apiRouter.post('/entries', verifyAuth, verifyOwner, async (req, res) => {
  const { petId, date, weight, meal, calories } = req.body;
  const pet = await DB.getPet(req.user.email, petId);
  if (!pet) {
    res.status(404).send({ msg: 'Pet not found' });
    return;
  }
  const entry = { id: uuid.v4(), owner: req.user.email, petId, date, weight, meal, calories };
  res.send(await DB.addEntry(entry));
  broadcast({ type: 'activity', message: `Someone just logged ${describeEntry(entry)} for their ${describeSpecies(pet.species)}` }, req.user.email);
  // The pet's clinic sees home logs live
  sendToClinic(pet.clinicId, { type: 'patient-log', petId: pet.id, message: `${pet.name}'s owner logged ${describeEntry(entry)}` });
});

// ----- Vet visits -----
// Owners request appointments. Vets confirm, reschedule, cancel, or complete them.
// Completing a visit records weight, temperature, diagnosis, vaccines given, and prescriptions.

apiRouter.get('/visits', verifyAuth, async (req, res) => {
  if (req.user.role === 'vet') {
    res.send(await DB.getClinicVisits(req.user.clinicId));
  } else {
    res.send(await DB.getOwnerVisits(req.user.email));
  }
});

apiRouter.post('/visits', verifyAuth, async (req, res) => {
  const { petId, scheduledAt, type, reason } = req.body;
  const isVet = req.user.role === 'vet';
  const pet = isVet ? await DB.getPetById(petId) : await DB.getPet(req.user.email, petId);
  if (!pet || (isVet && pet.clinicId !== req.user.clinicId)) {
    res.status(404).send({ msg: 'Pet not found' });
    return;
  }
  if (!pet.clinicId) {
    res.status(400).send({ msg: `Pick a clinic for ${pet.name} first` });
    return;
  }
  if (!scheduledAt || isNaN(Date.parse(scheduledAt)) || !catalog.visitTypes.includes(type)) {
    res.status(400).send({ msg: 'A date, time, and visit type are required' });
    return;
  }
  const [owner] = await DB.getUsers([pet.owner]);
  const visit = {
    id: uuid.v4(),
    petId: pet.id,
    petName: pet.name,
    species: pet.species,
    owner: pet.owner,
    ownerName: owner?.name || pet.owner,
    clinicId: pet.clinicId,
    scheduledAt: new Date(scheduledAt).toISOString(),
    type,
    reason: (reason || '').slice(0, 200),
    status: isVet ? 'Scheduled' : 'Requested',
    vetName: isVet ? req.user.name : null,
    createdAt: new Date().toISOString(),
  };
  res.send(await DB.addVisit(visit));

  if (isVet) {
    sendToUser(visit.owner, { type: 'notify', message: `${findClinic(visit.clinicId).name} booked a ${type} visit for ${pet.name}` });
  } else {
    sendToClinic(visit.clinicId, { type: 'notify', message: `New appointment request: ${pet.name} (${type})` });
  }
  sendVisitChanged(visit);
});

apiRouter.put('/visits/:id', verifyAuth, async (req, res) => {
  const visit = await DB.getVisit(req.params.id);
  const isVet = req.user.role === 'vet';
  const allowed = visit && (isVet ? visit.clinicId === req.user.clinicId : visit.owner === req.user.email);
  if (!allowed) {
    res.status(404).send({ msg: 'Visit not found' });
    return;
  }
  const { action } = req.body;
  const open = ['Requested', 'Scheduled'].includes(visit.status);
  let changes;
  let ownerMessage;

  if (action === 'cancel' && open) {
    changes = { status: 'Cancelled' };
    ownerMessage = `Your ${visit.type} visit for ${visit.petName} was cancelled by the clinic`;
  } else if (isVet && action === 'confirm' && open) {
    changes = { status: 'Scheduled', vetName: req.user.name };
    if (req.body.scheduledAt && !isNaN(Date.parse(req.body.scheduledAt))) {
      changes.scheduledAt = new Date(req.body.scheduledAt).toISOString();
    }
    ownerMessage = `Dr. ${req.user.name} confirmed ${visit.petName}'s ${visit.type} visit for ${new Date(changes.scheduledAt || visit.scheduledAt).toLocaleString('en-US', { timeZone: 'America/Denver', dateStyle: 'medium', timeStyle: 'short' })}`;
  } else if (isVet && action === 'complete' && visit.status !== 'Cancelled') {
    changes = completeVisit(req.body, req.user);
    ownerMessage = `Dr. ${req.user.name} finished ${visit.petName}'s visit: ${changes.diagnosis || 'see the details in Vet Care'}`;
  } else {
    res.status(400).send({ msg: 'That change is not allowed for this visit' });
    return;
  }

  const updated = await DB.updateVisit(visit.id, changes);
  res.send(updated);

  if (isVet) {
    sendToUser(visit.owner, { type: 'notify', message: ownerMessage });
  } else {
    sendToClinic(visit.clinicId, { type: 'notify', message: `${visit.ownerName} cancelled ${visit.petName}'s ${visit.type} visit` });
  }
  sendVisitChanged(updated);
});

// Builds the fields saved when a vet completes a visit
function completeVisit(body, vet) {
  const today = new Date();
  // Dates are in Utah time (the server itself runs on UTC)
  const givenOn = today.toLocaleDateString('en-CA', { timeZone: 'America/Denver' });
  const vaccinations = (body.vaccines || [])
    .map((name) => catalog.vaccines.find((v) => v.name === name))
    .filter(Boolean)
    .map((v) => {
      const due = new Date(givenOn + 'T12:00:00Z');
      due.setUTCMonth(due.getUTCMonth() + v.boosterMonths);
      return { name: v.name, givenOn, nextDue: due.toISOString().slice(0, 10) };
    });
  const prescriptions = (body.prescriptions || [])
    .filter((p) => catalog.medications.some((m) => m.name === p.medication))
    .map((p) => ({
      medication: p.medication,
      dose: String(p.dose || '').slice(0, 30),
      frequency: String(p.frequency || '').slice(0, 40),
      days: Math.max(1, Math.min(365, Number(p.days) || 7)),
      instructions: String(p.instructions || '').slice(0, 200),
      startDate: givenOn,
    }));
  const number = (v) => (v === '' || v === undefined || v === null || isNaN(Number(v)) ? null : Number(v));
  return {
    status: 'Completed',
    vetName: vet.name,
    completedAt: today.toISOString(),
    weight: number(body.weight),
    temperature: number(body.temperature),
    diagnosis: String(body.diagnosis || '').slice(0, 200),
    notes: String(body.notes || '').slice(0, 1000),
    vaccinations,
    prescriptions,
  };
}

// Tells the owner and the clinic to reload their visit lists
function sendVisitChanged(visit) {
  sendToUser(visit.owner, { type: 'visits-changed' });
  sendToClinic(visit.clinicId, { type: 'visits-changed' });
}

// ----- Clinic endpoints (vets) -----

// Patients are pets whose owners picked this clinic
apiRouter.get('/clinic/patients', verifyAuth, verifyVet, async (req, res) => {
  const pets = await DB.getClinicPets(req.user.clinicId);
  const owners = await DB.getUsers([...new Set(pets.map((p) => p.owner))]);
  res.send(pets.map((p) => ({ ...p, ownerName: owners.find((o) => o.email === p.owner)?.name || p.owner })));
});

// One patient's home logs and visits
apiRouter.get('/clinic/patients/:id', verifyAuth, verifyVet, async (req, res) => {
  const pet = await DB.getPetById(req.params.id);
  if (!pet || pet.clinicId !== req.user.clinicId) {
    res.status(404).send({ msg: 'Patient not found' });
    return;
  }
  const [owner] = await DB.getUsers([pet.owner]);
  const visits = (await DB.getClinicVisits(req.user.clinicId)).filter((v) => v.petId === pet.id);
  res.send({ pet: { ...pet, ownerName: owner?.name || pet.owner }, entries: await DB.getPetEntries(pet.id), visits });
});

// ----- Anonymized activity messages for the WebSocket feed -----

function describeSpecies(species) {
  const emoji = { Dog: '🐕', Cat: '🐈', Rabbit: '🐇', Bird: '🐦', Reptile: '🦎' }[species];
  return emoji ? `${emoji} ${species.toLowerCase()}` : 'pet';
}

function describeEntry(entry) {
  const parts = [];
  if (entry.weight) parts.push('a weight');
  if (entry.meal) parts.push('a meal');
  if (entry.calories) parts.push('calories');
  if (parts.length === 0) return 'an entry';
  if (parts.length === 1) return parts[0];
  return parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
}

// ----- Breed info from a third-party API (restricted) -----

// Breed list from https://dogapi.dog, loaded once and then cached
let breedCache = null;

async function getBreeds() {
  if (!breedCache) {
    let breeds = [];
    let page = 1;
    let lastPage = 1;
    do {
      const response = await fetch(`https://dogapi.dog/api/v2/breeds?page[number]=${page}`);
      const body = await response.json();
      breeds = breeds.concat(body.data);
      lastPage = body.meta.pagination.last;
      page++;
    } while (page <= lastPage);
    breedCache = breeds;
  }
  return breedCache;
}

apiRouter.get('/breed', verifyAuth, async (req, res, next) => {
  try {
    const name = (req.query.name || '').trim().toLowerCase();
    const breeds = await getBreeds();
    const breed =
      breeds.find((b) => b.attributes.name.toLowerCase() === name) ||
      breeds.find((b) => b.attributes.name.toLowerCase().includes(name));

    if (!name || !breed) {
      res.status(404).send({ msg: `No breed info found for "${req.query.name}"` });
      return;
    }

    const info = breed.attributes;
    const toLbs = (kg) => Math.round(kg * 2.2);
    const minKg = Math.min(info.male_weight.min, info.female_weight.min);
    const maxKg = Math.max(info.male_weight.max, info.female_weight.max);
    res.send({
      name: info.name,
      description: info.description,
      minWeight: toLbs(minKg),
      maxWeight: toLbs(maxKg),
      lifeMin: info.life.min,
      lifeMax: info.life.max,
    });
  } catch (err) {
    next(err);
  }
});

// Default error handler
app.use(function (err, req, res, next) {
  res.status(500).send({ type: err.name, message: err.message });
});

// Send the frontend for any other path so React Router can handle it
app.use((_req, res) => {
  res.sendFile('index.html', { root: 'public' });
});

async function createUser(email, password, profile) {
  const passwordHash = await bcrypt.hash(password, 10);
  const user = {
    email: email,
    password: passwordHash,
    token: uuid.v4(),
    role: profile.role,
    name: profile.name || email,
    clinicId: profile.clinicId,
  };
  await DB.addUser(user);
  return user;
}

async function findUser(field, value) {
  if (!value) return null;
  if (field === 'token') {
    return DB.getUserByToken(value);
  }
  return DB.getUser(value);
}

function setAuthCookie(res, authToken) {
  res.cookie(authCookieName, authToken, {
    maxAge: 1000 * 60 * 60 * 24 * 7,
    secure: true,
    httpOnly: true,
    sameSite: 'strict',
  });
}

const httpService = app.listen(port, () => {
  console.log(`Listening on port ${port}`);
});

// WebSocket server for the Live Activity feed shares the same port
peerProxy(httpService, authCookieName);
