import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Companies from './pages/Companies';
import CompanyDetails from './pages/CompanyDetails';
import Contacts from './pages/Contacts';
import Leads from './pages/Leads';
import Campaigns from './pages/Campaigns';
import CampaignDetails from './pages/CampaignDetails';
import Tasks from './pages/Tasks';
import Notifications from './pages/Notifications';
import UserManagement from './pages/UserManagement';
import Profile from './pages/Profile';

const SALES = ['admin', 'sales_manager', 'sales_rep'];
const CAMPAIGN_VIEW = ['admin', 'sales_manager', 'marketing_manager'];

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="companies" element={<Companies />} />
        <Route path="companies/:id" element={<CompanyDetails />} />
        <Route path="contacts" element={<ProtectedRoute roles={SALES}><Contacts /></ProtectedRoute>} />
        <Route path="leads" element={<ProtectedRoute roles={SALES}><Leads /></ProtectedRoute>} />
        <Route path="campaigns" element={<ProtectedRoute roles={CAMPAIGN_VIEW}><Campaigns /></ProtectedRoute>} />
        <Route path="campaigns/:id" element={<ProtectedRoute roles={CAMPAIGN_VIEW}><CampaignDetails /></ProtectedRoute>} />
        <Route path="tasks" element={<ProtectedRoute roles={SALES}><Tasks /></ProtectedRoute>} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="users" element={<ProtectedRoute roles={['admin']}><UserManagement /></ProtectedRoute>} />
        <Route path="profile" element={<Profile />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
