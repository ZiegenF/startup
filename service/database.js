const { MongoClient } = require('mongodb');
const config = require('./dbConfig.json');

// Connect to MongoDB Atlas using the credentials in dbConfig.json (not committed to GitHub)
const url = `mongodb+srv://${config.userName}:${config.password}@${config.hostname}`;
const client = new MongoClient(url);
const db = client.db('petvitals');

const userCollection = db.collection('user');
const petCollection = db.collection('pet');
const entryCollection = db.collection('entry');
const visitCollection = db.collection('visit');

// Leave out Mongo's _id field when sending documents to the frontend
const hideId = { projection: { _id: 0 } };

// Make sure we can reach the database before the service starts taking requests
(async function testConnection() {
  try {
    await db.command({ ping: 1 });
    console.log('Connected to MongoDB');
  } catch (ex) {
    console.log(`Unable to connect to database with ${url.replace(config.password, '****')} because ${ex.message}`);
    process.exit(1);
  }
})();

// ----- Users -----

function getUser(email) {
  return userCollection.findOne({ email: email });
}

function getUserByToken(token) {
  return userCollection.findOne({ token: token });
}

async function addUser(user) {
  await userCollection.insertOne(user);
}

async function updateUserToken(email, token) {
  await userCollection.updateOne({ email: email }, { $set: { token: token } });
}

async function clearUserToken(email) {
  await userCollection.updateOne({ email: email }, { $unset: { token: '' } });
}

function getUsers(emails) {
  return userCollection.find({ email: { $in: emails } }, { projection: { _id: 0, email: 1, name: 1 } }).toArray();
}

// ----- Pets -----

function getPets(owner) {
  return petCollection.find({ owner: owner }, hideId).toArray();
}

function getPet(owner, id) {
  return petCollection.findOne({ owner: owner, id: id }, hideId);
}

async function addPet(pet) {
  // insertOne adds an _id to the object, so insert a copy and return the clean one
  await petCollection.insertOne({ ...pet });
  return pet;
}

// Any pet by id, no matter who owns it (the caller checks permissions)
function getPetById(id) {
  return petCollection.findOne({ id: id }, hideId);
}

async function setPetClinic(owner, id, clinicId) {
  await petCollection.updateOne({ owner: owner, id: id }, { $set: { clinicId: clinicId } });
  return getPet(owner, id);
}

// Pets whose owners picked this clinic
function getClinicPets(clinicId) {
  return petCollection.find({ clinicId: clinicId }, hideId).toArray();
}

// ----- Log entries -----

function getEntries(owner) {
  return entryCollection.find({ owner: owner }, hideId).toArray();
}

async function addEntry(entry) {
  await entryCollection.insertOne({ ...entry });
  return entry;
}

function getPetEntries(petId) {
  return entryCollection.find({ petId: petId }, hideId).toArray();
}

// ----- Vet visits (vaccinations and prescriptions are stored inside the visit) -----

function getOwnerVisits(owner) {
  return visitCollection.find({ owner: owner }, hideId).sort({ scheduledAt: 1 }).toArray();
}

function getClinicVisits(clinicId) {
  return visitCollection.find({ clinicId: clinicId }, hideId).sort({ scheduledAt: 1 }).toArray();
}

function getVisit(id) {
  return visitCollection.findOne({ id: id }, hideId);
}

async function addVisit(visit) {
  await visitCollection.insertOne({ ...visit });
  return visit;
}

async function updateVisit(id, changes) {
  await visitCollection.updateOne({ id: id }, { $set: changes });
  return getVisit(id);
}

module.exports = {
  getUser,
  getUserByToken,
  addUser,
  updateUserToken,
  clearUserToken,
  getUsers,
  getPets,
  getPet,
  addPet,
  getPetById,
  setPetClinic,
  getClinicPets,
  getEntries,
  addEntry,
  getPetEntries,
  getOwnerVisits,
  getClinicVisits,
  getVisit,
  addVisit,
  updateVisit,
};
