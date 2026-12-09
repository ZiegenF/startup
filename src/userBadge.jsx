import React from 'react';

// Shows who is logged in at the top of each page
export function UserBadge({ user }) {
  return (
    <p className="user-badge">
      {user.role === 'vet' ? '🩺 ' : '🏠 '}
      Logged in as: <strong>{user.role === 'vet' ? `Dr. ${user.name}` : user.name}</strong>
      {user.role === 'vet' && user.clinic && <> · {user.clinic.name}</>}
    </p>
  );
}
