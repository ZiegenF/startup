import React from 'react';
import { Link } from 'react-router-dom';
import { loadPatients } from '../petData';
import { live } from '../liveSocket';
import { UserBadge } from '../userBadge';

// Vets: every pet whose owner picked this clinic
export function Patients({ user, onLogout }) {
  const [patients, setPatients] = React.useState([]);
  const [search, setSearch] = React.useState('');
  const [loaded, setLoaded] = React.useState(false);

  function reload() {
    loadPatients()
      .then((p) => {
        setPatients(p);
        setLoaded(true);
      })
      .catch((err) => err.status === 401 && onLogout());
  }

  React.useEffect(() => {
    reload();
    // New patients show up live when an owner picks this clinic
    return live.subscribe((msg) => {
      if (msg.type === 'clinic-changed') reload();
    });
  }, []);

  const term = search.trim().toLowerCase();
  const shown = patients.filter((p) =>
    [p.name, p.species, p.breed, p.ownerName].some((field) => (field || '').toLowerCase().includes(term))
  );

  return (
    <main className="container py-4">
      <UserBadge user={user} />
      <section className="pv-card mt-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h2 className="h4 mb-0">Patients at {user.clinic?.name}</h2>
          <input type="search" className="form-control w-auto" placeholder="Search pets or owners" value={search}
            onChange={(e) => setSearch(e.target.value)} aria-label="Search patients" />
        </div>
        {loaded && patients.length === 0 && (
          <p className="mb-0">No patients yet. Pets show up here when their owner picks {user.clinic?.name} on the Vet Care page.</p>
        )}
        {shown.length > 0 && (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-stack">
              <thead>
                <tr>
                  <th>Pet</th>
                  <th>Species</th>
                  <th>Breed</th>
                  <th>Owner</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.name}</strong></td>
                    <td data-label="Species">{p.species}</td>
                    <td data-label="Breed">{p.breed || '—'}</td>
                    <td data-label="Owner">{p.ownerName}</td>
                    <td className="text-end stack-action"><Link className="btn btn-sm btn-pv" to={`/patients/${p.id}`}>Open chart</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
