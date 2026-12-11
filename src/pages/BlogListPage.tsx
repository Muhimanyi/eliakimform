import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSEO } from '@/lib/seo';
import { supabase } from '@/lib/supabase';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { BlogCard } from '@/components/BlogCard';
import type { BlogPost } from '@/types';

export function BlogListPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('');

  useSEO({
    title: 'Blog — Conseils et guides',
    description: 'Conseils, guides et actualités sur la formation en ligne: SEO, e-commerce, IA, trading, marketing digital, business et plus.',
    breadcrumbs: [{ name: 'Accueil', url: '/' }, { name: 'Blog', url: '/blog' }],
  });

  useEffect(() => {
    let query = supabase
      .from('blog_posts')
      .select('*')
      .eq('status', 'published')
      .order('published_at', { ascending: false });
    if (selectedCategory) {
      query = query.ilike('category', `%${selectedCategory}%`);
    }
    query.then(({ data }) => {
      setPosts((data as BlogPost[]) || []);
      setLoading(false);
    });
  }, [selectedCategory]);

  const categories = ['SEO', 'E-commerce', 'Intelligence Artificielle', 'SMMA', 'Trading', 'Marketing Digital'];

  return (
    <div>
      <div className="bg-neutral-200 border-b border-neutral-300/30">
        <div className="container-page py-6">
          <Breadcrumbs items={[{ name: 'Accueil', url: '/' }, { name: 'Blog', url: '/blog' }]} />
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-4 mb-3">Blog</h1>
          <p className="text-neutral-600 max-w-2xl">
            Conseils, guides et actualités pour développer vos compétences et faire les bons choix de formation.
          </p>
        </div>
      </div>

      <div className="container-page py-10">
        <div className="flex flex-wrap gap-2 mb-8">
          <button
            onClick={() => setSelectedCategory('')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              !selectedCategory ? 'bg-primary-600 text-white' : 'bg-neutral-200 text-neutral-600 border border-neutral-300/30 hover:bg-neutral-300'
            }`}
          >
            Tous les articles
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                selectedCategory === cat ? 'bg-primary-600 text-white' : 'bg-neutral-200 text-neutral-600 border border-neutral-300/30 hover:bg-neutral-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="card p-5 animate-pulse">
                <div className="aspect-[16/9] bg-neutral-200 rounded-lg mb-4"></div>
                <div className="h-4 bg-neutral-200 rounded mb-2"></div>
                <div className="h-3 bg-neutral-200 rounded w-2/3"></div>
              </div>
            ))}
          </div>
        ) : posts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {posts.map((post) => (
              <BlogCard key={post.id} post={post} />
            ))}
          </div>
        ) : (
          <div className="text-center py-20">
            <p className="text-neutral-500">Aucun article publié dans cette catégorie pour le moment.</p>
          </div>
        )}
      </div>
    </div>
  );
}
