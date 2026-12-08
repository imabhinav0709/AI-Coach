"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { api, Attempt, defaults, pathFor, Setup } from "../lib/studio";
import { clock, remaining } from "../lib/timing.mjs";
import Recorder from "./Recorder";
import { JournalTrends } from "./Journal";
import ReportView from "./Report";

const stages: Record<string, string> = {
  queued: "Waiting for the processing worker",
  preparing: "Preparing the recording",
  transcribing: "Writing down your words",
  measuring: "Measuring pace and pauses",
  evaluating: "Preparing feedback",
};
type PendingTurn = { key: string; parent: string | null; setup: Setup };
const categories = [
  "Everyday life",
  "Education",
  "Technology",
  "Work",
  "Society",
  "Business",
  "Open topic",
];
function Timer({ end, done }: { end: number; done: () => void }) {
  const [left, setLeft] = useState(remaining(end));
  useEffect(() => {
    const tick = () => {
      const n = remaining(end);
      setLeft(n);
      if (!n) done();
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [end, done]);
  return (
    <div className="timer" aria-label="Preparation time remaining">
      {clock(left)}
    </div>
  );
}
function PracticeTape() {
  return (
    <div className="sleeve" aria-hidden="true">
      <div className="cassette">
        <div className="tape-label">
          <i>Just a Minute</i>
          <div className="tape-window"><span /><span /></div>
        </div>
        <div className="tape-base" />
      </div>
    </div>
  );
}
export default function Studio() {
  const [view, show] = useState("home"),
    [suggest, setSuggest] = useState<Partial<Setup>>({}),
    [setup, setSetup] = useState<Setup>(defaults);
  const [take, setTake] = useState<Attempt | null>(null),
    [items, setItems] = useState<Attempt[]>([]),
    [email, setEmail] = useState("");
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [end, setEnd] = useState(0),
    [visible, setVisible] = useState(true),
    [login, setLogin] = useState(false);
  const working = useRef(false),
    main = useRef<HTMLElement>(null);
  const history = async () => {
    const h = await api<Attempt[]>("progress/history");
    setItems(h);
    return h;
  };
  function open(v: string) {
    show(v);
    setError("");
    window.scrollTo(0, 0);
    main.current?.focus();
  }
  function route(a: Attempt) {
    setTake(a);
    setVisible(a.setup.hints);
    if (a.state === "prepare") {
      const key = "prep:" + a.id;
      const stored = Number(sessionStorage.getItem(key));
      const deadline = stored || Date.now() + a.setup.prep * 1000;
      sessionStorage.setItem(key, String(deadline));
      setEnd(deadline);
      open(remaining(deadline) ? "prepare" : "speak");
    } else open(a.state === "done" ? "feedback" : "analysis");
  }
  async function init() {
    const u = await api<{ email: string | null }>(
      "guest-sessions?zone=" +
        encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone),
      "POST",
    );
    setEmail(u.email || "");
    const [s, h] = await Promise.all([
      api<Partial<Setup>>("topics/today"),
      history(),
    ]);
    setSuggest(s);
    setSetup({ ...defaults, ...s });
    setReady(true);
    const saved = h.find((a) => a.id === sessionStorage.getItem("active"));
    const pending = sessionStorage.getItem("pending-turn");
    if (pending) await submitTurn(JSON.parse(pending));
    else if (saved) route(saved);
    else if (sessionStorage.getItem("setup-draft")) {
      setSetup(JSON.parse(sessionStorage.getItem("setup-draft")!));
      open("setup");
    }
  }
  async function act(fn: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    void act(init);
  }, []);
  useEffect(() => {
    if (view === "setup")
      sessionStorage.setItem("setup-draft", JSON.stringify(setup));
  }, [setup, view]);
  useEffect(() => {
    if (
      view !== "analysis" ||
      !take ||
      take.state === "failed" ||
      take.state === "deleted"
    )
      return;
    let closed = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const a = await api<Attempt>(pathFor(take!.id));
        if (closed) return;
        setTake(a);
        setError("");
        if (a.state === "done") {
          open("feedback");
          await history();
          return;
        }
        if (["failed", "deleted"].includes(a.state)) return;
      } catch (e) {
        if (!closed) setError((e as Error).message);
      }
      if (!closed) timer = setTimeout(poll, 1100);
    }
    void poll();
    return () => {
      closed = true;
      clearTimeout(timer);
    };
  }, [view, take?.id, take?.state]);
  function nav(v: string) {
    sessionStorage.removeItem("active");
    sessionStorage.removeItem("pending-turn");
    sessionStorage.removeItem("setup-draft");
    open(v);
    if (v === "progress")
      void act(async () => {
        await history();
      });
  }
  function select(a: Attempt) {
    sessionStorage.setItem("active", a.id);
    route(a);
  }
  function create(retry = false) {
    void act(async () => {
      const parent = retry && take ? take.id : null;
      const stored = sessionStorage.getItem("pending-turn");
      const prior: PendingTurn | null = stored ? JSON.parse(stored) : null;
      const pending: PendingTurn =
        prior &&
        prior.parent === parent &&
        JSON.stringify(prior.setup) === JSON.stringify(setup)
          ? prior
          : { key: crypto.randomUUID(), parent, setup };
      sessionStorage.setItem("pending-turn", JSON.stringify(pending));
      await submitTurn(pending);
    });
  }
  async function submitTurn(pending: PendingTurn) {
    const path = pending.parent
      ? pathFor(pending.parent) + "/retry"
      : "practice-sessions";
    const a = await api<Attempt>(
      path + "?request_id=" + pending.key,
      "POST",
      pending.parent ? undefined : pending.setup,
    );
    select(a);
    sessionStorage.removeItem("pending-turn");
    sessionStorage.removeItem("setup-draft");
    await history();
  }
  async function generate(next: Setup) {
    const s = await api<Partial<Setup>>("topics/generate", "POST", {
      ...next,
      previous: setup.topic,
    });
    setSetup({ ...next, ...s });
  }
  function change(field: keyof Setup, value: string | number | boolean) {
    setSetup((s) => ({ ...s, [field]: value }));
  }
  function prepare() {
    setSetup({ ...defaults, ...suggest });
    nav("setup");
  }
  async function account(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    await act(async () => {
      const u = await api<{ email: string }>(
        "account/" + (login ? "login" : "register"),
        "POST",
        Object.fromEntries(fields),
      );
      setEmail(u.email);
      await history();
      open("progress");
    });
  }
  const recording = view === "speak",
    practice = ["prepare", "speak", "analysis", "feedback"].includes(view);
  const resume = items.find((a) => a.state !== "deleted"),
    completed = items.filter((a) => a.report),
    total = Math.round(
      completed.reduce((n, a) => n + a.report!.metrics.duration_seconds, 0),
    );
  const previous = take
    ? [...completed]
        .reverse()
        .find(
          (a) =>
            a.series === take.series &&
            a.created < take.created &&
            (!take.report || a.report?.rubric === take.report.rubric),
        )
    : undefined;
  const retrySource = items.find(a=>a.id===take?.retry_of) ?? previous;
  const retryTask = retrySource?.report?.priority_fixes[0];
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header>
        <div className="mast">
          <button
            className="brand"
            disabled={recording}
            onClick={() => nav("home")}
          >
            <span className="mark" aria-hidden="true">
              ◖◗
            </span>{" "}
            SpeakUp
          </button>
          {!recording && (
            <nav aria-label="Main">
              <button
                className={view === "home" ? "current" : ""}
                onClick={() => nav("home")}
              >
                Home
              </button>
              <button
                disabled={!ready}
                className={view === "setup" || practice ? "current" : ""}
                onClick={prepare}
              >
                Practice
              </button>
              <button
                disabled={!ready}
                className={view === "progress" ? "current" : ""}
                onClick={() => nav("progress")}
              >
                Progress
              </button>
            </nav>
          )}
          {!recording && (
            <button
              className="account"
              disabled={!ready}
              onClick={() => {
                setLogin(true);
                nav("account");
              }}
            >
              {email ? "Account" : "Sign in"} ↗
            </button>
          )}
        </div>
      </header>
      <main
        ref={main}
        tabIndex={-1}
        id="content"
        className={view === "home" ? "wide" : ""}
      >
        {error && (
          <div className="error" role="alert">
            {error}{" "}
            {!ready && (
              <button onClick={() => void act(init)}>Reconnect</button>
            )}
          </div>
        )}
        {view === "home" && (
          <>
            <div className="hero">
              <div className="intro">
                <div className="kicker">
                  <span className="dash" /> Just a Minute · Today’s prompt
                </div>
                <h1>{suggest.topic || "What will you talk about today?"}</h1>
                <div className="topic-meta">
                  {[suggest.category, suggest.level, "1 minute speaking"].filter(Boolean).join(" · ")}
                </div>
                <p>Take a moment to collect your thoughts, then record your answer. You can listen back before sending it for coaching.</p>
                <div className="actions">
                  <button disabled={!ready} onClick={prepare}>
                    Start a practice <span>↗</span>
                  </button>
                  <button
                    className="text"
                    disabled={!ready}
                    onClick={() => {
                      prepare();
                      requestAnimationFrame(() =>
                        document.getElementById("topic")?.focus(),
                      );
                    }}
                  >
                    Choose a topic
                  </button>
                </div>
                <small>Your first practice is open to guests.</small>
              </div>
              <PracticeTape />
            </div>
            {resume && (
              <section className="resume">
                <div>
                  <div className="kicker">Your latest practice</div>
                  <h3>{resume.setup.topic}</h3>
                  {email && completed.length > 0 && (
                    <p>
                      {completed.length} completed · {clock(total)} speaking
                      time
                    </p>
                  )}
                </div>
                <button onClick={() => select(resume)}>
                  {resume.report ? "Read your report" : "Continue practice"} →
                </button>
              </section>
            )}
            <section className="how">
              <h2>How it works</h2>
              <div>
                {[
                  [
                    "Find your topic",
                    "Choose a prompt and take a quiet moment to prepare.",
                  ],
                  [
                    "Speak for a minute",
                    "Record at your own pace. Listen back before sharing.",
                  ],
                  [
                    "Try one small change",
                    "Read notes on your own words, then give it another go.",
                  ],
                ].map(([h, p]) => (
                  <article key={h}>
                    <h3>{h}</h3>
                    <p>{p}</p>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}
        {view === "setup" && (
          <section className="sheet">
            <div className="kicker">Practice setup</div>
            <h1>Set up your JAM turn.</h1>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                create();
              }}
            >
              <div className="pair">
                {(["category", "level"] as const).map((key) => (
                  <label key={key}>
                    {key === "level" ? "Difficulty" : "Category"}
                    <select
                      disabled={busy}
                      value={setup[key]}
                      onChange={(e) =>
                        void act(() =>
                          generate({ ...setup, [key]: e.target.value }),
                        )
                      }
                    >
                      {(key === "level"
                        ? ["Beginner", "Intermediate", "Advanced"]
                        : categories
                      ).map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label>
                Speaking topic
                <textarea
                  id="topic"
                  required
                  minLength={3}
                  maxLength={300}
                  value={setup.topic}
                  onChange={(e) => change("topic", e.target.value)}
                />
              </label>
              <button
                type="button"
                className="text"
                disabled={busy}
                onClick={() => void act(() => generate(setup))}
              >
                ↻ Give me another topic
              </button>
              <div className="pair">
                {(["prep", "speak"] as const).map((k) => (
                  <label key={k}>
                    {k === "prep" ? "Preparation time" : "Speaking time"}
                    <select
                      value={setup[k]}
                      onChange={(e) => change(k, +e.target.value)}
                    >
                      {(k === "prep"
                        ? [30, 60, 120, 300]
                        : [30, 60, 120, 180, 300]
                      ).map((n) => (
                        <option key={n} value={n}>
                          {clock(n)}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={setup.hints}
                  onChange={(e) => change("hints", e.target.checked)}
                />
                Show preparation hints in English
              </label>
              <button disabled={busy}>Begin preparation →</button>
            </form>
          </section>
        )}
        {view === "prepare" && take && (
          <section className="sheet">
            <div className="kicker">Prepare your thoughts</div>
            <h1>{take.setup.topic}</h1>
            <Timer end={end} done={() => open("speak")} />
            <div className="actions">
              <button
                onClick={() => {
                  sessionStorage.setItem("prep:" + take.id, "1");
                  open("speak");
                }}
              >
                I’m ready to speak →
              </button>
              <button className="text" onClick={() => setVisible(!visible)}>
                {visible ? "Hide" : "Show"} hints
              </button>
            </div>
            {visible && (
              <aside className="hints">
                {retryTask && (
                  <section>
                    <h2>One change for this take</h2>
                    <p>Last time you said <q>{retryTask.original_text}</q></p>
                    <p>{retryTask.practice_prompt}</p>
                  </section>
                )}
                <h2>Find your starting point</h2>
                <ul>
                  {take.hints.ideas.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <h3>Words to try</h3>
                <dl>
                  {take.hints.words.map(([w, d]) => (
                    <div key={w}>
                      <dt>{w}</dt>
                      <dd>{d}</dd>
                    </div>
                  ))}
                </dl>
                <p>{take.hints.structure.join(" → ")}</p>
              </aside>
            )}
          </section>
        )}
        {recording && take && (
          <>
            <Recorder
              attempt={take}
              submitted={() => {
                setTake({ ...take, state: "queued" });
                open("analysis");
              }}
            />
            <button
              className="text"
              onClick={() => {
                if (
                  window.confirm(
                    "Leave this turn? Any unsent recording will be discarded.",
                  )
                )
                  nav("home");
              }}
            >
              Leave speaking turn
            </button>
          </>
        )}
        {view === "analysis" && take && (
          <section className="sheet">
            <div className="kicker">Analysis</div>
            <h1>
              {take.state === "failed"
                ? "Let’s try that again."
                : take.state === "deleted"
                  ? "Recording removed."
                  : "Listening to your take."}
            </h1>
            <p aria-live="polite">{take.error || stages[take.state]}</p>
            {["failed", "deleted"].includes(take.state) ? (
              <div className="actions">
                {take.has_audio && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      void act(async () => {
                        setTake(
                          await api<Attempt>(
                            pathFor(take.id) + "/analyse",
                            "POST",
                          ),
                        );
                      })
                    }
                  >
                    Retry analysis
                  </button>
                )}
                <button className="text" onClick={() => create(true)}>
                  Record another take
                </button>
              </div>
            ) : (
              <ol className="processing">
                {Object.entries(stages)
                  .slice(1)
                  .map(([k, v]) => (
                    <li
                      key={k}
                      aria-current={k === take.state ? "step" : undefined}
                    >
                      {v}
                    </li>
                  ))}
              </ol>
            )}
          </section>
        )}
        {view === "feedback" && take?.report && (
          <ReportView
            take={take}
            prior={previous}
            retryTarget={retryTask}
            retry={() => create(true)}
            progress={() => nav("progress")}
            flag={() =>
              void act(async () => {
                await api(pathFor(take.id) + "/report", "POST");
                setTake({ ...take, reported: true });
              })
            }
          />
        )}
        {view === "progress" && (
          <section className="sheet">
            <div className="kicker">Practice journal</div>
            <h1>Your progress.</h1>
            <p>
              {completed.length} completed{" "}
              {completed.length === 1 ? "take" : "takes"} · {clock(total)}{" "}
              speaking time
            </p>
            {!email && (
              <p>
                Guest history lasts 24 hours.{" "}
                <button
                  className="text"
                  onClick={() => {
                    setLogin(false);
                    nav("account");
                  }}
                >
                  Create an account to save it across devices
                </button>
              </p>
            )}
            {email && <JournalTrends items={completed} />}
            {!items.length && (
              <p>Your journal starts with your first speaking turn.</p>
            )}
            {items.map((a) => (
              <article className="entry" key={a.id}>
                <small>
                  {new Date(a.created * 1000).toLocaleString()} ·{" "}
                  {a.setup.level}
                </small>
                <h3>{a.setup.topic}</h3>
                <p>
                  {a.report
                    ? a.report.strength.title
                    : stages[a.state] || a.state}
                </p>
                {a.report && (
                  <small>
                    {clock(Math.round(a.report.metrics.duration_seconds))} ·{" "}
                    {a.report.metrics.words_per_minute ?? "—"} words/min ·{" "}
                    {a.report.metrics.long_pause_count} quiet intervals
                  </small>
                )}
                <div className="actions">
                  {a.state !== "deleted" && (
                    <button className="text" onClick={() => select(a)}>
                      {a.report ? "Read report" : "Open turn"} →
                    </button>
                  )}
                  {a.has_audio && (
                    <audio
                      controls
                      preload="none"
                      aria-label={"Listen to " + a.setup.topic}
                      src={"/api/v1/recordings/" + a.id}
                    />
                  )}
                  {a.has_audio && (
                    <button
                      className="text"
                      onClick={() =>
                        void act(async () => {
                          if (confirm("Delete this recording permanently?")) {
                            await api("recordings/" + a.id, "DELETE");
                            await history();
                          }
                        })
                      }
                    >
                      Delete recording
                    </button>
                  )}
                </div>
              </article>
            ))}
            <button onClick={prepare}>Start a practice</button>
          </section>
        )}
        {view === "account" && (
          <section className="sheet">
            <div className="kicker">Your account</div>
            <h1>
              {email
                ? "Account settings."
                : login
                  ? "Welcome back."
                  : "Keep your practice journal."}
            </h1>
            {email ? (
              <>
                <p>{email}</p>
                <div className="actions">
                  <button
                    onClick={() =>
                      void act(async () => {
                        await api("logout", "POST");
                        sessionStorage.clear();
                        open("home");
                        await init();
                      })
                    }
                  >
                    Sign out
                  </button>
                  <button
                    className="text"
                    onClick={() =>
                      void act(async () => {
                        if (
                          confirm(
                            "Permanently delete your account, recordings and feedback?",
                          )
                        ) {
                          await api("account", "DELETE");
                          sessionStorage.clear();
                          open("home");
                          await init();
                        }
                      })
                    }
                  >
                    Delete account and data
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={account}>
                <p>Your guest takes will be saved to your account.</p>
                <label>
                  Email
                  <input
                    required
                    name="email"
                    type="email"
                    autoComplete="email"
                  />
                </label>
                <label>
                  Password (10 or more characters)
                  <input
                    required
                    name="password"
                    type="password"
                    minLength={10}
                    maxLength={128}
                    autoComplete={login ? "current-password" : "new-password"}
                  />
                </label>
                <div className="actions">
                  <button disabled={busy}>
                    {login ? "Sign in" : "Create account"}
                  </button>
                  <button
                    type="button"
                    className="text"
                    onClick={() => setLogin(!login)}
                  >
                    {login ? "Create an account" : "Already have an account?"}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </main>
      {!recording && (
        <footer>
          <span>SpeakUp</span> <span>Speaking practice studio</span>
        </footer>
      )}
    </>
  );
}
