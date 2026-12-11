import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { BookOpen, ShoppingBag, User, LifeBuoy, ChevronRight, Send, Mail, Clock, CheckCircle, AlertCircle, Download } from 'lucide-react';
import { useSEO } from '@/lib/seo';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth-context';
import { formatPrice, formatDate } from '@/lib/utils';
import type { Enrollment, Course, Order, MyDownloadLink } from '@/types';

export function AccountPage() {
  const { session, profile, loading } = useAuth();
  const [enrollments, setEnrollments] = useState<(Enrollment & { course?: Course })[]>([]);
  const [downloadLinks, setDownloadLinks] = useState<Map<string, string>>(new Map());
  const [orders, setOrders] = useState<(Order & { order_items?: any[] })[]>([]);
  const [activeTab, setActiveTab] = useState<'formations' | 'achats' | 'profil' | 'support'>('formations');

  useSEO({
    title: 'Mon compte',
    description: 'Gérez vos formations, vos achats et votre profil.',
    noIndex: true,
  });

  useEffect(() => {
    if (!session) return;
    Promise.all([
      supabase
        .from('enrollments')
        .select('*, course:courses(*)')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('orders')
        .select('*, order_items(*)')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false }),
    ]).then(([enrRes, ordRes]) => {
      setEnrollments((enrRes.data as (Enrollment & { course?: Course })[]) || []);
      setOrders((ordRes.data as (Order & { order_items?: any[] })[]) || []);
    });
    supabase.rpc('get_my_download_links').then(({ data }) => {
      const map = new Map<string, string>();
      ((data as MyDownloadLink[]) || []).forEach((r) => map.set(r.course_id, r.download_url));
      setDownloadLinks(map);
    });
  }, [session]);

  if (loading) {
    return <div className="container-page py-20"><p className="text-neutral-500">Chargement...</p></div>;
  }

  if (!session) {
    return <Navigate to="/connexion?redirect=/compte" replace />;
  }

  const tabs = [
    { id: 'formations' as const, label: 'Mes formations', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'achats' as const, label: 'Mes achats', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'profil' as const, label: 'Mon profil', icon: <User className="w-4 h-4" /> },
    { id: 'support' as const, label: 'Support', icon: <LifeBuoy className="w-4 h-4" /> },
  ];

  return (
    <div className="container-page py-10">
      <h1 className="text-3xl font-bold text-white mb-2">Mon compte</h1>
      <p className="text-neutral-500 mb-8">Bonjour {profile?.full_name || profile?.email}</p>

      <div className="grid lg:grid-cols-4 gap-8">
        {/* Sidebar */}
        <aside className="lg:col-span-1">
          <nav className="space-y-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-primary-600/10 text-primary-500'
                    : 'text-neutral-600 hover:bg-neutral-300'
                }`}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </nav>
        </aside>

        {/* Content */}
        <div className="lg:col-span-3">
          {activeTab === 'formations' && (
            <div>
              <h2 className="text-xl font-bold text-white mb-2">Mes formations</h2>
              <div className="mb-6 p-4 rounded-xl bg-primary-600/10 border border-primary-100">
                <div className="flex items-start gap-3">
                  <Send className="w-5 h-5 text-primary-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-primary-900">Livraison par Telegram ou email</p>
                    <p className="text-xs text-primary-500 mt-0.5">
                      Vos formations vous sont envoyées directement sur Telegram ou par email après l'achat.
                      Vous recevrez le lien d'accès et toutes les instructions à votre contact de livraison.
                    </p>
                  </div>
                </div>
              </div>

              {enrollments.length > 0 ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  {enrollments.map((enr) => (
                    <div key={enr.id} className="card p-4 flex gap-3">
                      <div className="w-16 h-16 rounded-lg bg-gradient-to-br from-neutral-200 to-neutral-300 flex-shrink-0 overflow-hidden">
                        {enr.course?.image_url ? (
                          <img src={enr.course.image_url} alt={enr.course.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-sm font-black text-neutral-400">
                            {enr.course?.title.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-sm text-white line-clamp-2">
                          {enr.course?.title}
                        </h3>
                        <p className="text-xs text-neutral-500 mt-1">Achetée le {formatDate(enr.created_at)}</p>
                        {downloadLinks.get(enr.course_id) ? (
                          <a
                            href={downloadLinks.get(enr.course_id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-primary w-full flex items-center justify-center gap-2 mt-2 text-xs py-1.5"
                          >
                            <Download className="w-3.5 h-3.5" /> Télécharger ma formation
                          </a>
                        ) : (
                          <Link
                            to={`/formation/${enr.course?.slug}`}
                            className="inline-flex items-center gap-1 text-xs text-primary-600 hover:text-primary-500 mt-2 font-medium"
                          >
                            Voir la formation <ChevronRight className="w-3 h-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="card p-8 text-center">
                  <BookOpen className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
                  <p className="text-neutral-500 mb-4">Vous n'avez encore acheté aucune formation.</p>
                  <Link to="/formations" className="btn-primary">Parcourir les formations</Link>
                </div>
              )}
            </div>
          )}

          {activeTab === 'achats' && (
            <div>
              <h2 className="text-xl font-bold text-white mb-4">Mes achats</h2>
              {orders.length > 0 ? (
                <div className="space-y-4">
                  {orders.map((order) => {
                    const deliveryBadge = order.delivery_status === 'sent'
                      ? { label: 'Formation envoyée', icon: <CheckCircle className="w-3.5 h-3.5" />, class: 'badge-success' }
                      : order.delivery_status === 'failed'
                        ? { label: 'Échec de livraison', icon: <AlertCircle className="w-3.5 h-3.5" />, class: 'badge-error' }
                        : { label: 'En cours de préparation', icon: <Clock className="w-3.5 h-3.5" />, class: 'badge-warning' };
                    return (
                      <div key={order.id} className="card p-5">
                        <div className="flex items-center justify-between mb-3">
                          <div>
                            <p className="text-sm font-medium text-white">Commande du {formatDate(order.created_at)}</p>
                            <p className="text-xs text-neutral-500">Statut : <span className="capitalize">{order.status}</span></p>
                          </div>
                          <span className="font-bold text-white">{formatPrice(order.total)}</span>
                        </div>

                        {/* Delivery info */}
                        <div className="flex items-center gap-2 mb-3">
                          {order.delivery_method === 'telegram' ? (
                            <Send className="w-4 h-4 text-primary-500" />
                          ) : (
                            <Mail className="w-4 h-4 text-primary-500" />
                          )}
                          <span className="text-xs text-neutral-600">
                            Livraison {order.delivery_method === 'telegram' ? 'Telegram' : 'Email'} : {order.delivery_contact}
                          </span>
                          <span className={`badge ${deliveryBadge.class} text-xs`}>
                            {deliveryBadge.icon} {deliveryBadge.label}
                          </span>
                        </div>

                        {order.order_items && order.order_items.length > 0 && (
                          <div className="border-t border-neutral-100 pt-3 space-y-1">
                            {order.order_items.map((item: any) => (
                              <div key={item.id} className="flex justify-between text-sm">
                                <span className="text-neutral-600">{item.course_title}</span>
                                <span className="text-white">{formatPrice(item.price)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="card p-8 text-center">
                  <ShoppingBag className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
                  <p className="text-neutral-500">Aucun achat pour le moment.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'profil' && (
            <div>
              <h2 className="text-xl font-bold text-white mb-4">Mon profil</h2>
              <div className="card p-6 space-y-4">
                <div>
                  <label className="label">Nom complet</label>
                  <p className="text-white">{profile?.full_name || 'Non renseigné'}</p>
                </div>
                <div>
                  <label className="label">Email</label>
                  <p className="text-white">{profile?.email}</p>
                </div>
                <div>
                  <label className="label">Membre depuis</label>
                  <p className="text-white">{formatDate(profile?.created_at || null)}</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'support' && (
            <div>
              <h2 className="text-xl font-bold text-white mb-4">Support</h2>
              <div className="card p-6">
                <LifeBuoy className="w-10 h-10 text-primary-500 mb-3" />
                <h3 className="font-semibold text-white mb-2">Besoin d'aide?</h3>
                <p className="text-neutral-600 text-sm mb-4">
                  Notre équipe de support est disponible pour vous accompagner. Contactez-nous via le formulaire de contact.
                </p>
                <Link to="/contact" className="btn-primary">Nous contacter</Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
