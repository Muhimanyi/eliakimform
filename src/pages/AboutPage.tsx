import { Link } from 'react-router-dom';
import { useSEO } from '@/lib/seo';
import { Breadcrumbs } from '@/components/Breadcrumbs';

export function AboutPage() {
  useSEO({
    title: 'À propos',
    description: 'FormaHub est la marketplace francophone de formations en ligne. Découvrez notre mission et nos valeurs.',
    breadcrumbs: [{ name: 'Accueil', url: '/' }, { name: 'À propos', url: '/a-propos' }],
  });

  return (
    <div>
      <div className="bg-neutral-200 border-b border-neutral-300/30">
        <div className="container-page py-6">
          <Breadcrumbs items={[{ name: 'Accueil', url: '/' }, { name: 'À propos', url: '/a-propos' }]} />
        </div>
      </div>

      <div className="container-narrow py-12">
        <h1 className="text-4xl font-extrabold text-white mb-6">À propos de FormaHub</h1>

        <div className="prose-content">
          <h2>Notre mission</h2>
          <p>
            FormaHub est une marketplace dédiée aux formations en ligne francophones. Notre mission est de rendre accessible un enseignement de qualité à tous les francophones, où qu'ils se trouvent dans le monde. Nous croyons que l'éducation continue est la clé du développement personnel et professionnel, et nous nous engageons à fournir une plateforme où chacun peut trouver des formations adaptées à ses besoins et à son niveau.
          </p>

          <h2>Nos valeurs</h2>
          <p>
            Nous sélectionnons des formateurs experts dans leur domaine et des formations structurées, pratiques et évolutives. Chaque formation est accompagnée d'un programme détaillé, d'informations sur le formateur et d'un accompagnement adapté. Nous vendons uniquement des formations dont nous avons légalement l'autorisation de distribution, dans le respect des droits d'auteur et de la propriété intellectuelle.
          </p>

          <h2>Une plateforme pour tous les francophones</h2>
          <p>
            FormaHub s'adresse à tous les francophones, en France, en Belgique, en Suisse, au Canada, en Afrique francophone et dans tous les pays où le français est parlé. Notre contenu est rédigé en français naturel et international, accessible à tous.
          </p>

          <h2>Respect de la propriété intellectuelle</h2>
          <p>
            Nous nous engageons à respecter scrupuleusement les droits de propriété intellectuelle. La plateforme permet de vendre uniquement des formations et contenus dont nous avons légalement l'autorisation de distribution. Nous n'importons ni ne copions automatiquement le contenu d'autres plateformes. Le système permet à l'administrateur d'ajouter ses propres formations et contenus dans le respect de la loi.
          </p>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row gap-4">
          <Link to="/formations" className="btn-primary">Voir les formations</Link>
          <Link to="/contact" className="btn-secondary">Nous contacter</Link>
        </div>
      </div>
    </div>
  );
}
