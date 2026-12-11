import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X, Search, ChevronDown, ChevronRight, GripVertical, PlayCircle, Clock, Layers } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { slugify, formatPrice } from '@/lib/utils';
import { ImageUpload } from '@/components/ImageUpload';
import type { Course, Category, Instructor, CourseLevel, Module, Lesson } from '@/types';
import { PUBLIC_COURSE_COLUMNS } from '@/lib/course-select';

type FormModule = {
  id: string;
  title: string;
  position: number;
  lessons: FormLesson[];
};
type FormLesson = {
  id: string;
  title: string;
  position: number;
  duration_minutes: number | null;
  content: string | null;
  video_url: string | null;
  is_preview: boolean;
};

export function AdminCourses() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Course | null>(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    loadCourses();
    supabase.from('categories').select('*').order('position').then(({ data }) => setCategories((data as Category[]) || []));
    supabase.from('instructors').select('*').order('name').then(({ data }) => setInstructors((data as Instructor[]) || []));
  }, []);

  const loadCourses = () => {
    Promise.all([
      supabase
        .from('courses')
        .select(`${PUBLIC_COURSE_COLUMNS}, category:categories(*), instructor:instructors(*)`)
        .order('position'),
      supabase.rpc('get_all_download_links'),
    ]).then(([coursesRes, linksRes]) => {
      const linkMap = new Map<string, string>(
        ((linksRes.data as { course_id: string; download_url: string }[]) || []).map((r) => [r.course_id, r.download_url])
      );
      setCourses(
        ((coursesRes.data as Course[]) || []).map((c) => ({ ...c, download_url: linkMap.get(c.id) ?? null }))
      );
    });
  };

  const handleSave = async (formData: Record<string, any>, modules: FormModule[]) => {
    const payload = {
      title: formData.title,
      slug: formData.slug || slugify(formData.title || ''),
      subtitle: formData.subtitle || null,
      description: formData.description || null,
      category_id: formData.category_id || null,
      instructor_id: formData.instructor_id || null,
      level: formData.level,
      language: formData.language,
      duration_hours: formData.duration_hours === '' ? null : formData.duration_hours,
      price: formData.price,
      old_price: formData.old_price === '' ? null : formData.old_price,
      image_url: formData.image_url || null,
      video_proof_url: formData.video_proof_url || null,
      download_url: formData.download_url || null,
      status: formData.status,
      is_featured: formData.is_featured,
      is_new: formData.is_new,
      seo_title: formData.seo_title || `${formData.title} : programme et informations | FormaHub`,
      meta_description: formData.meta_description || `Decouvrez la formation ${formData.title}: programme, contenu, objectifs, formateur et informations disponibles.`,
      primary_keyword: formData.primary_keyword || null,
      image_alt: formData.image_alt || null,
    };

    let courseId: string;

    if (editing) {
      await supabase.from('courses').update(payload).eq('id', editing.id);
      courseId = editing.id;
    } else {
      const { data } = await supabase.from('courses').insert(payload).select('id').single();
      courseId = data.id;
    }

    await syncModules(courseId, modules);

    setShowForm(false);
    setEditing(null);
    loadCourses();
  };

  const syncModules = async (courseId: string, modules: FormModule[]) => {
    const { data: existingModuleRows } = await supabase
      .from('modules')
      .select('id, lessons(id)')
      .eq('course_id', courseId);

    const existingModules = (existingModuleRows || []) as {
      id: string;
      lessons?: { id: string }[];
    }[];

    const existingModuleIds = new Set((existingModules || []).map((m) => m.id));
    const existingLessonIds = new Set(
      (existingModules || []).flatMap((m) => (m.lessons || []).map((l) => l.id))
    );

    const formModuleIds = new Set(modules.map((m) => m.id));
    const formLessonIds = new Set(modules.flatMap((m) => m.lessons.map((l) => l.id)));

    const moduleIdsToDelete = [...existingModuleIds].filter((id) => !formModuleIds.has(id));
    const lessonIdsToDelete = [...existingLessonIds].filter((id) => !formLessonIds.has(id));

    if (lessonIdsToDelete.length > 0) {
      await supabase.from('lessons').delete().in('id', lessonIdsToDelete);
    }
    if (moduleIdsToDelete.length > 0) {
      await supabase.from('modules').delete().in('id', moduleIdsToDelete);
    }

    for (let i = 0; i < modules.length; i++) {
      const m = modules[i];
      const isNewModule = m.id.startsWith('tmp-');

      let moduleId: string;

      if (isNewModule) {
        const { data: modData, error: modError } = await supabase
          .from('modules')
          .insert({ course_id: courseId, title: m.title, position: i })
          .select('id')
          .single();

        if (modError || !modData) continue;
        moduleId = modData.id;
      } else {
        moduleId = m.id;
        await supabase
          .from('modules')
          .update({ title: m.title, position: i })
          .eq('id', moduleId);
      }

      for (let li = 0; li < m.lessons.length; li++) {
        const l = m.lessons[li];
        const lessonPayload = {
          module_id: moduleId,
          title: l.title,
          position: li,
          duration_minutes: l.duration_minutes,
          content: l.content,
          video_url: l.video_url,
          is_preview: l.is_preview,
        };

        if (l.id.startsWith('tmp-')) {
          await supabase.from('lessons').insert(lessonPayload);
        } else {
          await supabase.from('lessons').update(lessonPayload).eq('id', l.id);
        }
      }
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer cette formation?')) return;
    await supabase.from('courses').delete().eq('id', id);
    loadCourses();
  };

  const filtered = courses.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Formations ({courses.length})</h1>
        <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-primary">
          <Plus className="w-4 h-4" /> Nouvelle formation
        </button>
      </div>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher..." className="input pl-9" />
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-neutral-100 border-b border-neutral-300/30">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-neutral-400">Titre</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-400 hidden md:table-cell">Categorie</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-400 hidden sm:table-cell">Prix</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-400 hidden lg:table-cell">Téléchargement</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-400">Statut</th>
              <th className="text-right px-4 py-3 font-semibold text-neutral-400">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {filtered.map((course) => (
              <tr key={course.id} className="hover:bg-neutral-300 transition-colors">
                <td className="px-4 py-3 font-medium text-white">{course.title}</td>
                <td className="px-4 py-3 text-neutral-500 hidden md:table-cell">{course.category?.name || '—'}</td>
                <td className="px-4 py-3 text-neutral-400 hidden sm:table-cell">{formatPrice(course.price)}</td>
                <td className="px-4 py-3 hidden lg:table-cell">
                  <span className={`badge text-xs ${course.download_url ? 'badge-success' : 'badge-neutral'}`}>
                    {course.download_url ? 'Configuré' : 'Non configuré'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`badge ${course.status === 'published' ? 'badge-success' : 'badge-neutral'}`}>
                    {course.status === 'published' ? 'Publie' : 'Brouillon'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <button onClick={() => { setEditing(course); setShowForm(true); }} className="p-1.5 text-neutral-400 hover:text-primary-600 transition-colors">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(course.id)} className="p-1.5 text-neutral-400 hover:text-error-500 transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <CourseForm course={editing} categories={categories} instructors={instructors} onSave={handleSave} onClose={() => { setShowForm(false); setEditing(null); }} />
      )}
    </div>
  );
}

