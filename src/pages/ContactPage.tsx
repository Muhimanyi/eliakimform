import { useState } from 'react';
import { Mail, MessageSquare, Send, CheckCircle, MessageCircle } from 'lucide-react';
import { useSEO } from '@/lib/seo';
import { Breadcrumbs } from '@/components/Breadcrumbs';

export function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });

  useSEO({
    title: 'Contact',
    description: "Contactez l'équipe FormaHub pour toute question sur les formations, votre compte ou la plateforme.",
    breadcrumbs: [{ name: 'Accueil', url: '/' }, { name: 'Contact', url: '/contact' }],
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div>
      <div className="bg-neutral-200 border-b border-neutral-300/30">
        <div className="container-page py-6">
          <Breadcrumbs items={[{ name: 'Accueil', url: '/' }, { name: 'Contact', url: '/contact' }]} />
        </div>
      </div>

      <div className="container-page py-12">
        <div className="grid lg:grid-cols-2 gap-12 max-w-5xl">
          <div>
            <h1 className="text-3xl font-bold text-white mb-4">Contactez-nous</h1>
            <p className="text-neutral-600 mb-8">
              Une question sur une formation, votre compte ou la plateforme? Notre équipe vous répond dans les plus brefs délais.
            </p>

            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary-600/10 text-primary-600 flex items-center justify-center flex-shrink-0">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">Email</h3>
                  <p className="text-sm text-neutral-500">contact@formahub.fr</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary-600/10 text-primary-600 flex items-center justify-center flex-shrink-0">
                  <Send className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">Telegram</h3>
                  <p className="text-sm text-neutral-500">
                    Contactez-nous sur Telegram: <a href="https://t.me/nathascott" target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:text-primary-500 underline">@nathascott</a>
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary-600/10 text-primary-600 flex items-center justify-center flex-shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">Canal Telegram</h3>
                  <p className="text-sm text-neutral-500">
                    Suivez nos actualités et nouvelles formations: <a href="https://t.me/formadispo" target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:text-primary-500 underline">t.me/formadispo</a>
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary-600/10 text-primary-600 flex items-center justify-center flex-shrink-0">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">Support</h3>
                  <p className="text-sm text-neutral-500">Pour toute question sur vos formations, connectez-vous à votre compte et utilisez l'onglet Support.</p>
                </div>
              </div>
            </div>
          </div>

          <div>
            {submitted ? (
              <div className="card p-8 text-center">
                <CheckCircle className="w-12 h-12 text-success-500 mx-auto mb-4" />
                <h2 className="font-bold text-xl text-white mb-2">Message envoyé!</h2>
                <p className="text-neutral-600 mb-4">Merci pour votre message. Nous vous répondrons dans les plus brefs délais.</p>
                <button onClick={() => { setSubmitted(false); setForm({ name: '', email: '', subject: '', message: '' }); }} className="btn-secondary">
                  Envoyer un autre message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="card p-6 space-y-4">
                <div>
                  <label className="label">Nom</label>
                  <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
                </div>
                <div>
                  <label className="label">Email</label>
                  <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
                </div>
                <div>
                  <label className="label">Sujet</label>
                  <input type="text" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="input" />
                </div>
                <div>
                  <label className="label">Message</label>
                  <textarea required rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="input resize-none" />
                </div>
                <button type="submit" className="w-full btn-primary btn-lg">
                  <Send className="w-4 h-4" /> Envoyer
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
