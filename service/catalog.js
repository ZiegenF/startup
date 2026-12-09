// Reference data shared by the service and the frontend (same sample data as my IS 302 project).
// Clinics are made up.

const clinics = [
  { id: 'bluebell', name: 'Bluebell Animal Hospital', city: 'Provo', phone: '801-555-0201' },
  { id: 'canyon-creek', name: 'Canyon Creek Veterinary', city: 'Orem', phone: '801-555-0202' },
  { id: 'harbor-lane', name: 'Harbor Lane Pet Clinic', city: 'Lehi', phone: '385-555-0203' },
  { id: 'juniper-ridge', name: 'Juniper Ridge Vet Center', city: 'American Fork', phone: '801-555-0204' },
  { id: 'willow-bend', name: 'Willow Bend Animal Care', city: 'Springville', phone: '801-555-0205' },
  { id: 'red-rock', name: 'Red Rock Pet Hospital', city: 'Spanish Fork', phone: '801-555-0206' },
  { id: 'aspen-grove', name: 'Aspen Grove Veterinary', city: 'Pleasant Grove', phone: '385-555-0207' },
  { id: 'small-wonders', name: 'Small Wonders Exotic Vets', city: 'Orem', phone: '801-555-0208' },
  { id: 'timber-trail', name: 'Timber Trail Animal Clinic', city: 'Payson', phone: '801-555-0209' },
  { id: 'lakeview', name: 'Lakeview Companion Care', city: 'Saratoga Springs', phone: '385-555-0210' },
];

// boosterMonths = how long until the next dose is due
const vaccines = [
  { name: 'Rabies (Canine)', species: 'Dog', boosterMonths: 36, core: true },
  { name: 'DHPP', species: 'Dog', boosterMonths: 36, core: true },
  { name: 'Bordetella', species: 'Dog', boosterMonths: 12, core: false },
  { name: 'Leptospirosis', species: 'Dog', boosterMonths: 12, core: false },
  { name: 'Canine Influenza', species: 'Dog', boosterMonths: 12, core: false },
  { name: 'Lyme Disease', species: 'Dog', boosterMonths: 12, core: false },
  { name: 'Rabies (Feline)', species: 'Cat', boosterMonths: 12, core: true },
  { name: 'FVRCP', species: 'Cat', boosterMonths: 36, core: true },
  { name: 'FeLV', species: 'Cat', boosterMonths: 12, core: false },
  { name: 'RHDV2', species: 'Rabbit', boosterMonths: 12, core: true },
];

const medications = [
  { name: 'Carprofen', use: 'NSAID pain reliever' },
  { name: 'Oclacitinib', use: 'Anti-itch' },
  { name: 'Amoxicillin-Clavulanate', use: 'Antibiotic' },
  { name: 'Gabapentin', use: 'Pain / anxiety' },
  { name: 'Sarolaner Combo', use: 'Flea, tick & heartworm' },
  { name: 'Selamectin', use: 'Parasite preventive' },
  { name: 'Metronidazole', use: 'Antibiotic / GI' },
  { name: 'Prednisolone', use: 'Corticosteroid' },
  { name: 'Maropitant', use: 'Anti-nausea' },
  { name: 'Meloxicam', use: 'NSAID pain reliever' },
  { name: 'Methimazole', use: 'Thyroid medication' },
];

const visitTypes = ['Wellness', 'Sick', 'Follow-up', 'Dental', 'Emergency', 'Surgery'];

module.exports = { clinics, vaccines, medications, visitTypes };
