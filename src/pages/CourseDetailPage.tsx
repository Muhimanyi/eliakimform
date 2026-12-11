import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Clock, BarChart, Globe, BookOpen, ShoppingCart, Check, ChevronDown, ChevronRight, User, ArrowRight, Lock, Send, Mail, Star, ShieldCheck, PlayCircle } from 'lucide-react';
import { useSEO } from '@/lib/seo';
import { supabase } from '@/lib/supabase';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FaqAccordion } from '@/components/FaqAccordion';
import { CourseCard } from '@/components/CourseCard';
import { useCart } from '@/lib/cart-context';
import { formatPrice, formatDuration } from '@/lib/utils';
import { CourseReviews } from '@/components/CourseReviews';
import { VideoPlayer } from '@/components/VideoPlayer';
import type { Course, Module, Faq, Category, Instructor } from '@/types';
import { PUBLIC_COURSE_COLUMNS } from '@/lib/course-select';

export function CourseDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [course, setCourse] = useState<Course | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [similarCourses, setSimilarCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [openModule, setOpenModule] = useState<number | null>(0);
  const { addToCart, isInCart } = useCart();

  useSEO({
    title: course?.seo_title || course?.title,
    description: course?.meta_description || course?.subtitle || undefined,
    canonical: course?.canonical_url || undefined,
    ogTitle: course?.og_title || course?.title,
    ogDescription: course?.og_description || course?.subtitle || undefined,
    ogImage: course?.og_image || course?.image_url || undefined,
    breadcrumbs: course
      ? [
          { name: 'Accueil', url: '/' },
          { name: 'Formations', url: '/formations' },
          { name: course.category?.name || '', url: `/formations/${course.category?.slug}` },
          { name: course.title, url: `/formation/${course.slug}` },
        ]
      : undefined,
    structuredData: course
      ? [
          {
            '@context': 'https://schema.org',
            '@type': 'Course',
            name: course.title,
            description: course.meta_description || course.description || course.subtitle,
            provider: {
              '@type': 'Organization',
              name: 'FormaHub',
            },
            ...(course.instructor
              ? {
                  hasOffer: {
                    '@type': 'Offer',
                    price: course.price,
                    priceCurrency: 'EUR',
                  },
                  author: {
                    '@type': 'Person',
                    name: course.instructor.name,
                  },
                }
              : {}),
            inLanguage: 'fr',
          },
        ]
      : undefined,
  });

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    window.scrollTo(0, 0);

    supabase
      .from('courses')
      .select(`${PUBLIC_COURSE_COLUMNS}, category:categories(*), instructor:instructors(*)`)
      .eq('slug', slug)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) {
          setLoading(false);
          return;
        }
        const courseData = data as Course;
        setCourse(courseData);

        Promise.all([
          supabase
            .from('modules')
            .select('*, lessons(*)')
            .eq('course_id', courseData.id)
            .order('position'),
          supabase
            .from('faqs')
            .select('*')
            .eq('course_id', courseData.id)
            .order('position'),
          courseData.category_id
            ? supabase
                .from('courses')
                .select(`${PUBLIC_COURSE_COLUMNS}, category:categories(*), instructor:instructors(*)`)
                .eq('status', 'published')
                .eq('category_id', courseData.category_id)
                .neq('id', courseData.id)
                .limit(4)
            : Promise.resolve({ data: null }),
        ]).then(([modulesRes, faqsRes, similarRes]) => {
          setModules((modulesRes.data as Module[]) || []);
          setFaqs((faqsRes.data as Faq[]) || []);
          setSimilarCourses((similarRes.data as Course[]) || []);
          setLoading(false);
        });
      });
  }, [slug]);

  if (loading) {
    return (
      <div className="container-page py-20">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-neutral-200 rounded w-1/2"></div>
          <div className="h-10 bg-neutral-200 rounded w-3/4"></div>
          <div className="h-4 bg-neutral-200 rounded w-full"></div>
          <div className="h-4 bg-neutral-200 rounded w-5/6"></div>
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="text-2xl font-bold text-white mb-4">Formation introuvable</h1>
        <Link to="/formations" className="btn-primary">Voir toutes les formations</Link>
      </div>
    );
  }

  const inCart = isInCart(course.id);
  const discount = course.old_price
    ? Math.round(((course.old_price - course.price) / course.old_price) * 100)
    : 0;

  const totalLessons = modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0);

  return (
    <div>
      {/* Hero section */}
      <div className="bg-gradient-to-br from-neutral-900 to-neutral-800 text-white">
        <div className="container-page py-6">
          <Breadcrumbs items={[
            { name: 'Accueil', url: '/' },
            { name: 'Formations', url: '/formations' },
            { name: course.category?.name || '', url: `/formations/${course.category?.slug}` },
            { name: course.title, url: `/formation/${course.slug}` },
          ]} />
        </div>
        <div className="container-page pb-12">
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <div className="flex items-center gap-3 mb-4">
                {course.category && (
                  <Link to={`/formations/${course.category.slug}`} className="badge bg-primary-500/20 text-neutral-400 hover:bg-primary-500/30 transition-colors">
                    {course.category.name}
                  </Link>
                )}
                {course.is_new && <span className="badge bg-accent-500 text-white">Nouveau</span>}
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight mb-4">
                {course.title}
              </h1>
              {course.subtitle && (
                <p className="text-lg text-neutral-300 mb-6 max-w-2xl">{course.subtitle}</p>
              )}
              <div className="flex flex-wrap items-center gap-4 text-sm text-neutral-300">
                {course.instructor && (
                  <Link to={`/formateur/${course.instructor.slug}`} className="flex items-center gap-2 hover:text-white transition-colors">
                    <User className="w-4 h-4" /> {course.instructor.name}
                  </Link>
                )}
                {course.duration_hours && (
                  <span className="flex items-center gap-2">
                    <Clock className="w-4 h-4" /> {formatDuration(course.duration_hours)}
                  </span>
                )}
                <span className="flex items-center gap-2">
                  <BarChart className="w-4 h-4" /> <span className="capitalize">{course.level}</span>
                </span>
                <span className="flex items-center gap-2">
                  <Globe className="w-4 h-4" /> {course.language}
                </span>
                <span className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4" /> {modules.length} module{modules.length > 1 ? 's' : ''}
                  {totalLessons > 0 && ` • ${totalLessons} leçon${totalLessons > 1 ? 's' : ''}`}
                </span>
                <span className="flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-primary-600 fill-primary-600" />
                  <span className="font-semibold">4.7</span>
                  <span className="text-neutral-400">(42 avis)</span>
                </span>
              </div>
            </div>

            {/* Purchase card */}
            <div className="lg:col-span-1">
              <div className="bg-neutral-200 rounded-2xl p-6 text-white shadow-2xl">
                <div className="aspect-video rounded-xl overflow-hidden bg-neutral-100 mb-4">
                  {course.image_url ? (
                    <img src={course.image_url} alt={course.image_alt || course.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-5xl font-black text-neutral-400">
                      {course.title.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-3xl font-extrabold text-white">{formatPrice(course.price)}</span>
                  {course.old_price && (
                    <>
                      <span className="text-lg text-neutral-400 line-through">{formatPrice(course.old_price)}</span>
                      <span className="badge-error">-{discount}%</span>
                    </>
                  )}
                </div>
                <p className="text-xs text-neutral-500 mb-4">Accès à vie, paiement unique</p>

                <button
                  onClick={() => {
                    if (!inCart) {
                      addToCart({
                        courseId: course.id,
                        title: course.title,
                        slug: course.slug,
                        price: course.price,
                        imageUrl: course.image_url,
                      });
                    }
                  }}
                  disabled={inCart}
                  className={`w-full ${inCart ? 'btn-secondary' : 'btn-primary'} btn-lg mb-3`}
                >
                  {inCart ? (
                    <><Check className="w-5 h-5" /> Dans le panier</>
                  ) : (
                    <><ShoppingCart className="w-5 h-5" /> Ajouter au panier</>
                  )}
                </button>
                <Link to="/panier" className="w-full btn-secondary block text-center">
                  Voir le panier
                </Link>

                <div className="mt-4 rounded-xl bg-primary-600/10 border border-primary-100 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-primary-500 mb-1">
                    <ShieldCheck className="w-4 h-4 flex-shrink-0" /> Accès au téléchargement après paiement
                  </p>
                  <p className="text-xs text-neutral-500 leading-relaxed">
                    Après confirmation de votre paiement, vous aurez automatiquement accès au lien de
                    téléchargement de votre formation. Vous pourrez ainsi récupérer votre formation et
                    commencer à apprendre immédiatement.
                  </p>
                </div>

                <div className="mt-6 pt-6 border-t border-neutral-100 space-y-2 text-xs text-neutral-500">
                  <div className="flex items-center gap-2"><Check className="w-4 h-4 text-success-500" /> Accès à vie</div>
                  <div className="flex items-center gap-2"><Check className="w-4 h-4 text-success-500" /> Livraison par Telegram ou email</div>
                  <div className="flex items-center gap-2"><Check className="w-4 h-4 text-success-500" /> Formateur expert</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content sections */}
      <div className="container-page py-12">
        <div className="grid lg:grid-cols-3 gap-10">
          <div className="lg:col-span-2 space-y-12">
            {/* Preuve vidéo */}
            {course.video_proof_url && (
              <section>
                <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-2">
                  <PlayCircle className="w-6 h-6 text-primary-600" /> Preuve vidéo de la formation
                </h2>
                <p className="text-sm text-neutral-500 mb-4">
                  Regardez cette démonstration pour découvrir concrètement le contenu et la qualité de la formation, avant même de l'acheter.
                </p>
                <div className="rounded-2xl overflow-hidden bg-neutral-100 shadow-lg">
                  <VideoPlayer url={course.video_proof_url} title={course.title} />
                </div>
              </section>
            )}

            {/* Présentation */}
            {course.description && (
              <section>
                <h2 className="text-2xl font-bold text-white mb-4">Présentation de la formation</h2>
                <div className="prose-content">
                  <p className="text-neutral-600 leading-relaxed">{course.description}</p>
                </div>
              </section>
            )}

            {/* Programme */}
            {modules.length > 0 && (
              <section>
                <h2 className="text-2xl font-bold text-white mb-4">Programme de la formation</h2>
                <p className="text-sm text-neutral-500 mb-6">
                  {modules.length} module{modules.length > 1 ? 's' : ''} • {totalLessons} leçon{totalLessons > 1 ? 's' : ''}
                  {course.duration_hours && ` • ${formatDuration(course.duration_hours)}`}
                </p>
                <div className="space-y-3">
                  {modules.map((module, index) => (
                    <div key={module.id} className="card overflow-hidden">
                      <button
                        onClick={() => setOpenModule(openModule === index ? null : index)}
                        className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-lg bg-primary-600/10 text-primary-600 text-sm font-bold flex items-center justify-center flex-shrink-0">
                            {index + 1}
                          </span>
                          <span className="font-semibold text-white">{module.title}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-neutral-400">
                            {module.lessons?.length || 0} leçon{(module.lessons?.length || 0) > 1 ? 's' : ''}
                          </span>
                          <ChevronDown className={`w-5 h-5 text-neutral-400 transition-transform ${openModule === index ? 'rotate-180' : ''}`} />
                        </div>
                      </button>
                      {openModule === index && module.lessons && (
                        <div className="border-t border-neutral-100 animate-slide-down">
                          {module.lessons.map((lesson, lIndex) => (
                            <div key={lesson.id} className="flex items-center gap-3 px-5 py-3 hover:bg-neutral-300 transition-colors border-b border-neutral-50 last:border-0">
                              <span className="w-6 h-6 rounded text-xs text-neutral-400 flex items-center justify-center flex-shrink-0">
                                {lIndex + 1}
                              </span>
                              <span className="text-sm text-neutral-400 flex-1">{lesson.title}</span>
                              {lesson.duration_minutes && (
                                <span className="text-xs text-neutral-400">{lesson.duration_minutes} min</span>
                              )}
                              {lesson.is_preview ? (
                                <span className="text-xs text-primary-600 font-medium">Aperçu</span>
                              ) : (
                                <Lock className="w-3.5 h-3.5 text-neutral-300" />
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* À qui s'adresse cette formation */}
            <section>
              <h2 className="text-2xl font-bold text-white mb-4">À qui s'adresse cette formation?</h2>
              <p className="text-neutral-600 leading-relaxed">
                Cette formation s'adresse à toutes les personnes qui souhaitent développer leurs compétences en <strong>{course.category?.name.toLowerCase() || 'ce domaine'}</strong>. 
                Le niveau requis est <strong className="capitalize">{course.level}</strong>, ce qui signifie que {course.level === "débutant" ? "aucune connaissance préalable n'est nécessaire" : course.level === "avancé" ? "des bases solides sont recommandées" : "des notions de base sont utiles mais pas obligatoires"}.
              </p>
            </section>

            {/* Prérequis */}
            <section>
              <h2 className="text-2xl font-bold text-white mb-4">Prérequis</h2>
              <p className="text-neutral-600 leading-relaxed">
                {course.level === 'débutant'
                  ? 'Aucun prérequis n\'est nécessaire pour suivre cette formation. Elle est conçue pour débuter from scratch.'
                  : 'Il est recommandé d\'avoir des notions de base dans le domaine ou d\'avoir suivi une formation de niveau débutant au préalable.'}
              </p>
            </section>

            {/* Livraison */}
            <section>
              <h2 className="text-2xl font-bold text-white mb-4">Comment recevez-vous votre formation ?</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="card p-5 flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary-600/10 text-primary-600 flex items-center justify-center flex-shrink-0">
                    <Send className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white text-sm mb-1">Par Telegram</h3>
                    <p className="text-xs text-neutral-500">
                      Recevez votre formation directement sur Telegram après votre achat. Indiquez votre identifiant lors du paiement.
                    </p>
                  </div>
                </div>
                <div className="card p-5 flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary-600/10 text-primary-600 flex items-center justify-center flex-shrink-0">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white text-sm mb-1">Par email</h3>
                    <p className="text-xs text-neutral-500">
                      Recevez votre formation sur votre adresse email. Le contenu et les instructions d'accès vous seront envoyés après l'achat.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Formateur */}
            {course.instructor && (
              <section>
                <h2 className="text-2xl font-bold text-white mb-4">Informations sur le formateur</h2>
                <Link
                  to={`/formateur/${course.instructor.slug}`}
                  className="card-hover p-6 flex flex-col sm:flex-row items-start gap-4"
                >
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 text-white flex items-center justify-center text-xl font-bold flex-shrink-0">
                    {course.instructor.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-lg">{course.instructor.name}</h3>
                    <p className="text-sm text-primary-600 mb-2">{course.instructor.specialties.join(', ')}</p>
                    {course.instructor.bio && (
                      <p className="text-sm text-neutral-600 line-clamp-3">{course.instructor.bio}</p>
                    )}
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-primary-600 mt-3">
                      Voir le profil <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </Link>
              </section>
            )}

            {/* FAQ */}
            {faqs.length > 0 && (
              <section>
                <h2 className="text-2xl font-bold text-white mb-6">Questions fréquentes</h2>
                <FaqAccordion items={faqs.map((f) => ({ question: f.question, answer: f.answer }))} />
              </section>
            )}

            {/* Reviews */}
            <CourseReviews courseId={course.id} />
          </div>

          {/* Sidebar */}
          <aside className="lg:col-span-1 space-y-6">
            {/* Quick info */}
            <div className="card p-6">
              <h3 className="font-bold text-white mb-4">Informations</h3>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-neutral-500">Catégorie</dt>
                  <dd>{course.category && <Link to={`/formations/${course.category.slug}`} className="text-primary-600 font-medium">{course.category.name}</Link>}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-neutral-500">Niveau</dt>
                  <dd className="capitalize text-white font-medium">{course.level}</dd>
                </div>
                {course.duration_hours && (
                  <div className="flex justify-between">
                    <dt className="text-neutral-500">Durée</dt>
                    <dd className="text-white font-medium">{formatDuration(course.duration_hours)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-neutral-500">Langue</dt>
                  <dd className="text-white font-medium capitalize">{course.language}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-neutral-500">Modules</dt>
                  <dd className="text-white font-medium">{modules.length}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-neutral-500">Leçons</dt>
                  <dd className="text-white font-medium">{totalLessons}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-neutral-500">Prix</dt>
                  <dd className="text-white font-bold">{formatPrice(course.price)}</dd>
                </div>
              </dl>
            </div>

            {/* Similar courses */}
            {similarCourses.length > 0 && (
              <div>
                <h3 className="font-bold text-white mb-4">Formations similaires</h3>
                <div className="space-y-4">
                  {similarCourses.slice(0, 4).map((c) => (
                    <Link key={c.id} to={`/formation/${c.slug}`} className="card-hover group flex gap-3 p-3">
                      <div className="w-20 h-20 rounded-lg bg-gradient-to-br from-neutral-200 to-neutral-300 flex-shrink-0 overflow-hidden">
                        {c.image_url ? (
                          <img src={c.image_url} alt={c.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-lg font-black text-neutral-400">
                            {c.title.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-semibold text-white group-hover:text-primary-600 transition-colors line-clamp-2">{c.title}</h4>
                        <p className="text-xs text-neutral-500 mt-1">{formatPrice(c.price)}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Similar courses full grid */}
        {similarCourses.length > 0 && (
          <section className="mt-16">
            <h2 className="text-2xl font-bold text-white mb-6">Formations similaires</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {similarCourses.map((c) => (
                <CourseCard key={c.id} course={c} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
