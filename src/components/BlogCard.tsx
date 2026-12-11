import { Link } from 'react-router-dom';
import { Calendar, ArrowRight } from 'lucide-react';
import type { BlogPost } from '@/types';
import { formatDate, truncate } from '@/lib/utils';

interface BlogCardProps {
  post: BlogPost;
}

export function BlogCard({ post }: BlogCardProps) {
  return (
    <Link
      to={`/blog/${post.slug}`}
      className="card-hover group flex flex-col overflow-hidden"
    >
      <div className="relative aspect-[16/9] bg-gradient-to-br from-neutral-200 to-neutral-300 overflow-hidden">
        {post.image_url ? (
          <img
            src={post.image_url}
            alt={post.title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="text-4xl font-black text-primary-600/20 select-none">
              {post.category?.[0]?.toUpperCase() || 'B'}
            </div>
          </div>
        )}
        {post.category && (
          <span className="absolute top-3 left-3 badge-primary">{post.category}</span>
        )}
      </div>

      <div className="flex flex-col flex-1 p-5">
        <div className="flex items-center gap-2 text-xs text-neutral-500 mb-2">
          <Calendar className="w-3.5 h-3.5" />
          {formatDate(post.published_at)}
        </div>

        <h3 className="font-bold text-white text-base leading-snug mb-2 group-hover:text-primary-600 transition-colors line-clamp-2">
          {post.title}
        </h3>

        {post.excerpt && (
          <p className="text-sm text-neutral-500 line-clamp-3 mb-4">{truncate(post.excerpt, 150)}</p>
        )}

        <div className="mt-auto flex items-center gap-1 text-sm font-medium text-primary-600 group-hover:gap-2 transition-all">
          Lire l'article <ArrowRight className="w-4 h-4" />
        </div>
      </div>
    </Link>
  );
}
