"use client";

/**
 * ServiceWorkerRegister — Sprint C-PWA.
 *
 * Registra el SW de /public/sw.js solo en producción (skip en dev para evitar
 * caché molesto). No bloquea render: registro en useEffect post-mount.
 */
import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    const onLoad = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch((err) => {
          if (process.env.NODE_ENV !== "production") {
            console.warn("[sw] registration failed:", err);
          }
        });
    };
    window.addEventListener("load", onLoad);
    return () => window.removeEventListener("load", onLoad);
  }, []);

  return null;
}
