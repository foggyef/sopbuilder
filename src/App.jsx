import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import NavigationTracker from '@/lib/NavigationTracker'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import WorkOrderPage from './pages/WorkOrderPage';
import Login from './pages/Login';
import Admin from './pages/Admin';
import Register from './pages/Register';
import Join from './pages/Join';
import CompanySettings from './pages/CompanySettings';

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

const AuthenticatedApp = () => {
  const { isLoadingAuth, isAuthenticated } = useAuth();

  if (isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-950">
        <div className="w-8 h-8 border-4 border-slate-700 border-t-blue-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/SOPList" replace /> : <Login />} />
      <Route path="/register" element={isAuthenticated ? <Navigate to="/SOPList" replace /> : <Register />} />
      <Route path="/join" element={isAuthenticated ? <Navigate to="/SOPList" replace /> : <Join />} />
      <Route path="/admin" element={isAuthenticated ? <Admin /> : <Navigate to="/login" replace />} />
      <Route path="/company-settings" element={isAuthenticated ? <CompanySettings /> : <Navigate to="/login" replace />} />
      <Route path="/" element={isAuthenticated ? <LayoutWrapper currentPageName={mainPageKey}><MainPage /></LayoutWrapper> : <Navigate to="/login" replace />} />
      {Object.entries(Pages).map(([path, Page]) => (
        <Route
          key={path}
          path={`/${path}`}
          element={isAuthenticated
            ? <LayoutWrapper currentPageName={path}><Page /></LayoutWrapper>
            : <Navigate to="/login" replace />
          }
        />
      ))}
      <Route path="/WorkOrderPage" element={isAuthenticated ? <WorkOrderPage /> : <Navigate to="/login" replace />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <NavigationTracker />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App
