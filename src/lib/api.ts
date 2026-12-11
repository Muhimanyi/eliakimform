/**
 * Client de l'API FormaHub (PHP + SQLite).
 *
 * Remplace le client Supabase : le navigateur ne parle plus directement à une
 * base de données. Chaque requête passe par /api, qui applique les règles
 * d'accès côté serveur.
 */

const BASE = ((import.meta.env.VITE_API_URL as string | undefined) || '/api').replace(/\/$/, '');

export interface ApiUser {
  id: string;
  email: string | null;
  user_metadata: { full_name?: string | null };
}

export interface Session {
  user: ApiUser;
  access_token: string;
}

export interface AuthProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: 'user' | 'admin';
  created_at: string;
}

export interface AuthPayload {
  user: ApiUser | null;
  profile: AuthProfile | null;
}

export interface QueryResult<T = any> {
  data: T;
  error: { message: string } | null;
  count: number | null;
}

type Filter = { col: string; op: string; value?: unknown };

type SelectNode =
  | { k: 'col'; name: string }
  | { k: 'rel'; name: string; alias: string; cols: SelectNode[] };

/* ------------------------------------------------------------------ */
/* Transport                                                           */
/* ------------------------------------------------------------------ */

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; form?: FormData } = {}
): Promise<T> {
  const init: RequestInit = {
    method: options.method || 'GET',
    credentials: 'same-origin',
    headers: {},
  };

  if (options.form) {
    init.body = options.form;
  } else if (options.body !== undefined) {
    (init.headers as Record<string, string>)['Content-Type'] = 'application/json';
    init.body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(BASE + path, init);
  } catch {
    throw new Error('Serveur injoignable. Vérifie ta connexion.');
  }

  const text = await response.text();
  let payload: any = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw new Error(payload?.error || `Erreur serveur (${response.status})`);
  }
  return payload as T;
}

/* ------------------------------------------------------------------ */
/* Analyse du select (même syntaxe qu'avant)                           */
/* ------------------------------------------------------------------ */

