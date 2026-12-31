"use client";
import { MessageCircleQuestion, RotateCcw, SendHorizontal, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Fragment, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";

type Message = { role: "user" | "assistant"; content: string };

const STARTERS = ["Which category is an old phone charger?", "How is glass recycled?", "How do I book a pickup?", "Give me 3 tips to waste less at home"];

/** Renders the small subset of formatting the assistant uses, as React nodes and never as raw HTML. */
function Formatted({ text }: { text: string }) {
  const inline = (line: string) =>
    line.split(/(\*\*[^*]+\*\*)/).map((part, i) => (part.startsWith("**") && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>));
  return (
    <div className="flex flex-col gap-1.5">
      {text.split("\n").filter((l) => l.trim()).map((line, i) => {
        const bullet = /^\s*[-*•]\s+/.exec(line);
        return bullet ? (
          <p key={i} className="flex gap-2"><span aria-hidden>•</span><span>{inline(line.slice(bullet[0].length))}</span></p>
        ) : (
          <p key={i}>{inline(line)}</p>
        );
      })}
    </div>
  );
}

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, error]);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  const ask = async (history: Message[]) => {
    setMessages(history);
    setError(undefined);
    setBusy(true);
    try {
      const recent = history.slice(-12);
      const { reply } = await api<{ reply: string }>("/ai/chat", { method: "POST", public: true, body: { messages: recent } });
      setMessages([...history, { role: "assistant", content: reply }]);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const send = (text: string) => {
    const content = text.trim();
    if (!content || busy) return;
    setDraft("");
    // After an error the last question is still unanswered, so replace it instead of sending two in a row
    const answered = messages.at(-1)?.role === "user" ? messages.slice(0, -1) : messages;
    void ask([...answered, { role: "user", content }]);
  };

  return (
    <div className="fixed right-4 bottom-4 z-50 sm:right-6 sm:bottom-6">
      <AnimatePresence>
        {open && (
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18 }}
            aria-label="Waste assistant"
            className="panel mb-3 flex h-[min(36rem,calc(100dvh-7rem))] w-[min(25rem,calc(100vw-2rem))] flex-col overflow-hidden shadow-2xl"
          >
            <header className="flex items-center justify-between gap-3 bg-pine px-5 py-3.5 text-white">
              <div>
                <h2 className="text-lg">Waste assistant</h2>
                <p className="text-sm text-white/80">AI answers can be wrong. It cannot see your account.</p>
              </div>
              {messages.length > 0 && (
                <button type="button" className="btn btn-square border-0 bg-white/10 text-white btn-sm hover:bg-white/20" aria-label="Start a new chat" onClick={() => { setMessages([]); setError(undefined); }} disabled={busy}>
                  <RotateCcw className="size-4" />
                </button>
              )}
            </header>
            <div ref={list} className="flex grow flex-col gap-3 overflow-y-auto p-4" aria-live="polite">
              {messages.length === 0 && (
                <>
                  <p>Ask me what goes where, how something is recycled, or how to book a pickup.</p>
                  <div className="flex flex-col items-start gap-2">
                    {STARTERS.map((s) => (
                      <button key={s} type="button" onClick={() => send(s)} className="cursor-pointer rounded-lg border border-base-300 px-3.5 py-2 text-left font-medium hover:border-primary hover:bg-base-200">
                        {s}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`max-w-[88%] rounded-xl px-4 py-2.5 leading-normal wrap-anywhere ${m.role === "user" ? "self-end bg-primary text-white" : "self-start bg-base-200"}`}>
                  <span className="sr-only">{m.role === "user" ? "You: " : "Assistant: "}</span>
                  <Formatted text={m.content} />
                </div>
              ))}
              {busy && (
                <div className="self-start rounded-xl bg-base-200 px-4 py-3" role="status" aria-label="The assistant is typing">
                  <span className="loading loading-dots loading-sm text-primary" />
                </div>
              )}
              {error && (
                <div role="alert" className="flex flex-col items-start gap-2 rounded-xl bg-[#fbe4df] px-4 py-3 text-[#93290f]">
                  <p>{error}</p>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => void ask(messages)}>Try again</button>
                </div>
              )}
            </div>
            <form
              className="flex items-end gap-2 border-t border-base-300 p-3"
              onSubmit={(e) => {
                e.preventDefault();
                send(draft);
              }}
            >
              <textarea
                ref={input}
                rows={1}
                maxLength={1000}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send(draft);
                  }
                }}
                aria-label="Your message"
                placeholder="Ask about waste or recycling"
                className="textarea max-h-28 min-h-11 grow resize-none"
              />
              <button type="submit" className="btn btn-square btn-primary" aria-label="Send" disabled={busy || !draft.trim()}>
                <SendHorizontal className="size-5" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="btn ml-auto flex border-2 border-white shadow-lg btn-neutral btn-lg">
        {open ? <X className="size-5" aria-hidden /> : <MessageCircleQuestion className="size-5" aria-hidden />}
        {open ? "Close" : "Ask about waste"}
      </button>
    </div>
  );
}
