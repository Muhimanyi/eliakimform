import { Link } from 'react-router-dom';
import { Clock, BarChart, ShoppingCart, Check, Star } from 'lucide-react';
import type { Course } from '@/types';
import { formatPrice } from '@/lib/utils';
import { useCart } from '@/lib/cart-context';
import { useState } from 'react';

const DEFAULT_RATING = 4.7;
const DEFAULT_REVIEW_COUNT = 42;

interface CourseCardProps {
  course: Course;
}

export function CourseCard({ course }: CourseCardProps) {
  const { addToCart, isInCart } = useCart();
  const [added, setAdded] = useState(false);
  const inCart = isInCart(course.id);

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inCart) {
      addToCart({
        courseId: course.id,
        title: course.title,
        slug: course.slug,
        price: course.price,
        imageUrl: course.image_url,
      });
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
    }
  };

  const discount = course.old_price
    ? Math.round(((course.old_price - course.price) / course.old_price) * 100)
    : 0;

  return (
    <Link
      to={`/formation/${course.slug}`}
      className="card-hover group flex flex-col overflow-hidden"
    >
      <div className="relative aspect-video bg-gradient-to-br from-neutral-200 to-neutral-300 overflow-hidden">
        {course.image_url ? (
          <img
            src={course.image_url}
            alt={course.image_alt || course.title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="text-5xl font-black text-primary-600/20 select-none">
              {course.title.slice(0, 2).toUpperCase()}
            </div>
          </div>
        )}
        <div className="absolute top-3 left-3 flex gap-2">
          {course.is_new && <span className="badge-accent">Nouveau</span>}
          {discount > 0 && <span className="badge bg-error-500 text-white border-error-500/20">-{discount}%</span>}
        </div>
      </div>

      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-center gap-2 mb-2">
          {course.category && (
            <Link
              to={`/formations/${course.category.slug}`}
              onClick={(e) => e.stopPropagation()}
              className="text-xs font-medium text-primary-600 hover:text-primary-500"
            >
              {course.category.name}
            </Link>
          )}
          <span className="text-neutral-400 text-xs">•</span>
          <span className="text-xs text-neutral-500 capitalize">{course.level}</span>
        </div>

        <h3 className="font-bold text-white text-base leading-snug mb-1 group-hover:text-primary-600 transition-colors line-clamp-2">
          {course.title}
        </h3>

        {course.subtitle && (
          <p className="text-sm text-neutral-500 line-clamp-2 mb-3">{course.subtitle}</p>
        )}

        {course.instructor && (
          <p className="text-xs text-neutral-500 mb-3">
            par <span className="font-medium text-neutral-400">{course.instructor.name}</span>
          </p>
        )}

        <div className="flex items-center gap-1.5 mb-3">
          <Star className="w-3.5 h-3.5 text-primary-600 fill-primary-600" />
          <span className="text-xs font-semibold text-neutral-400">{DEFAULT_RATING.toFixed(1)}</span>
          <span className="text-xs text-neutral-500">({DEFAULT_REVIEW_COUNT} avis)</span>
        </div>

        <div className="mt-auto flex items-center justify-between pt-3 border-t border-neutral-300/30">
          <div className="flex items-center gap-3 text-xs text-neutral-500">
            {course.duration_hours && (
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> {course.duration_hours}h
              </span>
            )}
            <span className="flex items-center gap-1">
              <BarChart className="w-3.5 h-3.5" /> {course.level}
            </span>
          </div>
          <div className="text-right">
            <div className="flex items-center gap-1.5">
              {course.old_price && (
                <span className="text-xs text-neutral-500 line-through">{formatPrice(course.old_price)}</span>
              )}
              <span className="font-bold text-white">{formatPrice(course.price)}</span>
            </div>
          </div>
        </div>

        <button
          onClick={handleAdd}
          disabled={inCart}
          className={`mt-3 w-full btn text-sm ${added || inCart ? 'btn-secondary' : 'btn-primary'}`}
        >
          {added || inCart ? (
            <>
              <Check className="w-4 h-4" /> {inCart ? 'Dans le panier' : 'Ajouté!'}
            </>
          ) : (
            <>
              <ShoppingCart className="w-4 h-4" /> Ajouter au panier
            </>
          )}
        </button>
      </div>
    </Link>
  );
}
