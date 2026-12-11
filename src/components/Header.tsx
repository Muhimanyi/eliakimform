import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Search, ShoppingCart, Menu, X, ChevronDown, User, LogOut, LayoutDashboard, BookOpen } from 'lucide-react';
import { Logo } from './Logo';
import { useCart } from '@/lib/cart-context';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import type { Course, Category, Instructor, BlogPost } from '@/types';

interface SearchResult {
  courses: Course[];
  categories: Category[];
  instructors: Instructor[];
  blogPosts: BlogPost[];
}

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { count } = useCart();
  const { session, profile, isAdmin, signOut } = useAuth();

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    supabase
      .from('categories')
      .select('*')
      .order('position')
      .then(({ data }) => {
        if (data) setCategories(data as Category[]);
      });
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      return;
    }

    const timer = setTimeout(async () => {
      const query = searchQuery.trim();
      const [coursesRes, categoriesRes, instructorsRes, blogRes] = await Promise.all([
        supabase
          .from('courses')
          .select('id, title, slug, subtitle, price, image_url, level')
          .eq('status', 'published')
          .ilike('title', `%${query}%`)
          .limit(5),
        supabase
          .from('categories')
          .select('*')
          .ilike('name', `%${query}%`)
          .limit(3),
        supabase
          .from('instructors')
          .select('*')
          .ilike('name', `%${query}%`)
          .limit(3),
        supabase
          .from('blog_posts')
          .select('id, title, slug, excerpt')
          .eq('status', 'published')
          .ilike('title', `%${query}%`)
          .limit(3),
      ]);

      setSearchResults({
        courses: (coursesRes.data as Course[]) || [],
        categories: (categoriesRes.data as Category[]) || [],
        instructors: (instructorsRes.data as Instructor[]) || [],
        blogPosts: (blogRes.data as BlogPost[]) || [],
      });
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/recherche?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
      setSearchQuery('');
    }
  };

  const hasResults =
    searchResults &&
    (searchResults.courses.length > 0 ||
      searchResults.categories.length > 0 ||
      searchResults.instructors.length > 0 ||
      searchResults.blogPosts.length > 0);

  return (
    <header className="sticky top-0 z-50 bg-black/95 backdrop-blur-md border-b border-neutral-300/20">
      <div className="container-page">
        <div className="flex items-center justify-between h-14 lg:h-16 gap-3 lg:gap-4">
          <div className="flex items-center gap-4 lg:gap-6">
            <Logo />
            <nav className="hidden lg:flex items-center gap-1">
              <NavLink to="/formations">Formations</NavLink>
              <div className="relative group">
                <button className="flex items-center gap-1 px-2.5 py-1.5 text-sm font-medium text-neutral-500 hover:text-white transition-colors">
                  Catégories <ChevronDown className="w-4 h-4" />
                </button>
                <div className="absolute left-0 top-full pt-2 invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-all duration-200">
                  <div className="bg-neutral-200 rounded-xl shadow-card-hover border border-neutral-300/40 p-2 w-64">
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/formations/${cat.slug}`}
                        className="block px-3 py-2 rounded-lg text-sm text-neutral-500 hover:bg-neutral-300 hover:text-primary-600 transition-colors"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
              <NavLink to="/formateurs">Formateurs</NavLink>
              <NavLink to="/formations?filter=new">Nouveautés</NavLink>
              <NavLink to="/formations?filter=popular">Populaires</NavLink>
              <NavLink to="/blog">Blog</NavLink>
              <NavLink to="/a-propos">À propos</NavLink>
              <NavLink to="/contact">Contact</NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <div ref={searchRef} className="relative hidden md:block">
              <form onSubmit={handleSearchSubmit}>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchOpen(true);
                    }}
                    onFocus={() => setSearchOpen(true)}
                    placeholder="Rechercher une formation..."
                    className="w-44 xl:w-64 pl-9 pr-3 py-1.5 text-sm rounded-lg bg-neutral-200 border border-neutral-300/40 text-white placeholder-neutral-400 focus:border-primary-600/40 focus:ring-2 focus:ring-primary-600/20 transition-all outline-none"
                  />
                </div>
              </form>
              {searchOpen && searchQuery.trim() && (
                <div className="absolute right-0 top-full mt-2 w-96 bg-neutral-200 rounded-xl shadow-card-hover border border-neutral-300/40 max-h-[70vh] overflow-y-auto animate-slide-down">
                  {hasResults ? (
                    <div className="p-2">
                      {searchResults!.courses.length > 0 && (
                        <div className="mb-2">
                          <p className="px-3 py-1.5 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Formations</p>
                          {searchResults!.courses.map((course) => (
                            <Link
                              key={course.id}
                              to={`/formation/${course.slug}`}
                              className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-neutral-300 transition-colors"
                            >
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-white truncate">{course.title}</p>
                                <p className="text-xs text-neutral-500 truncate">{course.subtitle}</p>
                              </div>
                            </Link>
                          ))}
                        </div>
                      )}
                      {searchResults!.instructors.length > 0 && (
                        <div className="mb-2">
                          <p className="px-3 py-1.5 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Formateurs</p>
                          {searchResults!.instructors.map((inst) => (
                            <Link
                              key={inst.id}
                              to={`/formateur/${inst.slug}`}
                              className="block px-3 py-2 rounded-lg hover:bg-neutral-300 transition-colors"
                            >
                              <p className="text-sm font-medium text-white">{inst.name}</p>
                              <p className="text-xs text-neutral-500">{inst.specialties.join(', ')}</p>
                            </Link>
                          ))}
                        </div>
                      )}
                      {searchResults!.categories.length > 0 && (
                        <div className="mb-2">
                          <p className="px-3 py-1.5 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Catégories</p>
                          {searchResults!.categories.map((cat) => (
                            <Link
                              key={cat.id}
                              to={`/formations/${cat.slug}`}
                              className="block px-3 py-2 rounded-lg hover:bg-neutral-300 transition-colors"
                            >
                              <p className="text-sm font-medium text-white">{cat.name}</p>
                            </Link>
                          ))}
                        </div>
                      )}
                      {searchResults!.blogPosts.length > 0 && (
                        <div>
                          <p className="px-3 py-1.5 text-xs font-semibold text-neutral-400 uppercase tracking-wide">Articles</p>
                          {searchResults!.blogPosts.map((post) => (
                            <Link
                              key={post.id}
                              to={`/blog/${post.slug}`}
                              className="block px-3 py-2 rounded-lg hover:bg-neutral-300 transition-colors"
                            >
                              <p className="text-sm font-medium text-white">{post.title}</p>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : searchQuery.trim().length > 1 ? (
                    <div className="p-6 text-center text-sm text-neutral-500">
                      Aucun résultat pour « {searchQuery} »
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            <Link
              to="/panier"
              className="relative p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-200 hover:text-white transition-colors"
              aria-label="Panier"
            >
              <ShoppingCart className="w-5 h-5" />
              {count > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-primary-600 text-black text-xs font-semibold rounded-full flex items-center justify-center">
                  {count}
                </span>
              )}
            </Link>

            {session ? (
              <div ref={userMenuRef} className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-1.5 p-1 pr-1.5 rounded-lg hover:bg-neutral-200 transition-colors"
                >
                  <div className="w-7 h-7 rounded-full bg-primary-600/20 text-primary-600 flex items-center justify-center text-sm font-semibold">
                    {profile?.full_name?.[0]?.toUpperCase() || profile?.email?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <ChevronDown className="w-4 h-4 text-neutral-400" />
                </button>
                {userMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-56 bg-neutral-200 rounded-xl shadow-card-hover border border-neutral-300/40 p-2 animate-slide-down">
                    <Link to="/mes-formations" className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-neutral-500 hover:bg-neutral-300 transition-colors">
                      <BookOpen className="w-4 h-4" /> Mes formations
                    </Link>
                    <Link to="/compte" className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-neutral-500 hover:bg-neutral-300 transition-colors">
                      <User className="w-4 h-4" /> Mon compte
                    </Link>
                    {isAdmin && (
                      <Link to="/admin" className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-neutral-500 hover:bg-neutral-300 transition-colors">
                        <LayoutDashboard className="w-4 h-4" /> Administration
                      </Link>
                    )}
                    <button
                      onClick={() => signOut()}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-neutral-500 hover:bg-neutral-300 transition-colors"
                    >
                      <LogOut className="w-4 h-4" /> Déconnexion
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/connexion" className="hidden sm:block btn-secondary text-sm">
                Connexion
              </Link>
            )}

            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-200 transition-colors"
              aria-label="Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-neutral-300/20 bg-neutral-200 animate-slide-down">
          <div className="container-page py-3 space-y-0.5">
            <MobileLink to="/">Accueil</MobileLink>
            <MobileLink to="/formations">Nos formations</MobileLink>
            <MobileLink to="/contact">Contact</MobileLink>
            <MobileLink to="/connexion">Espace membre</MobileLink>
          </div>
        </div>
      )}
    </header>
  );
}

function NavLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="px-2.5 py-1.5 text-sm font-medium text-neutral-500 hover:text-white transition-colors rounded-lg hover:bg-neutral-200"
    >
      {children}
    </Link>
  );
}

function MobileLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="block px-3 py-2 rounded-lg text-sm font-medium text-neutral-500 hover:bg-neutral-300 hover:text-primary-600 transition-colors">
      {children}
    </Link>
  );
}
