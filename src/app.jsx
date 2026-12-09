import React from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import './app.css';

import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import Toast from 'react-bootstrap/Toast';
import ToastContainer from 'react-bootstrap/ToastContainer';
import { Login } from './login/login';
import { Dashboard } from './dashboard/dashboard';
import { History } from './history/history';
import { VetCare } from './care/vetCare';
import { Clinic } from './clinic/clinic';
import { Patients } from './clinic/patients';
import { PatientDetail } from './clinic/patientDetail';
import { About } from './about/about';
import { getMe, logoutAccount } from './petData';
import { live } from './liveSocket';
import { Logo } from './logo';
import { TabBar } from './tabBar';

export default function App() {
  // The logged in user: { email, name, role: 'owner' | 'vet', clinic }
  const [user, setUser] = React.useState(null);
  const [checking, setChecking] = React.useState(true);
  const [toasts, setToasts] = React.useState([]);

  const isOwner = user?.role === 'owner';
  const isVet = user?.role === 'vet';
  const home = isVet ? '/clinic' : '/dashboard';

  // The auth cookie survives a page refresh, so ask the service who is logged in
  React.useEffect(() => {
    getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  // Open the WebSocket while someone is logged in
  React.useEffect(() => {
    if (!user) return;
    live.connect();
    return () => live.disconnect();
  }, [user?.email]);

  // Messages meant for you pop up in the corner
  React.useEffect(() => {
    return live.subscribe((msg) => {
      if (msg.type === 'notify') {
        const toast = { id: Date.now() + Math.random(), message: msg.message };
        setToasts((prev) => [...prev, toast].slice(-4));
        setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== toast.id)), 8000);
      }
    });
  }, []);

  // Leave room at the bottom of the page for the phone tab bar
  React.useEffect(() => {
    document.body.classList.toggle('has-tab-bar', !!user);
  }, [user]);

  function logout() {
    logoutAccount().catch(() => {});
    setUser(null);
  }

  const owner = (page) => (isOwner ? page : <Navigate to="/" />);
  const vet = (page) => (isVet ? page : <Navigate to="/" />);

  return (
    <BrowserRouter>
      <header>
        <div className="container header-inner">
          <h1 className="m-0">
            <NavLink to="/" className="logo-link" aria-label="PetVitals home"><Logo /></NavLink>
          </h1>
          <nav className={`site-nav ${user ? 'hide-on-phone' : ''}`}>
            <NavLink to="/" end>Home</NavLink>
            {isOwner && <NavLink to="/dashboard">Dashboard</NavLink>}
            {isOwner && <NavLink to="/history">History</NavLink>}
            {isOwner && <NavLink to="/care">Vet Care</NavLink>}
            {isVet && <NavLink to="/clinic">Clinic</NavLink>}
            {isVet && <NavLink to="/patients">Patients</NavLink>}
            <NavLink to="/about">About</NavLink>
          </nav>
        </div>
      </header>

      {checking ? (
        // Blank while we check the login (usually a split second) so the page doesn't flash
        <main aria-busy="true"></main>
      ) : (
        <Routes>
          <Route path="/" element={<Login user={user} home={home} onLogin={setUser} onLogout={logout} />} />
          <Route path="/dashboard" element={owner(<Dashboard user={user} onLogout={logout} />)} />
          <Route path="/history" element={owner(<History user={user} onLogout={logout} />)} />
          <Route path="/care" element={owner(<VetCare user={user} onLogout={logout} />)} />
          <Route path="/clinic" element={vet(<Clinic user={user} onLogout={logout} />)} />
          <Route path="/patients" element={vet(<Patients user={user} onLogout={logout} />)} />
          <Route path="/patients/:petId" element={vet(<PatientDetail user={user} onLogout={logout} />)} />
          <Route path="/about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      )}

      <ToastContainer position="bottom-end" className="p-3 position-fixed pv-toasts" style={{ zIndex: 1040 }}>
        {toasts.map((t) => (
          <Toast key={t.id} onClose={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))} className="pv-toast">
            <Toast.Header>
              <strong className="me-auto">🔔 PetVitals</strong>
              <small>just now</small>
            </Toast.Header>
            <Toast.Body>{t.message}</Toast.Body>
          </Toast>
        ))}
      </ToastContainer>

      {user && <TabBar role={user.role} />}

      <footer>
        <p className="mb-1">Ziegen Farley · clinics and vets are sample data</p>
        <a href="https://github.com/ZiegenF/startup">GitHub</a>
      </footer>
    </BrowserRouter>
  );
}

function NotFound() {
  return (
    <main className="container py-4">
      <section className="pv-card">
        <h2>404: Page not found</h2>
      </section>
    </main>
  );
}
