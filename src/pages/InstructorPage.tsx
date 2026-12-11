import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import { useSEO } from '@/lib/seo';
import { supabase } from '@/lib/supabase';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { CourseCard } from '@/components/CourseCard';
import { BlogCard } from '@/components/BlogCard';
import type { Instructor, Course, BlogPost, Category } from '@/types';
import { PUBLIC_COURSE_COLUMNS } from '@/lib/course-select';

export function InstructorPage() {
  const { slug } = useParams<{ slug: string }>();
  const [instructor, setInstructor] = useState<Instructor | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useSEO({
    title: instructor?.seo_title || (instructor ? instructor.name : 'Formateur'),
    description: instructor?.meta_description || instructor?.bio?.slice(0, 160) || undefined,
    breadcrumbs: [
      { name: 'Accueil', url: '/' },
      { name: 'Formateurs', url: '/formateurs' },
      { name: instructor?.name || '', url: `/formateur/${slug}` },
    ],
    structuredData: instructor
      ? {
          '@context': 'https://schema.org',
          '@type': 'Person',
          name: instructor.name,
          description: instructor.bio,
          knowsAbout: instructor.specialties,
        }
      : undefined,
  });

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    window.scrollTo(0, 0);

    supabase
      .from('instructors')
      .select('*')
      .eq('slug', slug)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) {
          setLoading(false);
          return;
        }
        setInstructor(data as Instructor);

        supabase
          .from('courses')
          .select(`${PUBLIC_COURSE_COLUMNS}, category:categories(*), instructor:instructors(*)`)
          .eq('status', 'published')
          .eq('instructor_id', data.id)
          .order('position')
          .then(({ data: courseData }) => {
            setCourses((courseData as Course[]) || []);
            const catIds = new Set(((courseData as Course[]) || []).map((c) => c.category_id).filter(Boolean));
            if (catIds.size > 0) {
              supabase.from('categories').select('*').in('id', Array.from(catIds) as string[]).then(({ data: catData }) => {
                setCategories((catData as Category[]) || []);
              });
            }
          });

        const specialties = (data as Instructor).specialties;
        if (specialties.length > 0) {
          supabase
            .from('blog_posts')
            .select('*')
            .eq('status', 'published')
            .in('category', specialties)
            .limit(3)
            .then(({ data: blogData }) => {
              setBlogPosts((blogData as BlogPost[]) || []);
            });
        }
        setLoading(false);
      });
  }, [slug]);

  if (loading) {
    return (
      <div className="container-page py-20">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-neutral-200 rounded w-1/3"></div>
          <div className="h-4 bg-neutral-200 rounded w-2/3"></div>
        </div>
      </div>
    );
  }

  if (!instructor) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="text-2xl font-bold text-white mb-4">Formateur introuvable</h1>
        <Link to="/formateurs" className="btn-primary">Voir tous les formateurs</Link>
      </div>
    );
  }

  return (
    <div>
      <div className="bg-neutral-200 border-b border-neutral-300/30">
        <div className="container-page py-6">
          <Breadcrumbs items={[
            { name: 'Accueil', url: '/' },
            { name: 'Formateurs', url: '/formateurs' },
            { name: instructor.name, url: `/formateur/${instructor.slug}` },
          ]} />
        </div>
      </div>

      <div className="container-page py-10">
        <div className="flex flex-col sm:flex-row items-start gap-6 mb-12">
          <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 text-white flex items-center justify-center text-3xl font-bold flex-shrink-0">
            {instructor.photo_url ? (
              <img src={instructor.photo_url} alt={instructor.name} className="w-full h-full rounded-2xl object-cover" />
            ) : (
              instructor.name.split(' ').map((n) => n[0]).join('').slice(0, 2)
            )}
          </div>
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white mb-2">{instructor.name}</h1>
            {instructor.specialties.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-4">
                {instructor.specialties.map((s) => (
                  <span key={s} className="badge-primary">{s}</span>
                ))}
              </div>
            )}
            {instructor.bio && (
              <p className="text-neutral-600 leading-relaxed max-w-3xl">{instructor.bio}</p>
            )}
          </div>
        </div>

        {/* Formations */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold text-white mb-6">
            Formations ({courses.length})
          </h2>
          {courses.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {courses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          ) : (
            <p className="text-neutral-500">Aucune formation disponible pour ce formateur.</p>
          )}
        </section>

        {/* Catégories associées */}
        {categories.length > 0 && (
          <section className="mb-12">
            <h2 className="text-2xl font-bold text-white mb-6">Domaines d'expertise</h2>
            <div className="flex flex-wrap gap-3">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/formations/${cat.slug}`}
                  className="card-hover px-5 py-3 flex items-center gap-2 group"
                >
                  <BookOpen className="w-4 h-4 text-primary-500" />
                  <span className="font-medium text-white group-hover:text-primary-600 transition-colors">{cat.name}</span>
                  <ArrowRight className="w-4 h-4 text-neutral-300 group-hover:text-primary-500 group-hover:translate-x-1 transition-all" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Articles associés */}
        {blogPosts.length > 0 && (
          <section className="mb-12">
            <div className="flex items-end justify-between mb-6">
              <h2 className="text-2xl font-bold text-white">Articles associés</h2>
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
