import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, Loader2, Send, Mail } from 'lucide-react';
import { useSEO } from '@/lib/seo';
import { supabase } from '@/lib/supabase';

export function PaymentSuccessPage() {
  const [status, setStatus] = useState<'loading' | 'confirmed' | 'pending'>('loading');
  const [orderInfo, setOrderInfo] = useState<{ delivery_method: string | null; delivery_contact: string | null } | null>(null);

  useSEO({
    title: 'Paiement confirmé',
    description: 'Votre paiement a été confirmé.',
    noIndex: true,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session_id');

    if (!sessionId) {
      setStatus('pending');
      return;
    }

    // Poll the order via the public RPC function (works for both guests and logged-in users)
    let attempts = 0;
    const maxAttempts = 10;
    const interval = setInterval(async () => {
      attempts++;
      const { data: order } = await supabase
        .rpc('get_order_by_stripe_session', { p_session_id: sessionId });

      if (order && order.length > 0 && order[0].status === 'paid') {
        setOrderInfo({
          delivery_method: order[0].delivery_method,
          delivery_contact: order[0].delivery_contact,
        });
        setStatus('confirmed');
        clearInterval(interval);
      } else if (attempts >= maxAttempts) {
        setStatus('pending');
        clearInterval(interval);
      }
    }, 1500);

    return () => clearInterval(interval);
  }, []);

  if (status === 'loading') {
    return (
      <div className="container-narrow py-16">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-primary-500 mx-auto mb-6 animate-spin" />
          <h1 className="text-2xl font-bold text-white mb-3">Confirmation en cours...</h1>
          <p className="text-neutral-500">Nous vérifions votre paiement, veuillez patienter.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container-narrow py-16">
      <div className="text-center">
        <CheckCircle className="w-16 h-16 text-success-500 mx-auto mb-6" />
        <h1 className="text-3xl font-bold text-white mb-3">Paiement confirmé !</h1>
        <p className="text-neutral-600 mb-8 max-w-md mx-auto">
          Merci pour votre achat. Votre formation vous sera envoyée
          {orderInfo?.delivery_method === 'telegram' ? ' sur Telegram' : ' par email'}
          {orderInfo?.delivery_contact && (
            <> à <strong className="text-white">{orderInfo.delivery_contact}</strong></>
          )} dans les plus brefs délais.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link to="/formations" className="btn-secondary">Continuer mes achats</Link>
        </div>

        <div className="mt-8 p-4 rounded-xl bg-primary-600/10 border border-primary-100 max-w-md mx-auto">
          <div className="flex items-start gap-3">
            {orderInfo?.delivery_method === 'telegram' ? (
              <Send className="w-5 h-5 text-primary-600 flex-shrink-0 mt-0.5" />
            ) : (
              <Mail className="w-5 h-5 text-primary-600 flex-shrink-0 mt-0.5" />
            )}
            <p className="text-xs text-primary-500 text-left">
              Votre commande est en cours de préparation. L'administrateur vous enverra le contenu de votre formation
              {' '}à votre {orderInfo?.delivery_method === 'telegram' ? 'identifiant Telegram' : 'adresse email'}.
              Vous recevrez une notification dès l'envoi.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
