"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, MessageSquareQuote, X } from "lucide-react";
import api from "@/lib/axios";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { cn } from "@/lib/utils";

type Status = "pending" | "approved" | "rejected";

interface Answer {
  id: string;
  topic_label: string;
  text: string;
  status: Status;
  campus_name: string;
  student_name: string;
  student_verified: boolean;
  updated_at: string;
}

const TABS: { status: Status; label: string; empty: string }[] = [
  { status: "pending", label: "Waiting", empty: "Nothing is waiting. New answers show up here." },
  { status: "approved", label: "On the site", empty: "No answers are on campus pages yet." },
  { status: "rejected", label: "Not used", empty: "No answers have been turned down." },
];

function detailOf(err: unknown, fallback: string): string {
  const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detail === "string" ? detail : fallback;
}

/**
 * What students say about their campus, checked here before it appears on the
 * campus page. Unflattering answers are approved like any other: a page with
 * only praise helps nobody choose a college.
 */
export function StudentAnswersClient() {
  const { toast } = useToast();
  const [status, setStatus] = useState<Status>("pending");
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (wanted: Status, cursor: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<{ results: Answer[]; next: string | null }>("/api/moderation/campus-answers/", {
        params: { status: wanted, ...(cursor ? { cursor } : {}) },
      });
      setAnswers((prev) => (cursor ? [...prev, ...data.results] : data.results));
      setNext(data.next ? new URL(data.next).searchParams.get("cursor") : null);
    } catch (err) {
      setError(detailOf(err, "Couldn't load the answers. Please try again."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the chosen tab
    void load(status, null);
  }, [load, status]);

  const decide = async (answer: Answer, decision: "approve" | "reject") => {
    setBusyId(answer.id);
    try {
      await api.post(`/api/moderation/campus-answers/${answer.id}/${decision}/`, { text: answer.text });
      setAnswers((prev) => prev.filter((a) => a.id !== answer.id));
      toast({
        title: decision === "approve" ? "Approved" : "Not used",
        description:
          decision === "reject"
            ? "This answer is not shown on the site."
            : answer.student_verified
              ? `It is now on the ${answer.campus_name} page.`
              : "It appears on the campus page once this student is verified.",
      });
    } catch (err) {
      toast({ title: "Could not save", description: detailOf(err, "Please try again."), variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const tab = TABS.find((t) => t.status === status)!;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold text-white">Student answers</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-400">
        What students tell juniors about their campus. Approve honest answers, good or bad. Turn down abuse, gossip about
        a named person, private details, or text that says nothing.
      </p>

      <div className="my-6 flex gap-2" role="group" aria-label="Filter answers">
        {TABS.map((t) => (
          <button
            key={t.status}
            type="button"
            aria-pressed={t.status === status}
            onClick={() => setStatus(t.status)}
            className={cn(
              "rounded-lg border px-4 py-2 text-sm font-medium transition-colors",
              t.status === status
                ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                : "border-white/10 text-zinc-400 hover:bg-white/5"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="mb-4 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-300" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && answers.length === 0 && (
        <div className="rounded-xl border border-white/10 p-10 text-center">
          <MessageSquareQuote className="mx-auto mb-3 h-8 w-8 text-zinc-600" />
          <p className="text-sm text-zinc-300">{tab.empty}</p>
        </div>
      )}

      <ul className="space-y-3">
        {answers.map((a) => (
          <li key={a.id} className="rounded-xl border border-white/10 bg-zinc-950 p-5">
            <p className="text-xs font-medium text-zinc-400">
              {a.topic_label}, {a.campus_name}
            </p>
            <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-zinc-100">{a.text}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <p className="text-sm text-zinc-400">
                {a.student_name}
                {!a.student_verified && <span className="text-amber-400"> (not verified yet)</span>}
              </p>
              <div className="ml-auto flex gap-2">
                {a.status !== "rejected" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-zinc-800"
                    disabled={busyId !== null}
                    onClick={() => void decide(a, "reject")}
                  >
                    <X className="mr-1.5 h-4 w-4" />
                    {a.status === "approved" ? "Take off the site" : "Don't use"}
                  </Button>
                )}
                {a.status !== "approved" && (
                  <Button
                    size="sm"
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                    disabled={busyId !== null}
                    onClick={() => void decide(a, "approve")}
                  >
                    <Check className="mr-1.5 h-4 w-4" />
                    Approve
                  </Button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>

      {loading && (
        <p className="flex items-center gap-2 p-6 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading answers...
        </p>
      )}
      {next && !loading && (
        <Button variant="outline" className="mt-4 border-zinc-800" onClick={() => void load(status, next)}>
          Show more
        </Button>
      )}
    </main>
  );
}
