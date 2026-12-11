import { useSEO } from '@/lib/seo';
import { Breadcrumbs } from '@/components/Breadcrumbs';

interface LegalPageProps {
  type: 'cgv' | 'confidentialite' | 'remboursement' | 'mentions';
}

const legalContent: Record<LegalPageProps['type'], { title: string; content: { h2: string; p: string[] }[] }> = {
  cgv: {
    title: 'Conditions Generales de Vente',
    content: [
      {
        h2: 'Article 1 — Objet',
        p: [
          'Les presentes Conditions Generales de Vente (CGV) regissent les relations contractuelles entre FormaHub et toute personne physique ou morale effectuant un achat sur la plateforme.',
          'FormaHub est une marketplace de formations en ligne francophones. La plateforme vend uniquement des formations dont elle a legalement l autorisation de distribution.',
        ],
      },
      {
        h2: 'Article 2 — Produits et services',
        p: [
          'Les formations proposees sur FormaHub sont des formations en ligne accessibles a vie apres achat. Chaque formation comprend un programme detaille, des modules et des lecons.',
          'Les caracteristiques de chaque formation (prix, duree, niveau, formateur) sont indiquees sur la page de la formation concernee.',
        ],
      },
      {
        h2: 'Article 3 — Prix et paiement',
        p: [
          'Les prix des formations sont indiques en euros (EUR) et sont susceptibles d etre modifies a tout moment. Le prix en vigueur est celui indique au moment de la commande.',
          'Le paiement s effectue via les prestataires de paiement disponibles sur la plateforme. FormaHub ne stocke aucune donnee bancaire.',
        ],
      },
      {
        h2: 'Article 4 — Acces aux formations',
        p: [
          'Apres confirmation du paiement, l utilisateur recoit un acces a vie a la formation achetee. L acces est disponible depuis tout appareil disposant d une connexion internet.',
        ],
      },
      {
        h2: 'Article 5 — Propriete intellectuelle',
        p: [
          'Le contenu des formations est protege par le droit de la propriete intellectuelle. Toute reproduction, diffusion ou utilisation non autorisee du contenu est interdite et peut donner lieu a des poursuites judiciaires.',
        ],
      },
    ],
  },
  confidentialite: {
    title: 'Politique de confidentialite',
    content: [
      {
        h2: 'Collecte des donnees',
        p: [
          'FormaHub collecte les donnees necessaires a la fourniture de ses services: nom, email, historique d achats et inscriptions aux formations.',
          'Ces donnees sont utilisees exclusivement pour la gestion du compte utilisateur, le suivi des commandes et l acces aux formations.',
        ],
      },
      {
        h2: 'Utilisation des donnees',
        p: [
          'Vos donnees ne sont jamais vendues ni partagees avec des tiers a des fins commerciales. Elles sont utilisees uniquement pour le fonctionnement de la plateforme.',
        ],
      },
      {
        h2: 'Conservation des donnees',
        p: [
          'Vos donnees sont conservees pendant la duree necessaire a la fourniture des services et conformement aux obligations legales applicables.',
        ],
      },
      {
        h2: 'Vos droits',
        p: [
          'Conformement au RGPD, vous disposez d un droit d acces, de rectification, d effacement et d opposition concernant vos donnees personnelles. Pour exercer ces droits, contactez-nous via le formulaire de contact.',
        ],
      },
    ],
  },
  remboursement: {
    title: 'Politique de remboursement',
    content: [
      {
        h2: 'Droit de retractation',
        p: [
          'Conformement a la legislation applicable, vous disposez d un delai de 14 jours pour exercer votre droit de retractation a compter de la date d achat de la formation.',
          'Pour exercer ce droit, contactez-nous via le formulaire de contact en indiquant votre numero de commande.',
        ],
      },
      {
        h2: 'Exceptions',
        p: [
          'Si vous avez commence a suivre la formation (acces au contenu) avant la fin du delai de 14 jours, vous perdez votre droit de retractation pour cette formation, conformement aux dispositions legales applicables aux contenus numeriques.',
        ],
      },
      {
        h2: 'Modalites de remboursement',
        p: [
          'En cas de remboursement, le montant sera credite sur le moyen de paiement utilise lors de l achat dans un delai de 14 jours a compter de la demande.',
        ],
      },
    ],
  },
  mentions: {
    title: 'Mentions legales',
    content: [
      {
        h2: 'Editeur du site',
        p: [
          'FormaHub est une plateforme de distribution de formations en ligne francophones.',
          'Contact: contact@formahub.fr',
        ],
      },
      {
        h2: 'Hebergement',
        p: [
          'Le site est heberge par des services d hebergement professionnel assurant la disponibilite et la securite de la plateforme.',
        ],
      },
      {
        h2: 'Propriete intellectuelle',
        p: [
          'L ensemble des elements du site (textes, images, logos, design) est protege par le droit de la propriete intellectuelle. Toute reproduction sans autorisation est interdite.',
          'FormaHub vend uniquement des formations dont elle a legalement l autorisation de distribution.',
        ],
      },
    ],
  },
};

export function LegalPage({ type }: LegalPageProps) {
  const content = legalContent[type];

  useSEO({
    title: content.title,
    description: `${content.title} — FormaHub`,
    breadcrumbs: [{ name: 'Accueil', url: '/' }, { name: content.title, url: `/${type === 'mentions' ? 'mentions-legales' : type}` }],
  });

  return (
    <div>
      <div className="bg-neutral-200 border-b border-neutral-300/30">
        <div className="container-page py-6">
          <Breadcrumbs items={[{ name: 'Accueil', url: '/' }, { name: content.title, url: `/${type}` }]} />
        </div>
      </div>

      <div className="container-narrow py-12">
        <h1 className="text-3xl font-extrabold text-white mb-8">{content.title}</h1>
        <div className="space-y-8">
          {content.content.map((section, index) => (
            <section key={index}>
              <h2 className="text-xl font-bold text-white mb-3">{section.h2}</h2>
              {section.p.map((paragraph, pIndex) => (
                <p key={pIndex} className="text-neutral-600 leading-relaxed mb-2">{paragraph}</p>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
