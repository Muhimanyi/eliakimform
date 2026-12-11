import { Link } from 'react-router-dom';
import { XCircle } from 'lucide-react';
import { useSEO } from '@/lib/seo';

export function PaymentCancelPage() {
  useSEO({
    title: 'Paiement annulé',
    description: 'Votre paiement a été annulé.',
    noIndex: true,
  });

  return (
    <div className="container-narrow py-16">
      <div className="text-center">
        <XCircle className="w-16 h-16 text-neutral-400 mx-auto mb-6" />
        <h1 className="text-3xl font-bold text-white mb-3">Paiement annulé</h1>
        <p className="text-neutral-600 mb-8 max-w-md mx-auto">
          Votre paiement n'a pas été finalisé. Votre panier est toujours disponible si vous souhaitez réessayer.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link to="/panier" className="btn-primary">Retour au panier</Link>
          <Link to="/formations" className="btn-secondary">Voir les formations</Link>
        </div>
      </div>
    </div>
  );
}
