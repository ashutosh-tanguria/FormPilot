// Local feedback drafting: no model, personal profile or network requests.
// A rating is an explicitly chosen opinion, not a factual inference.
const norm = (s) =>
  String(s)
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!]+$/, "");
const ranks = new Map(
  Object.entries({
    "strongly agree": 5,
    excellent: 5,
    outstanding: 5,
    "very good": 5,
    "very satisfied": 5,
    always: 5,
    agree: 4,
    good: 4,
    satisfied: 4,
    often: 4,
    neutral: 3,
    average: 3,
    satisfactory: 3,
    "neither agree nor disagree": 3,
    moderate: 3,
    sometimes: 3,
    disagree: 2,
    poor: 2,
    dissatisfied: 2,
    rarely: 2,
    "strongly disagree": 1,
    "very poor": 1,
    unsatisfactory: 1,
    "very dissatisfied": 1,
    never: 1,
  }),
);
export function feedbackDraft(
  f,
  { sentiment, comment = "", numeric = "off" } = {},
) {
  if (!f.erpFeedback || f.review || f.occupied) return null;
  if (!["positive", "neutral", "critical"].includes(sentiment)) return null;
  if (["radio", "select"].includes(f.kind)) {
    const opts = f.options || [];
    if (opts.length < 3) return null;
    // Do not infer direction for negative questions or ambiguous scales.
    if (
      /\b(not|never|poor|inadequate|difficult|difficulty|disagree|too fast|too slow|unfair|boring|lack|insufficient|negative|dissatisfied|problem|hard|confus\w*|unsatisf\w*|unhelpful|ineffective|unclear|irrelevant|disorganized|waste)\b/i.test(
        f.label,
      )
    )
      return null;
    let scored = opts.map((o) => ({
      id: o.id,
      rank: ranks.get(norm(o.label)),
    }));
    if (scored.some((o) => !o.rank)) {
      if (
        numeric === "off" ||
        !opts.every((o) => /^[1-5]$/.test(norm(o.label)))
      )
        return null;
      scored = opts.map((o) => ({
        id: o.id,
        rank: numeric === "high" ? Number(o.label) : 6 - Number(o.label),
      }));
    }
    if (new Set(scored.map((o) => o.rank)).size !== scored.length) return null;
    const goal = { positive: 5, neutral: 3, critical: 1 }[sentiment];
    const sorted = scored.sort(
      (a, b) => Math.abs(a.rank - goal) - Math.abs(b.rank - goal),
    );
    if (sentiment === "neutral" && sorted[0].rank !== 3) return null;
    if (
      (sentiment === "positive" && sorted[0].rank < 4) ||
      (sentiment === "critical" && sorted[0].rank > 2)
    )
      return null;
    return {
      value: sorted[0].id,
      reason: "Your selected feedback rating; review before applying.",
    };
  }
  if (["textarea", "richtext"].includes(f.kind) && comment.trim()) {
    const v = comment.trim();
    if (
      (f.minWords && v.split(/\s+/).length < f.minWords) ||
      (f.maxLength != null && v.length > f.maxLength) ||
      (f.minLength != null && v.length < f.minLength)
    )
      return null;
    return {
      value: v,
      reason: "Your own supplied feedback comment; review for this question.",
    };
  }
  return null;
}
