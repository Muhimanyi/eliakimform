import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { slugify, formatDate } from '@/lib/utils';
import type { BlogPost } from '@/types';

export function AdminBlog() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => { loadPosts(); }, []);

  const loadPosts = () => {
    supabase.from('blog_posts').select('*').order('created_at', { ascending: false }).then(({ data }) => setPosts((data as BlogPost[]) || []));
  };

  const handleSave = async (formData: Record<string, any>) => {
    const payload = {
      ...formData,
      slug: formData.slug || slugify(formData.title || ''),
      published_at: formData.status === 'published' ? (formData.published_at || new Date().toISOString()) : null,
    };
    if (editing) {
      await supabase.from('blog_posts').update(payload).eq('id', editing.id);
    } else {
      await supabase.from('blog_posts').insert(payload);
    }
    setShowForm(false);
    setEditing(null);
    loadPosts();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer cet article?')) return;
    await supabase.from('blog_posts').delete().eq('id', id);
    loadPosts();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Articles ({posts.length})</h1>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary">
          <Plus className="w-4 h-4" /> Nouvel article
        </button>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-neutral-100 border-b border-neutral-300/30">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-neutral-400">Titre</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-400 hidden sm:table-cell">Categorie</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-400 hidden md:table-cell">Date</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-400">Statut</th>
              <th className="text-right px-4 py-3 font-semibold text-neutral-400">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {posts.map((post) => (
              <tr key={post.id} className="hover:bg-neutral-300">
                <td className="px-4 py-3 font-medium text-white">{post.title}</td>
                <td className="px-4 py-3 text-neutral-500 hidden sm:table-cell">{post.category || '—'}</td>
                <td className="px-4 py-3 text-neutral-500 hidden md:table-cell">{formatDate(post.published_at)}</td>
                <td className="px-4 py-3">
                  <span className={`badge ${post.status === 'published' ? 'badge-success' : 'badge-neutral'}`}>
                    {post.status === 'published' ? 'Publie' : 'Brouillon'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <button onClick={() => { setEditing(post); setShowForm(true); }} className="p-1.5 text-neutral-400 hover:text-primary-600"><Pencil className="w-4 h-4" /></button>
                    <button onClick={() => handleDelete(post.id)} className="p-1.5 text-neutral-400 hover:text-error-500"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <BlogForm post={editing} onSave={handleSave} onClose={() => { setShowForm(false); setEditing(null); }} />
      )}
    </div>
  );
}

function BlogForm({ post, onSave, onClose }: { post: BlogPost | null; onSave: (data: Record<string, any>) => void; onClose: () => void }) {
  const [form, setForm] = useState<Record<string, any>>({
    title: post?.title || '',
    slug: post?.slug || '',
    excerpt: post?.excerpt || '',
    content: post?.content || '',
    category: post?.category || '',
    author_name: post?.author_name || 'FormaHub',
    image_url: post?.image_url || '',
    status: post?.status || 'draft',
    seo_title: post?.seo_title || '',
    meta_description: post?.meta_description || '',
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-neutral-200 rounded-2xl max-w-2xl w-full my-8 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-neutral-300/30 sticky top-0 bg-neutral-200 z-10">
          <h2 className="text-lg font-bold text-white">{post ? 'Modifier' : 'Nouvel'} article</h2>
          <button onClick={onClose} className="p-1 text-neutral-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="p-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Titre *</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value, slug: post ? form.slug : slugify(e.target.value) })} className="input" />
            </div>
            <div>
              <label className="label">Slug</label>
              <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="input" />
            </div>
          </div>
          <div>
            <label className="label">Extrait</label>
            <textarea rows={2} value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} className="input resize-none" />
          </div>
          <div>
            <label className="label">Contenu</label>
            <textarea rows={10} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="input resize-none font-mono text-sm" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Categorie</label>
              <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Auteur</label>
              <input value={form.author_name} onChange={(e) => setForm({ ...form, author_name: e.target.value })} className="input" />
            </div>
          </div>
          <div>
            <label className="label">Image (URL)</label>
            <input value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Statut</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'draft' | 'published' })} className="input">
              <option value="draft">Brouillon</option>
              <option value="published">Publie</option>
            </select>
          </div>
          <div className="border-t border-neutral-300/30 pt-4">
            <h3 className="font-semibold text-white mb-3">SEO</h3>
            <div className="space-y-3">
              <div>
                <label className="label">Titre SEO</label>
                <input value={form.seo_title} onChange={(e) => setForm({ ...form, seo_title: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Meta description</label>
                <textarea rows={2} value={form.meta_description} onChange={(e) => setForm({ ...form, meta_description: e.target.value })} className="input resize-none" />
              </div>
            </div>
          </div>
          <div className="flex gap-3 pt-4 border-t border-neutral-300/30">
            <button type="submit" className="btn-primary">{post ? 'Enregistrer' : 'Creer'}</button>
            <button type="button" onClick={onClose} className="btn-secondary">Annuler</button>
          </div>
        </form>
      </div>
    </div>
  );
}
