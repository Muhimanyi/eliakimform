import { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, X, SlidersHorizontal } from 'lucide-react';
import { useSEO } from '@/lib/seo';
import { supabase } from '@/lib/supabase';
import { CourseCard } from '@/components/CourseCard';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { Course, Category, Instructor } from '@/types';
import { PUBLIC_COURSE_COLUMNS } from '@/lib/course-select';

const COURSES_PER_PAGE = 12;

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);

  const filter = searchParams.get('filter');
  const selectedCategory = searchParams.get('category') || '';
  const selectedInstructor = searchParams.get('formateur') || '';
  const selectedLevel = searchParams.get('niveau') || '';
  const sortBy = searchParams.get('tri') || 'pertinence';
  const minPrice = searchParams.get('prix_min') || '';
  const maxPrice = searchParams.get('prix_max') || '';
  const searchQuery = searchParams.get('q') || '';

  useSEO({
    title: 'Formations en ligne',
    description: 'Découvrez toutes les formations en ligne francophones disponibles sur FormaHub. SEO, e-commerce, IA, trading, marketing digital et plus.',
    breadcrumbs: [{ name: 'Accueil', url: '/' }, { name: 'Formations', url: '/formations' }],
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Formations en ligne',
      description: 'Toutes les formations en ligne francophones sur FormaHub',
    },
  });

  useEffect(() => {
    Promise.all([
      supabase.from('categories').select('*').order('position'),
      supabase.from('instructors').select('*').order('name'),
    ]).then(([catRes, instRes]) => {
      if (catRes.data) setCategories(catRes.data as Category[]);
      if (instRes.data) setInstructors(instRes.data as Instructor[]);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    let query = supabase
      .from('courses')
      .select(`${PUBLIC_COURSE_COLUMNS}, category:categories(*), instructor:instructors(*)`)
      .eq('status', 'published');

    if (filter === 'new') query = query.eq('is_new', true);
    if (filter === 'popular') query = query.eq('is_featured', true);
    if (filter === 'promo') query = query.not('old_price', 'is', null);
    if (searchQuery) query = query.ilike('title', `%${searchQuery}%`);
    if (selectedCategory) query = query.eq('category.slug', selectedCategory);
    if (selectedInstructor) query = query.eq('instructor.slug', selectedInstructor);
    if (selectedLevel) query = query.eq('level', selectedLevel);
    if (minPrice) query = query.gte('price', parseFloat(minPrice));
    if (maxPrice) query = query.lte('price', parseFloat(maxPrice));

    switch (sortBy) {
      case 'nouveaute':
        query = query.order('created_at', { ascending: false });
        break;
      case 'prix-croissant':
        query = query.order('price', { ascending: true });
        break;
      case 'prix-decroissant':
        query = query.order('price', { ascending: false });
        break;
      default:
        query = query.order('position', { ascending: true });
    }

    query.then(({ data }) => {
      const published = ((data as Course[]) || []).filter(
        (c) => filter !== 'promo' || (c.old_price !== null && c.old_price > c.price)
      );
      setCourses(published);
      setLoading(false);
      setPage(1);
    });
  }, [filter, selectedCategory, selectedInstructor, selectedLevel, sortBy, minPrice, maxPrice, searchQuery]);

  const totalPages = Math.ceil(courses.length / COURSES_PER_PAGE);
  const paginatedCourses = useMemo(
    () => courses.slice((page - 1) * COURSES_PER_PAGE, page * COURSES_PER_PAGE),
    [courses, page]
  );

  const updateParam = (key: string, value: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (value) {
      newParams.set(key, value);
    } else {
      newParams.delete(key);
    }
    setSearchParams(newParams);
  };

  const clearFilters = () => {
    setSearchParams(filter ? { filter } : {});
  };

  const activeFiltersCount = [selectedCategory, selectedInstructor, selectedLevel, minPrice, maxPrice, searchQuery].filter(Boolean).length + (filter === 'promo' ? 1 : 0);

  return (
    <div>
      <div className="bg-neutral-200 border-b border-neutral-300/30">
        <div className="container-page py-6">
          <Breadcrumbs items={[{ name: 'Accueil', url: '/' }, { name: 'Formations', url: '/formations' }]} />
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-4 mb-3">Formations en ligne</h1>
          <p className="text-neutral-600 max-w-2xl">
            Parcourez l'ensemble des formations francophones disponibles sur FormaHub. Utilisez les filtres pour trouver la formation adaptée à vos objectifs, votre niveau et votre budget.
          </p>
        </div>
      </div>

      <div className="container-page py-8">
        <div className="flex items-center justify-between mb-6">
          <p className="text-sm text-neutral-500">
            {loading ? 'Chargement...' : `${courses.length} formation${courses.length > 1 ? 's' : ''} trouvée${courses.length > 1 ? 's' : ''}`}
          </p>
          <div className="flex items-center gap-3">
            <select
              value={sortBy}
              onChange={(e) => updateParam('tri', e.target.value)}
              className="input input-sm w-auto"
            >
              <option value="pertinence">Pertinence</option>
              <option value="nouveauté">Nouveauté</option>
              <option value="prix-croissant">Prix croissant</option>
              <option value="prix-decroissant">Prix décroissant</option>
            </select>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="lg:hidden btn-secondary text-sm"
            >
              <SlidersHorizontal className="w-4 h-4" /> Filtres
              {activeFiltersCount > 0 && (
                <span className="ml-1 w-5 h-5 bg-primary-600 text-white rounded-full text-xs flex items-center justify-center">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="flex gap-8">
          {/* Sidebar Filters */}
          <aside className={`${showFilters ? 'fixed inset-0 z-40 bg-black/50 lg:bg-transparent lg:static lg:z-auto' : 'hidden'} lg:block w-full lg:w-64 flex-shrink-0`}>
            <div className={`${showFilters ? 'fixed bottom-0 left-0 right-0 top-16 overflow-y-auto bg-neutral-200 p-4 lg:static lg:p-0 lg:bg-transparent' : ''} lg:sticky lg:top-20 space-y-6`}>
              <div className="flex items-center justify-between lg:hidden">
                <h3 className="font-bold text-lg">Filtres</h3>
                <button onClick={() => setShowFilters(false)} className="p-2"><X className="w-5 h-5" /></button>
              </div>

              <FilterSection title="Recherche">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => updateParam('q', e.target.value)}
                  placeholder="Nom de la formation..."
                  className="input input-sm"
                />
              </FilterSection>

              <FilterSection title="Promotions">
                <label className="flex items-center gap-2 cursor-pointer text-sm">
                  <input
                    type="checkbox"
                    checked={filter === 'promo'}
                    onChange={(e) => updateParam('filter', e.target.checked ? 'promo' : '')}
                    className="w-4 h-4 rounded text-primary-600"
                  />
                  <span className="text-neutral-400">Uniquement les formations en promotion</span>
                </label>
              </FilterSection>

              <FilterSection title="Catégorie">
                <select value={selectedCategory} onChange={(e) => updateParam('category', e.target.value)} className="input input-sm">
                  <option value="">Toutes les catégories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>{cat.name}</option>
                  ))}
                </select>
              </FilterSection>

              <FilterSection title="Formateur">
                <select value={selectedInstructor} onChange={(e) => updateParam('formateur', e.target.value)} className="input input-sm">
                  <option value="">Tous les formateurs</option>
                  {instructors.map((inst) => (
                    <option key={inst.id} value={inst.slug}>{inst.name}</option>
                  ))}
                </select>
              </FilterSection>

              <FilterSection title="Niveau">
                <div className="space-y-2">
                  {['débutant', 'intermédiaire', 'avancé', 'tous niveaux'].map((level) => (
                    <label key={level} className="flex items-center gap-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="level"
                        checked={selectedLevel === level}
                        onChange={() => updateParam('niveau', level)}
                        className="w-4 h-4 text-primary-600"
                      />
                      <span className="capitalize text-neutral-400">{level}</span>
                    </label>
                  ))}
                </div>
              </FilterSection>

              <FilterSection title="Prix">
                <div className="space-y-2">
                  <input type="number" placeholder="Prix min (€)" value={minPrice} onChange={(e) => updateParam('prix_min', e.target.value)} className="input input-sm" />
                  <input type="number" placeholder="Prix max (€)" value={maxPrice} onChange={(e) => updateParam('prix_max', e.target.value)} className="input input-sm" />
                </div>
              </FilterSection>

              {activeFiltersCount > 0 && (
                <button onClick={clearFilters} className="w-full btn-secondary text-sm">
                  <X className="w-4 h-4" /> Effacer les filtres ({activeFiltersCount})
                </button>
              )}
            </div>
          </aside>

          {/* Course grid */}
          <div className="flex-1 min-w-0">
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="card p-4 animate-pulse">
                    <div className="aspect-video bg-neutral-200 rounded-lg mb-4"></div>
                    <div className="h-4 bg-neutral-200 rounded mb-2"></div>
                    <div className="h-3 bg-neutral-200 rounded w-2/3"></div>
                  </div>
                ))}
              </div>
            ) : paginatedCourses.length > 0 ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                  {paginatedCourses.map((course) => (
                    <CourseCard key={course.id} course={course} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-10">
                    <button
                      onClick={() => setPage(Math.max(1, page - 1))}
                      disabled={page === 1}
                      className="btn-secondary text-sm disabled:opacity-40"
                    >
                      Précédent
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        onClick={() => setPage(p)}
                        className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
                          page === p
                            ? 'bg-primary-600 text-white'
                            : 'bg-neutral-200 text-neutral-600 border border-neutral-300/30 hover:bg-neutral-300'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                    <button
                      onClick={() => setPage(Math.min(totalPages, page + 1))}
                      disabled={page === totalPages}
                      className="btn-secondary text-sm disabled:opacity-40"
                    >
                      Suivant
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-20">
                <Filter className="w-12 h-12 text-neutral-300 mx-auto mb-4" />
                <h3 className="font-semibold text-white mb-2">Aucune formation trouvée</h3>
                <p className="text-neutral-500 mb-4">Essayez de modifier vos filtres pour élargir votre recherche.</p>
                {activeFiltersCount > 0 && (
                  <button onClick={clearFilters} className="btn-primary">
                    Effacer les filtres
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function FilterSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-white mb-3">{title}</h3>
      {children}
    </div>
  );
}
