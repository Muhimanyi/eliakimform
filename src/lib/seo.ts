import { useEffect } from 'react';
import type { BreadcrumbItem } from '@/types';

interface SEOOptions {
  title?: string;
  description?: string;
  canonical?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  ogType?: string;
  noIndex?: boolean;
  breadcrumbs?: BreadcrumbItem[];
  structuredData?: object | object[];
}

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function useSEO(options: SEOOptions) {
  useEffect(() => {
    const baseName = 'FormaHub';
    const title = options.title
      ? `${options.title} | ${baseName}`
      : `${baseName} — Formations en ligne francophones`;
    document.title = title;

    if (options.description) {
      setMeta('name', 'description', options.description);
    }

    if (options.canonical) {
      setLink('canonical', options.canonical);
    }

    if (options.ogTitle || options.title) {
      setMeta('property', 'og:title', options.ogTitle || title);
    }
    if (options.ogDescription || options.description) {
      setMeta('property', 'og:description', options.ogDescription || options.description || '');
    }
    if (options.ogType) {
      setMeta('property', 'og:type', options.ogType);
    } else {
      setMeta('property', 'og:type', 'website');
    }
    setMeta('property', 'og:site_name', baseName);
    setMeta('property', 'og:locale', 'fr_FR');
    if (options.ogImage) {
      setMeta('property', 'og:image', options.ogImage);
      setMeta('name', 'twitter:image', options.ogImage);
    }
    setMeta('name', 'twitter:card', 'summary_large_image');
    if (options.ogTitle || options.title) {
      setMeta('name', 'twitter:title', options.ogTitle || title);
    }
    if (options.ogDescription || options.description) {
      setMeta('name', 'twitter:description', options.ogDescription || options.description || '');
    }

    let robotsEl = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (options.noIndex) {
      if (!robotsEl) {
        robotsEl = document.createElement('meta');
        robotsEl.setAttribute('name', 'robots');
        document.head.appendChild(robotsEl);
      }
      robotsEl.setAttribute('content', 'noindex, nofollow');
    } else if (robotsEl) {
      robotsEl.setAttribute('content', 'index, follow');
    }

    document.querySelectorAll('script[data-structured-data]').forEach((el) => el.remove());

    const structured = options.structuredData
      ? Array.isArray(options.structuredData)
        ? options.structuredData
        : [options.structuredData]
      : [];

    if (options.breadcrumbs && options.breadcrumbs.length > 0) {
      structured.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: options.breadcrumbs.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.name,
          item: item.url,
        })),
      });
    }

    for (const data of structured) {
      const script = document.createElement('script');
      script.setAttribute('type', 'application/ld+json');
      script.setAttribute('data-structured-data', 'true');
      script.textContent = JSON.stringify(data);
      document.head.appendChild(script);
    }
  }, [
    options.title,
    options.description,
    options.canonical,
    options.ogTitle,
    options.ogDescription,
    options.ogImage,
    options.ogType,
    options.noIndex,
    options.breadcrumbs,
    options.structuredData,
  ]);
}
