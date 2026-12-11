import { Link } from 'react-router-dom';
import { Logo } from './Logo';
import { Mail, Twitter, Linkedin, Youtube, Send } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useEffect, useState } from 'react';
import type { Category } from '@/types';

export function Footer() {
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    supabase
      .from('categories')
      .select('id, name, slug')
      .order('position')
      .limit(8)
      .then(({ data }) => {
        if (data) setCategories(data as Category[]);
      });
  }, []);

  return (
    <footer className="bg-neutral-100 border-t border-neutral-300/20 mt-auto">
      <div className="container-page py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="mb-4">
              <Logo className="text-white" />
            </div>
            <p className="text-sm text-neutral-500 leading-relaxed">
              La marketplace francophone de formations en ligne. Développez vos compétences en SEO, e-commerce, IA, trading, marketing digital et bien plus.
            </p>
            <div className="flex items-center gap-3 mt-4">
              <a href="https://t.me/formadispo" target="_blank" rel="noopener noreferrer" className="text-sm text-primary-600 hover:text-primary-500 transition-colors">
                Canal Telegram
              </a>
              <a href="#" className="w-9 h-9 rounded-lg bg-neutral-200 hover:bg-primary-600 hover:text-black flex items-center justify-center transition-colors text-neutral-500" aria-label="Twitter">
                <Twitter className="w-4 h-4" />
              </a>
              <a href="#" className="w-9 h-9 rounded-lg bg-neutral-200 hover:bg-primary-600 hover:text-black flex items-center justify-center transition-colors text-neutral-500" aria-label="LinkedIn">
                <Linkedin className="w-4 h-4" />
              </a>
              <a href="#" className="w-9 h-9 rounded-lg bg-neutral-200 hover:bg-primary-600 hover:text-black flex items-center justify-center transition-colors text-neutral-500" aria-label="YouTube">
                <Youtube className="w-4 h-4" />
              </a>
              <a href="mailto:contact@formahub.fr" className="w-9 h-9 rounded-lg bg-neutral-200 hover:bg-primary-600 hover:text-black flex items-center justify-center transition-colors text-neutral-500" aria-label="Email">
                <Mail className="w-4 h-4" />
              </a>
              <a href="https://t.me/nathascott" target="_blank" rel="noopener noreferrer" className="w-9 h-9 rounded-lg bg-neutral-200 hover:bg-primary-600 hover:text-black flex items-center justify-center transition-colors text-neutral-500" aria-label="Telegram">
                <Send className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm mb-4">Catégories</h3>
            <ul className="space-y-2">
              {categories.map((cat) => (
                <li key={cat.id}>
                  <Link to={`/formations/${cat.slug}`} className="text-sm text-neutral-500 hover:text-primary-600 transition-colors">
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm mb-4">Navigation</h3>
            <ul className="space-y-2">
              <li><Link to="/formations" className="text-sm text-neutral-500 hover:text-primary-600 transition-colors">Toutes les formations</Link></li>
              <li><Link to="/formateurs" className="text-sm text-neutral-500 hover:text-primary-600 transition-colors">Formateurs</Link></li>
              <li><Link to="/blog" className="text-sm text-neutral-500 hover:text-primary-600 transition-colors">Blog</Link></li>
              <li><Link to="/a-propos" className="text-sm text-neutral-500 hover:text-primary-600 transition-colors">À propos</Link></li>
              <li><Link to="/contact" className="text-sm text-neutral-500 hover:text-primary-600 transition-colors">Contact</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm mb-4">Informations légales</h3>
            <ul className="space-y-2">
              <li><Link to="/cgv" className="text-sm text-neutral-500 hover:text-primary-600 transition-colors">CGV</Link></li>
              <li><Link to="/confidentialite" className="text-sm text-neutral-500 hover:text-primary-600 transition-colors">Politique de confidentialité</Link></li>
              <li><Link to="/remboursement" className="text-sm text-neutral-500 hover:text-primary-600 transition-colors">Politique de remboursement</Link></li>
              <li><Link to="/mentions-legales" className="text-sm text-neutral-500 hover:text-primary-600 transition-colors">Mentions légales</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-neutral-300/20 mt-10 pt-6 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-xs text-neutral-500">
            © {new Date().getFullYear()} FormaHub. Tous droits réservés.
          </p>
          <p className="text-xs text-neutral-500">
            FormaHub est une plateforme de distribution de formations. Nous ne vendons que des formations dont nous avons légalement l'autorisation de distribution.
          </p>
        </div>
      </div>
    </footer>
  );
}