function CourseForm({ course, categories, instructors, onSave, onClose }: {
  course: Course | null;
  categories: Category[];
  instructors: Instructor[];
  onSave: (data: Record<string, any>, modules: FormModule[]) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<Record<string, any>>({
    title: course?.title || '',
    slug: course?.slug || '',
    subtitle: course?.subtitle || '',
    description: course?.description || '',
    category_id: course?.category_id || '',
    instructor_id: course?.instructor_id || '',
    level: course?.level || 'débutant',
    language: course?.language || 'français',
    duration_hours: course?.duration_hours ?? '',
    price: course?.price || 0,
    old_price: course?.old_price ?? '',
    image_url: course?.image_url || '',
    video_proof_url: course?.video_proof_url || '',
    download_url: course?.download_url || '',
    status: course?.status || 'draft',
    is_featured: course?.is_featured || false,
    is_new: course?.is_new || false,
    seo_title: course?.seo_title || '',
    meta_description: course?.meta_description || '',
    primary_keyword: course?.primary_keyword || '',
    image_alt: course?.image_alt || '',
  });

  const [modules, setModules] = useState<FormModule[]>([]);
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);
  const [editingModuleTitle, setEditingModuleTitle] = useState('');
  const [editingLesson, setEditingLesson] = useState<{ moduleId: string; lesson: FormLesson | null } | null>(null);

  useEffect(() => {
    if (!course) return;
    supabase
      .from('modules')
      .select('*, lessons(*)')
      .eq('course_id', course.id)
      .order('position')
      .then(({ data }) => {
        if (data) {
          const formModules: FormModule[] = (data as Module[]).map((m) => ({
            id: m.id,
            title: m.title,
            position: m.position,
            lessons: (m.lessons || [])
              .sort((a, b) => a.position - b.position)
              .map((l) => ({
                id: l.id,
                title: l.title,
                position: l.position,
                duration_minutes: l.duration_minutes,
                content: l.content,
                video_url: l.video_url,
                is_preview: l.is_preview,
              })),
          }));
          setModules(formModules);
        }
      });
  }, [course]);

  const newId = () => `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const addModule = () => {
    const id = newId();
    setModules([...modules, { id, title: 'Nouveau module', position: modules.length, lessons: [] }]);
    setEditingModuleId(id);
    setEditingModuleTitle('Nouveau module');
    setExpandedModules(new Set([...expandedModules, id]));
  };

  const updateModuleTitle = (id: string, title: string) => {
    setModules(modules.map((m) => (m.id === id ? { ...m, title } : m)));
  };

  const deleteModule = (id: string) => {
    setModules(modules.filter((m) => m.id !== id));
  };

  const addLesson = (moduleId: string) => {
    setEditingLesson({ moduleId, lesson: null });
  };

  const saveLesson = (moduleId: string, lesson: FormLesson, lessonId?: string) => {
    setModules(modules.map((m) => {
      if (m.id !== moduleId) return m;
      if (lessonId) {
        return { ...m, lessons: m.lessons.map((l) => (l.id === lessonId ? lesson : l)) };
      }
      return { ...m, lessons: [...m.lessons, lesson] };
    }));
    setEditingLesson(null);
  };

  const deleteLesson = (moduleId: string, lessonId: string) => {
    setModules(modules.map((m) => {
      if (m.id !== moduleId) return m;
      return { ...m, lessons: m.lessons.filter((l) => l.id !== lessonId) };
    }));
  };

  const toggleExpand = (id: string) => {
    setExpandedModules((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-neutral-200 rounded-2xl max-w-3xl w-full my-8 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-neutral-300/30 sticky top-0 bg-neutral-200 z-10">
          <h2 className="text-lg font-bold text-white">{course ? 'Modifier' : 'Nouvelle'} formation</h2>
          <button onClick={onClose} className="p-1 text-neutral-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); onSave(form, modules); }} className="p-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Titre *</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value, slug: course ? form.slug : slugify(e.target.value) })} className="input" />
            </div>
            <div>
              <label className="label">Slug</label>
              <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="input" />
            </div>
          </div>

          <div>
            <label className="label">Sous-titre</label>
            <input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} className="input" />
          </div>

          <div>
            <label className="label">Description</label>
            <textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input resize-none" />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Categorie</label>
              <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="input">
                <option value="">—</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Formateur</label>
              <select value={form.instructor_id} onChange={(e) => setForm({ ...form, instructor_id: e.target.value })} className="input">
                <option value="">—</option>
                {instructors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="label">Niveau</label>
              <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as CourseLevel })} className="input">
                <option value="débutant">Débutant</option>
                <option value="intermédiaire">Intermédiaire</option>
                <option value="avancé">Avancé</option>
                <option value="tous niveaux">Tous niveaux</option>
              </select>
            </div>
            <div>
              <label className="label">Langue</label>
              <input value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Duree (heures)</label>
              <input type="number" step="0.5" value={form.duration_hours} onChange={(e) => setForm({ ...form, duration_hours: e.target.value ? parseFloat(e.target.value) : null })} className="input" />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Prix (EUR)</label>
              <input type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: parseFloat(e.target.value) || 0 })} className="input" />
            </div>
            <div>
              <label className="label">Ancien prix (EUR)</label>
              <input type="number" step="0.01" value={form.old_price} onChange={(e) => setForm({ ...form, old_price: e.target.value ? parseFloat(e.target.value) : null })} className="input" />
            </div>
          </div>

          <ImageUpload
            value={form.image_url || null}
            onChange={(url) => setForm({ ...form, image_url: url })}
          />

          <div className="border-t border-neutral-300/30 pt-4 space-y-4">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <PlayCircle className="w-4 h-4 text-primary-600" /> Preuve vidéo & téléchargement
            </h3>
            <div>
              <label className="label">Lien de la preuve vidéo (visible par tous)</label>
              <input
                type="url"
                value={form.video_proof_url}
                onChange={(e) => setForm({ ...form, video_proof_url: e.target.value })}
                className="input"
                placeholder="https://www.youtube.com/watch?v=... ou https://vimeo.com/... ou .mp4"
              />
              <p className="text-xs text-neutral-500 mt-1">YouTube, Vimeo ou fichier MP4. Affichée sur la fiche produit, avant l'achat.</p>
            </div>
            <div>
              <label className="label">Lien de téléchargement de la formation (privé)</label>
              <input
                type="url"
                value={form.download_url}
                onChange={(e) => setForm({ ...form, download_url: e.target.value })}
                className="input"
                placeholder="https://..."
              />
              <p className="text-xs text-neutral-500 mt-1">Jamais visible publiquement. Débloqué uniquement pour les clients dont le paiement est confirmé.</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Statut</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'draft' | 'published' })} className="input">
                <option value="draft">Brouillon</option>
                <option value="published">Publie</option>
              </select>
            </div>
            <div className="flex items-end gap-4">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} className="w-4 h-4 rounded text-primary-600" />
                Populaire
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.is_new} onChange={(e) => setForm({ ...form, is_new: e.target.checked })} className="w-4 h-4 rounded text-primary-600" />
                Nouveau
              </label>
            </div>
          </div>

          {/* Programme — Modules & Leçons */}
          <div className="border-t border-neutral-300/30 pt-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary-600" /> Programme ({modules.length} module{modules.length > 1 ? 's' : ''})
              </h3>
              <button type="button" onClick={addModule} className="btn-secondary text-sm py-1.5 px-3">
                <Plus className="w-4 h-4" /> Module
              </button>
            </div>

            {modules.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-300/30 p-6 text-center">
                <p className="text-sm text-neutral-500 mb-3">Aucun module. Ajoutez votre premier module pour structurer la formation.</p>
                <button type="button" onClick={addModule} className="btn-primary text-sm py-1.5 px-3">
                  <Plus className="w-4 h-4" /> Ajouter un module
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {modules.map((module, mIndex) => (
                  <div key={module.id} className="rounded-xl border border-neutral-300/30 overflow-hidden">
                    <div className="flex items-center gap-3 px-3 py-2.5 bg-neutral-100">
                      <GripVertical className="w-4 h-4 text-neutral-300 flex-shrink-0" />
                      <span className="w-6 h-6 rounded-lg bg-primary-600/10 text-primary-600 text-xs font-bold flex items-center justify-center flex-shrink-0">
                        {mIndex + 1}
                      </span>
                      {editingModuleId === module.id ? (
                        <input
                          autoFocus
                          type="text"
                          value={editingModuleTitle}
                          onChange={(e) => {
                            setEditingModuleTitle(e.target.value);
                            updateModuleTitle(module.id, e.target.value);
                          }}
                          onBlur={() => setEditingModuleId(null)}
                          onKeyDown={(e) => { if (e.key === 'Enter') setEditingModuleId(null); }}
                          className="input flex-1 py-1 text-sm"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => { setEditingModuleId(module.id); setEditingModuleTitle(module.title); }}
                          className="font-medium text-white hover:text-primary-600 transition-colors flex-1 text-left text-sm"
                        >
                          {module.title}
                        </button>
                      )}
                      <span className="text-xs text-neutral-400 flex-shrink-0">
                        {module.lessons.length} leçon{module.lessons.length > 1 ? 's' : ''}
                      </span>
                      <button type="button" onClick={() => toggleExpand(module.id)} className="p-1 text-neutral-400 hover:text-white">
                        {expandedModules.has(module.id) ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </button>
                      <button type="button" onClick={() => deleteModule(module.id)} className="p-1 text-neutral-400 hover:text-error-500">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {expandedModules.has(module.id) && (
                      <div className="divide-y divide-neutral-50">
                        {module.lessons.map((lesson, lIndex) => (
                          <div key={lesson.id} className="flex items-center gap-3 px-3 py-2 hover:bg-neutral-300 group">
                            <span className="w-5 h-5 rounded text-xs text-neutral-400 flex items-center justify-center flex-shrink-0">
                              {lIndex + 1}
                            </span>
                            {lesson.video_url ? (
                              <PlayCircle className="w-4 h-4 text-primary-500 flex-shrink-0" />
                            ) : (
                              <div className="w-4 h-4 flex-shrink-0" />
                            )}
                            <span className="text-sm text-neutral-400 flex-1">{lesson.title}</span>
                            {lesson.duration_minutes && (
                              <span className="text-xs text-neutral-400 flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {lesson.duration_minutes} min
                              </span>
                            )}
                            {lesson.is_preview && (
                              <span className="badge-primary text-xs">Aperçu</span>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingLesson({ moduleId: module.id, lesson })}
                              className="p-1 text-neutral-400 hover:text-primary-600 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteLesson(module.id, lesson.id)}
                              className="p-1 text-neutral-400 hover:text-error-500 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => addLesson(module.id)}
                          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-primary-600 hover:bg-primary-600/10 transition-colors"
                        >
                          <Plus className="w-4 h-4" /> Ajouter une leçon
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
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
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Mot-cle principal</label>
                  <input value={form.primary_keyword} onChange={(e) => setForm({ ...form, primary_keyword: e.target.value })} className="input" />
                </div>
                <div>
                  <label className="label">Texte alternatif image</label>
                  <input value={form.image_alt} onChange={(e) => setForm({ ...form, image_alt: e.target.value })} className="input" />
                </div>
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-4 border-t border-neutral-300/30">
            <button type="submit" className="btn-primary">{course ? 'Enregistrer' : 'Creer'}</button>
            <button type="button" onClick={onClose} className="btn-secondary">Annuler</button>
          </div>
        </form>
      </div>

      {editingLesson && (
        <LessonForm
          lesson={editingLesson.lesson}
          onSave={(lesson, lessonId) => saveLesson(editingLesson.moduleId, lesson, lessonId)}
          onClose={() => setEditingLesson(null)}
        />
      )}
    </div>
  );
}

function LessonForm({ lesson, onSave, onClose }: {
  lesson: FormLesson | null;
  onSave: (lesson: FormLesson, lessonId?: string) => void;
  onClose: () => void;
}) {
  const tmpId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const [form, setForm] = useState({
    id: lesson?.id || tmpId,
    title: lesson?.title || '',
    position: lesson?.position ?? 0,
    duration_minutes: lesson?.duration_minutes ?? '',
    video_url: lesson?.video_url || '',
    content: lesson?.content || '',
    is_preview: lesson?.is_preview || false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(
      {
        id: form.id,
        title: form.title,
        position: form.position,
        duration_minutes: form.duration_minutes === '' ? null : parseInt(String(form.duration_minutes)),
        video_url: form.video_url || null,
        content: form.content || null,
        is_preview: form.is_preview,
      },
      lesson?.id
    );
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-neutral-200 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-neutral-300/30 sticky top-0 bg-neutral-200">
          <h2 className="text-lg font-bold text-white">{lesson ? 'Modifier' : 'Nouvelle'} leçon</h2>
          <button onClick={onClose} className="p-1 text-neutral-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="label">Titre *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="input"
              placeholder="Titre de la leçon"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Durée (minutes)</label>
              <input
                type="number"
                value={form.duration_minutes}
                onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
                className="input"
                placeholder="ex: 15"
              />
            </div>
            <div>
              <label className="label">Lien vidéo</label>
              <input
                type="url"
                value={form.video_url}
                onChange={(e) => setForm({ ...form, video_url: e.target.value })}
                className="input"
                placeholder="https://..."
              />
            </div>
          </div>
          <div>
            <label className="label">Contenu (texte)</label>
            <textarea
              rows={4}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className="input resize-none"
              placeholder="Contenu écrit de la leçon (optionnel)"
            />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_preview}
              onChange={(e) => setForm({ ...form, is_preview: e.target.checked })}
              className="w-4 h-4 rounded text-primary-600"
            />
            Leçon en aperçu gratuit (visible sans achat)
          </label>
          <div className="flex gap-3 pt-4 border-t border-neutral-300/30">
            <button type="submit" className="btn-primary">{lesson ? 'Enregistrer' : 'Créer'}</button>
            <button type="button" onClick={onClose} className="btn-secondary">Annuler</button>
          </div>
        </form>
      </div>
    </div>
  );
}
