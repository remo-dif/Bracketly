"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { isSessionChange, sessionChangeParam, sessionChannel } from "@/auth/session-change";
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
        router.replace(localizedCatalogPath(english ? "en" : "it", "/organizer"));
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
    if (!isSessionChange(sessionChange) || url.searchParams.get(sessionChangeParam) !== sessionChange) return;

    url.searchParams.delete(sessionChangeParam);
    window.history.replaceState(null, "", url);
    channelRef.current?.postMessage(sessionChange);
  }, [pathname, sessionChange]);

  return null;
}
