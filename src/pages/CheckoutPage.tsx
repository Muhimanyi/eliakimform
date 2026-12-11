import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { CreditCard, Lock, CheckCircle, Loader2, ShoppingBag, Send, Mail, AlertCircle, User } from 'lucide-react';
import { useSEO } from '@/lib/seo';
import { useCart } from '@/lib/cart-context';
import { useAuth } from '@/lib/auth-context';
import { formatPrice } from '@/lib/utils';
import type { DeliveryMethod } from '@/types';

export function CheckoutPage() {
  const { items, total, clearCart } = useCart();
  const { session, profile } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('telegram');
  const [deliveryContact, setDeliveryContact] = useState('');
  const [guestEmail, setGuestEmail] = useState('');

  useSEO({
    title: 'Commande',
    description: 'Finalisez votre commande sur FormaHub.',
    noIndex: true,
  });

  if (items.length === 0) {
    return (
      <div className="container-page py-20 text-center">
        <ShoppingBag className="w-12 h-12 text-neutral-300 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-white mb-3">Votre panier est vide</h1>
        <Link to="/formations" className="btn-primary">Voir les formations</Link>
      </div>
    );
  }

  const isGuest = !session;

  const validateContact = (): string | null => {
    const trimmed = deliveryContact.trim();
    if (!trimmed) return 'Veuillez indiquer votre contact de livraison';
    if (deliveryMethod === 'telegram') {
      if (!/^[a-zA-Z0-9_]{5,32}$/.test(trimmed.replace(/^@/, ''))) {
        return 'Identifiant Telegram invalide (5 à 32 caractères, lettres, chiffres et underscore)';
      }
    } else {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        return 'Adresse email invalide';
      }
    }
    return null;
  };

  const validateGuestEmail = (): string | null => {
    if (!isGuest) return null;
    const trimmed = guestEmail.trim();
    if (!trimmed) return 'Veuillez indiquer votre adresse email';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return 'Adresse email invalide';
    }
    return null;
  };

  const handleCheckout = async () => {
    setError(null);
    const validationError = validateContact();
    if (validationError) {
      setError(validationError);
      return;
    }
    const emailError = validateGuestEmail();
    if (emailError) {
      setError(emailError);
      return;
    }

    setSubmitting(true);
    try {
      const data = await api.startCheckout({
        items: items.map((item) => ({ course_id: item.courseId })),
        delivery_method: deliveryMethod,
        delivery_contact: deliveryContact.trim().replace(/^@/, ''),
        ...(isGuest ? { guest_email: guestEmail.trim() } : {}),
      });

      if (!data.url) {
        throw new Error('URL de paiement manquante');
      }

      clearCart();
      window.location.href = data.url;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Une erreur est survenue lors du paiement.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-page py-10">
      <h1 className="text-3xl font-bold text-white mb-8">Finaliser la commande</h1>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* Guest email section (only for non-logged-in users) */}
          {isGuest && (
            <div className="card p-6">
              <h2 className="font-bold text-white mb-1 flex items-center gap-2">
                <User className="w-5 h-5 text-primary-600" /> Vos informations
              </h2>
              <p className="text-sm text-neutral-500 mb-5">
                Vous n'avez pas besoin de créer un compte. Indiquez simplement votre email pour recevoir votre confirmation.
              </p>
              <div>
                <label className="label">Votre adresse email *</label>
                <input
                  type="email"
                  value={guestEmail}
                  onChange={(e) => { setGuestEmail(e.target.value); setError(null); }}
                  placeholder="vous@exemple.com"
                  className="input"
                />
                <p className="text-xs text-neutral-400 mt-1.5">
                  Aucun compte ne sera créé. Votre formation vous sera envoyée selon le mode de livraison choisi.
                </p>
              </div>
            </div>
          )}

          {/* Delivery section */}
          <div className="card p-6">
            <h2 className="font-bold text-white mb-1 flex items-center gap-2">
              <Send className="w-5 h-5 text-primary-600" /> Livraison de votre formation
            </h2>
            <p className="text-sm text-neutral-500 mb-5">
              Après votre achat, nous vous enverrons l'accès à votre formation. Indiquez votre mode de livraison préféré.
            </p>

            <div className="grid sm:grid-cols-2 gap-3 mb-4">
              <button
                type="button"
                onClick={() => { setDeliveryMethod('telegram'); setError(null); }}
                className={`relative flex items-center gap-3 p-4 rounded-xl border-2 transition-all text-left ${
                  deliveryMethod === 'telegram'
                    ? 'border-primary-500 bg-primary-600/10'
                    : 'border-neutral-300/30 hover:border-neutral-300'
                }`}
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                  deliveryMethod === 'telegram' ? 'bg-primary-500 text-white' : 'bg-neutral-100 text-neutral-400'
                }`}>
                  <Send className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-sm text-white">Telegram</p>
                  <p className="text-xs text-neutral-500">Réception rapide et directe</p>
                </div>
                {deliveryMethod === 'telegram' && (
                  <CheckCircle className="w-5 h-5 text-primary-500 absolute top-2 right-2" />
                )}
              </button>

              <button
                type="button"
                onClick={() => { setDeliveryMethod('email'); setError(null); }}
                className={`relative flex items-center gap-3 p-4 rounded-xl border-2 transition-all text-left ${
                  deliveryMethod === 'email'
                    ? 'border-primary-500 bg-primary-600/10'
                    : 'border-neutral-300/30 hover:border-neutral-300'
                }`}
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                  deliveryMethod === 'email' ? 'bg-primary-500 text-white' : 'bg-neutral-100 text-neutral-400'
                }`}>
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-sm text-white">Email</p>
                  <p className="text-xs text-neutral-500">Réception sur votre boîte mail</p>
                </div>
                {deliveryMethod === 'email' && (
                  <CheckCircle className="w-5 h-5 text-primary-500 absolute top-2 right-2" />
                )}
              </button>
            </div>

            <div>
              <label className="label">
                {deliveryMethod === 'telegram' ? 'Votre identifiant Telegram *' : 'Votre adresse email *'}
              </label>
              <input
                type={deliveryMethod === 'telegram' ? 'text' : 'email'}
                value={deliveryContact}
                onChange={(e) => { setDeliveryContact(e.target.value); setError(null); }}
                placeholder={deliveryMethod === 'telegram' ? '@mon_identifiant' : 'vous@exemple.com'}
                className="input"
              />
              {deliveryMethod === 'telegram' && (
                <p className="text-xs text-neutral-400 mt-1.5">
                  Indiquez votre identifiant Telegram (l'administrateur vous enverra la-bas).
                </p>
              )}
              {deliveryMethod === 'email' && profile?.email && (
                <button
                  type="button"
                  onClick={() => setDeliveryContact(profile.email ?? '')}
                  className="text-xs text-primary-600 hover:text-primary-500 mt-1.5"
                >
                  Utiliser mon email de compte ({profile.email})
                </button>
              )}
            </div>
          </div>

          {/* Account info for logged-in users */}
          {session && profile && (
            <div className="card p-6">
              <h2 className="font-bold text-white mb-4">Informations de compte</h2>
              <div className="text-sm space-y-2">
                <p className="text-neutral-600"><span className="font-medium text-white">Nom :</span> {profile.full_name || 'Non renseigné'}</p>
                <p className="text-neutral-600"><span className="font-medium text-white">Email :</span> {profile.email}</p>
              </div>
            </div>
          )}

          {/* Payment info */}
          <div className="card p-6">
            <h2 className="font-bold text-white mb-4 flex items-center gap-2">
              <CreditCard className="w-5 h-5" /> Mode de paiement
            </h2>
            <div className="rounded-lg border-2 border-neutral-300/30 p-4 flex items-center gap-3">
              <Lock className="w-5 h-5 text-neutral-400" />
              <div>
                <p className="text-sm font-medium text-white">Paiement sécurisé par Stripe</p>
                <p className="text-xs text-neutral-500">Le paiement sera traité via Stripe, un prestataire de paiement sécurisé. Aucune donnée bancaire n'est stockée sur notre site.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Summary sidebar */}
        <div className="lg:col-span-1">
          <div className="card p-6 sticky top-20">
            <h2 className="font-bold text-white mb-4">Récapitulatif</h2>
            <div className="space-y-3 mb-4">
              {items.map((item) => (
                <div key={item.courseId} className="flex justify-between text-sm">
                  <span className="text-neutral-600 line-clamp-1 flex-1 mr-2">{item.title}</span>
                  <span className="text-white font-medium">{formatPrice(item.price)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between items-center pt-4 border-t border-neutral-100 mb-6">
              <span className="font-semibold text-white">Total</span>
              <span className="text-2xl font-extrabold text-white">{formatPrice(total)}</span>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-error-50 border border-error-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-error-500 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-error-700">{error}</p>
              </div>
            )}

            <button onClick={handleCheckout} disabled={submitting} className="w-full btn-primary btn-lg">
              {submitting ? (
                <><Loader2 className="w-5 h-5 animate-spin" /> Redirection vers Stripe...</>
              ) : (
                <><Lock className="w-4 h-4" /> Payer {formatPrice(total)}</>
              )}
            </button>
            <Link to="/panier" className="block text-center text-sm text-neutral-500 hover:text-neutral-400 mt-3">
              Retour au panier
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
