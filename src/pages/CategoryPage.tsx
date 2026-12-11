import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useSEO } from '@/lib/seo';
import { supabase } from '@/lib/supabase';
import { CourseCard } from '@/components/CourseCard';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FaqAccordion } from '@/components/FaqAccordion';
import { BlogCard } from '@/components/BlogCard';
import type { Category, Course, Instructor, Faq, BlogPost } from '@/types';
import { PUBLIC_COURSE_COLUMNS } from '@/lib/course-select';

export function CategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const [category, setCategory] = useState<Category | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  useSEO({
    title: category?.seo_title || (category ? `Formations ${category.name}` : 'Catégorie'),
    description: category?.meta_description || undefined,
    breadcrumbs: [
      { name: 'Accueil', url: '/' },
      { name: 'Formations', url: '/formations' },
      { name: category?.name || '', url: `/formations/${slug}` },
    ],
    structuredData: category
      ? [
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `Formations ${category.name}`,
            description: category.meta_description || category.short_description,
          },
        ]
      : undefined,
  });

  useEffect(() => {
    if (!slug) return;
    setLoading(true);

    supabase
      .from('categories')
      .select('*')
      .eq('slug', slug)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) {
          setLoading(false);
          return;
        }
        setCategory(data as Category);

        Promise.all([
          supabase
            .from('courses')
            .select(`${PUBLIC_COURSE_COLUMNS}, category:categories(*), instructor:instructors(*)`)
            .eq('status', 'published')
            .eq('category_id', data.id)
            .order('position'),
          supabase
            .from('instructors')
            .select('*')
            .in(
              'id',
              (data as Category).id
                ? [`(${data.id})`]
                : []
            ),
          supabase.from('faqs').select('*').eq('category_id', data.id).order('position'),
          supabase
            .from('blog_posts')
            .select('*')
            .eq('status', 'published')
            .ilike('category', `%${(data as Category).name}%`)
            .limit(3),
        ]).then(([coursesRes, instRes, faqsRes, blogRes]) => {
          setCourses((coursesRes.data as Course[]) || []);
          setFaqs((faqsRes.data as Faq[]) || []);
          setBlogPosts((blogRes.data as BlogPost[]) || []);

          const courseInstructorIds = new Set(
            ((coursesRes.data as Course[]) || []).map((c) => c.instructor_id).filter(Boolean)
          );
          if (courseInstructorIds.size > 0) {
            supabase
              .from('instructors')
              .select('*')
              .in('id', Array.from(courseInstructorIds) as string[])
              .order('position')
              .then(({ data: instData }) => {
                setInstructors((instData as Instructor[]) || []);
              });
          }
          if (instRes.data) setInstructors((prev) => [...prev, ...(instRes.data as Instructor[])]);
          setLoading(false);
        });
      });
  }, [slug]);

  if (loading) {
    return (
      <div className="container-page py-20">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-neutral-200 rounded w-1/3"></div>
          <div className="h-4 bg-neutral-200 rounded w-2/3"></div>
          <div className="h-4 bg-neutral-200 rounded w-1/2"></div>
        </div>
      </div>
    );
  }

  if (!category) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="text-2xl font-bold text-white mb-4">Catégorie introuvable</h1>
        <Link to="/formations" className="btn-primary">Voir toutes les formations</Link>
      </div>
    );
  }

  return (
    <div>
      <div className="bg-neutral-200 border-b border-neutral-300/30">
        <div className="container-page py-6">
          <Breadcrumbs items={[
            { name: 'Accueil', url: '/' },
            { name: 'Formations', url: '/formations' },
            { name: category.name, url: `/formations/${category.slug}` },
          ]} />
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-4 mb-3">
            Formations {category.name}
          </h1>
          {category.short_description && (
            <p className="text-neutral-600 text-lg max-w-2xl">{category.short_description}</p>
          )}
        </div>
      </div>

      <div className="container-page py-10">
        {category.long_content && (
          <div className="prose-content max-w-3xl mb-12">
            <div className="whitespace-pre-line text-neutral-600 leading-relaxed">{category.long_content}</div>
          </div>
        )}

        <section className="mb-12">
          <h2 className="text-2xl font-bold text-white mb-6">
            Les formations disponibles ({courses.length})
          </h2>
          {courses.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {courses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          ) : (
            <p className="text-neutral-500">Aucune formation disponible dans cette catégorie pour le moment.</p>
          )}
        </section>

        {instructors.length > 0 && (
          <section className="mb-12">
            <h2 className="text-2xl font-bold text-white mb-6">Les formateurs</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {instructors.map((inst) => (
                <Link
                  key={inst.id}
                  to={`/formateur/${inst.slug}`}
                  className="card-hover group p-5 flex flex-col items-center text-center"
                >
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 text-white flex items-center justify-center text-lg font-bold mb-2">
                    {inst.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                  </div>
                  <p className="font-semibold text-sm text-white group-hover:text-primary-600 transition-colors">
                    {inst.name}
                  </p>
                  <p className="text-xs text-neutral-500 mt-1">{inst.specialties.join(', ')}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {faqs.length > 0 && (
          <section className="mb-12 max-w-3xl">
            <h2 className="text-2xl font-bold text-white mb-6">Questions fréquentes</h2>
            <FaqAccordion items={faqs.map((f) => ({ question: f.question, answer: f.answer }))} />
          </section>
        )}

        {blogPosts.length > 0 && (
          <section className="mb-12">
            <div className="flex items-end justify-between mb-6">
              <h2 className="text-2xl font-bold text-white">Articles liés</h2>
              <Link to="/blog" className="flex items-center gap-1 text-sm font-medium text-primary-600 hover:gap-2 transition-all">
                Voir tout <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {blogPosts.map((post) => (
                <BlogCard key={post.id} post={post} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
