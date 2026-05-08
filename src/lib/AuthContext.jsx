import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext();

const SESSION_KEY = 'sop_session';
const COMPANIES_KEY = 'sop_companies';
const USERS_KEY = 'sop_users';
const INVITE_CODES_KEY = 'sop_invite_codes';

// Seed a default admin company + user if none exist (dev only)
const seedDefaults = () => {
  if (import.meta.env.PROD) return;
  const companies = JSON.parse(localStorage.getItem(COMPANIES_KEY) || '[]');
  if (companies.length === 0) {
    const geoshipCompany = { id: '699bc3c65ff184d7ed8449e5', name: 'GeoShip', created_date: new Date().toISOString() };
    const geoshipAdmin = {
      id: 'user_geoship_admin',
      company_id: '699bc3c65ff184d7ed8449e5',
      email: 'admin@geoship.com',
      password: 'admin123',
      full_name: 'GeoShip Admin',
      role: 'admin',
      created_date: new Date().toISOString(),
    };
    localStorage.setItem(COMPANIES_KEY, JSON.stringify([geoshipCompany]));
    localStorage.setItem(USERS_KEY, JSON.stringify([geoshipAdmin]));
  }
};

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  useEffect(() => {
    seedDefaults();
    const stored = localStorage.getItem(SESSION_KEY);
    if (stored) {
      setSession(JSON.parse(stored));
    } else {
      const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
      const companies = JSON.parse(localStorage.getItem(COMPANIES_KEY) || '[]');
      const user = users[0];
      const company = user ? companies.find(c => c.id === user.company_id) : null;
      if (user && company) {
        const newSession = { ...user, company_name: company.name };
        localStorage.setItem(SESSION_KEY, JSON.stringify(newSession));
        setSession(newSession);
      }
    }
    setIsLoadingAuth(false);
  }, []);

  const login = (email, password) => {
    const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    const user = users.find(u => u.email === email && u.password === password);
    if (!user) return { error: 'Invalid email or password' };

    const companies = JSON.parse(localStorage.getItem(COMPANIES_KEY) || '[]');
    const company = companies.find(c => c.id === user.company_id);
    if (!company) return { error: 'Company not found' };

    const newSession = { ...user, company_name: company.name };
    localStorage.setItem(SESSION_KEY, JSON.stringify(newSession));
    setSession(newSession);
    return { success: true };
  };

  const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
  };

  const register = (companyName, userData) => {
    const users = getUsers();
    if (users.find(u => u.email === userData.email)) {
      return { error: 'An account with this email already exists' };
    }
    const company = createCompany(companyName);
    const newUser = createUser({ ...userData, company_id: company.id, role: 'admin' });
    const newSession = { ...newUser, company_name: company.name };
    localStorage.setItem(SESSION_KEY, JSON.stringify(newSession));
    setSession(newSession);
    return { success: true };
  };

  const joinWithCode = (code, userData) => {
    const codes = getInviteCodes();
    const invite = codes.find(c => c.code === code.toUpperCase());
    if (!invite) return { error: 'Invalid invite code' };
    if (new Date(invite.expires_at) < new Date()) return { error: 'This invite code has expired' };

    const users = getUsers();
    if (users.find(u => u.email === userData.email)) return { error: 'An account with this email already exists' };

    const companies = getCompanies();
    const company = companies.find(c => c.id === invite.company_id);
    if (!company) return { error: 'Company not found' };

    const newUser = createUser({ ...userData, company_id: invite.company_id, role: 'user' });
    const newSession = { ...newUser, company_name: company.name };
    localStorage.setItem(SESSION_KEY, JSON.stringify(newSession));
    setSession(newSession);
    return { success: true };
  };

  const isAuthenticated = !!session;

  return (
    <AuthContext.Provider value={{
      user: session,
      isAuthenticated,
      isLoadingAuth,
      isLoadingPublicSettings: false,
      authError: null,
      appPublicSettings: null,
      login,
      logout,
      register,
      joinWithCode,
      navigateToLogin: () => {},
      checkAppState: () => {},
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

// Helpers for managing companies and users (used by admin panel)
export const getCompanies = () => JSON.parse(localStorage.getItem(COMPANIES_KEY) || '[]');
export const getUsers = () => JSON.parse(localStorage.getItem(USERS_KEY) || '[]');

export const createCompany = (name) => {
  const companies = getCompanies();
  const newCompany = { id: 'company_' + Math.random().toString(36).substr(2, 9), name, created_date: new Date().toISOString() };
  companies.push(newCompany);
  localStorage.setItem(COMPANIES_KEY, JSON.stringify(companies));
  return newCompany;
};

export const createUser = (userData) => {
  const users = getUsers();
  if (users.some(u => u.email === userData.email)) {
    return { error: 'A user with this email already exists' };
  }
  const newUser = { ...userData, id: 'user_' + Math.random().toString(36).substr(2, 9), created_date: new Date().toISOString() };
  users.push(newUser);
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
  return newUser;
};

export const deleteUser = (userId) => {
  const users = getUsers().filter(u => u.id !== userId);
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
};

export const deleteCompany = (companyId) => {
  const companies = getCompanies().filter(c => c.id !== companyId);
  localStorage.setItem(COMPANIES_KEY, JSON.stringify(companies));
  const users = getUsers().filter(u => u.company_id !== companyId);
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
};

export const getInviteCodes = () => JSON.parse(localStorage.getItem(INVITE_CODES_KEY) || '[]');

export const generateInviteCode = (company_id) => {
  const code = Math.random().toString(36).substr(2, 8).toUpperCase();
  const expires_at = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const codes = getInviteCodes();
  codes.push({ code, company_id, created_date: new Date().toISOString(), expires_at });
  localStorage.setItem(INVITE_CODES_KEY, JSON.stringify(codes));
  return code;
};

export const revokeInviteCode = (code) => {
  const codes = getInviteCodes().filter(c => c.code !== code);
  localStorage.setItem(INVITE_CODES_KEY, JSON.stringify(codes));
};
