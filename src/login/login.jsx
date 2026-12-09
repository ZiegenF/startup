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
    <main className="container">
      <section className="hero">
        <h2>Your pet's health, shared with your vet</h2>
        <p className="lead">
          Track your dog or cat's weight, meals, and calories at home. Your vet sees the same logs, books visits, and
          records vaccines and prescriptions, and everything updates live.
        </p>
        <p>
          <a className="github-callout" href="https://github.com/ZiegenF/startup">View the code on GitHub →</a>
        </p>
      </section>

      <div className="row justify-content-center">
        <div className="col-12 col-md-8 col-lg-5">
          {user ? (
            <section className="pv-card text-center">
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
            <form className="pv-card" onSubmit={creating ? createUser : loginUser}>
              <h2 className="h4 mb-3">{creating ? 'Create your account' : 'Login'}</h2>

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
                {creating ? 'Create account' : 'Login'}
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
    </main>
  );
}
