"use client";

import { useEffect } from "react";

export function CatalogViewTracker({ credentials }: { credentials: "same-origin" | "omit" }) {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const remaining = new Set(document.querySelectorAll<HTMLElement>("[data-view-token][data-event-id]"));
    const observer = new IntersectionObserver((entries) => {
      if (document.visibilityState !== "visible") return;
      const observed = entries.flatMap(({ target, isIntersecting, intersectionRatio }) => {
        if (!isIntersecting || intersectionRatio < 0.5 || !(target instanceof HTMLElement)
          || !remaining.delete(target)) return [];
        observer.unobserve(target);
        return [{ eventId: target.dataset.eventId, token: target.dataset.viewToken, source: target.dataset.viewSource }];
      });
      if (observed.length) {
        void fetch("/api/event-views", {
          method: "POST",
          credentials,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(observed),
          keepalive: true,
        }).then((response) => {
          if (!response.ok) console.warn("Event view tracking failed.", response.status);
        }).catch(() => console.warn("Event view tracking request failed."));
      }
    }, { threshold: 0.5 });

    function observeVisiblePage() {
      observer.disconnect();
      if (document.visibilityState === "visible") {
        for (const card of remaining) observer.observe(card);
      }
    }

    observeVisiblePage();
    document.addEventListener("visibilitychange", observeVisiblePage);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", observeVisiblePage);
    };
  }, [credentials]);

  return null;
}
