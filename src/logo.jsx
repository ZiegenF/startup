import React from 'react';

// PetVitals logo: a paw print in a rounded badge with a heartbeat line
export function Logo() {
  return (
    <span className="logo">
      <svg className="logo-mark" viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="11" fill="white" />
        <g fill="#13897a">
          <ellipse cx="13" cy="14" rx="3" ry="3.8" />
          <ellipse cx="20" cy="11.5" rx="3" ry="3.8" />
          <ellipse cx="27" cy="14" rx="3" ry="3.8" />
          <path d="M20 18.5c-4.6 0-8.2 4.3-8.2 7.6 0 2.4 1.9 3.5 4.2 3.2 1.6-.2 2.6-.8 4-.8s2.4.6 4 .8c2.3.3 4.2-.8 4.2-3.2 0-3.3-3.6-7.6-8.2-7.6z" />
        </g>
        <path d="M4 33h8l2.2-3.5 3 6 2.6-4.5H36" fill="none" stroke="#3cc08a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>PetVitals</span>
    </span>
  );
}
