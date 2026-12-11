import { useEffect, useState } from 'react';
import { CheckCircle, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Course, Category, Instructor, BlogPost } from '@/types';

interface SEOCheck {
  title: boolean;
  metaDescription: boolean;
  slug: boolean;
  imageAlt: boolean;
  primaryKeyword: boolean;
}

interface SEOReport {
  type: string;
  name: string;
  url: string;
  checks: SEOCheck;
  issues: string[];
}

export function AdminSEOHealth() {
  const [reports, setReports] = useState<SEOReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'issues'>('all');

  useEffect(() => {
    Promise.all([
      supabase.from('courses').select('title, slug, seo_title, meta_description, primary_keyword, image_alt, status').eq('status', 'published'),
      supabase.from('categories').select('name, slug, seo_title, meta_description'),
      supabase.from('instructors').select('name, slug, seo_title, meta_description'),
      supabase.from('blog_posts').select('title, slug, seo_title, meta_description, status').eq('status', 'published'),
    ]).then(([courseRes, catRes, instRes, blogRes]) => {
      const all: SEOReport[] = [];

      ((courseRes.data as Course[]) || []).forEach((c) => {
        const checks: SEOCheck = {
          title: !!c.seo_title,
          metaDescription: !!c.meta_description,
          slug: !!c.slug && c.slug.length > 0,
          imageAlt: !!c.image_alt,
          primaryKeyword: !!c.primary_keyword,
        };
        const issues: string[] = [];
        if (!checks.title) issues.push('Titre SEO manquant');
        if (!checks.metaDescription) issues.push('Meta description manquante');
        if (!checks.imageAlt) issues.push('Texte alternatif image manquant');
        if (!checks.primaryKeyword) issues.push('Mot-cle principal manquant');
        all.push({ type: 'Formation', name: c.title, url: `/formation/${c.slug}`, checks, issues });
      });

      ((catRes.data as Category[]) || []).forEach((c) => {
        const checks: SEOCheck = {
          title: !!c.seo_title,
          metaDescription: !!c.meta_description,
          slug: !!c.slug,
          imageAlt: true,
          primaryKeyword: true,
        };
        const issues: string[] = [];
        if (!checks.title) issues.push('Titre SEO manquant');
        if (!checks.metaDescription) issues.push('Meta description manquante');
        all.push({ type: 'Categorie', name: c.name, url: `/formations/${c.slug}`, checks, issues });
      });

      ((instRes.data as Instructor[]) || []).forEach((i) => {
        const checks: SEOCheck = {
          title: !!i.seo_title,
          metaDescription: !!i.meta_description,
          slug: !!i.slug,
          imageAlt: true,
          primaryKeyword: true,
        };
        const issues: string[] = [];
        if (!checks.title) issues.push('Titre SEO manquant');
        if (!checks.metaDescription) issues.push('Meta description manquante');
        all.push({ type: 'Formateur', name: i.name, url: `/formateur/${i.slug}`, checks, issues });
      });

      ((blogRes.data as BlogPost[]) || []).forEach((b) => {
        const checks: SEOCheck = {
          title: !!b.seo_title,
          metaDescription: !!b.meta_description,
          slug: !!b.slug,
          imageAlt: true,
          primaryKeyword: true,
        };
        const issues: string[] = [];
        if (!checks.title) issues.push('Titre SEO manquant');
        if (!checks.metaDescription) issues.push('Meta description manquante');
        all.push({ type: 'Article', name: b.title, url: `/blog/${b.slug}`, checks, issues });
      });

      setReports(all);
      setLoading(false);
    });
  }, []);

  const filtered = filter === 'issues' ? reports.filter((r) => r.issues.length > 0) : reports;
  const totalIssues = reports.reduce((sum, r) => sum + r.issues.length, 0);
  const healthyCount = reports.filter((r) => r.issues.length === 0).length;

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-2">SEO Health</h1>
      <p className="text-neutral-500 mb-6">Audit SEO automatique de toutes les pages indexables.</p>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="card p-4">
          <p className="text-2xl font-bold text-white">{reports.length}</p>
          <p className="text-sm text-neutral-500">Pages analysees</p>
        </div>
        <div className="card p-4">
          <p className="text-2xl font-bold text-success-600">{healthyCount}</p>
          <p className="text-sm text-neutral-500">Pages conformes</p>
        </div>
        <div className="card p-4">
          <p className="text-2xl font-bold text-error-500">{totalIssues}</p>
          <p className="text-sm text-neutral-500">Problemes detectes</p>
        </div>
      </div>

      <div className="flex gap-2 mb-4">
        <button onClick={() => setFilter('all')} className={`px-4 py-2 rounded-lg text-sm font-medium ${filter === 'all' ? 'bg-primary-600 text-white' : 'bg-neutral-200 border border-neutral-300/30 text-neutral-600'}`}>
          Toutes les pages ({reports.length})
        </button>
        <button onClick={() => setFilter('issues')} className={`px-4 py-2 rounded-lg text-sm font-medium ${filter === 'issues' ? 'bg-primary-600 text-white' : 'bg-neutral-200 border border-neutral-300/30 text-neutral-600'}`}>
          Avec problemes ({reports.filter((r) => r.issues.length > 0).length})
        </button>
      </div>

      {loading ? (
        <p className="text-neutral-500">Analyse en cours...</p>
      ) : (
        <div className="space-y-2">
          {filtered.map((report, index) => (
            <div key={index} className="card p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  {report.issues.length === 0 ? (
                    <CheckCircle className="w-5 h-5 text-success-500 flex-shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-warning-500 flex-shrink-0" />
                  )}
                  <div>
                    <p className="font-medium text-white text-sm">{report.name}</p>
                    <p className="text-xs text-neutral-500">{report.type} • {report.url}</p>
                  </div>
                </div>
                {report.issues.length > 0 && (
                  <div className="flex flex-wrap gap-1 justify-end">
                    {report.issues.map((issue, i) => (
                      <span key={i} className="badge bg-warning-100 text-warning-700 text-xs">{issue}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
