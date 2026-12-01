"use client";

import { useEffect, useRef, useState, useCallback, useSyncExternalStore } from "react";
import { Mic, MicOff, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type VoiceState = "idle" | "listening" | "processing" | "error";

interface VoiceSearchProps {
  onTranscript: (text: string) => void;
  className?: string;
}

// The Web Speech API is not in every browser's official type stubs, so we
// declare the minimum we need ourselves rather than fighting tsconfig.
interface ISpeechRecognition extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: ((this: ISpeechRecognition, ev: Event) => unknown) | null;
  onend: ((this: ISpeechRecognition, ev: Event) => unknown) | null;
  onresult: ((this: ISpeechRecognition, ev: ISpeechRecognitionEvent) => unknown) | null;
  onerror: ((this: ISpeechRecognition, ev: ISpeechRecognitionErrorEvent) => unknown) | null;
}

interface ISpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}

interface ISpeechRecognitionErrorEvent extends Event {
  error: string;
}

type SpeechRecognitionCtor = new () => ISpeechRecognition;

function getSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  return (
    (window as unknown as Record<string, unknown>)["SpeechRecognition"] as SpeechRecognitionCtor | undefined ??
    (window as unknown as Record<string, unknown>)["webkitSpeechRecognition"] as SpeechRecognitionCtor | undefined ??
    null
  );
}

/**
 * Voice search button that uses the Web Speech API.
 *
 * Shows a mic icon in idle, an animated pulsing mic when listening, a spinner
 * during processing, and a crossed-out mic on error. Clicking while listening
 * cancels the session. Clicking while idle starts one.
 */
const subscribeNoop = () => () => {};
const getSupportedSnapshot = () => getSpeechRecognition() !== null;
const getServerSnapshot = () => false;

export function VoiceSearch({ onTranscript, className }: VoiceSearchProps) {
  const [state, setState] = useState<VoiceState>("idle");
  const supported = useSyncExternalStore(
    subscribeNoop,
    getSupportedSnapshot,
    getServerSnapshot
  );
  const recognitionRef = useRef<ISpeechRecognition | null>(null);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setState("idle");
  }, []);

  const start = useCallback(() => {
    const Ctor = getSpeechRecognition();
    if (!Ctor) return;

    const recognition = new Ctor();
    recognition.lang = "en-PK";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    recognition.onstart = () => setState("listening");

    recognition.onresult = (event: ISpeechRecognitionEvent) => {
      setState("processing");
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      if (transcript.trim()) {
        onTranscript(transcript.trim());
      }
      setState("idle");
    };

    recognition.onerror = (event: ISpeechRecognitionErrorEvent) => {
      // "aborted" means we cancelled it ourselves — not a user-visible error.
      if (event.error !== "aborted") {
        setState("error");
        setTimeout(() => setState("idle"), 2000);
      } else {
        setState("idle");
      }
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      // If we're still "listening" at this point, speech ended without a result.
      setState((prev) => (prev === "listening" ? "idle" : prev));
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [onTranscript]);

  // Clean up on unmount.
  useEffect(() => () => { recognitionRef.current?.stop(); }, []);

  if (!supported) return null;

  const isListening = state === "listening";
  const isProcessing = state === "processing";
  const isError = state === "error";

  const label =
    isListening
      ? "Stop listening"
      : isProcessing
      ? "Processing…"
      : isError
      ? "Microphone error — tap to retry"
      : "Search by voice";

  return (
    <button
      type="button"
      onClick={isListening ? stop : start}
      aria-label={label}
      title={label}
      disabled={isProcessing}
      className={cn(
        "relative grid size-9 shrink-0 place-items-center rounded-md transition-colors",
        isListening
          ? "bg-world/10 text-world hover:bg-world/20"
          : isError
          ? "text-destructive hover:bg-paper-sunk"
          : "hover:bg-paper-sunk text-muted-foreground hover:text-foreground",
        className
      )}
    >
      {/* Pulsing ring so the user knows the mic is live. */}
      {isListening && (
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-ping rounded-md bg-world/20"
        />
      )}

      {isProcessing ? (
        <Loader2 className="size-[18px] animate-spin" aria-hidden="true" />
      ) : isListening ? (
        <Mic className="relative size-[18px]" aria-hidden="true" />
      ) : isError ? (
        <MicOff className="size-[18px]" aria-hidden="true" />
      ) : (
        <Mic className="size-[18px]" aria-hidden="true" />
      )}

      {/* Live region so screen readers announce state changes. */}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {isListening ? "Listening for voice input" : ""}
      </span>
    </button>
  );
}
