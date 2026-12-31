import { useState, useRef, useEffect, useMemo } from "react";
import { worker } from "./ui";
import type { Draft } from "./model";
import { raster, contrast, render } from "./qr";
export function useCheck(
  d: Draft,
  size: number,
  data: string,
  restricted: boolean,
) {
  const reusable = useRef<Worker | undefined>(undefined);
  useEffect(
    () => () => {
      reusable.current?.terminate();
    },
    [],
  );
  const s = d.style;
  const job = useMemo(() => {
    try {
      return {
        svg: restricted ? "" : render(data || "https://example.org/", s, size),
        data,
      };
    } catch {
      return { svg: "", data };
    }
  }, [d, size, restricted]);
  const [report, set] = useState<{ job: typeof job; tests: string[] }>();
  const tests = report?.job === job ? report.tests : [];
  const dims = [size, 512, 256];
  useEffect(() => {
    if (!job.svg || !data) return;
    let stale = false,
      w: Worker | undefined;
    const fail = () => {
      if (!stale) set({ job, tests: ["error"] });
      stale = true;
      w?.terminate();
    };
    const deadline = setTimeout(fail, 20000);
    const timer = setTimeout(async () => {
      try {
        w = reusable.current ?? worker();
        reusable.current = undefined;
        const result: string[] = [];
        for (const px of dims) {
          const c = await raster(
            px === size ? job.svg : render(data, s, px),
            s.bg,
          );
          if (stale) return;
          const img = c.getContext("2d")!.getImageData(0, 0, px, px);
          const status = await new Promise<string>((resolve, reject) => {
            w!.onmessage = (e) => (e.data ? resolve(e.data) : reject());
            w!.onerror = reject;
            w!.postMessage({ img, expected: data }, [img.data.buffer]);
          });
          result.push(status);
        }
        if (!stale) set({ job, tests: result });
        clearTimeout(deadline);
        w.onmessage = null;
        w.onerror = null;
        reusable.current = w;
        w = undefined;
      } catch {
        fail();
      }
    }, 190);
    return () => {
      stale = true;
      clearTimeout(timer);
      clearTimeout(deadline);
      w?.terminate();
    };
  }, [job]);
  const valid = tests[0] === "match" && !tests.includes("different");
  const low = contrast(s) < 4.5,
    warn = low || tests.includes("unreadable") || s.transparent;

  return { job, valid, warn, tests, dims, low };
}
