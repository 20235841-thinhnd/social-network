import { ordinary, review } from './samples';

// Binary logistic regression with word and word-pair features. Presence, rather
// than frequency, prevents a repeated neutral or hostile word dominating a score.
function features(text: string) {
  const words = text.match(/[\p{L}\p{N}]+/gu) ?? [];
  const terms = new Set(words);
  for (let i = 1; i < words.length; i++) terms.add(words[i - 1] + ' ' + words[i]);
  return terms;
}

function train() {
  const examples = [ordinary, review].flatMap((samples, label) =>
    samples.flatMap(sample => {
      const ascii = sample.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
      return [...new Set([sample, ascii])].map(text => ({ terms: features(text), label }));
    })
  );
  const weights = new Map<string, number>();
  let bias = 0;
  function score(terms: Set<string>) {
    let sum = bias;
    for (const term of terms) sum += weights.get(term) ?? 0;
    return sum;
  }

  // Small deterministic batch fit, once per module load. No training on user data.
  for (let epoch = 0; epoch < 100; epoch++) {
    const gradient = new Map<string, number>();
    let offset = 0;
    for (const { terms, label } of examples) {
      const error = label - 1 / (1 + Math.exp(-score(terms)));
      offset += error;
      for (const term of terms) gradient.set(term, (gradient.get(term) ?? 0) + error);
    }
    bias += offset / examples.length;
    for (const [term, delta] of gradient) {
      const weight = weights.get(term) ?? 0;
      weights.set(term, weight + 0.08 * (delta - 0.1 * weight));
    }
  }
  return score;
}

const score = train();

/** An advisory signal for moderators, never an instruction to hide content. */
export function needsToxicityReview(content: string): boolean {
  const text = content.normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu, '');
  // Require a positive margin to avoid flagging borderline slang.
  return text.split(/[.!?\n]+/).some(sentence => score(features(sentence)) > 0.5);
}
