import { Link } from 'react-router-dom';
import { Home, Search } from 'lucide-react';
import { Logo } from './Logo';

export function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <h1 className="text-7xl font-black text-primary-600 mb-4">404</h1>
        <h2 className="text-2xl font-bold text-white mb-3">Page introuvable</h2>
        <p className="text-neutral-500 mb-8">
          La page que vous recherchez n'existe pas ou a été déplacée. Vérifiez l'URL ou utilisez la recherche pour trouver ce que vous cherchez.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link to="/" className="btn-primary">
            <Home className="w-4 h-4" /> Retour à l'accueil
          </Link>
          <Link to="/recherche" className="btn-secondary">
            <Search className="w-4 h-4" /> Rechercher une formation
          </Link>
        </div>
      </div>
    </div>
  );
}
