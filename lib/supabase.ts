"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null | undefined;

/** Browser client, or null when Supabase isn't configured (community features then hide gracefully). */
export function supabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  client = url && key ? createClient(url, key) : null;
  return client;
}

export interface Suggestion {
  id: string; kind: "org" | "ctr" | "per"; orpha: number; name: string; country: string | null; url: string | null;
  email: string | null; description: string | null; source_url: string | null; status: "pending" | "verified" | "hidden";
  created_by: string; created_at: string;
}

export const httpsOk = (u?: string | null) => !!u && /^https:\/\/[^\s"'<>]+$/i.test(u);
