// Seeds Demo Day accounts. Safe to re-run: it deletes and rebuilds only these accounts' data.
// Run on the server:  scp demo/seedDemo.js to /tmp, then  node /tmp/seedDemo.js "<demo password>"
const path = '/home/ec2-user/services/startup/';
const { MongoClient } = require(path + 'node_modules/mongodb');
const bcrypt = require(path + 'node_modules/bcryptjs');
const crypto = require('crypto');
const config = require(path + 'dbConfig.json');

const PASSWORD = process.argv[2];
const id = () => crypto.randomUUID();
const CLINIC = 'bluebell';

// Mountain time (UTC-7 in winter) → ISO
const mt = (date, time = '12:00') => new Date(`${date}T${time}:00-07:00`).toISOString();
const usDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${m}/${d}/${y}`; };
const addMonths = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
const daysAgo = (n) => { const d = new Date(Date.now() - 7 * 3600e3); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

(async () => {
  const client = new MongoClient(`mongodb+srv://${config.userName}:${config.password}@${config.hostname}`);
  const db = client.db('petvitals');
  const emails = ['dr.rivera', 'sam.taylor', 'jordan.lee'];

  for (const col of ['visit', 'entry', 'pet']) await db.collection(col).deleteMany({ owner: { $in: emails } });
  await db.collection('user').deleteMany({ email: { $in: emails } });

  const hash = await bcrypt.hash(PASSWORD, 10);
  await db.collection('user').insertMany([
    { email: 'dr.rivera', password: hash, role: 'vet', name: 'Rivera', clinicId: CLINIC },
    { email: 'sam.taylor', password: hash, role: 'owner', name: 'Sam Taylor', clinicId: null },
    { email: 'jordan.lee', password: hash, role: 'owner', name: 'Jordan Lee', clinicId: null },
  ]);

  const pet = (owner, name, species, breed, birthday, weight) => ({ id: id(), owner, name, species, breed, birthday, weight, clinicId: CLINIC });
  const bella = pet('sam.taylor', 'Bella', 'Dog', 'Beagle', '2021-04-12', '26.4');
  const milo = pet('sam.taylor', 'Milo', 'Cat', 'Domestic Shorthair', '2019-09-03', '11.2');
  const hazel = pet('sam.taylor', 'Hazel', 'Rabbit', 'Holland Lop', '2023-02-20', '3.6');
  const max = pet('jordan.lee', 'Max', 'Dog', 'Golden Retriever', '2020-07-08', '71');
  await db.collection('pet').insertMany([bella, milo, hazel, max]);

  // Two weeks of home logs, oldest first (Bella slowly losing a little weight)
  const entries = [];
  for (let i = 13; i >= 1; i--) {
    const date = usDate(daysAgo(i));
    entries.push({ id: id(), owner: 'sam.taylor', petId: bella.id, date, weight: (26.4 - (13 - i) * 0.06).toFixed(1), meal: i % 2 ? '1 cup dry food' : '3/4 cup dry + green beans', calories: String(i % 2 ? 380 : 340) });
    if (i % 2 === 0) entries.push({ id: id(), owner: 'sam.taylor', petId: milo.id, date, weight: (11.2 + (i % 4 === 0 ? 0.1 : 0)).toFixed(1), meal: '1 can wet food', calories: '210' });
    if (i % 3 === 0) entries.push({ id: id(), owner: 'jordan.lee', petId: max.id, date, weight: (71 - (13 - i) * 0.1).toFixed(1), meal: '3 cups dry food', calories: '1250' });
  }
  entries.push({ id: id(), owner: 'sam.taylor', petId: hazel.id, date: usDate(daysAgo(3)), weight: '3.6', meal: 'Hay + 1/4 cup pellets', calories: '120' });
  await db.collection('entry').insertMany(entries);

  const base = (p, ownerName) => ({ petId: p.id, petName: p.name, species: p.species, owner: p.owner, ownerName, clinicId: CLINIC, vetName: 'Rivera' });
  const vac = (name, givenOn, months) => ({ name, givenOn, nextDue: addMonths(givenOn, months) });
  const done = (p, ownerName, date, time, type, reason, extra) => ({
    id: id(), ...base(p, ownerName), scheduledAt: mt(date, time), completedAt: mt(date, '11:00'), createdAt: mt(date, '08:00'),
    type, reason, status: 'Completed', vaccinations: [], prescriptions: [], notes: '', ...extra,
  });

  const sickDay = daysAgo(12);
  const visits = [
    // Bella: last year's Bordetella is due soon, core vaccines current, ear infection on antibiotics, follow-up booked
    done(bella, 'Sam Taylor', '2025-12-20', '09:00', 'Wellness', 'Annual checkup', {
      weight: 27.1, temperature: 101.4, diagnosis: 'Healthy, a little overweight', notes: 'Aim for 25-26 lbs. Cut back on treats.',
      vaccinations: [vac('Bordetella', '2025-12-20', 12), vac('Leptospirosis', '2025-12-20', 12)],
    }),
    done(bella, 'Sam Taylor', '2026-06-10', '14:30', 'Wellness', 'Rabies and DHPP boosters', {
      weight: 26.8, temperature: 101.2, diagnosis: 'Healthy', notes: 'Weight trending down nicely.',
      vaccinations: [vac('Rabies (Canine)', '2026-06-10', 36), vac('DHPP', '2026-06-10', 36)],
    }),
    done(bella, 'Sam Taylor', sickDay, '16:00', 'Sick', 'Shaking head, scratching left ear', {
      weight: 26.0, temperature: 102.1, diagnosis: 'Mild ear infection (left)', notes: 'Clean the ear gently each evening. Recheck in about 2 weeks.',
      prescriptions: [{ medication: 'Amoxicillin-Clavulanate', dose: '62.5 mg', frequency: 'Twice a day', days: 21, instructions: 'Give with food', startDate: sickDay }],
    }),
    { id: id(), ...base(bella, 'Sam Taylor'), scheduledAt: mt(daysAgo(-6), '10:00'), createdAt: mt(sickDay, '16:30'), type: 'Follow-up', reason: 'Ear infection recheck', status: 'Scheduled' },

    // Milo: rabies booster is overdue and an appointment request is waiting for the vet
    done(milo, 'Sam Taylor', '2025-11-02', '10:30', 'Wellness', 'Annual checkup', {
      weight: 11.0, temperature: 101.6, diagnosis: 'Healthy', notes: 'Teeth look good.',
      vaccinations: [vac('Rabies (Feline)', '2025-11-02', 12), vac('FVRCP', '2025-11-02', 36)],
    }),
    { id: id(), ...base(milo, 'Sam Taylor'), vetName: null, scheduledAt: mt(daysAgo(-3), '15:00'), createdAt: mt(daysAgo(0), '09:15'), type: 'Wellness', reason: 'Annual checkup and rabies booster', status: 'Requested' },

    // Hazel: current
    done(hazel, 'Sam Taylor', '2026-03-15', '11:00', 'Wellness', 'First checkup', {
      weight: 3.5, temperature: 102.5, diagnosis: 'Healthy', notes: 'Unlimited hay, limit pellets.',
      vaccinations: [vac('RHDV2', '2026-03-15', 12)],
    }),

    // Max: dental booked, arthritis meds
    done(max, 'Jordan Lee', daysAgo(30), '13:00', 'Sick', 'Stiff after walks', {
      weight: 72.4, temperature: 101.0, diagnosis: 'Early hip arthritis', notes: 'Shorter, more frequent walks. Keep weight under 70 lbs.',
      prescriptions: [{ medication: 'Carprofen', dose: '75 mg', frequency: 'Once a day', days: 60, instructions: 'Give with food', startDate: daysAgo(30) }],
      vaccinations: [vac('Rabies (Canine)', daysAgo(30), 36)],
    }),
    { id: id(), ...base(max, 'Jordan Lee'), scheduledAt: mt(daysAgo(-2), '14:00'), createdAt: mt(daysAgo(5), '12:00'), type: 'Dental', reason: 'Cleaning', status: 'Scheduled' },
  ];
  await db.collection('visit').insertMany(visits);

  console.log(`seeded: 3 users, 4 pets, ${entries.length} entries, ${visits.length} visits`);
  await client.close();
})();
