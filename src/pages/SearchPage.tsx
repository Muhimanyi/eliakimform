import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search as SearchIcon } from 'lucide-react';
import { useSEO } from '@/lib/seo';
import { supabase } from '@/lib/supabase';
import { CourseCard } from '@/components/CourseCard';
import { InstructorCard } from '@/components/InstructorCard';
import { BlogCard } from '@/components/BlogCard';
import type { Course, Category, Instructor, BlogPost } from '@/types';
import { PUBLIC_COURSE_COLUMNS } from '@/lib/course-select';

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const [inputValue, setInputValue] = useState(query);
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(false);

  useSEO({
    title: query ? `Recherche: ${query}` : 'Recherche',
    description: 'Recherchez une formation, un formateur ou une compétence sur FormaHub.',
    noIndex: true,
  });

  useEffect(() => {
    setInputValue(query);
  }, [query]);

  useEffect(() => {
    if (!query.trim()) return;
    setLoading(true);

    const q = query.trim();
    Promise.all([
      supabase
        .from('courses')
        .select(`${PUBLIC_COURSE_COLUMNS}, category:categories(*), instructor:instructors(*)`)
        .eq('status', 'published')
        .or(`title.ilike.%${q}%,description.ilike.%${q}%,subtitle.ilike.%${q}%`)
        .limit(12),
      supabase.from('categories').select('*').or(`name.ilike.%${q}%,short_description.ilike.%${q}%`).limit(6),
      supabase.from('instructors').select('*').or(`name.ilike.%${q}%,bio.ilike.%${q}%`).limit(6),
      supabase
        .from('blog_posts')
        .select('*')
        .eq('status', 'published')
        .or(`title.ilike.%${q}%,excerpt.ilike.%${q}%,content.ilike.%${q}%`)
        .limit(6),
    ]).then(([courseRes, catRes, instRes, blogRes]) => {
      setCourses((courseRes.data as Course[]) || []);
      setCategories((catRes.data as Category[]) || []);
      setInstructors((instRes.data as Instructor[]) || []);
      setBlogPosts((blogRes.data as BlogPost[]) || []);
      setLoading(false);
    });
  }, [query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim()) {
      setSearchParams({ q: inputValue.trim() });
    }
  };

  const hasResults = courses.length > 0 || categories.length > 0 || instructors.length > 0 || blogPosts.length > 0;

  return (
    <div>
      <div className="bg-neutral-200 border-b border-neutral-300/30">
        <div className="container-page py-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-white mb-4">Recherche</h1>
          <form onSubmit={handleSubmit} className="max-w-2xl">
            <div className="relative">
              <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Rechercher une formation, un formateur ou une compétence..."
                autoFocus
                className="w-full pl-12 pr-4 py-3.5 rounded-xl border border-neutral-300/30 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all text-base"
              />
            </div>
          </form>
        </div>
      </div>

      <div className="container-page py-10">
        {loading ? (
          <p className="text-neutral-500">Recherche en cours...</p>
        ) : !query.trim() ? (
          <p className="text-neutral-500">Saisissez un terme de recherche pour trouver des formations, des formateurs et des articles.</p>
        ) : !hasResults ? (
          <div className="text-center py-16">
            <SearchIcon className="w-12 h-12 text-neutral-300 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Aucun résultat pour « {query} »</h2>
            <p className="text-neutral-500 mb-4">Essayez avec d'autres mots-clés ou parcourez le catalogue.</p>
            <Link to="/formations" className="btn-primary">Voir toutes les formations</Link>
          </div>
        ) : (
          <div className="space-y-12">
            {courses.length > 0 && (
              <section>
                <h2 className="text-xl font-bold text-white mb-4">Formations ({courses.length})</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {courses.map((c) => <CourseCard key={c.id} course={c} />)}
                </div>
              </section>
            )}
            {instructors.length > 0 && (
              <section>
                <h2 className="text-xl font-bold text-white mb-4">Formateurs ({instructors.length})</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  {instructors.map((i) => <InstructorCard key={i.id} instructor={i} />)}
                </div>
              </section>
            )}
            {categories.length > 0 && (
              <section>
                <h2 className="text-xl font-bold text-white mb-4">Catégories ({categories.length})</h2>
                <div className="flex flex-wrap gap-3">
                  {categories.map((c) => (
                    <Link key={c.id} to={`/formations/${c.slug}`} className="card-hover px-5 py-3 font-medium text-white hover:text-primary-600 transition-colors">
                      {c.name}
                    </Link>
                  ))}
                </div>
              </section>
            )}
            {blogPosts.length > 0 && (
              <section>
                <h2 className="text-xl font-bold text-white mb-4">Articles ({blogPosts.length})</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {blogPosts.map((p) => <BlogCard key={p.id} post={p} />)}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
