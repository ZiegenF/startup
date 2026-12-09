import React from 'react';

export function About() {
  return (
    <main className="container py-4">
      <section className="pv-card">
        <div className="about-row">
          <img src="/images/pet.jpg" alt="A happy pet" />
          <div className="about-text">
            <h2 className="h3">About PetVitals</h2>
            <p>
              PetVitals helps pet owners keep track of their pet's health. Log weight, meals, and calories each day,
              and watch the trends over time so you can spot changes early. Your vet clinic sees the same logs, so
              home care and vet care finally live in one place.
            </p>
            <h3 className="h5">Features</h3>
            <ul>
              <li>Separate accounts for pet owners and veterinarians</li>
              <li>Daily weight, meal, and calorie logs</li>
              <li>History and weight trend charts</li>
              <li>Breed info with healthy weight ranges</li>
              <li>Request vet appointments and get notified the moment they're confirmed</li>
              <li>Visit records with diagnoses, vaccinations (with due dates), and prescriptions</li>
              <li>A clinic dashboard where vets see requests, their schedule, and owners' home logs live</li>
              <li>Live activity from other PetVitals users</li>
            </ul>
            <p className="small text-muted mb-0">
              Clinics, vaccines, and medications are sample data from my IS 302 database project. PetVitals is a class
              project, not real medical advice.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}