/**
 * Nom historique conservé pour ne pas toucher tous les imports.
 * Il n'y a plus de Supabase : `supabase` est maintenant le client de /api
 * (PHP + SQLite). Voir src/lib/api.ts pour l'implémentation.
 */
export { api as supabase, api } from '@/lib/api';
export type { Session, ApiUser, AuthProfile, AuthPayload } from '@/lib/api';
