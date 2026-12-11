import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { BookOpen, Download, ChevronRight, ShieldCheck } from 'lucide-react';
import { useSEO } from '@/lib/seo';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/utils';
import type { MyDownloadLink } from '@/types';

export function MyCoursesPage() {
  const { session, loading } = useAuth();
  const [courses, setCourses] = useState<MyDownloadLink[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useSEO({
    title: 'Mes formations',
    description: 'Accédez aux formations que vous avez achetées et téléchargez-les.',
    noIndex: true,
  });

  useEffect(() => {
    if (!session) {
      setIsLoading(false);
      return;
    }
    supabase
      .rpc('get_my_download_links')
      .then(({ data, error }) => {
        if (!error) setCourses((data as MyDownloadLink[]) || []);
        setIsLoading(false);
      });
  }, [session]);

  if (loading || isLoading) {
    return <div className="container-page py-20"><p className="text-neutral-500">Chargement...</p></div>;
  }

  if (!session) {
    return <Navigate to="/connexion?redirect=/mes-formations" replace />;
  }

  return (
    <div className="container-page py-10">
      <h1 className="text-3xl font-bold text-white mb-2">Mes formations</h1>
      <p className="text-neutral-500 mb-8">Retrouvez et téléchargez toutes les formations que vous avez achetées.</p>

      {courses.length > 0 ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {courses.map((c) => (
            <div key={c.course_id} className="card p-4 flex gap-3">
              <div className="w-16 h-16 rounded-lg bg-gradient-to-br from-neutral-200 to-neutral-300 flex-shrink-0 overflow-hidden">
                {c.image_url ? (
                  <img src={c.image_url} alt={c.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-sm font-black text-neutral-400">
                    {c.title.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-sm text-white line-clamp-2">{c.title}</h3>
                <a
                  href={c.download_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary w-full flex items-center justify-center gap-2 mt-3 text-sm py-2"
                >
                  <Download className="w-4 h-4" /> Télécharger ma formation
                </a>
                <Link
                  to={`/formation/${c.slug}`}
                  className="inline-flex items-center gap-1 text-xs text-primary-600 hover:text-primary-500 mt-2 font-medium"
                >
                  Voir la fiche <ChevronRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card p-8 text-center">
          <BookOpen className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500 mb-4">
            Aucune formation disponible pour le moment. Les formations achetées apparaissent ici
            dès que votre paiement est confirmé.
          </p>
          <Link to="/formations" className="btn-primary">Parcourir les formations</Link>
        </div>
      )}

      <div className="mt-8 p-4 rounded-xl bg-primary-600/10 border border-primary-100 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-primary-600 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-neutral-500 leading-relaxed">
          Liens personnels et sécurisés : seules les formations dont le paiement a été confirmé
          sont affichées, et vous ne voyez que les vôtres.
        </p>
      </div>
    </div>
  );
}
