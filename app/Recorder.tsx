"use client";
import { useEffect, useRef, useState } from "react";
import { api, Attempt, pathFor } from "../lib/studio";
import { startCapture } from "../lib/capture";
import { remaining, clock } from "../lib/timing.mjs";

export default function Recorder({
  attempt,
  submitted,
}: {
  attempt: Attempt;
  submitted: () => void;
}) {
  const capture = useRef<Awaited<ReturnType<typeof startCapture>> | null>(null);
  const alive = useRef(true);
  const [mode, setMode] = useState<
    "ready" | "requesting" | "recording" | "review" | "sending"
  >("ready");
  const [deadline, setDeadline] = useState(0),
    [left, setLeft] = useState(attempt.setup.speak);
  const [blob, setBlob] = useState<Blob | null>(null),
    [url, setUrl] = useState("");
  const [keep, setKeep] = useState(false),
    [error, setError] = useState("");
  function finish() {
    if (!capture.current) return;
    const audio = capture.current.finish();
    capture.current = null;
    setBlob(audio);
    setMode("review");
  }
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      capture.current?.discard();
      capture.current = null;
    };
  }, []);
  useEffect(() => {
    if (!blob) {
      setUrl("");
      return;
    }
    const link = URL.createObjectURL(blob);
    setUrl(link);
    return () => URL.revokeObjectURL(link);
  }, [blob]);
  useEffect(() => {
    if (mode !== "recording") return;
    const tick = () => {
      const n = remaining(deadline);
      setLeft(n);
      if (!n) finish();
    };
    tick();
    const t = setInterval(tick, 150);
    return () => clearInterval(t);
  }, [mode, deadline]);
  useEffect(() => {
    if (!["recording", "review", "sending"].includes(mode)) return;
    const guard = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [mode]);
  async function begin() {
    setError("");
    setMode("requesting");
    try {
      const mic = await startCapture(attempt.setup.speak, finish, () => {
        finish();
        setError(
          "The microphone disconnected. You can review the captured portion.",
        );
      });
      if (!alive.current) {
        mic.discard();
        return;
      }
      capture.current = mic;
      setDeadline(Date.now() + attempt.setup.speak * 1000);
      setMode("recording");
    } catch (e) {
      setMode("ready");
      const name = e && typeof e === "object" && "name" in e ? e.name : "";
      setError(
        name === "NotAllowedError"
          ? "Microphone permission was declined. Allow microphone access in your browser, then try again."
          : name === "NotFoundError"
            ? "No microphone was found. Connect one and try again."
            : e instanceof Error &&
                e.message.startsWith("This browser cannot record")
              ? e.message
              : "The microphone could not start. Check your device and browser permissions.",
      );
    }
  }
  async function submit() {
    setError("");
    setMode("sending");
    try {
      await api(
        pathFor(attempt.id) + "/recording?consent=true&keep=" + keep,
        "POST",
        blob,
      );
      submitted();
    } catch (e) {
      try {
        const status = await api<Attempt>(pathFor(attempt.id));
        if (status.state !== "prepare") {
          submitted();
          return;
        }
      } catch {}
      setError((e as Error).message);
      setMode("review");
    }
  }
  return (
    <section className="sheet">
      <div className="kicker" role="status">
        {mode === "recording"
          ? "● Recording"
          : mode === "review"
            ? "Review your take"
            : "Speaking turn"}
      </div>
      <h1>{attempt.setup.topic}</h1>
      {!blob && (
        <div className="timer">
          {clock(mode === "recording" ? left : attempt.setup.speak)}
        </div>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {mode === "recording" ? (
        <>
          <p>Mistakes are okay. Keep going.</p>
          <button onClick={finish}>Finish recording</button>
        </>
      ) : blob ? (
        <>
          <audio controls src={url || undefined} aria-label="Your recording" />
          <p>
            Send this take for transcription and coaching. Unsaved audio is
            removed after feedback or within 24 hours if processing fails.
          </p>
          <label className="check">
            <input
              type="checkbox"
              checked={keep}
              onChange={(e) => setKeep(e.target.checked)}
            />{" "}
            Keep this recording with my practice history
          </label>
          <div className="actions">
            <button disabled={mode === "sending"} onClick={submit}>
              {mode === "sending" ? "Sending recording…" : "Send for feedback"}
            </button>
            <button
              className="text"
              disabled={mode === "sending"}
              onClick={() => {
                setBlob(null);
                setMode("ready");
              }}
            >
              Record again
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            Your microphone captures this turn on your device. Listen back
            before choosing whether to send it for coaching.
          </p>
          <button disabled={mode === "requesting"} onClick={begin}>
            {mode === "requesting"
              ? "Waiting for microphone…"
              : "Start recording"}
          </button>
        </>
      )}
    </section>
  );
}
