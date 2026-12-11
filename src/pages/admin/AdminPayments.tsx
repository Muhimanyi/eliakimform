import { useEffect, useState } from 'react';
import { CreditCard, CheckCircle, XCircle, Clock, RefreshCw, Search, Receipt, TrendingUp, Euro } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { formatPrice, formatDate } from '@/lib/utils';
import type { Payment, PaymentStatus } from '@/types';

type PaymentWithOrder = Payment & {
  orders?: {
    id: string;
    total: number;
    status: string;
    user_id: string;
    profiles?: { full_name: string | null; email: string } | null;
    order_items?: { course_title: string | null }[];
  } | null;
};

export function AdminPayments() {
  const [payments, setPayments] = useState<PaymentWithOrder[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | PaymentStatus>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPayments();
  }, []);

  const loadPayments = () => {
    setLoading(true);
    supabase
      .from('payments')
      .select(
        '*, orders:orders!payments_order_id_fkey(id, total, status, user_id, profiles:profiles!orders_user_id_fkey(full_name, email), order_items(course_title))'
      )
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setPayments((data as PaymentWithOrder[]) || []);
        setLoading(false);
      });
  };

  const filtered = payments.filter((p) => {
    const order = p.orders;
    const matchesSearch =
      p.transaction_id?.toLowerCase().includes(search.toLowerCase()) ||
      order?.profiles?.email?.toLowerCase().includes(search.toLowerCase()) ||
      order?.profiles?.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      order?.order_items?.some((item) =>
        item.course_title?.toLowerCase().includes(search.toLowerCase())
      );
    const matchesFilter = filter === 'all' || p.status === filter;
    return matchesSearch && matchesFilter;
  });

  const succeededCount = payments.filter((p) => p.status === 'succeeded').length;
  const failedCount = payments.filter((p) => p.status === 'failed').length;
  const pendingCount = payments.filter((p) => p.status === 'pending').length;
  const refundedCount = payments.filter((p) => p.status === 'refunded').length;
  const totalRevenue = payments
    .filter((p) => p.status === 'succeeded')
    .reduce((sum, p) => sum + p.amount, 0);

  const statusBadge = (status: PaymentStatus) => {
    switch (status) {
      case 'succeeded':
        return { label: 'Réussi', icon: <CheckCircle className="w-3.5 h-3.5" />, class: 'badge-success' };
      case 'failed':
        return { label: 'Échoué', icon: <XCircle className="w-3.5 h-3.5" />, class: 'badge-error' };
      case 'refunded':
        return { label: 'Remboursé', icon: <RefreshCw className="w-3.5 h-3.5" />, class: 'badge-warning' };
      default:
        return { label: 'En attente', icon: <Clock className="w-3.5 h-3.5" />, class: 'badge-warning' };
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Paiements ({payments.length})</h1>
        <button
          onClick={loadPayments}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-neutral-200 border border-neutral-300/30 text-neutral-600 hover:bg-neutral-300 transition-colors"
        >
          <RefreshCw className="w-4 h-4" /> Actualiser
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-1">
            <Euro className="w-4 h-4 text-success-500" />
            <span className="text-sm text-neutral-500">Revenus</span>
          </div>
          <p className="text-2xl font-bold text-white">{formatPrice(totalRevenue)}</p>
          <p className="text-xs text-neutral-400 mt-1">{succeededCount} paiement{succeededCount > 1 ? 's' : ''} réussi{succeededCount > 1 ? 's' : ''}</p>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-1">
            <CheckCircle className="w-4 h-4 text-success-500" />
            <span className="text-sm text-neutral-500">Réussis</span>
          </div>
          <p className="text-2xl font-bold text-white">{succeededCount}</p>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-1">
            <XCircle className="w-4 h-4 text-error-500" />
            <span className="text-sm text-neutral-500">Échoués</span>
          </div>
          <p className="text-2xl font-bold text-white">{failedCount}</p>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-1">
            <RefreshCw className="w-4 h-4 text-warning-500" />
            <span className="text-sm text-neutral-500">Remboursés</span>
          </div>
          <p className="text-2xl font-bold text-white">{refundedCount}</p>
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
            placeholder="Rechercher par client, transaction ou formation..."
            className="input pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {([
            { key: 'all', label: 'Tous' },
            { key: 'succeeded', label: 'Réussis' },
            { key: 'failed', label: 'Échoués' },
            { key: 'refunded', label: 'Remboursés' },
            { key: 'pending', label: 'En attente' },
          ] as const).map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === f.key
                  ? 'bg-primary-600 text-white'
                  : 'bg-neutral-200 text-neutral-600 hover:bg-neutral-300 border border-neutral-300/30'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Payments list */}
      {loading ? (
        <div className="card p-8 text-center text-neutral-500">Chargement des paiements...</div>
      ) : filtered.length === 0 ? (
        <div className="card p-8 text-center">
          <Receipt className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500">Aucun paiement trouvé.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((payment) => {
            const badge = statusBadge(payment.status);
            const order = payment.orders;
            return (
              <div key={payment.id} className="card p-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  {/* Left: payment + customer info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <span className={`badge ${badge.class}`}>
                        {badge.icon} {badge.label}
                      </span>
                      <span className="text-xs text-neutral-400">{formatDate(payment.created_at)}</span>
                      {payment.provider && (
                        <span className="text-xs font-medium text-neutral-500 uppercase">{payment.provider}</span>
                      )}
                    </div>

                    {/* Customer */}
                    {order?.profiles && (
                      <div className="mb-2">
                        <p className="text-sm font-medium text-white">
                          {order.profiles.full_name || order.profiles.email}
                        </p>
                        <p className="text-xs text-neutral-500">{order.profiles.email}</p>
                      </div>
                    )}

                    {/* Transaction ID */}
                    {payment.transaction_id && (
                      <div className="flex items-center gap-2 mb-2">
                        <CreditCard className="w-4 h-4 text-neutral-400" />
                        <span className="text-xs text-neutral-500 font-mono">{payment.transaction_id}</span>
                      </div>
                    )}

                    {/* Course items */}
                    {order?.order_items && order.order_items.length > 0 && (
                      <div className="text-xs text-neutral-500 mb-2">
                        {order.order_items.map((item, i) => (
                          <span key={i}>
                            {item.course_title}
                            {i < order.order_items!.length - 1 ? ', ' : ''}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Order link */}
                    {order && (
                      <p className="text-xs text-neutral-400">
                        Commande: <span className="font-mono">{order.id.slice(0, 8)}</span>
                        {order.status === 'paid' && (
                          <span className="ml-2 text-success-600 font-medium">Payée</span>
                        )}
                      </p>
                    )}
                  </div>

                  {/* Right: amount */}
                  <div className="text-left lg:text-right">
                    <p className="text-2xl font-bold text-white">{formatPrice(payment.amount)}</p>
                    {order && order.total !== payment.amount && (
                      <p className="text-xs text-neutral-400">
                        Commande: {formatPrice(order.total)}
                      </p>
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
