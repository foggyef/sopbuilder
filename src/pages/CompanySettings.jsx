import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, getUsers, createUser, deleteUser, getInviteCodes, generateInviteCode, revokeInviteCode } from '@/lib/AuthContext';

export default function CompanySettings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('employees');

  // Employees state
  const [employees, setEmployees] = useState(() => getUsers().filter(u => u.company_id === user?.company_id));
  const [empForm, setEmpForm] = useState({ full_name: '', email: '', password: '', role: 'user' });
  const [empError, setEmpError] = useState('');
  const [empSuccess, setEmpSuccess] = useState('');

  // Invite codes state
  const [codes, setCodes] = useState(() => getInviteCodes().filter(c => c.company_id === user?.company_id));
  const [copyText, setCopyText] = useState('');

  const refreshEmployees = () => {
    setEmployees(getUsers().filter(u => u.company_id === user?.company_id));
  };

  const refreshCodes = () => {
    setCodes(getInviteCodes().filter(c => c.company_id === user?.company_id));
  };

  const handleAddEmployee = (e) => {
    e.preventDefault();
    setEmpError('');
    setEmpSuccess('');

    const allUsers = getUsers();
    if (allUsers.find(u => u.email === empForm.email)) {
      setEmpError('An account with this email already exists');
      return;
    }

    createUser({
      full_name: empForm.full_name,
      email: empForm.email,
      password: empForm.password,
      role: empForm.role,
      company_id: user.company_id,
    });

    setEmpSuccess(`${empForm.full_name} has been added`);
    setEmpForm({ full_name: '', email: '', password: '', role: 'user' });
    refreshEmployees();
  };

  const handleDeleteEmployee = (userId) => {
    deleteUser(userId);
    refreshEmployees();
  };

  const handleGenerateCode = () => {
    generateInviteCode(user.company_id);
    refreshCodes();
  };

  const handleRevokeCode = (code) => {
    revokeInviteCode(code);
    refreshCodes();
  };

  const joinUrl = window.location.origin + '/join';

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopyText(text);
      setTimeout(() => setCopyText(''), 2000);
    });
  };

  const isExpired = (expires_at) => new Date(expires_at) < new Date();

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-8">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Company Settings</h1>
            <p className="text-slate-400 text-sm mt-1">{user?.company_name}</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => navigate('/SOPList')}
              className="text-sm text-slate-400 hover:text-white border border-slate-700 hover:border-slate-500 rounded-lg px-4 py-2 transition-colors"
            >
              Back
            </button>
            <button
              onClick={() => { logout(); navigate('/login'); }}
              className="text-sm text-slate-400 hover:text-white border border-slate-700 hover:border-slate-500 rounded-lg px-4 py-2 transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1 mb-6">
          <button
            onClick={() => setActiveTab('employees')}
            className={`flex-1 text-sm font-medium py-2 rounded-lg transition-colors ${
              activeTab === 'employees'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Employees
          </button>
          <button
            onClick={() => setActiveTab('invite')}
            className={`flex-1 text-sm font-medium py-2 rounded-lg transition-colors ${
              activeTab === 'invite'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Invite Codes
          </button>
        </div>

        {/* Employees Tab */}
        {activeTab === 'employees' && (
          <div className="space-y-6">
            {/* Employee list */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-800">
                <h2 className="text-sm font-semibold text-white">Team Members ({employees.length})</h2>
              </div>
              {employees.length === 0 ? (
                <div className="px-6 py-8 text-center text-slate-500 text-sm">No employees yet.</div>
              ) : (
                <ul className="divide-y divide-slate-800">
                  {employees.map(emp => (
                    <li key={emp.id} className="flex items-center justify-between px-6 py-4">
                      <div>
                        <p className="text-sm font-medium text-white">{emp.full_name}</p>
                        <p className="text-xs text-slate-400">{emp.email}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                          emp.role === 'admin'
                            ? 'bg-purple-900/50 text-purple-300 border border-purple-700/50'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}>
                          {emp.role}
                        </span>
                        {emp.id !== user?.id && (
                          <button
                            onClick={() => handleDeleteEmployee(emp.id)}
                            className="text-xs text-red-400 hover:text-red-300 border border-red-900/50 hover:border-red-700/50 rounded-lg px-3 py-1 transition-colors"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Add Employee form */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <h2 className="text-sm font-semibold text-white mb-4">Add Employee</h2>
              <form onSubmit={handleAddEmployee} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">Full Name</label>
                    <input
                      type="text"
                      value={empForm.full_name}
                      onChange={e => setEmpForm(f => ({ ...f, full_name: e.target.value }))}
                      placeholder="Jane Smith"
                      required
                      className="w-full bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">Email</label>
                    <input
                      type="email"
                      value={empForm.email}
                      onChange={e => setEmpForm(f => ({ ...f, email: e.target.value }))}
                      placeholder="jane@company.com"
                      required
                      className="w-full bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">Password</label>
                    <input
                      type="password"
                      value={empForm.password}
                      onChange={e => setEmpForm(f => ({ ...f, password: e.target.value }))}
                      placeholder="••••••••"
                      required
                      className="w-full bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">Role</label>
                    <select
                      value={empForm.role}
                      onChange={e => setEmpForm(f => ({ ...f, role: e.target.value }))}
                      className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="user">User</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                </div>

                {empError && (
                  <div className="bg-red-900/40 border border-red-700/50 text-red-300 text-sm rounded-lg px-4 py-3">
                    {empError}
                  </div>
                )}
                {empSuccess && (
                  <div className="bg-green-900/40 border border-green-700/50 text-green-300 text-sm rounded-lg px-4 py-3">
                    {empSuccess}
                  </div>
                )}

                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2.5 px-6 rounded-lg transition-colors text-sm"
                >
                  Add Employee
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Invite Codes Tab */}
        {activeTab === 'invite' && (
          <div className="space-y-6">
            {/* Join URL info */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <h2 className="text-sm font-semibold text-white mb-2">How to invite employees</h2>
              <p className="text-slate-400 text-xs mb-3">
                Share the join URL with employees, then give them a code below. Codes expire after 7 days.
              </p>
              <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5">
                <span className="text-slate-300 text-sm font-mono flex-1 truncate">{joinUrl}</span>
                <button
                  onClick={() => handleCopy(joinUrl)}
                  className="text-xs text-blue-400 hover:text-blue-300 whitespace-nowrap"
                >
                  {copyText === joinUrl ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>

            {/* Generate code button */}
            <div className="flex justify-end">
              <button
                onClick={handleGenerateCode}
                className="bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2.5 px-6 rounded-lg transition-colors text-sm"
              >
                Generate New Code
              </button>
            </div>

            {/* Codes list */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-800">
                <h2 className="text-sm font-semibold text-white">Active Codes</h2>
              </div>
              {codes.length === 0 ? (
                <div className="px-6 py-8 text-center text-slate-500 text-sm">
                  No invite codes yet. Generate one to share with employees.
                </div>
              ) : (
                <ul className="divide-y divide-slate-800">
                  {codes.map(c => {
                    const expired = isExpired(c.expires_at);
                    const shareText = `Join ${user?.company_name} on SOP Builder: ${joinUrl} — Code: ${c.code}`;
                    return (
                      <li key={c.code} className="px-6 py-4">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-bold text-white text-lg tracking-widest">{c.code}</span>
                            <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                              expired
                                ? 'bg-red-900/50 text-red-300 border border-red-700/50'
                                : 'bg-green-900/50 text-green-300 border border-green-700/50'
                            }`}>
                              {expired ? 'Expired' : 'Active'}
                            </span>
                          </div>
                          <button
                            onClick={() => handleRevokeCode(c.code)}
                            className="text-xs text-red-400 hover:text-red-300 border border-red-900/50 hover:border-red-700/50 rounded-lg px-3 py-1 transition-colors"
                          >
                            Revoke
                          </button>
                        </div>
                        <div className="flex items-center justify-between">
                          <p className="text-xs text-slate-500">
                            Expires {formatDate(c.expires_at)}
                          </p>
                          {!expired && (
                            <button
                              onClick={() => handleCopy(shareText)}
                              className="text-xs text-blue-400 hover:text-blue-300"
                            >
                              {copyText === shareText ? 'Copied!' : 'Copy share text'}
                            </button>
                          )}
                        </div>
                        {!expired && (
                          <p className="text-xs text-slate-600 mt-1 truncate">
                            {shareText}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
