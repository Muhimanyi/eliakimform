import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { BreadcrumbItem } from '@/types';

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
}

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1 text-sm">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <div key={item.url} className="flex items-center gap-1">
            {isLast ? (
              <span className="text-neutral-500 font-medium" aria-current="page">
                {item.name}
              </span>
            ) : (
              <Link to={item.url} className="text-neutral-400 hover:text-primary-600 transition-colors">
                {item.name}
              </Link>
            )}
            {!isLast && <ChevronRight className="w-4 h-4 text-neutral-400" />}
          </div>
        );
      })}
    </nav>
  );
}
