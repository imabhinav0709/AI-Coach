import { Attempt, Metrics } from "../lib/studio";
const measures: [keyof Omit<Metrics, "pause_quality">, string][] = [
  ["duration_seconds", "Duration (s)"],
  ["words_per_minute", "Words per minute"],
  ["long_pause_count", "Long quiet intervals"],
  ["filler_count", "Transcribed fillers"],
];
export default function ReportView({
  take,
  prior,
  retryTarget,
  retry,
  progress,
  flag,
}: {
  take: Attempt;
  prior?: Attempt;
  retryTarget?: NonNullable<Attempt["report"]>["priority_fixes"][number];
  retry: () => void;
  progress: () => void;
  flag: () => void;
}) {
  const r = take.report!;
  const target = retryTarget ?? prior?.report?.priority_fixes[0];
  return (
    <article className="sheet">
      <div className="kicker">Coaching notes</div>
      {[r.speech_provider,r.coach_provider].some(p=>p?.source==="test fixture") && <p className="note">Test fixture · Synthetic provider feedback</p>}
      <h1>Your speaking report.</h1>
      <p className="muted">{take.setup.topic}</p>
      <h2>{r.strength.title}</h2>
      <blockquote>“{r.strength.evidence}”</blockquote>
      {r.priority_fixes.map((f, i) => (
        <section className="fix" key={i}>
          <div className="kicker">{f.category}</div>
          <dl className="revision">
            <div><dt>You said</dt><dd>“{f.original_text}”</dd></div>
            <div><dt>Try this instead</dt><dd>“{f.suggested_text}”</dd></div>
          </dl>
          <p>{f.explanation}</p>
          <p className="note">{f.practice_prompt}</p>
        </section>
      ))}
      {r.next_exercise && <section><h2>Your next exercise</h2><p>{r.next_exercise}</p></section>}
      {r.observations && <details><summary>Communication notes and improvement plan</summary>
        {Object.entries(r.observations).map(([dimension,note])=><section key={dimension}><h3>{dimension}</h3><p>{note.title}</p><q>{note.evidence}</q></section>)}
        {r.delivery && <p><b>Delivery observation</b> · {r.delivery.observation} ({measures.find(([k])=>k===r.delivery?.metric)?.[1]}: {r.metrics[r.delivery.metric]??"Unavailable"})</p>}
        <h3>Your improvement plan</h3><ol>{r.improvement_plan?.map((step,i)=><li key={i}>{step}</li>)}</ol>
      </details>}
      <details>
        <summary>Transcript and speech details</summary>
        <p>{r.transcript}</p>
        <dl>
          {measures.map(([k, label]) => (
            <div key={k}>
              <dt>{label}</dt>
              <dd>{r.metrics[k] ?? "Unavailable"}</dd>
            </div>
          ))}
        </dl>
        <small>
          {r.metrics.pause_quality} Fillers count audible hesitations preserved
          as “um”, “uh” or “erm” in the transcript. Pace uses the full recording
          duration.
        </small>
        {r.coach_provider && <p><small>Transcription · {r.speech_provider?.model} ({r.speech_provider?.provider})<br/>Coaching · {r.coach_provider.model} ({r.coach_provider.provider}) · {r.rubric}</small></p>}
      </details>
      {prior?.report && (
        <section>
          <h2>Your two takes</h2>
          <table>
            <thead>
              <tr>
                <th>Measure</th>
                <th>First take</th>
                <th>This take</th>
              </tr>
            </thead>
            <tbody>
              {measures.map(([k, label]) => (
                <tr key={k}>
                  <th>{label}</th>
                  <td>{prior.report!.metrics[k] ?? "—"}</td>
                  <td>{r.metrics[k] ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            You gave the same idea another telling. Choose the pace that gives
            your listener room to follow.
          </p>
          {target && (
            <p>
              {r.transcript
                .toLowerCase()
                .includes(target.suggested_text.toLowerCase())
                ? "Your new take includes the suggested wording"
                : "The exact revision was not detected. You may have expressed it differently."}{" "}
              <q>{target.suggested_text}</q>
            </p>
          )}
        </section>
      )}
      <div className="actions">
        <button onClick={retry}>Try the same topic again</button>
        <button className="text" onClick={progress}>
          See my progress
        </button>
      </div>
      <button className="text" disabled={take.reported} onClick={flag}>
        {take.reported ? "Feedback reported" : "Report incorrect feedback"}
      </button>
    </article>
  );
}
