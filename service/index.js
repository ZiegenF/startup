const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const express = require('express');
const uuid = require('uuid');
const DB = require('./database.js');
const { peerProxy, broadcast } = require('./peerProxy.js');
const app = express();

const authCookieName = 'token';

// Users, pets, and log entries are stored in MongoDB (see database.js).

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

// ----- Auth endpoints -----

// Create a new user
apiRouter.post('/auth/create', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).send({ msg: 'Username and password are required' });
  } else if (await findUser('email', email)) {
    res.status(409).send({ msg: 'That username is already taken' });
  } else {
    const user = await createUser(email, password);
    setAuthCookie(res, user.token);
    res.send({ email: user.email });
  }
});

// Login an existing user
apiRouter.post('/auth/login', async (req, res) => {
  const user = await findUser('email', req.body.email);
  if (user && (await bcrypt.compare(req.body.password, user.password))) {
    user.token = uuid.v4();
    await DB.updateUserToken(user.email, user.token);
    setAuthCookie(res, user.token);
    res.send({ email: user.email });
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
    next();
  } else {
    res.status(401).send({ msg: 'Unauthorized' });
  }
}

// ----- Pet endpoints (restricted) -----

apiRouter.get('/pets', verifyAuth, async (req, res) => {
  res.send(await DB.getPets(req.user.email));
});

apiRouter.post('/pets', verifyAuth, async (req, res) => {
  const { name, species, breed, birthday, weight } = req.body;
  if (!name) {
    res.status(400).send({ msg: 'Pet name is required' });
    return;
  }
  const pet = { id: uuid.v4(), owner: req.user.email, name, species, breed, birthday, weight };
  res.send(await DB.addPet(pet));
  broadcast({ type: 'activity', message: `Someone just added a new ${describeSpecies(species)}` }, req.user.email);
});

// ----- Log entry endpoints (restricted) -----

apiRouter.get('/entries', verifyAuth, async (req, res) => {
  res.send(await DB.getEntries(req.user.email));
});

apiRouter.post('/entries', verifyAuth, async (req, res) => {
  const { petId, date, weight, meal, calories } = req.body;
  const pet = await DB.getPet(req.user.email, petId);
  if (!pet) {
    res.status(404).send({ msg: 'Pet not found' });
    return;
  }
  const entry = { id: uuid.v4(), owner: req.user.email, petId, date, weight, meal, calories };
  res.send(await DB.addEntry(entry));
  broadcast({ type: 'activity', message: `Someone just logged ${describeEntry(entry)} for their ${describeSpecies(pet.species)}` }, req.user.email);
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

async function createUser(email, password) {
  const passwordHash = await bcrypt.hash(password, 10);
  const user = {
    email: email,
    password: passwordHash,
    token: uuid.v4(),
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
