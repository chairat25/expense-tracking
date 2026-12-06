"use client";

import { useCallback, useState } from "react";
import { messageOf } from "../../lib/workspaces/client";

/** รัน mutation ทีละตัว เก็บ error ไว้โชว์ + กันกดซ้ำระหว่างรอ */
export function useMutation() {
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (key: string, action: () => Promise<unknown>): Promise<boolean> => {
      setPendingKey(key);
      setError(null);
      try {
        await action();
        return true;
      } catch (err) {
        setError(messageOf(err));
        return false;
      } finally {
        setPendingKey(null);
      }
    },
    [],
  );

  const clearError = useCallback(() => setError(null), []);

  return { run, pendingKey, isPending: pendingKey !== null, error, clearError };
}
