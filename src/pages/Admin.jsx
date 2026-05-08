import { useState, useEffect } from 'react';
import { useAuth, getCompanies, getUsers, createCompany, createUser, deleteUser, deleteCompany } from '@/lib/AuthContext';
import { useNavigate } from 'react-router-dom';

export default function Admin() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [companies, setCompanies] = useState([]);
  const [users, setUsers] = useState([]);

  // New company form
  const [newCompanyName, setNewCompanyName] = useState('');

  // New user form
  const [newUser, setNewUser] = useState({ full_name: '', email: '', password: '', company_id: '', role: 'user' });

  const [tab, setTab] = useState('companies');

  const refresh = () => {
    setCompanies(getCompanies());
    setUsers(getUsers());
  };

  useEffect(() => { refresh(); }, []);

  const handleAddCompany = (e) => {
    e.preventDefault();
    if (!newCompanyName.trim()) return;
    createCompany(newCompanyName.trim());
    setNewCompanyName('');
    refresh();
  };

  const handleAddUser = (e) => {
    e.preventDefault();
    if (!newUser.full_name || !newUser.email || !newUser.password || !newUser.company_id) return;
    const result = createUser(newUser);
    if (result?.error) { alert(result.error); return; }
    setNewUser({ full_name: '', email: '', password: '', company_id: '', role: 'user' });
    refresh();
  };

  const handleDeleteUser = (id) => {
    if (confirm('Delete this user?')) { deleteUser(id); refresh(); }
  };

  const handleDeleteCompany = (id) => {
    if (confirm('Delete this company and all its users?')) { deleteCompany(id); refresh(); }
  };

  const companyName = (id) => companies.find(c => c.id === id)?.name || id;

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Header */}
      <header className="border-b border-slate-800 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold">Admin Panel</h1>
          <p className="text-xs text-slate-400 mt-0.5">Manage companies and users</p>
        </div>
        <div className="flex items-center gap-3">
          {user && <span className="text-xs text-slate-400">Logged in as {user.full_name}</span>}
          <button onClick={() => navigate('/SOPList')} className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 rounded-lg">
            Back to App
          </button>
          <button onClick={() => { logout(); navigate('/login'); }} className="text-xs bg-red-900/50 hover:bg-red-900 border border-red-800 text-red-300 px-3 py-1.5 rounded-lg">
            Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        {/* Tabs */}
        <div className="flex gap-2 mb-8">
          {['companies', 'users'].map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-colors ${tab === t ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}>
              {t} ({t === 'companies' ? companies.length : users.length})
            </button>
          ))}
        </div>

        {/* Companies Tab */}
        {tab === 'companies' && (
          <div className="space-y-6">
            {/* Add company */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h2 className="text-sm font-semibold mb-4 text-slate-300">Add New Company</h2>
              <form onSubmit={handleAddCompany} className="flex gap-3">
                <input
                  type="text"
                  value={newCompanyName}
                  onChange={e => setNewCompanyName(e.target.value)}
                  placeholder="Company name"
                  className="flex-1 bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2 rounded-lg">
                  Add Company
                </button>
              </form>
            </div>

            {/* Company list */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase">
                    <th className="text-left px-6 py-3">Company Name</th>
                    <th className="text-left px-6 py-3">Users</th>
                    <th className="text-left px-6 py-3">Created</th>
                    <th className="px-6 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {companies.map(c => (
                    <tr key={c.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                      <td className="px-6 py-3 font-medium text-white">{c.name}</td>
                      <td className="px-6 py-3 text-slate-400">{users.filter(u => u.company_id === c.id).length}</td>
                      <td className="px-6 py-3 text-slate-500">{new Date(c.created_date).toLocaleDateString()}</td>
                      <td className="px-6 py-3 text-right">
                        <button onClick={() => handleDeleteCompany(c.id)} className="text-xs text-red-400 hover:text-red-300">
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {companies.length === 0 && (
                    <tr><td colSpan={4} className="px-6 py-8 text-center text-slate-500">No companies yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Users Tab */}
        {tab === 'users' && (
          <div className="space-y-6">
            {/* Add user */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h2 className="text-sm font-semibold mb-4 text-slate-300">Add New User</h2>
              <form onSubmit={handleAddUser} className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={newUser.full_name}
                  onChange={e => setNewUser({ ...newUser, full_name: e.target.value })}
                  placeholder="Full name"
                  className="bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="email"
                  value={newUser.email}
                  onChange={e => setNewUser({ ...newUser, email: e.target.value })}
                  placeholder="Email"
                  className="bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="password"
                  value={newUser.password}
                  onChange={e => setNewUser({ ...newUser, password: e.target.value })}
                  placeholder="Password"
                  className="bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <select
                  value={newUser.company_id}
                  onChange={e => setNewUser({ ...newUser, company_id: e.target.value })}
                  className="bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select company</option>
                  {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select
                  value={newUser.role}
                  onChange={e => setNewUser({ ...newUser, role: e.target.value })}
                  className="bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
                <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2 rounded-lg">
                  Add User
                </button>
              </form>
            </div>

            {/* User list */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase">
                    <th className="text-left px-6 py-3">Name</th>
                    <th className="text-left px-6 py-3">Email</th>
                    <th className="text-left px-6 py-3">Company</th>
                    <th className="text-left px-6 py-3">Role</th>
                    <th className="px-6 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                      <td className="px-6 py-3 font-medium text-white">{u.full_name}</td>
                      <td className="px-6 py-3 text-slate-400">{u.email}</td>
                      <td className="px-6 py-3 text-slate-400">{companyName(u.company_id)}</td>
                      <td className="px-6 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${u.role === 'admin' ? 'bg-purple-900/50 text-purple-300' : 'bg-slate-800 text-slate-400'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right">
                        <button onClick={() => handleDeleteUser(u.id)} className="text-xs text-red-400 hover:text-red-300">
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-500">No users yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
