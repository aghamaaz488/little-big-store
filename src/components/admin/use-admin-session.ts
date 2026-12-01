"use client";

import { useEffect, useState } from "react";
import { adminAuth, type AdminSession } from "@/lib/services/admin-auth";

export function useAdminSession(): {
  loading: boolean;
  session: AdminSession | null;
} {
  const [state, setState] = useState<{ loading: boolean; session: AdminSession | null }>({
    loading: true,
    session: null,
  });

  useEffect(() => {
    let active = true;
    adminAuth.checkSession().then((res) => {
      if (!active) return;
      setState({ loading: false, session: res.authenticated ? res.session : null });
    });
    return () => {
      active = false;
    };
  }, []);

  return state;
}

export function useAdminDisplayName(): string {
  const { session } = useAdminSession();
  return session?.displayName ?? "";
}
