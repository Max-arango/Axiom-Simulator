"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { createClient as CreateSupabaseClient } from "@/lib/supabase/client";

type SupabaseBrowserClient = ReturnType<typeof CreateSupabaseClient>;

/**
 * Client-side auth state, backed by Supabase Auth. The Supabase browser
 * client holds the session in cookies; `buildUser()` composes a ClientUser
 * from the auth user plus the `profiles` / `permissions` rows.
 *
 * The Supabase SDK (~77 KB gz / ~292 KB raw) is dynamically imported on demand:
 * - On initial mount, it is only loaded when a Supabase session cookie or
 *   OAuth/email callback parameter is present.
 * - Unauthenticated visitors on public routes pay zero Supabase JS cost on first
 *   paint; clicking login/register/logout/refresh loads the SDK lazily.
 */

export interface ClientUser {
  id: string;
  email: string;
  name: string | null;
  role: "USER" | "ADMIN";
  isActive: boolean;
  permissions: string[];
  createdAt: string;
  lastLoginAt: string | null;
}

interface AuthContextValue {
  user: ClientUser | null;
  /** True until the initial session lookup resolves. */
  loading: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<ClientUser>;
  register: (email: string, name: string | undefined, password: string) => Promise<ClientUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export class AuthRequestError extends Error {
  readonly status: number;
  readonly retryAfterSeconds?: number;
  constructor(status: number, message: string, retryAfterSeconds?: number) {
    super(message);
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** Map the handful of Supabase auth messages we surface to Spanish copy. */
function translateAuthError(msg: string): string {
  if (msg.includes("Invalid login credentials")) return "Correo o contraseña incorrectos.";
  if (msg.includes("User already registered")) return "Ese correo ya está registrado.";
  if (msg.includes("Password should be at least"))
    return "La contraseña es demasiado corta (mínimo 8 caracteres).";
  return msg;
}

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

/**
 * Cheap synchronous check for whether the browser might hold a Supabase
 * session cookie (`sb-<ref>-auth-token*`) or be returning from an auth
 * callback (`?code=` or `#access_token=`).
 */
function hasSupabaseSessionHint(): boolean {
  if (typeof document !== "undefined" && /(?:^|;\s*)sb-[^=]*-auth-token/.test(document.cookie)) {
    return true;
  }
  if (typeof window !== "undefined") {
    const { hash, search } = window.location;
    if (hash.includes("access_token=") || search.includes("code=")) {
      return true;
    }
  }
  return false;
}

async function fetchClientUser(supabase: SupabaseBrowserClient): Promise<ClientUser | null> {
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();
  if (!authUser) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, display_name")
    .eq("id", authUser.id)
    .maybeSingle();

  const { data: perms } = await supabase
    .from("permissions")
    .select("key")
    .eq("user_id", authUser.id);

  return {
    id: authUser.id,
    email: authUser.email ?? "",
    name:
      profile?.display_name ??
      ((authUser.user_metadata?.display_name as string | undefined) ?? null),
    role: profile?.role === "admin" ? "ADMIN" : "USER",
    isActive: true,
    permissions: (perms ?? []).map((p) => p.key),
    createdAt: authUser.created_at,
    lastLoginAt: authUser.last_sign_in_at ?? null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const supabaseRef = useRef<SupabaseBrowserClient | null>(null);
  const supabasePromiseRef = useRef<Promise<SupabaseBrowserClient | null> | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(true);

  const [user, setUser] = useState<ClientUser | null>(null);
  const [loading, setLoading] = useState(false);

  const ensureSupabaseClient = useCallback(async (): Promise<SupabaseBrowserClient | null> => {
    if (!isSupabaseConfigured()) return null;
    if (supabaseRef.current) return supabaseRef.current;
    if (!supabasePromiseRef.current) {
      supabasePromiseRef.current = import("@/lib/supabase/client")
        .then(({ createClient }) => {
          try {
            const client = createClient();
            supabaseRef.current = client;
            return client;
          } catch {
            return null;
          }
        })
        .catch(() => null);
    }
    return supabasePromiseRef.current;
  }, []);

  const refreshWithClient = useCallback(async (client: SupabaseBrowserClient) => {
    const nextUser = await fetchClientUser(client);
    if (!mountedRef.current) return;
    setUser(nextUser);
    setLoading(false);
  }, []);

  const ensureAuthSubscription = useCallback(
    (client: SupabaseBrowserClient) => {
      if (unsubscribeRef.current) return;
      const { data: sub } = client.auth.onAuthStateChange(() => {
        if (!mountedRef.current) return;
        // Supabase emits INITIAL_SESSION while holding its auth lock, so defer
        // the getUser() lookup to a later turn.
        window.setTimeout(() => {
          if (mountedRef.current) {
            void refreshWithClient(client);
          }
        }, 0);
      });
      unsubscribeRef.current = () => sub.subscription.unsubscribe();
    },
    [refreshWithClient],
  );

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    if (!supabaseRef.current && !hasSupabaseSessionHint()) {
      setUser(null);
      setLoading(false);
      return;
    }
    const client = await ensureSupabaseClient();
    if (!client) {
      if (mountedRef.current) setLoading(false);
      return;
    }
    ensureAuthSubscription(client);
    await refreshWithClient(client);
  }, [ensureSupabaseClient, ensureAuthSubscription, refreshWithClient]);

  useEffect(() => {
    mountedRef.current = true;
    let timer: number | undefined;

    if (isSupabaseConfigured() && hasSupabaseSessionHint()) {
      timer = window.setTimeout(() => {
        if (!mountedRef.current) return;
        setLoading(true);
        void ensureSupabaseClient().then((client) => {
          if (!mountedRef.current) return;
          if (!client) {
            setLoading(false);
            return;
          }
          ensureAuthSubscription(client);
          void refreshWithClient(client);
        });
      }, 0);
    }

    return () => {
      mountedRef.current = false;
      if (timer !== undefined) window.clearTimeout(timer);
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    };
  }, [ensureSupabaseClient, ensureAuthSubscription, refreshWithClient]);

  const login = useCallback(
    async (email: string, password: string) => {
      const client = await ensureSupabaseClient();
      if (!client) throw new AuthRequestError(500, "Supabase no configurado");
      ensureAuthSubscription(client);
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw new AuthRequestError(401, translateAuthError(error.message));
      const u = await fetchClientUser(client);
      if (mountedRef.current) setUser(u);
      if (!u) throw new AuthRequestError(401, "No se pudo cargar la sesión.");
      return u;
    },
    [ensureSupabaseClient, ensureAuthSubscription],
  );

  const register = useCallback(
    async (email: string, name: string | undefined, password: string) => {
      const client = await ensureSupabaseClient();
      if (!client) throw new AuthRequestError(500, "Supabase no configurado");
      ensureAuthSubscription(client);
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { data: { display_name: name?.trim() || null } },
      });
      if (error) throw new AuthRequestError(400, translateAuthError(error.message));
      if (!data.session)
        throw new AuthRequestError(
          200,
          "Cuenta creada. Revisa tu correo para confirmarla antes de entrar.",
        );
      const u = await fetchClientUser(client);
      if (mountedRef.current) setUser(u);
      if (!u) throw new AuthRequestError(400, "No se pudo cargar la sesión.");
      return u;
    },
    [ensureSupabaseClient, ensureAuthSubscription],
  );

  const logout = useCallback(async () => {
    const client = await ensureSupabaseClient();
    if (!client) return;
    await client.auth.signOut();
    if (mountedRef.current) setUser(null);
  }, [ensureSupabaseClient]);

  const value = useMemo(
    () => ({ user, loading, refresh, login, register, logout }),
    [user, loading, refresh, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>.");
  return ctx;
}
