const { MongoClient } = require('mongodb');
const config = require('./dbConfig.json');

// Connect to MongoDB Atlas using the credentials in dbConfig.json (not committed to GitHub)
const url = `mongodb+srv://${config.userName}:${config.password}@${config.hostname}`;
const client = new MongoClient(url);
const db = client.db('petvitals');

const userCollection = db.collection('user');
const petCollection = db.collection('pet');
const entryCollection = db.collection('entry');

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

// ----- Log entries -----

function getEntries(owner) {
  return entryCollection.find({ owner: owner }, hideId).toArray();
}

async function addEntry(entry) {
  await entryCollection.insertOne({ ...entry });
  return entry;
}

module.exports = {
  getUser,
  getUserByToken,
  addUser,
  updateUserToken,
  clearUserToken,
  getPets,
  getPet,
  addPet,
  getEntries,
  addEntry,
};
