import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  FolderTree,
  Users,
  FileText,
  Search,
  ShieldCheck,
  ChevronRight,
  Menu,
  X,
  Package,
  CreditCard,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { AdminDashboard } from './AdminDashboard';
import { AdminCourses } from './AdminCourses';
import { AdminCategories } from './AdminCategories';
import { AdminInstructors } from './AdminInstructors';
import { AdminBlog } from './AdminBlog';
import { AdminSEOHealth } from './AdminSEOHealth';
import { AdminOrders } from './AdminOrders';
import { AdminPayments } from './AdminPayments';

export function AdminPage() {
  const { profile, isAdmin, loading } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) {
    return <div className="container-page py-20"><p className="text-neutral-500">Chargement...</p></div>;
  }

  if (!profile || !isAdmin) {
    return (
      <div className="container-page py-20 text-center">
        <ShieldCheck className="w-12 h-12 text-neutral-300 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-white mb-2">Acces non autorise</h1>
        <p className="text-neutral-500 mb-4">Vous devez etre connecte en tant qu administrateur pour acceder a cette page.</p>
        <Link to="/connexion?redirect=/admin" className="btn-primary">Se connecter</Link>
      </div>
    );
  }

  const section = location.pathname.split('/')[2] || 'dashboard';

  const menu = [
    { id: 'dashboard', label: 'Tableau de bord', icon: <LayoutDashboard className="w-4 h-4" />, path: '/admin' },
    { id: 'courses', label: 'Formations', icon: <BookOpen className="w-4 h-4" />, path: '/admin/courses' },
    { id: 'categories', label: 'Categories', icon: <FolderTree className="w-4 h-4" />, path: '/admin/categories' },
    { id: 'instructors', label: 'Formateurs', icon: <Users className="w-4 h-4" />, path: '/admin/instructors' },
    { id: 'orders', label: 'Commandes', icon: <Package className="w-4 h-4" />, path: '/admin/orders' },
    { id: 'payments', label: 'Paiements', icon: <CreditCard className="w-4 h-4" />, path: '/admin/payments' },
    { id: 'blog', label: 'Blog', icon: <FileText className="w-4 h-4" />, path: '/admin/blog' },
    { id: 'seo', label: 'SEO Health', icon: <Search className="w-4 h-4" />, path: '/admin/seo' },
  ];

  return (
    <div className="min-h-screen bg-neutral-100 flex">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Fermer le menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-neutral-900/30 lg:hidden"
        />
      )}
      <aside className={`${sidebarOpen ? 'fixed inset-y-0 left-0 z-40 block' : 'hidden'} lg:static lg:block w-64 bg-neutral-200 border-r border-neutral-300/30 flex-shrink-0`}>
        <div className="h-full overflow-y-auto p-4">
          <div className="flex items-center justify-between mb-6">
            <h1 className="font-bold text-white">Administration</h1>
            <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1">
              <X className="w-5 h-5" />
            </button>
          </div>
          <nav className="space-y-1">
            {menu.map((item) => (
              <Link
                key={item.id}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  section === item.id || (item.id === 'dashboard' && section === 'dashboard')
                    ? 'bg-primary-600/10 text-primary-500'
                    : 'text-neutral-600 hover:bg-neutral-300'
                }`}
              >
                {item.icon} {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-8 pt-6 border-t border-neutral-100">
            <Link to="/" onClick={() => setSidebarOpen(false)} className="flex items-center gap-2 text-sm text-neutral-500 hover:text-white transition-colors">
              <ChevronRight className="w-4 h-4" /> Retour au site
            </Link>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <div className="lg:hidden bg-neutral-200 border-b border-neutral-300/30 px-4 py-3">
          <button onClick={() => setSidebarOpen(true)} className="flex items-center gap-2 text-sm font-medium text-neutral-400">
            <Menu className="w-5 h-5" /> Menu
          </button>
        </div>

        <div className="p-6 lg:p-8">
          {section === 'dashboard' && <AdminDashboard />}
          {section === 'courses' && <AdminCourses />}
          {section === 'categories' && <AdminCategories />}
          {section === 'instructors' && <AdminInstructors />}
          {section === 'orders' && <AdminOrders />}
          {section === 'payments' && <AdminPayments />}
          {section === 'blog' && <AdminBlog />}
          {section === 'seo' && <AdminSEOHealth />}
        </div>
      </div>
    </div>
  );
}
