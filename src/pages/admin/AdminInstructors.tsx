import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { slugify } from '@/lib/utils';
import type { Instructor } from '@/types';

export function AdminInstructors() {
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [editing, setEditing] = useState<Instructor | null>(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => { loadInstructors(); }, []);

  const loadInstructors = () => {
    supabase.from('instructors').select('*').order('position').then(({ data }) => setInstructors((data as Instructor[]) || []));
  };

  const handleSave = async (formData: Record<string, any>) => {
    const payload = {
      ...formData,
      slug: formData.slug || slugify(formData.name || ''),
      specialties: typeof formData.specialties === 'string'
        ? formData.specialties.split(',').map((s: string) => s.trim()).filter(Boolean)
        : formData.specialties || [],
    };
    if (editing) {
      await supabase.from('instructors').update(payload).eq('id', editing.id);
    } else {
      await supabase.from('instructors').insert(payload);
    }
    setShowForm(false);
    setEditing(null);
    loadInstructors();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer ce formateur?')) return;
    await supabase.from('instructors').delete().eq('id', id);
    loadInstructors();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Formateurs ({instructors.length})</h1>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary">
          <Plus className="w-4 h-4" /> Nouveau formateur
        </button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {instructors.map((inst) => (
          <div key={inst.id} className="card p-5">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 text-white flex items-center justify-center text-sm font-bold">
                  {inst.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                </div>
                <h3 className="font-bold text-white">{inst.name}</h3>
              </div>
              <div className="flex gap-1">
                <button onClick={() => { setEditing(inst); setShowForm(true); }} className="p-1 text-neutral-400 hover:text-primary-600"><Pencil className="w-4 h-4" /></button>
                <button onClick={() => handleDelete(inst.id)} className="p-1 text-neutral-400 hover:text-error-500"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
            {inst.bio && <p className="text-sm text-neutral-500 line-clamp-2">{inst.bio}</p>}
            {inst.specialties.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {inst.specialties.map((s) => <span key={s} className="badge-neutral text-xs">{s}</span>)}
              </div>
            )}
          </div>
        ))}
      </div>

      {showForm && (
        <InstructorForm instructor={editing} onSave={handleSave} onClose={() => { setShowForm(false); setEditing(null); }} />
      )}
    </div>
  );
}

function InstructorForm({ instructor, onSave, onClose }: { instructor: Instructor | null; onSave: (data: Record<string, any>) => void; onClose: () => void }) {
  const [form, setForm] = useState<Record<string, any>>({
    name: instructor?.name || '',
    slug: instructor?.slug || '',
    bio: instructor?.bio || '',
    specialties: instructor?.specialties?.join(', ') || '',
    photo_url: instructor?.photo_url || '',
    position: instructor?.position || 0,
    seo_title: instructor?.seo_title || '',
    meta_description: instructor?.meta_description || '',
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-neutral-200 rounded-2xl max-w-xl w-full my-8 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-neutral-300/30 sticky top-0 bg-neutral-200 z-10">
          <h2 className="text-lg font-bold text-white">{instructor ? 'Modifier' : 'Nouveau'} formateur</h2>
          <button onClick={onClose} className="p-1 text-neutral-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="p-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Nom *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value, slug: instructor ? form.slug : slugify(e.target.value) })} className="input" />
            </div>
            <div>
              <label className="label">Slug</label>
              <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="input" />
            </div>
          </div>
          <div>
            <label className="label">Biographie</label>
            <textarea rows={4} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="input resize-none" />
          </div>
          <div>
            <label className="label">Specialites (separees par des virgules)</label>
            <input value={form.specialties} onChange={(e) => setForm({ ...form, specialties: e.target.value })} className="input" placeholder="SEO, Marketing, E-commerce" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Photo (URL)</label>
              <input value={form.photo_url} onChange={(e) => setForm({ ...form, photo_url: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Position</label>
              <input type="number" value={form.position} onChange={(e) => setForm({ ...form, position: parseInt(e.target.value) || 0 })} className="input" />
            </div>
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
            <button type="submit" className="btn-primary">{instructor ? 'Enregistrer' : 'Creer'}</button>
            <button type="button" onClick={onClose} className="btn-secondary">Annuler</button>
          </div>
        </form>
      </div>
    </div>
  );
}
