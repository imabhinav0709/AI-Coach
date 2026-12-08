import { Attempt } from "../lib/studio";
export function JournalTrends({ items }: { items: Attempt[] }) {
  const newest = items[0]?.report;
  if (!newest) return null;
  const compatible = items
    .filter((a) => a.report?.rubric === newest.rubric)
    .slice(0, 5)
    .reverse();
  return (
    <details>
      <summary>Speaking trends and coaching history</summary>
      <p>
        Your latest {compatible.length} evaluated{" "}
        {compatible.length === 1 ? "turn" : "turns"}, in practice order. Pace
        depends on the topic and your listener.
      </p>
      <table>
        <thead>
          <tr>
            <th>Turn</th>
            <th>Words/min</th>
            <th>Fillers</th>
            <th>Quiet intervals</th>
          </tr>
        </thead>
        <tbody>
          {compatible.map((a, i) => (
            <tr key={a.id}>
              <th>{i + 1}</th>
              <td>{a.report!.metrics.words_per_minute ?? "—"}</td>
              <td>{a.report!.metrics.filler_count}</td>
              <td>{a.report!.metrics.long_pause_count}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {compatible.map((a) => (
        <section key={a.id}>
          <h3>{a.report!.strength.title}</h3>
          <p>“{a.report!.strength.evidence}”</p>
          {a.report!.priority_fixes.map((f) => (
            <p key={f.original_text}>
              <b>{f.category}</b> · {f.practice_prompt}
            </p>
          ))}
        </section>
      ))}
    </details>
  );
}
