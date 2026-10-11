import { supabase } from './supabase';

export interface HealthStatus {
  ok: boolean;
  message: string;
}

/**
 * Checks connectivity with Supabase by calling auth.getSession().
 * Does not query any database tables.
 */
export async function checkBackend(): Promise<HealthStatus> {
  try {
    const { error } = await supabase.auth.getSession();
    if (error) {
      return {
        ok: false,
        message: error.message,
      };
    }
    return {
      ok: true,
      message: 'connected',
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      message,
    };
  }
}
