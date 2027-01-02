"use client";

import Link from "next/link";
import { MessageCircle, Send, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Card } from "@/components/ds/card";
import { Button, buttonClasses } from "@/components/ds/button";
import { Alert } from "@/components/ds/alert";

type ChatData = {
  threads: { id: string; title: string; updated_at: string }[];
  title: string;
  threadId: string | null;
  messages: { id: string; body: string; mine: boolean; created_at: string }[];
};

export function KitchenChat({ base, thread, vendor }: { base: string; thread: string; vendor: string }) {
  const [data, setData] = useState<ChatData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const mounted = useRef(false);
  const end = useRef<HTMLDivElement>(null);
  const load = useCallback(async (signal?: AbortSignal) => {
    const params = new URLSearchParams();
    if (thread) params.set("thread", thread);
    else if (vendor) params.set("vendor", vendor);
    try {
      const response = await fetch("/api/chat?" + params, { cache: "no-store", signal });
      const result = await response.json();
      if (!mounted.current || signal?.aborted) return;
      if (!response.ok) { setError(result.error || "Could not load messages."); return; }
      setData(result);
      setError("");
    } catch {
      if (mounted.current && !signal?.aborted) setError("Couldn't connect. Try refreshing messages.");
    }
  }, [thread, vendor]);
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    void load(controller.signal);
    const timer = window.setInterval(() => { if (!document.hidden) void load(controller.signal); }, 10_000);
    return () => { mounted.current = false; controller.abort(); window.clearInterval(timer); };
  }, [load]);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "instant", block: "nearest" });
  }, [data?.messages.at(-1)?.id]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setNotice("");
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId: data?.threadId || thread || undefined, vendorId: vendor || undefined, text }),
      });
      const result = await response.json();
      if (!response.ok) { setNotice(result.error || "Message not sent. Please try again."); return; }
      setText("");
      await load();
    } catch { setNotice("Message not confirmed. Refresh before trying again."); }
    finally { setSending(false); }
  }

  const selected = Boolean(thread || vendor);
  return (
    <div className="flex flex-col gap-4">
      {error && <Alert tone="warning" title="Messages unavailable">{error}</Alert>}
      <div className="grid gap-4 xl:grid-cols-[minmax(240px,1fr)_minmax(0,2fr)]">
        <Card className="flex min-w-0 flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="type-heading-s">Conversations</h2>
            <button type="button" onClick={() => void load()} aria-label="Refresh messages" className="focus-ring rounded-control p-2"><RefreshCw size={18} aria-hidden /></button>
          </div>
          {!data && !error && <p className="type-body-s text-fg-secondary">Loading messages…</p>}
          {data?.threads.length === 0 && <p className="type-body-s text-fg-secondary">No conversations yet.</p>}
          {data?.threads.map(item => (
            <Link key={item.id} href={base + "?thread=" + encodeURIComponent(item.id)}
              aria-current={data.threadId === item.id ? "page" : undefined}
              className="focus-ring flex flex-col rounded-control border border-line p-3 hover:bg-quiet aria-[current=page]:border-action aria-[current=page]:bg-action-subtle">
              <span className="type-body-m-strong break-words">{item.title}</span>
              <time className="type-caption text-fg-secondary" dateTime={item.updated_at}>{new Date(item.updated_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "short", timeStyle: "short" })}</time>
            </Link>
          ))}
          {base === "/account/messages" && <Link href="/kitchens" className={buttonClasses({ variant: "secondary", size: "m" })}>Find a kitchen</Link>}
        </Card>
        <Card className="flex min-w-0 flex-col gap-3">
          {selected && data?.title ? (
            <>
              <h2 className="type-heading-s flex items-center gap-2"><MessageCircle size={20} aria-hidden />{data.title}</h2>
              <p className="type-body-s text-fg-secondary">Discuss menus, quantities, allergies and pre-orders here. Keep contact and payment on Bufer Feast. Messages are screened for outside contact or payment details; blocked attempts can be reviewed by admins.</p>
              <div className="flex max-h-[50vh] min-h-[220px] flex-col gap-2 overflow-y-auto rounded-control bg-canvas p-3" role="log" aria-label="Messages" aria-live="polite">
                {data.messages.length === 0 && <p className="type-body-s text-fg-secondary">Start by asking about dishes, availability or a planned order.</p>}
                {data.messages.map(message => (
                  <div key={message.id} className={`max-w-[85%] rounded-card border p-3 ${message.mine ? "self-end border-action bg-action-subtle" : "self-start border-line bg-surface"}`}>
                    <span className="type-caption text-fg-secondary">{message.mine ? "You" : data.title}</span>
                    <p className="type-body-m whitespace-pre-wrap break-words">{message.body}</p>
                    <time className="type-caption text-fg-secondary" dateTime={message.created_at}>{new Date(message.created_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "short", timeStyle: "short" })}</time>
                  </div>
                ))}
                <div ref={end} />
              </div>
              {notice && <Alert title="Message not sent" tone="warning" role="alert">{notice}</Alert>}
              <form onSubmit={send} className="flex flex-col gap-2">
                <label htmlFor="chat-message" className="type-body-s-strong">Your message</label>
                <textarea id="chat-message" rows={3} maxLength={1500} value={text} onChange={event => setText(event.target.value)} placeholder="Ask about the menu or your order…" className="type-body-m w-full rounded-control border border-line-strong bg-surface p-3 text-fg" />
                <Button type="submit" disabled={!text.trim() || sending} className="self-end"><Send size={17} aria-hidden />{sending ? "Sending…" : "Send message"}</Button>
              </form>
            </>
          ) : (
            <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-center">
              <MessageCircle size={32} className="text-fg-secondary" aria-hidden />
              <h2 className="type-heading-s">{selected && !error ? "Opening conversation…" : "Choose a conversation"}</h2>
              <p className="type-body-s text-fg-secondary">{base === "/account/messages" ? "Open a kitchen’s page to ask about a dish or pre-order." : "Select a customer to discuss their order."}</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
