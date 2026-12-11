import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { slugify } from '@/lib/utils';
import type { Category } from '@/types';

export function AdminCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [editing, setEditing] = useState<Category | null>(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => { loadCategories(); }, []);

  const loadCategories = () => {
    supabase.from('categories').select('*').order('position').then(({ data }) => setCategories((data as Category[]) || []));
  };

  const handleSave = async (formData: Record<string, any>) => {
    const payload = {
      ...formData,
      slug: formData.slug || slugify(formData.name || ''),
    };
    if (editing) {
      await supabase.from('categories').update(payload).eq('id', editing.id);
    } else {
      await supabase.from('categories').insert(payload);
    }
    setShowForm(false);
    setEditing(null);
    loadCategories();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer cette categorie?')) return;
    await supabase.from('categories').delete().eq('id', id);
    loadCategories();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Categories ({categories.length})</h1>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary">
          <Plus className="w-4 h-4" /> Nouvelle categorie
        </button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat) => (
          <div key={cat.id} className="card p-5">
            <div className="flex items-start justify-between mb-2">
              <h3 className="font-bold text-white">{cat.name}</h3>
              <div className="flex gap-1">
                <button onClick={() => { setEditing(cat); setShowForm(true); }} className="p-1 text-neutral-400 hover:text-primary-600"><Pencil className="w-4 h-4" /></button>
                <button onClick={() => handleDelete(cat.id)} className="p-1 text-neutral-400 hover:text-error-500"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
            <p className="text-sm text-neutral-500 line-clamp-2">{cat.short_description}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {cat.is_featured && <span className="badge-primary text-xs">Populaire</span>}
              <span className="badge-neutral text-xs">/{cat.slug}</span>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <CategoryForm category={editing} onSave={handleSave} onClose={() => { setShowForm(false); setEditing(null); }} />
      )}
    </div>
  );
}

function CategoryForm({ category, onSave, onClose }: { category: Category | null; onSave: (data: Record<string, any>) => void; onClose: () => void }) {
  const [form, setForm] = useState<Record<string, any>>({
    name: category?.name || '',
    slug: category?.slug || '',
    short_description: category?.short_description || '',
    long_content: category?.long_content || '',
    icon_name: category?.icon_name || '',
    position: category?.position || 0,
    is_featured: category?.is_featured || false,
    seo_title: category?.seo_title || '',
    meta_description: category?.meta_description || '',
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-neutral-200 rounded-2xl max-w-xl w-full my-8 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-neutral-300/30 sticky top-0 bg-neutral-200 z-10">
          <h2 className="text-lg font-bold text-white">{category ? 'Modifier' : 'Nouvelle'} categorie</h2>
          <button onClick={onClose} className="p-1 text-neutral-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="p-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Nom *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value, slug: category ? form.slug : slugify(e.target.value) })} className="input" />
            </div>
            <div>
              <label className="label">Slug</label>
              <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="input" />
            </div>
          </div>
          <div>
            <label className="label">Description courte</label>
            <input value={form.short_description} onChange={(e) => setForm({ ...form, short_description: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Contenu SEO</label>
            <textarea rows={6} value={form.long_content} onChange={(e) => setForm({ ...form, long_content: e.target.value })} className="input resize-none" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Icone (nom)</label>
              <input value={form.icon_name} onChange={(e) => setForm({ ...form, icon_name: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Position</label>
              <input type="number" value={form.position} onChange={(e) => setForm({ ...form, position: parseInt(e.target.value) || 0 })} className="input" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} className="w-4 h-4 rounded text-primary-600" />
            Categorie populaire
          </label>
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
            <button type="submit" className="btn-primary">{category ? 'Enregistrer' : 'Creer'}</button>
            <button type="button" onClick={onClose} className="btn-secondary">Annuler</button>
          </div>
        </form>
      </div>
    </div>
  );
}
