import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../hooks/useAuth';
import { useSocket } from '../hooks/useSocket';
import { notificationService } from '../services/notificationService';

export const DashboardLayout = ({ title = 'Dashboard', children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { isAuthenticated } = useAuth();
  const { setUnreadNotifications } = useSocket();

  useEffect(() => {
    if (!isAuthenticated) return;
    notificationService
      .getAll({ unreadOnly: true })
      .then((res) => setUnreadNotifications(res.unreadCount || 0))
      .catch(() => {});
  }, [isAuthenticated, setUnreadNotifications]);

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar title={title} onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
