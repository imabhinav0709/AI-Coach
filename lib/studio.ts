export type Setup = {
  topic: string;
  category: string;
  level: string;
  prep: number;
  speak: number;
  hints: boolean;
  locale: string;
};
export type Metrics = {
  duration_seconds: number;
  words_per_minute: number | null;
  filler_count: number;
  long_pause_count: number;
  pause_quality: string;
};
export type Report = {
  observations?: Record<string, {title:string;evidence:string}>;
  delivery?: {metric:keyof Metrics;observation:string} | null;
  next_exercise?: string;
  improvement_plan?: string[];
  speech_provider?: {provider:string;model:string;source:string};
  coach_provider?: {provider:string;model:string;source:string};
  transcript: string;
  strength: { title: string; evidence: string };
  priority_fixes: {
    category: string;
    original_text: string;
    suggested_text: string;
    explanation: string;
    practice_prompt: string;
  }[];
  metrics: Metrics;
  rubric: string;
  prompt: string;
};
export type Attempt = {
  id: string;
  series: string;
  retry_of?: string | null;
  created: number;
  setup: Setup;
  state: string;
  has_audio: boolean;
  error: string | null;
  report: Report | null;
  hints: { ideas: string[]; words: [string, string][]; structure: string[] };
  reported: boolean;
};
export const defaults: Setup = {
  topic: "",
  category: "Everyday life",
  level: "Beginner",
  prep: 30,
  speak: 60,
  hints: true,
  locale: "en",
};
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const audio = body instanceof Blob;
  const res = await fetch("/api/v1/" + path, {
    method,
    cache: "no-store",
    headers: body
      ? { "Content-Type": audio ? "audio/wav" : "application/json" }
      : undefined,
    body:
      body === undefined
        ? undefined
        : audio
          ? (body as Blob)
          : JSON.stringify(body),
  });
  if (!res.ok) {
    const result = await res.json().catch(() => ({}));
    throw new Error(
      typeof result.detail === "string"
        ? result.detail
        : "The request could not be completed. Check your connection and try again.",
    );
  }
  return res.json();
}
export const pathFor = (id: string) => "practice-sessions/" + id;
