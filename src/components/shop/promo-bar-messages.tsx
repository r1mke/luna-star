"use client";

import { useEffect, useState } from "react";

const ROTATE_MS = 4500;

/**
 * Desktop/tablet: all messages in one line. Phone: one message at a time,
 * rotating (paused for users who prefer reduced motion).
 */
export function PromoBarMessages({ messages }: { messages: string[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (messages.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % messages.length), ROTATE_MS);
    return () => window.clearInterval(id);
  }, [messages.length]);

  return (
    <>
      <p className="sm:hidden">{messages[index % messages.length]}</p>
      <p className="hidden sm:block">
        {messages.map((message, i) => (
          <span key={message}>
            {i > 0 && (
              <span aria-hidden="true" className="px-2 text-gold">
                ·
              </span>
            )}
            <span className="whitespace-nowrap">{message}</span>
            {i < messages.length - 1 && <span className="sr-only">,</span>}{" "}
          </span>
        ))}
      </p>
    </>
  );
}
