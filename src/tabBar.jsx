import React from 'react';
import { NavLink } from 'react-router-dom';

// Simple line icons (24x24) for the phone tab bar
const icons = {
  dashboard: <path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z" />,
  history: <path d="M4 19h16M5 15l4-4 3 3 6-7" />,
  care: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10zM12 9v5M9.5 11.5h5" />,
  clinic: <path d="M4 20V9l8-5 8 5v11zM12 10v6M9 13h6" />,
  patients: <path d="M8 6.5a1.6 2 0 1 0 0 .01M16 6.5a1.6 2 0 1 0 0 .01M5 11a1.5 1.8 0 1 0 0 .01M19 11a1.5 1.8 0 1 0 0 .01M12 12c-3 0-5 3-5 5 0 1.5 1.2 2.2 2.6 2 1-.1 1.6-.5 2.4-.5s1.4.4 2.4.5c1.4.2 2.6-.5 2.6-2 0-2-2-5-5-5z" />,
  about: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.5v.5" />,
};

function Tab({ to, icon, label }) {
  return (
    <NavLink to={to} className="tab">
      <svg viewBox="0 0 24 24" aria-hidden="true">{icons[icon]}</svg>
      <span>{label}</span>
    </NavLink>
  );
}

// On phones, logged in users get an app-style tab bar at the bottom instead of the top menu
export function TabBar({ role }) {
  return (
    <nav className="tab-bar" aria-label="Main">
      {role === 'vet' ? (
        <>
          <Tab to="/clinic" icon="clinic" label="Clinic" />
          <Tab to="/patients" icon="patients" label="Patients" />
        </>
      ) : (
        <>
          <Tab to="/dashboard" icon="dashboard" label="Today" />
          <Tab to="/history" icon="history" label="History" />
          <Tab to="/care" icon="care" label="Vet Care" />
        </>
      )}
      <Tab to="/about" icon="about" label="About" />
    </nav>
  );
}
