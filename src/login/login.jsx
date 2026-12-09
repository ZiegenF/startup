import React from 'react';
import { useNavigate } from 'react-router-dom';
import { createAccount, loginAccount, loadCatalog } from '../petData';

export function Login({ user, home, onLogin, onLogout }) {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState('');
  // 'login' for existing users, 'create' for new accounts
  const [mode, setMode] = React.useState('login');
  const creating = mode === 'create';

  // Extra fields when creating an account
  const [role, setRole] = React.useState('owner');
  const [name, setName] = React.useState('');
  const [clinicId, setClinicId] = React.useState('');
  const [clinics, setClinics] = React.useState([]);

  const navigate = useNavigate();

  React.useEffect(() => {
    loadCatalog().then((c) => setClinics(c.clinics)).catch(() => {});
  }, []);

  function goHome(u) {
    onLogin(u);
    navigate(u.role === 'vet' ? '/clinic' : '/dashboard');
  }

  // The service checks the password and sets an auth cookie
  async function loginUser(e) {
    e.preventDefault();
    try {
      goHome(await loginAccount(email, password));
    } catch (err) {
      setError(err.message);
    }
  }

  async function createUser(e) {
    e.preventDefault();
    try {
      goHome(await createAccount(email, password, { role, name, clinicId: role === 'vet' ? clinicId : undefined }));
    } catch (err) {
      setError(err.message);
    }
  }

  function logoutUser() {
    onLogout();
    setEmail('');
    setPassword('');
  }

  const isVet = creating && role === 'vet';
  const canSubmit = email && password && (!isVet || (name && clinicId));

  return (
    <main className="landing page-fade">
      <section className="landing-hero">
        <div className="container">
          <div className="row align-items-center g-4 g-lg-5">
            <div className="col-lg-6">
              <span className="eyebrow">For pet owners &amp; veterinarians</span>
              <h2 className="landing-title">
                Your pet's health, <span>shared with your vet.</span>
              </h2>
              <p className="landing-lead">
                Log weight, meals, and calories at home. Your clinic sees the same records, books visits, and tracks
                vaccines and prescriptions, and everyone gets updates the moment something changes.
              </p>
              <ul className="hero-points">
                <li>Daily logs and weight trends for every pet</li>
                <li>Appointments, vaccine reminders, and prescriptions</li>
                <li>Live updates between home and the clinic</li>
              </ul>
              <a className="github-callout" href="https://github.com/ZiegenF/startup">View the code on GitHub →</a>
            </div>

            <div className="col-lg-5 offset-lg-1">
          {user ? (
            <section className="pv-card auth-card text-center">
              <h2 className="h4 mb-3">Welcome back, {user.role === 'vet' ? `Dr. ${user.name}` : user.name}!</h2>
              <div className="d-flex gap-2">
                <button type="button" className="btn btn-pv flex-fill" onClick={() => navigate(home)}>
                  {user.role === 'vet' ? 'Go to Clinic' : 'Go to Dashboard'}
                </button>
                <button type="button" className="btn btn-outline-secondary flex-fill" onClick={logoutUser}>
                  Logout
                </button>
              </div>
            </section>
          ) : (
            <form className="pv-card auth-card" onSubmit={creating ? createUser : loginUser}>
              <h2 className="h4 mb-1">{creating ? 'Create your account' : 'Welcome back'}</h2>
              <p className="text-muted small mb-3">{creating ? 'Free for pet owners and clinics.' : 'Sign in to PetVitals.'}</p>

              {creating && (
                <div className="role-toggle mb-3" role="group" aria-label="Account type">
                  <button type="button" className={role === 'owner' ? 'active' : ''} onClick={() => setRole('owner')}>
                    🏠 Pet owner
                  </button>
                  <button type="button" className={role === 'vet' ? 'active' : ''} onClick={() => setRole('vet')}>
                    🩺 Veterinarian
                  </button>
                </div>
              )}

              {creating && (
                <div className="mb-3">
                  <label htmlFor="displayName" className="form-label">
                    {role === 'vet' ? 'Your name (shown as Dr. …)' : 'Your name'}
                  </label>
                  <input type="text" id="displayName" className="form-control" placeholder={role === 'vet' ? 'Rivera' : 'Sam Taylor'}
                    value={name} onChange={(e) => { setName(e.target.value); setError(''); }} />
                </div>
              )}

              {isVet && (
                <div className="mb-3">
                  <label htmlFor="clinic" className="form-label">Your clinic</label>
                  <select id="clinic" className="form-select" value={clinicId} onChange={(e) => setClinicId(e.target.value)}>
                    <option value="">Choose a clinic…</option>
                    {clinics.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.city})</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="mb-3">
                <label htmlFor="username" className="form-label">Username</label>
                <input
                  type="text"
                  id="username"
                  className="form-control"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(''); }}
                />
              </div>
              <div className="mb-3">
                <label htmlFor="password" className="form-label">Password</label>
                <input
                  type="password"
                  id="password"
                  className="form-control"
                  placeholder={creating ? 'choose a password' : 'password'}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(''); }}
                />
              </div>
              {error && <p className="text-danger">{error}</p>}
              <button type="submit" className="btn btn-pv w-100" disabled={!canSubmit}>
                {creating ? 'Create account' : 'Sign in'}
              </button>
              <p className="text-center mt-3 mb-0">
                {creating ? 'Already have an account? ' : "Don't have an account? "}
                <button type="button" className="btn btn-link p-0 align-baseline" onClick={() => { setMode(creating ? 'login' : 'create'); setError(''); }}>
                  {creating ? 'Log in' : 'Create one'}
                </button>
              </p>
            </form>
          )}
            </div>
          </div>
        </div>
      </section>

      <section className="container landing-features">
        <div className="row g-4">
          <div className="col-md-4">
            <div className="feature-card">
              <div className="feature-icon">🏠</div>
              <h3>For pet owners</h3>
              <p>Track every pet in one place, see weight trends, and request appointments without a phone call.</p>
            </div>
          </div>
          <div className="col-md-4">
            <div className="feature-card">
              <div className="feature-icon">🩺</div>
              <h3>For veterinarians</h3>
              <p>A clinic dashboard with requests, the day's schedule, vaccines coming due, and each patient's home logs.</p>
            </div>
          </div>
          <div className="col-md-4">
            <div className="feature-card">
              <div className="feature-icon">⚡</div>
              <h3>Always in sync</h3>
              <p>Confirmations, visit results, and new logs show up instantly over WebSocket, with no refreshing.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="container landing-preview">
        <h3>The clinic dashboard</h3>
        <p>Requests, the schedule, and vaccines due, all updating live as owners log in from home.</p>
        <div className="browser-frame">
          <div className="browser-bar"><span></span><span></span><span></span></div>
          <img src="/images/preview-clinic.jpg" alt="PetVitals clinic dashboard showing appointment requests, the schedule, and vaccines due"
            width="1710" height="1035" loading="lazy" />
        </div>
      </section>
    </main>
  );
}