function splitTopLevel(input: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of input) {
    if (char === '(') depth++;
    if (char === ')') depth--;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim() !== '') parts.push(current);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function parseSelect(raw: string): SelectNode[] {
  return splitTopLevel(raw).map((part): SelectNode => {
    const open = part.indexOf('(');
    if (open === -1) {
      return { k: 'col', name: part.trim() };
    }
    const head = part.slice(0, open).trim();
    const inner = part.slice(open + 1, part.lastIndexOf(')'));
    const colon = head.indexOf(':');
    const alias = colon === -1 ? null : head.slice(0, colon).trim();
    const target = colon === -1 ? head : head.slice(colon + 1).trim();
    const name = target.split('!')[0].trim();
    return {
      k: 'rel',
      name,
      alias: alias || name,
      cols: parseSelect(inner),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Constructeur de requête                                             */
/* ------------------------------------------------------------------ */

class QueryBuilder implements PromiseLike<QueryResult> {
  private table: string;
  private op: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private selection: string | null = null;
  private opts: { count?: 'exact'; head?: boolean } = {};
  private filters: Filter[] = [];
  private orders: { col: string; asc: boolean }[] = [];
  private take: number | null = null;
  private mode: 'many' | 'single' | 'maybe' = 'many';
  private row: Record<string, unknown> | null = null;

  constructor(table: string) {
    this.table = table;
  }

  select(columns = '*', opts: { count?: 'exact'; head?: boolean } = {}): this {
    if (this.op === 'select') {
      this.selection = columns;
    }
    this.opts = opts;
    return this;
  }

  insert(row: Record<string, unknown> | Record<string, unknown>[]): this {
    this.op = 'insert';
    this.row = row as Record<string, unknown>;
    return this;
  }

  update(row: Record<string, unknown>): this {
    this.op = 'update';
    this.row = row;
    return this;
  }

  delete(): this {
    this.op = 'delete';
    return this;
  }

  private add(col: string, op: string, value?: unknown): this {
    this.filters.push({ col, op, value });
    return this;
  }

  eq(col: string, value: unknown): this {
    return this.add(col, 'eq', value);
  }

  neq(col: string, value: unknown): this {
    return this.add(col, 'neq', value);
  }

  gt(col: string, value: unknown): this {
    return this.add(col, 'gt', value);
  }

  gte(col: string, value: unknown): this {
    return this.add(col, 'gte', value);
  }

  lt(col: string, value: unknown): this {
    return this.add(col, 'lt', value);
  }

  lte(col: string, value: unknown): this {
    return this.add(col, 'lte', value);
  }

  like(col: string, value: string): this {
    return this.add(col, 'like', value);
  }

  ilike(col: string, value: string): this {
    return this.add(col, 'ilike', value);
  }

  in(col: string, values: unknown[]): this {
    return this.add(col, 'in', values);
  }

  is(col: string, value: unknown): this {
    return this.add(col, 'is', value);
  }

  not(col: string, op: string, value: unknown): this {
    return this.add(col, op === 'is' ? 'not_is' : op, value);
  }

  /** Groupe de conditions OR, syntaxe "colonne.op.valeur,colonne.op.valeur". */
  or(expression: string): this {
    const conditions = expression.split(',').map((segment) => {
      const first = segment.indexOf('.');
      const second = segment.indexOf('.', first + 1);
      if (first === -1 || second === -1) {
        return { col: segment.trim(), op: 'ilike', value: '' };
      }
      return {
        col: segment.slice(0, first).trim(),
        op: segment.slice(first + 1, second).trim(),
        value: segment.slice(second + 1),
      };
    });
    return this.add('', 'or', conditions);
  }

  order(col: string, options: { ascending?: boolean } = {}): this {
    this.orders.push({ col, asc: options.ascending !== false });
    return this;
  }

  limit(count: number): this {
    this.take = count;
    return this;
  }

  single(): this {
    this.mode = 'single';
    return this;
  }

  maybeSingle(): this {
    this.mode = 'maybe';
    return this;
  }

  private async run(): Promise<QueryResult> {
    const body: Record<string, unknown> = {
      op: this.op,
      table: this.table,
      filters: this.filters,
      order: this.orders,
      limit: this.take,
      count: this.opts.count === 'exact',
      head: this.opts.head === true,
      single: this.mode,
    };

    if (this.selection !== null) {
      body.select = parseSelect(this.selection);
    }
    if (this.row !== null) {
      body.row = this.row;
    }

    try {
      const payload = await request<{ data: any; count: number | null }>('/q', {
        method: 'POST',
        body,
      });
      return { data: payload?.data ?? null, count: payload?.count ?? null, error: null };
    } catch (error) {
      return {
        data: null,
        count: null,
        error: { message: error instanceof Error ? error.message : 'Erreur inconnue' },
      };
    }
  }

  then<TResult1 = QueryResult, TResult2 = never>(
    onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): PromiseLike<TResult1 | TResult2> {
    return this.run().then(onfulfilled, onrejected);
  }
}

/* ------------------------------------------------------------------ */
/* Authentification                                                    */
/* ------------------------------------------------------------------ */

type AuthEvent = 'SIGNED_IN' | 'SIGNED_OUT' | 'TOKEN_REFRESHED';
type AuthListener = (event: AuthEvent, session: Session | null) => void;

let currentSession: Session | null = null;
const listeners: AuthListener[] = [];

function emit(event: AuthEvent, session: Session | null) {
  currentSession = session;
  window.setTimeout(() => {
    listeners.forEach((listener) => {
      try {
        listener(event, session);
      } catch {
        /* un écouteur cassé ne doit pas bloquer les autres */
      }
    });
  }, 0);
}

function toSession(user: ApiUser | null): Session | null {
  return user ? { user, access_token: 'cookie' } : null;
}

const auth = {
  async getSession() {
    try {
      const payload = await request<AuthPayload>('/auth/me');
      currentSession = toSession(payload?.user ?? null);
      return { data: { session: currentSession } };
    } catch {
      currentSession = null;
      return { data: { session: null } };
    }
  },

  async signInWithPassword({ email, password }: { email: string; password: string }) {
    try {
      const payload = await request<AuthPayload>('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      const session = toSession(payload.user);
      emit('SIGNED_IN', session);
      return { data: { user: payload.user, session }, error: null };
    } catch (error) {
      return {
        data: { user: null, session: null },
        error: { message: error instanceof Error ? error.message : 'Connexion impossible' },
      };
    }
  },

  async signUp({
    email,
    password,
    options,
  }: {
    email: string;
    password: string;
    options?: { data?: { full_name?: string } };
  }) {
    try {
      const payload = await request<AuthPayload>('/auth/register', {
        method: 'POST',
        body: { email, password, full_name: options?.data?.full_name || '' },
      });
      const session = toSession(payload.user);
      emit('SIGNED_IN', session);
      return { data: { user: payload.user, session }, error: null };
    } catch (error) {
      return {
        data: { user: null, session: null },
        error: { message: error instanceof Error ? error.message : 'Inscription impossible' },
      };
    }
  },

  async signOut() {
    try {
      await request('/auth/logout', { method: 'POST' });
    } catch {
      /* la session locale est effacée quoi qu'il arrive */
    }
    emit('SIGNED_OUT', null);
    return { error: null };
  },

  onAuthStateChange(callback: AuthListener) {
    listeners.push(callback);
    return {
      data: {
        subscription: {
          unsubscribe: () => {
            const index = listeners.indexOf(callback);
            if (index !== -1) listeners.splice(index, 1);
          },
        },
      },
    };
  },
};

/* ------------------------------------------------------------------ */
/* Images                                                              */
/* ------------------------------------------------------------------ */

const storage = {
  async uploadImage(file: File): Promise<{ url: string; path: string }> {
    const form = new FormData();
    form.append('file', file);
    return request<{ url: string; path: string }>('/upload', { method: 'POST', form });
  },

  async deleteImage(url: string): Promise<void> {
    const marker = '/uploads/';
    const index = url.indexOf(marker);
    if (index === -1) return;
    const path = url.slice(index + marker.length);
    try {
      await request('/upload/delete', { method: 'POST', body: { path } });
    } catch {
      /* image déjà absente : rien à faire */
    }
  },
};

/* ------------------------------------------------------------------ */
/* Paiement                                                            */
/* ------------------------------------------------------------------ */

export interface CheckoutPayload {
  items: { course_id: string }[];
  delivery_method: 'telegram' | 'email';
  delivery_contact: string;
  guest_email?: string;
}

export const api = {
  from(table: string) {
    return new QueryBuilder(table);
  },

  async rpc(name: string, args: Record<string, unknown> = {}) {
    try {
      const payload = await request<{ data: any }>(`/rpc/${name}`, { method: 'POST', body: args });
      return { data: payload?.data ?? null, error: null };
    } catch (error) {
      return {
        data: null,
        error: { message: error instanceof Error ? error.message : 'Erreur inconnue' },
      };
    }
  },

  auth,
  storage,

  async startCheckout(payload: CheckoutPayload) {
    return request<{ url: string; order_id: string }>('/checkout', {
      method: 'POST',
      body: payload,
    });
  },

  async paymentStatus(sessionId: string) {
    return request<{ data: any }>(`/payment-status?session_id=${encodeURIComponent(sessionId)}`);
  },
};

export default api;
