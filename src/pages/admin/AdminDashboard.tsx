import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, FolderTree, Users, FileText, TrendingUp, Eye, Package, DollarSign, Send, Clock } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { formatPrice, formatDate } from '@/lib/utils';

export function AdminDashboard() {
  const [stats, setStats] = useState({
    courses: 0,
    categories: 0,
    instructors: 0,
    blogPosts: 0,
    publishedCourses: 0,
    draftCourses: 0,
    orders: 0,
    revenue: 0,
    pendingDeliveries: 0,
  });
  const [recentCourses, setRecentCourses] = useState<{ title: string; slug: string; status: string; created_at: string }[]>([]);
  const [recentOrders, setRecentOrders] = useState<{
    id: string;
    total: number;
    delivery_method: string | null;
    delivery_contact: string | null;
    delivery_status: string;
    created_at: string;
    user_id: string | null;
    profiles?: { full_name: string | null } | null;
    userEmail?: string | null;
  }[]>([]);

  useEffect(() => {
    Promise.all([
      supabase.from('courses').select('id', { count: 'exact', head: true }),
      supabase.from('categories').select('*', { count: 'exact', head: true }),
      supabase.from('instructors').select('*', { count: 'exact', head: true }),
      supabase.from('blog_posts').select('*', { count: 'exact', head: true }),
      supabase.from('courses').select('id', { count: 'exact', head: true }).eq('status', 'published'),
      supabase.from('courses').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
      supabase.from('courses').select('title, slug, status, created_at').order('created_at', { ascending: false }).limit(5),
      supabase.from('orders').select('*', { count: 'exact', head: true }).eq('status', 'paid'),
      supabase.from('orders').select('total').eq('status', 'paid'),
      supabase.from('orders').select('*', { count: 'exact', head: true }).eq('delivery_status', 'pending'),
      supabase
        .from('orders')
        .select('id, total, delivery_method, delivery_contact, delivery_status, created_at, user_id, profiles:profiles!orders_user_id_fkey(full_name)')
        .order('created_at', { ascending: false })
        .limit(5),
    ]).then(async (results) => {
      const paidOrders = (results[8].data as { total: number }[]) || [];
      const revenue = paidOrders.reduce((sum, o) => sum + o.total, 0);
      setStats({
        courses: results[0].count || 0,
        categories: results[1].count || 0,
        instructors: results[2].count || 0,
        blogPosts: results[3].count || 0,
        publishedCourses: results[4].count || 0,
        draftCourses: results[5].count || 0,
        orders: results[7].count || 0,
        revenue,
        pendingDeliveries: results[9].count || 0,
      });
      setRecentCourses(results[6].data || []);
      const recentOrders = (results[10].data as any[]) || [];
      const userIds = recentOrders
        .map((o) => o.user_id)
        .filter((id): id is string => !!id);
      if (userIds.length > 0) {
        const { data: emailData } = await supabase.rpc('get_profile_emails', { p_user_ids: userIds });
        const emailMap = new Map<string, string>();
        (emailData as { user_id: string; email: string }[] || []).forEach((row) => {
          emailMap.set(row.user_id, row.email);
        });
        recentOrders.forEach((o) => {
          o.userEmail = o.user_id ? emailMap.get(o.user_id) ?? null : null;
        });
      }
      setRecentOrders(recentOrders);
    });
  }, []);

  const contentCards = [
    { label: 'Formations', value: stats.courses, icon: <BookOpen className="w-5 h-5" />, link: '/admin/courses', color: 'bg-primary-600/10 text-primary-600' },
    { label: 'Catégories', value: stats.categories, icon: <FolderTree className="w-5 h-5" />, link: '/admin/categories', color: 'bg-success-50 text-success-600' },
    { label: 'Formateurs', value: stats.instructors, icon: <Users className="w-5 h-5" />, link: '/admin/instructors', color: 'bg-accent-50 text-accent-600' },
    { label: 'Articles', value: stats.blogPosts, icon: <FileText className="w-5 h-5" />, link: '/admin/blog', color: 'bg-warning-50 text-warning-600' },
  ];

  const commerceCards = [
    { label: 'Commandes', value: stats.orders, icon: <Package className="w-5 h-5" />, link: '/admin/orders', color: 'bg-primary-600/10 text-primary-600' },
    { label: 'Revenus', value: formatPrice(stats.revenue), icon: <DollarSign className="w-5 h-5" />, link: '/admin/orders', color: 'bg-success-50 text-success-600' },
    { label: 'Livraisons en attente', value: stats.pendingDeliveries, icon: <Clock className="w-5 h-5" />, link: '/admin/orders', color: 'bg-warning-50 text-warning-600' },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-6">Tableau de bord</h1>

      {/* Commerce stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {commerceCards.map((card) => (
          <Link key={card.label} to={card.link} className="card-hover p-5">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg ${card.color} flex items-center justify-center flex-shrink-0`}>
                {card.icon}
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{card.value}</p>
                <p className="text-sm text-neutral-500">{card.label}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Content stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {contentCards.map((card) => (
          <Link key={card.label} to={card.link} className="card-hover p-5">
            <div className={`w-10 h-10 rounded-lg ${card.color} flex items-center justify-center mb-3`}>
              {card.icon}
            </div>
            <p className="text-2xl font-bold text-white">{card.value}</p>
            <p className="text-sm text-neutral-500">{card.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <h2 className="font-bold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary-500" /> Statut des formations
          </h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-neutral-600">Publiées</span>
              <span className="font-bold text-success-600">{stats.publishedCourses}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-neutral-600">Brouillons</span>
              <span className="font-bold text-neutral-400">{stats.draftCourses}</span>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="font-bold text-white mb-4 flex items-center gap-2">
            <Eye className="w-5 h-5 text-primary-500" /> Formations récentes
          </h2>
          <div className="space-y-2">
            {recentCourses.map((course) => (
              <Link
                key={course.slug}
                to={`/formation/${course.slug}`}
                className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-neutral-300 transition-colors"
              >
                <span className="text-sm text-neutral-400 truncate">{course.title}</span>
                <span className={`badge ${course.status === 'published' ? 'badge-success' : 'badge-neutral'} text-xs`}>
                  {course.status === 'published' ? 'Publié' : 'Brouillon'}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent orders */}
      <div className="card p-6 mt-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-white flex items-center gap-2">
            <Package className="w-5 h-5 text-primary-500" /> Commandes récentes
          </h2>
          <Link to="/admin/orders" className="text-sm text-primary-600 hover:text-primary-500 font-medium">
            Voir tout
          </Link>
        </div>
        {recentOrders.length > 0 ? (
          <div className="space-y-3">
            {recentOrders.map((order) => (
              <div key={order.id} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-neutral-300 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  {order.delivery_method === 'telegram' ? (
                    <Send className="w-4 h-4 text-primary-500 flex-shrink-0" />
                  ) : (
                    <Package className="w-4 h-4 text-neutral-400 flex-shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm text-neutral-400 truncate">
                      {order.profiles?.full_name || order.userEmail || 'Client'}
                    </p>
                    <p className="text-xs text-neutral-400">{formatDate(order.created_at)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className={`badge text-xs ${
                    order.delivery_status === 'sent' ? 'badge-success' :
                    order.delivery_status === 'failed' ? 'badge-error' : 'badge-warning'
                  }`}>
                    {order.delivery_status === 'sent' ? 'Envoyée' : order.delivery_status === 'failed' ? 'Échec' : 'En attente'}
                  </span>
                  <span className="text-sm font-medium text-white">{formatPrice(order.total)}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-neutral-400 text-center py-4">Aucune commande pour le moment.</p>
        )}
      </div>
    </div>
  );
}
