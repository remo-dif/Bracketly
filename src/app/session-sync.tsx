"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  isSessionChange,
  sessionChangeParam,
  sessionChannel,
} from "@/auth/session-change";
import { localizedCatalogPath } from "@/i18n/routing";

export function SessionSync() {
  const router = useRouter();
  const pathname = usePathname();
  const sessionChange = useSearchParams().get(sessionChangeParam);
  const channelRef = useRef<BroadcastChannel>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(sessionChannel);
    channelRef.current = channel;
    channel.onmessage = ({ data }) => {
      if (!isSessionChange(data)) return;
      const { pathname } = window.location;
      const english = pathname.startsWith("/en/");
      const path = english ? pathname.slice(3) : pathname;

      if (path === "/login" && data === "signed-in") {
        router.replace(
          localizedCatalogPath(english ? "en" : "it", "/organizer"),
        );
      } else if (path === "/organizer" || path.startsWith("/organizer/")) {
        router.refresh();
      }
    };
    return () => {
      channelRef.current = null;
      channel.close();
    };
  }, [router]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (
      sessionChange === null ||
      url.searchParams.get(sessionChangeParam) !== sessionChange
    )
      return;

    url.searchParams.delete(sessionChangeParam);
    window.history.replaceState(null, "", url);
    if (!channelRef.current || !/^[0-9a-f-]{36}$/.test(sessionChange)) return;

    async function consumeNotice() {
      try {
        const response = await fetch("/api/session-notice", {
          method: "POST",
          body: sessionChange,
        });
        if (response.status !== 200) return;
        const change: unknown = await response.json();
        if (isSessionChange(change)) channelRef.current?.postMessage(change);
      } catch {
        // The shared session is still available on the next server navigation.
      }
    }

    // Serialize consumption if the same redirect URL is opened in two tabs.
    if (navigator.locks)
      void navigator.locks.request(sessionChannel, consumeNotice);
    else void consumeNotice();
  }, [pathname, sessionChange]);

  return null;
}
