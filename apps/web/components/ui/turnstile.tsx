"use client";

import { useEffect, useRef } from "react";

type Api = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global { interface Window { turnstile?: Api } }

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** Widget Turnstile. Token sekali pakai: ganti `key` komponen untuk meminta token baru. */
export function Turnstile({ siteKey, action, onToken }: { siteKey: string; action: string; onToken: (token: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const report = useRef(onToken);
  report.current = onToken;

  useEffect(() => {
    let id: string | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    const render = () => {
      if (!window.turnstile || !box.current || id) return;
      clearInterval(timer);
      id = window.turnstile.render(box.current, {
        sitekey: siteKey, action, language: "id",
        callback: (token: string) => report.current(token),
        "expired-callback": () => report.current(""),
        "error-callback": () => report.current(""),
      });
    };
    if (!document.querySelector(`script[src="${SRC}"]`)) {
      const script = document.createElement("script");
      script.src = SRC;
      script.async = true;
      document.head.appendChild(script);
    }
    timer = setInterval(render, 200);
    render();
    return () => {
      clearInterval(timer);
      if (id) window.turnstile?.remove(id);
    };
  }, [siteKey, action]);

  return <div ref={box} className="min-h-[65px]" />;
}
