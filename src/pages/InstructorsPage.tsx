import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSEO } from '@/lib/seo';
import { supabase } from '@/lib/supabase';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { InstructorCard } from '@/components/InstructorCard';
import type { Instructor, Course } from '@/types';

export function InstructorsPage() {
  const [instructors, setInstructors] = useState<(Instructor & { course_count?: number })[]>([]);
  const [loading, setLoading] = useState(true);

  useSEO({
    title: 'Formateurs',
    description: 'Découvrez tous les formateurs de FormaHub. Des experts passionnés qui partagent leur savoir-faire en SEO, e-commerce, IA, trading, marketing digital et plus.',
    breadcrumbs: [{ name: 'Accueil', url: '/' }, { name: 'Formateurs', url: '/formateurs' }],
  });

  useEffect(() => {
    supabase.from('instructors').select('*').order('position').then(({ data }) => {
      if (!data) {
        setLoading(false);
        return;
      }
      const instData = data as Instructor[];
      Promise.all(
        instData.map((inst) =>
          supabase
            .from('courses')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'published')
            .eq('instructor_id', inst.id)
            .then(({ count }) => ({ ...inst, course_count: count || 0 }))
        )
      ).then((result) => {
        setInstructors(result);
        setLoading(false);
      });
    });
  }, []);

  return (
    <div>
      <div className="bg-neutral-200 border-b border-neutral-300/30">
        <div className="container-page py-6">
          <Breadcrumbs items={[{ name: 'Accueil', url: '/' }, { name: 'Formateurs', url: '/formateurs' }]} />
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-4 mb-3">Nos formateurs</h1>
          <p className="text-neutral-600 max-w-2xl">
            Des experts reconnus dans leur domaine qui partagent leur expérience et leur savoir-faire à travers des formations structurées et pratiques.
          </p>
        </div>
      </div>

      <div className="container-page py-10">
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="card p-5 animate-pulse">
                <div className="w-16 h-16 rounded-full bg-neutral-200 mx-auto mb-3"></div>
                <div className="h-4 bg-neutral-200 rounded mb-2"></div>
                <div className="h-3 bg-neutral-200 rounded w-2/3 mx-auto"></div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
            {instructors.map((inst) => (
              <InstructorCard key={inst.id} instructor={inst} courseCount={inst.course_count} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
