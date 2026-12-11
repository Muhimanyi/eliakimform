import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, TrendingUp, Users, BookOpen, ArrowRight, Star, Award, Shield, Globe, Send } from 'lucide-react';
import { useSEO } from '@/lib/seo';
import { supabase } from '@/lib/supabase';
import { CourseCard } from '@/components/CourseCard';
import { BlogCard } from '@/components/BlogCard';
import { useNavigate } from 'react-router-dom';
import type { Course, Category, Instructor, BlogPost } from '@/types';
import { PUBLIC_COURSE_COLUMNS } from '@/lib/course-select';

export function HomePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [featuredCategories, setFeaturedCategories] = useState<Category[]>([]);
  const [popularCourses, setPopularCourses] = useState<Course[]>([]);
  const [newCourses, setNewCourses] = useState<Course[]>([]);
  const [promoCourses, setPromoCourses] = useState<Course[]>([]);
  const [courseCount, setCourseCount] = useState(0);
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);

  useSEO({
    title: 'Formations en ligne francophones',
    description: 'Développez vos compétences en e-commerce, IA, SEO, marketing digital, business, trading et bien plus sur FormaHub, la marketplace de formations francophones.',
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'FormaHub',
        url: window.location.origin,
        description: 'Marketplace de formations en ligne francophones',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'FormaHub',
        url: window.location.origin,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${window.location.origin}/recherche?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  });

  useEffect(() => {
    Promise.all([
      supabase.from('categories').select('*').eq('is_featured', true).order('position'),
      supabase
        .from('courses')
        .select(`${PUBLIC_COURSE_COLUMNS}, category:categories(*), instructor:instructors(*)`)
        .eq('status', 'published')
        .eq('is_featured', true)
        .order('position')
        .limit(6),
      supabase
        .from('courses')
        .select(`${PUBLIC_COURSE_COLUMNS}, category:categories(*), instructor:instructors(*)`)
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .limit(4),
      supabase
        .from('courses')
        .select(`${PUBLIC_COURSE_COLUMNS}, category:categories(*), instructor:instructors(*)`)
        .eq('status', 'published')
        .not('old_price', 'is', null)
        .order('position')
        .limit(12),
      supabase.from('categories').select('*').order('position'),
      supabase.from('courses').select('id', { count: 'exact', head: true }).eq('status', 'published'),
      supabase.from('instructors').select('*').order('position').limit(4),
      supabase
        .from('blog_posts')
        .select('*')
        .eq('status', 'published')
        .order('published_at', { ascending: false })
        .limit(3),
    ]).then(
      ([
        catRes,
        popularRes,
        newRes,
        promoRes,
        allCatRes,
        countRes,
        instRes,
        blogRes,
      ]) => {
        if (catRes.data) setFeaturedCategories(catRes.data as Category[]);
        if (popularRes.data) setPopularCourses(popularRes.data as Course[]);
        if (newRes.data) setNewCourses(newRes.data as Course[]);
        if (promoRes.data)
          setPromoCourses(
            ((promoRes.data as Course[]) || []).filter(
              (c) => c.old_price && c.old_price > c.price
            ).slice(0, 4)
          );
        if (allCatRes.data) setAllCategories(allCatRes.data as Category[]);
        if (countRes.count !== null) setCourseCount(countRes.count);
        if (instRes.data) setInstructors(instRes.data as Instructor[]);
        if (blogRes.data) setBlogPosts(blogRes.data as BlogPost[]);
      }
    );
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/recherche?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const categoryIcons: Record<string, string> = {
    'SEO': '🔍',
    'E-commerce': '🛒',
    'Intelligence Artificielle': '🤖',
    'Trading': '📈',
    'SMMA': '📢',
    'Marketing Digital': '🎯',
  };

  return (
    <div>
      {/* Hero */}
      <section className="relative bg-black overflow-hidden">
        <div className="absolute inset-0 opacity-5">
          <div className="absolute top-0 left-1/4 w-72 h-72 bg-primary-600 rounded-full blur-3xl motion-safe:animate-float motion-reduce:animate-none"></div>
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-primary-600 rounded-full blur-3xl motion-safe:animate-float-slow motion-reduce:animate-none"></div>
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black to-black"></div>
        <div className="container-page relative py-16 sm:py-24 lg:py-32">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-neutral-200/60 border border-neutral-300/40 text-sm font-medium mb-6 animate-fade-in">
              <Star className="w-4 h-4 text-primary-600 motion-safe:animate-pulse motion-reduce:animate-none" />
            Plateforme de formations francophones
            </div>
            <h1 style={{ animationDelay: '100ms', animationFillMode: 'both' }} className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight mb-6 text-white animate-fade-in-up">
              Accédez aux formations francophones les plus recherchées à prix réduit
            </h1>
            <a
              href="https://t.me/formadispo"
              target="_blank"
              rel="noopener noreferrer"
              style={{ animationDelay: '140ms', animationFillMode: 'both' }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary-600 text-black font-semibold text-sm transition-all hover:scale-105 hover:bg-primary-500 animate-fade-in-up mb-6"
            >
              <Send className="w-5 h-5" />
              Rejoindre le canal Telegram
            </a>
            <p style={{ animationDelay: '180ms', animationFillMode: 'both' }} className="text-lg sm:text-xl text-neutral-500 mb-8 max-w-2xl animate-fade-in-up">
              Développez vos compétences en e-commerce, IA, SEO, marketing digital, business, trading et bien plus.
            </p>

            <form style={{ animationDelay: '260ms', animationFillMode: 'both' }} onSubmit={handleSearch} className="relative max-w-2xl animate-fade-in-up">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher une formation, un formateur ou une compétence..."
                  className="w-full pl-12 pr-32 py-4 rounded-xl text-white bg-neutral-200 border border-neutral-300/40 shadow-xl focus:outline-none focus:ring-4 focus:ring-primary-600/20 focus:border-primary-600/40 text-base"
                />
                <button
                  type="submit"
                  className="absolute right-2 top-1/2 -translate-y-1/2 px-5 py-2.5 bg-primary-600 text-black rounded-lg font-semibold text-sm hover:bg-primary-500 transition-colors"
                >
                  Rechercher
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-6 mt-8 text-sm text-neutral-500 animate-fade-in">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary-600" /> Accès à vie
              </div>
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-primary-600" /> Disponible dans tous les pays francophones
              </div>
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-primary-600" /> Formateurs vérifiés
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-b border-neutral-300/20 bg-neutral-100">
        <div className="container-page py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <StatItem icon={<BookOpen className="w-5 h-5" />} value={`${courseCount}`} label="Formations disponibles" />
            <StatItem icon={<Users className="w-5 h-5" />} value={`${instructors.length}+`} label="Formateurs experts" />
            <StatItem icon={<TrendingUp className="w-5 h-5" />} value={`${allCategories.length}`} label="Domaines couverts" />
            <StatItem icon={<Globe className="w-5 h-5" />} value="15+" label="Pays francophones" />
          </div>
        </div>
      </section>

      {/* Catégories populaires */}
      {featuredCategories.length > 0 && (
        <section className="py-10 sm:py-12 bg-black">
          <div className="container-page px-4 sm:px-6">
            <div className="flex items-end justify-between mb-5">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">Catégories populaires</h2>
                <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">Explorez les domaines les plus demandés</p>
              </div>
              <Link to="/formations" className="hidden sm:flex items-center gap-1 text-xs font-medium text-primary-600 hover:gap-2 transition-all">
                Voir tout <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 sm:gap-2.5">
              {featuredCategories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/formations/${cat.slug}`}
                  className="card-hover group flex items-center gap-2.5 px-3 py-2.5 rounded-lg"
                >
                  <div className="w-8 h-8 rounded-md bg-primary-600/10 text-primary-600 flex items-center justify-center flex-shrink-0 group-hover:bg-primary-600 group-hover:text-black transition-colors text-base">
                    {categoryIcons[cat.name] || '📚'}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[13px] sm:text-sm font-semibold text-white group-hover:text-primary-600 transition-colors leading-tight truncate">
                      {cat.name}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-neutral-500 leading-snug line-clamp-1">
                      {cat.short_description}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Formations populaires */}
      {popularCourses.length > 0 && (
        <section className="py-16 bg-neutral-100 border-y border-neutral-300/20">
          <div className="container-page">
            <div className="flex items-end justify-between mb-8">
              <div>
                <h2 className="section-title">Formations populaires</h2>
                <p className="section-subtitle">Les formations les plus consultées par la communauté</p>
              </div>
              <Link to="/formations?filter=popular" className="hidden sm:flex items-center gap-1 text-sm font-medium text-primary-600 hover:gap-2 transition-all">
                Voir tout <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {popularCourses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
            <div className="text-center mt-8">
              <Link to="/formations" className="btn-secondary">
                Voir toutes les formations <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Nouvelles formations */}
      {newCourses.length > 0 && (
        <section className="py-16 bg-black">
          <div className="container-page">
            <div className="flex items-end justify-between mb-8">
              <div>
                <h2 className="section-title">Nouvelles formations</h2>
                <p className="section-subtitle">Les dernières formations ajoutées à la plateforme</p>
              </div>
              <Link to="/formations?filter=new" className="hidden sm:flex items-center gap-1 text-sm font-medium text-primary-600 hover:gap-2 transition-all">
                Voir tout <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {newCourses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Promotions */}
      {promoCourses.length > 0 && (
        <section className="py-16 bg-black">
          <div className="container-page">
            <div className="flex items-end justify-between mb-8">
              <div>
                <h2 className="section-title">Promotions</h2>
                <p className="section-subtitle">Des formations à prix réduit, pour une durée limitée</p>
              </div>
              <Link to="/formations?filter=promo" className="hidden sm:flex items-center gap-1 text-sm font-medium text-primary-600 hover:gap-2 transition-all">
                Voir tout <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {promoCourses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Formations par domaine */}
      <section className="py-16 bg-neutral-100 border-y border-neutral-300/20">
        <div className="container-page">
          <h2 className="section-title mb-8">Formations par domaine</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {allCategories.slice(0, 8).map((cat) => (
              <Link
                key={cat.id}
                to={`/formations/${cat.slug}`}
                className="group flex items-center gap-4 p-5 rounded-xl border border-neutral-300/20 hover:border-primary-600/40 hover:bg-neutral-200/50 transition-all"
              >
                <div className="w-14 h-14 rounded-xl bg-primary-600/10 text-primary-600 flex items-center justify-center text-2xl flex-shrink-0">
                  {categoryIcons[cat.name] || '📚'}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-white group-hover:text-primary-600 transition-colors">
                    Formations {cat.name}
                  </h3>
                  <p className="text-sm text-neutral-500 line-clamp-1">
                    {cat.short_description}
                  </p>
                </div>
                <ArrowRight className="w-5 h-5 text-neutral-400 group-hover:text-primary-600 group-hover:translate-x-1 transition-all" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Derniers articles du blog */}
      {blogPosts.length > 0 && (
        <section className="py-16 bg-neutral-100 border-y border-neutral-300/20">
          <div className="container-page">
            <div className="flex items-end justify-between mb-8">
              <div>
                <h2 className="section-title">Derniers articles</h2>
                <p className="section-subtitle">Conseils, guides et actualités sur la formation en ligne</p>
              </div>
              <Link to="/blog" className="hidden sm:flex items-center gap-1 text-sm font-medium text-primary-600 hover:gap-2 transition-all">
                Voir tout <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {blogPosts.map((post) => (
                <BlogCard key={post.id} post={post} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Section éditoriale */}
      <section className="py-16 bg-black">
        <div className="container-page">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="section-title mb-6">Pourquoi choisir FormaHub?</h2>
            <p className="text-neutral-500 text-lg leading-relaxed mb-8">
              FormaHub est une marketplace dédiée aux formations en ligne francophones. Notre mission est de rendre accessible un enseignement de qualité à tous les francophones, où qu'ils se trouvent. Nous sélectionnons des formateurs experts dans leur domaine et des formations structurées, pratiques et évolutives.
            </p>
            <p className="text-neutral-500 leading-relaxed mb-8">
              Chaque formation est accompagnée d'un programme détaillé, d'informations sur le formateur et d'un accompagnement adapté. Nous vendons uniquement des formations dont nous avons légalement l'autorisation de distribution, dans le respect des droits d'auteur et de la propriété intellectuelle.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-12">
              <div className="text-center">
                <div className="w-12 h-12 rounded-xl bg-primary-600/10 text-primary-600 flex items-center justify-center mx-auto mb-3">
                  <Shield className="w-6 h-6" />
                </div>
                <h3 className="font-semibold text-white mb-2">Qualité vérifiée</h3>
                <p className="text-sm text-neutral-500">Chaque formation est validée avant publication</p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 rounded-xl bg-primary-600/10 text-primary-600 flex items-center justify-center mx-auto mb-3">
                  <Globe className="w-6 h-6" />
                </div>
                <h3 className="font-semibold text-white mb-2">Accessible partout</h3>
                <p className="text-sm text-neutral-500">Disponible dans tous les pays francophones</p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 rounded-xl bg-primary-600/10 text-primary-600 flex items-center justify-center mx-auto mb-3">
                  <Award className="w-6 h-6" />
                </div>
                <h3 className="font-semibold text-white mb-2">Accès à vie</h3>
                <p className="text-sm text-neutral-500">Apprenez à votre rythme, sans limite de temps</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function StatItem({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-lg bg-primary-600/10 text-primary-600 flex items-center justify-center flex-shrink-0">
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold text-white">{value}</p>
        <p className="text-xs text-neutral-500">{label}</p>
      </div>
    </div>
  );
}
