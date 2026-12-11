import { Link } from 'react-router-dom';
import { Trash2, ShoppingCart, ArrowRight, ShoppingBag } from 'lucide-react';
import { useSEO } from '@/lib/seo';
import { useCart } from '@/lib/cart-context';
import { formatPrice } from '@/lib/utils';

export function CartPage() {
  const { items, removeFromCart, total, clearCart } = useCart();

  useSEO({
    title: 'Panier',
    description: 'Votre panier de formations FormaHub.',
    noIndex: true,
  });

  const handleCheckout = () => {
    window.location.href = '/checkout';
  };

  if (items.length === 0) {
    return (
      <div className="container-page py-20 text-center">
        <div className="w-16 h-16 rounded-2xl bg-neutral-100 text-neutral-400 flex items-center justify-center mx-auto mb-6">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-3">Votre panier est vide</h1>
        <p className="text-neutral-500 mb-6">Parcourez notre catalogue et ajoutez des formations à votre panier.</p>
        <Link to="/formations" className="btn-primary">
          Voir les formations <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="container-page py-10">
      <h1 className="text-3xl font-bold text-white mb-8">Mon panier</h1>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {items.map((item) => (
            <div key={item.courseId} className="card p-4 flex items-center gap-4">
              <Link to={`/formation/${item.slug}`} className="w-20 h-20 rounded-lg bg-gradient-to-br from-neutral-200 to-neutral-300 flex-shrink-0 overflow-hidden">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-lg font-black text-neutral-400">
                    {item.title.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </Link>
              <div className="flex-1 min-w-0">
                <Link to={`/formation/${item.slug}`} className="font-semibold text-white hover:text-primary-600 transition-colors">
                  {item.title}
                </Link>
                <p className="text-lg font-bold text-white mt-1">{formatPrice(item.price)}</p>
              </div>
              <button
                onClick={() => removeFromCart(item.courseId)}
                className="p-2 text-neutral-400 hover:text-error-500 transition-colors"
                aria-label="Supprimer"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          ))}
          <button onClick={clearCart} className="text-sm text-neutral-500 hover:text-error-500 transition-colors">
            Vider le panier
          </button>
        </div>

        <div className="lg:col-span-1">
          <div className="card p-6 sticky top-20">
            <h2 className="font-bold text-white mb-4">Récapitulatif</h2>
            <div className="space-y-2 text-sm mb-4">
              <div className="flex justify-between text-neutral-600">
                <span>Sous-total</span>
                <span>{formatPrice(total)}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>TVA</span>
                <span>Incluse</span>
              </div>
            </div>
            <div className="flex justify-between items-center pt-4 border-t border-neutral-100 mb-6">
              <span className="font-semibold text-white">Total</span>
              <span className="text-2xl font-extrabold text-white">{formatPrice(total)}</span>
            </div>
            <button onClick={handleCheckout} className="w-full btn-primary btn-lg">
              <ShoppingCart className="w-5 h-5" /> Passer commande
            </button>
            <Link to="/formations" className="w-full btn-secondary mt-3 block text-center text-sm">
              Continuer mes achats
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
