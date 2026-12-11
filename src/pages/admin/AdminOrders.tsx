import { useEffect, useState } from 'react';
import { Send, Mail, Clock, CheckCircle, AlertCircle, Search, Package } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { formatPrice, formatDate } from '@/lib/utils';
import type { Order, DeliveryStatus } from '@/types';

type OrderWithItems = Order & {
  order_items?: { id: string; course_title: string | null; price: number }[];
  profiles?: { full_name: string | null } | null;
  userEmail?: string | null;
};

export function AdminOrders() {
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'sent' | 'failed'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = () => {
    setLoading(true);
    supabase
      .from('orders')
      .select('*, order_items(*), profiles:profiles!orders_user_id_fkey(full_name)')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        const ordersData = (data as OrderWithItems[]) || [];
        const userIds = ordersData
          .map((o) => o.user_id)
          .filter((id): id is string => !!id);
        if (userIds.length === 0) {
          setOrders(ordersData);
          setLoading(false);
          return;
        }
        supabase.rpc('get_profile_emails', { p_user_ids: userIds }).then(({ data: emailData }) => {
          const emailMap = new Map<string, string>();
          (emailData as { user_id: string; email: string }[] || []).forEach((row) => {
            emailMap.set(row.user_id, row.email);
          });
          setOrders(ordersData.map((o) => ({ ...o, userEmail: o.user_id ? emailMap.get(o.user_id) ?? null : null })));
          setLoading(false);
        });
      });
  };

  const updateDeliveryStatus = async (orderId: string, status: DeliveryStatus) => {
    await supabase.from('orders').update({ delivery_status: status }).eq('id', orderId);
    setOrders(orders.map((o) => (o.id === orderId ? { ...o, delivery_status: status } : o)));
  };

  const filtered = orders.filter((o) => {
    const matchesSearch =
      o.delivery_contact?.toLowerCase().includes(search.toLowerCase()) ||
      o.userEmail?.toLowerCase().includes(search.toLowerCase()) ||
      o.profiles?.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      o.order_items?.some((item) => item.course_title?.toLowerCase().includes(search.toLowerCase()));
    const matchesFilter = filter === 'all' || o.delivery_status === filter;
    return matchesSearch && matchesFilter;
  });

  const pendingCount = orders.filter((o) => o.delivery_status === 'pending').length;
  const sentCount = orders.filter((o) => o.delivery_status === 'sent').length;
  const failedCount = orders.filter((o) => o.delivery_status === 'failed').length;

  const statusBadge = (status: DeliveryStatus) => {
    switch (status) {
      case 'sent':
        return { label: 'Envoyée', icon: <CheckCircle className="w-3.5 h-3.5" />, class: 'badge-success' };
      case 'failed':
        return { label: 'Échec', icon: <AlertCircle className="w-3.5 h-3.5" />, class: 'badge-error' };
      default:
        return { label: 'En attente', icon: <Clock className="w-3.5 h-3.5" />, class: 'badge-warning' };
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Commandes ({orders.length})</h1>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-1">
            <Clock className="w-4 h-4 text-warning-500" />
            <span className="text-sm text-neutral-500">En attente</span>
          </div>
          <p className="text-2xl font-bold text-white">{pendingCount}</p>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-1">
            <CheckCircle className="w-4 h-4 text-success-500" />
            <span className="text-sm text-neutral-500">Envoyées</span>
          </div>
          <p className="text-2xl font-bold text-white">{sentCount}</p>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-1">
            <AlertCircle className="w-4 h-4 text-error-500" />
            <span className="text-sm text-neutral-500">Échecs</span>
          </div>
          <p className="text-2xl font-bold text-white">{failedCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par client, contact ou formation..."
            className="input pl-9"
          />
        </div>
        <div className="flex gap-2">
          {(['all', 'pending', 'sent', 'failed'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === f
                  ? 'bg-primary-600 text-white'
                  : 'bg-neutral-200 text-neutral-600 hover:bg-neutral-300 border border-neutral-300/30'
              }`}
            >
              {f === 'all' ? 'Toutes' : f === 'pending' ? 'En attente' : f === 'sent' ? 'Envoyées' : 'Échecs'}
            </button>
          ))}
        </div>
      </div>

      {/* Orders list */}
      {loading ? (
        <div className="card p-8 text-center text-neutral-500">Chargement...</div>
      ) : filtered.length === 0 ? (
        <div className="card p-8 text-center">
          <Package className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500">Aucune commande trouvée.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const badge = statusBadge(order.delivery_status);
            return (
              <div key={order.id} className="card p-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  {/* Left: order info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <span className={`badge ${badge.class}`}>
                        {badge.icon} {badge.label}
                      </span>
                      <span className="text-xs text-neutral-400">{formatDate(order.created_at)}</span>
                    </div>

                    {/* Customer */}
                    <div className="mb-3">
                      <p className="text-sm font-medium text-white">
                        {order.profiles?.full_name || order.userEmail || 'Client'}
                      </p>
                      <p className="text-xs text-neutral-500">{order.userEmail}</p>
                    </div>

                    {/* Delivery contact */}
                    <div className="flex items-center gap-2 mb-3">
                      {order.delivery_method === 'telegram' ? (
                        <>
                          <Send className="w-4 h-4 text-primary-500" />
                          <span className="text-sm text-neutral-400">
                            Telegram : <strong>{order.delivery_contact}</strong>
                          </span>
                          <a
                            href={`https://t.me/${order.delivery_contact}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary-600 hover:text-primary-500 font-medium ml-1"
                          >
                            Ouvrir
                          </a>
                        </>
                      ) : (
                        <>
                          <Mail className="w-4 h-4 text-primary-500" />
                          <span className="text-sm text-neutral-400">
                            Email : <strong>{order.delivery_contact}</strong>
                          </span>
                          <a
                            href={`mailto:${order.delivery_contact}`}
                            className="text-xs text-primary-600 hover:text-primary-500 font-medium ml-1"
                          >
                            Écrire
                          </a>
                        </>
                      )}
                    </div>

                    {/* Items */}
                    {order.order_items && order.order_items.length > 0 && (
                      <div className="border-t border-neutral-100 pt-3 space-y-1">
                        {order.order_items.map((item) => (
                          <div key={item.id} className="flex justify-between text-sm">
                            <span className="text-neutral-600">{item.course_title}</span>
                            <span className="text-white">{formatPrice(item.price)}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex justify-between items-center pt-3 mt-3 border-t border-neutral-100">
                      <span className="text-sm font-semibold text-white">Total</span>
                      <span className="font-bold text-white">{formatPrice(order.total)}</span>
                    </div>
                  </div>

                  {/* Right: delivery actions */}
                  <div className="flex sm:flex-col gap-2 sm:min-w-[140px]">
                    <button
                      onClick={() => updateDeliveryStatus(order.id, 'sent')}
                      className={`flex-1 sm:w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        order.delivery_status === 'sent'
                          ? 'bg-success-100 text-success-700'
                          : 'bg-neutral-100 text-neutral-600 hover:bg-success-50 hover:text-success-700'
                      }`}
                    >
                      <CheckCircle className="w-4 h-4" /> Marquer envoyée
                    </button>
                    <button
                      onClick={() => updateDeliveryStatus(order.id, 'failed')}
                      className={`flex-1 sm:w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        order.delivery_status === 'failed'
                          ? 'bg-error-100 text-error-700'
                          : 'bg-neutral-100 text-neutral-600 hover:bg-error-50 hover:text-error-700'
                      }`}
                    >
                      <AlertCircle className="w-4 h-4" /> Marquer échec
                    </button>
                    {order.delivery_status !== 'pending' && (
                      <button
                        onClick={() => updateDeliveryStatus(order.id, 'pending')}
                        className="flex-1 sm:w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-neutral-100 text-neutral-600 hover:bg-neutral-200 transition-colors"
                      >
                        <Clock className="w-4 h-4" /> Réinitialiser
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
