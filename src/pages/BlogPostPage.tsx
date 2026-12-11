import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Calendar, ArrowRight, ChevronLeft } from 'lucide-react';
import { useSEO } from '@/lib/seo';
import { supabase } from '@/lib/supabase';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { BlogCard } from '@/components/BlogCard';
import { formatDate } from '@/lib/utils';
import type { BlogPost } from '@/types';

export function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  useSEO({
    title: post?.seo_title || post?.title,
    description: post?.meta_description || post?.excerpt || undefined,
    canonical: post?.canonical_url || undefined,
    ogImage: post?.og_image || post?.image_url || undefined,
    ogType: 'article',
    breadcrumbs: [
      { name: 'Accueil', url: '/' },
      { name: 'Blog', url: '/blog' },
      { name: post?.title || '', url: `/blog/${slug}` },
    ],
    structuredData: post
      ? {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title,
          description: post.meta_description || post.excerpt,
          datePublished: post.published_at,
          author: { '@type': 'Organization', name: post.author_name || 'FormaHub' },
          publisher: { '@type': 'Organization', name: 'FormaHub' },
        }
      : undefined,
  });

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    window.scrollTo(0, 0);

    supabase
      .from('blog_posts')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle()
      .then(({ data }) => {
        if (!data) {
          setLoading(false);
          return;
        }
        setPost(data as BlogPost);
        if ((data as BlogPost).category) {
          supabase
            .from('blog_posts')
            .select('*')
            .eq('status', 'published')
            .neq('id', (data as BlogPost).id)
            .ilike('category', `%${(data as BlogPost).category}%`)
            .limit(3)
            .then(({ data: related }) => {
              setRelatedPosts((related as BlogPost[]) || []);
            });
        }
        setLoading(false);
      });
  }, [slug]);

  if (loading) {
    return (
      <div className="container-page py-20">
        <div className="animate-pulse space-y-4 max-w-3xl">
          <div className="h-8 bg-neutral-200 rounded w-3/4"></div>
          <div className="h-4 bg-neutral-200 rounded w-1/3"></div>
          <div className="h-4 bg-neutral-200 rounded"></div>
          <div className="h-4 bg-neutral-200 rounded"></div>
          <div className="h-4 bg-neutral-200 rounded w-5/6"></div>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="text-2xl font-bold text-white mb-4">Article introuvable</h1>
        <Link to="/blog" className="btn-primary">Voir tous les articles</Link>
      </div>
    );
  }

  return (
    <div>
      <div className="bg-neutral-200 border-b border-neutral-300/30">
        <div className="container-page py-6">
          <Breadcrumbs items={[
            { name: 'Accueil', url: '/' },
            { name: 'Blog', url: '/blog' },
            { name: post.title, url: `/blog/${post.slug}` },
          ]} />
        </div>
      </div>

      <article className="container-narrow py-10">
        <Link to="/blog" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-primary-600 transition-colors mb-6">
          <ChevronLeft className="w-4 h-4" /> Retour au blog
        </Link>

        {post.category && <span className="badge-primary mb-4">{post.category}</span>}
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">{post.title}</h1>

        <div className="flex items-center gap-3 text-sm text-neutral-500 mb-8">
          {post.author_name && <span>par {post.author_name}</span>}
          {post.published_at && (
            <>
              <span>•</span>
              <span className="flex items-center gap-1"><Calendar className="w-4 h-4" /> {formatDate(post.published_at)}</span>
            </>
          )}
        </div>

        {post.image_url && (
          <div className="aspect-[16/9] rounded-2xl overflow-hidden bg-neutral-100 mb-8">
            <img src={post.image_url} alt={post.title} className="w-full h-full object-cover" />
          </div>
        )}

        {post.excerpt && (
          <p className="text-lg text-neutral-600 font-medium mb-8 leading-relaxed">{post.excerpt}</p>
        )}

        {post.content && (
          <div className="prose-content">
            <div className="whitespace-pre-line text-neutral-400 leading-relaxed">{post.content}</div>
          </div>
        )}
      </article>

      {relatedPosts.length > 0 && (
        <section className="container-page py-12 border-t border-neutral-300/30">
          <div className="flex items-end justify-between mb-6">
            <h2 className="text-2xl font-bold text-white">Articles liés</h2>
            <Link to="/blog" className="flex items-center gap-1 text-sm font-medium text-primary-600 hover:gap-2 transition-all">
              Voir tout <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedPosts.map((p) => (
              <BlogCard key={p.id} post={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
