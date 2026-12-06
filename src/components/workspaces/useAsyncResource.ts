"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { messageOf } from "../../lib/workspaces/client";

type State<T> = { data: T | null; error: string | null; isLoading: boolean };

/**
 * โหลดข้อมูลตาม key (เช่น เดือน) + reload หลัง mutation
 * loader ต้องเป็นฟังก์ชันคงที่ (ประกาศระดับ module)
 * ทิ้งผลของ request เก่าถ้า key เปลี่ยนระหว่างรอ กันข้อมูลเดือนเก่าทับเดือนใหม่
 */
export function useAsyncResource<T>(key: string, loader: (key: string) => Promise<T>) {
  const [state, setState] = useState<State<T>>({ data: null, error: null, isLoading: true });
  const latestKey = useRef(key);

  const load = useCallback(
    async (requestKey: string) => {
      latestKey.current = requestKey;
      setState((prev) => ({ ...prev, isLoading: true, error: null }));
      try {
        const data = await loader(requestKey);
        if (latestKey.current === requestKey) setState({ data, error: null, isLoading: false });
      } catch (error) {
        if (latestKey.current === requestKey) {
          setState((prev) => ({ ...prev, error: messageOf(error), isLoading: false }));
        }
      }
    },
    [loader],
  );

  useEffect(() => {
    void load(key);
  }, [key, load]);

  const reload = useCallback(() => load(key), [key, load]);

  return { ...state, reload };
}
