"use client";

import { useEffect, useState } from "react";
import { ExternalLink, IdCard, Loader2 } from "lucide-react";
import api from "@/lib/axios";

/** What the backend says about a pending student's college ID card. */
export interface IdCardInfo {
  status: "available" | "expired" | "missing";
  uploaded_at: string | null;
  /** The card is wiped at this time if nobody has decided (15 days after upload). */
  expires_at: string | null;
  /** Moderator-only endpoint that returns the picture; null for expired, missing or pre-Dec-2026 cards. */
  image_path: string | null;
}

interface Props {
  idCard?: IdCardInfo | null;
  /** Cards uploaded before Dec 2026 are still files with a direct link. */
  legacyUrl?: string | null;
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-zinc-850 bg-zinc-950/50 p-8 text-center text-zinc-500">
      <IdCard className="h-8 w-8 mx-auto mb-2 text-zinc-650" />
      {children}
    </div>
  );
}

/**
 * Shows the student's college ID card on the approval screen. The picture has
 * no public link: it is fetched with the moderator's login and shown from
 * memory, and the backend deletes it as soon as the student is approved or
 * rejected.
 */
export function IdCardViewer({ idCard, legacyUrl }: Props) {
  const imagePath = idCard?.image_path ?? null;
  const [loaded, setLoaded] = useState<{ path: string; url: string | null; failed: boolean } | null>(null);

  useEffect(() => {
    if (!imagePath) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    api
      .get<Blob>(imagePath, { responseType: "blob" })
      .then((res) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data);
        setLoaded({ path: imagePath, url: objectUrl, failed: false });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ path: imagePath, url: null, failed: true });
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [imagePath]);

  const current = loaded && loaded.path === imagePath ? loaded : null;
  const src = imagePath ? current?.url ?? null : legacyUrl ?? null;

  if (idCard?.status === "expired") {
    return (
      <Notice>
        This ID card has expired. Cards are deleted 15 days after upload if no decision is made. Reject the
        application with a note asking the student to upload it again.
      </Notice>
    );
  }
  if (imagePath && current?.failed) {
    return <Notice>The ID card could not be loaded. Close this panel and open it again.</Notice>;
  }
  if (imagePath && !src) {
    return (
      <Notice>
        <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
        Loading ID card…
      </Notice>
    );
  }
  if (!src) {
    return <Notice>No Student ID Card file was uploaded.</Notice>;
  }

  return (
    <div className="space-y-2">
      <div className="relative rounded-xl border border-zinc-800 bg-zinc-950 overflow-hidden shadow-inner group/card max-h-72 flex justify-center items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="Student ID Card"
          className="object-contain max-h-72 w-full transition-transform duration-300 group-hover/card:scale-105"
        />
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover/card:opacity-100 transition-opacity flex items-center justify-center">
          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 bg-yellow-500 hover:bg-yellow-400 text-black text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-lg active:scale-95 transition-transform"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Full Size
          </a>
        </div>
      </div>
      {idCard?.expires_at && (
        <p className="text-xs text-zinc-500">
          Deleted when you approve or reject, and automatically on{" "}
          {new Date(idCard.expires_at).toLocaleDateString()} if no decision is made.
        </p>
      )}
    </div>
  );
}
