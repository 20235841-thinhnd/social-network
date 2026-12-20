import assert from 'node:assert/strict';
import { test } from 'node:test';
import { needsToxicityReview } from '../src/services/toxicity/classifier';

test('flags insults and threats, including unaccented, decomposed and multi-sentence text', () => {
  for (const text of [
    'Mày đúng là đồ ngu!',
    'TAO SE GIET MAY!!!',
    'Tao sẽ đánh chết mày nếu còn nói nữa'.normalize('NFD'),
    'Chào mọi người. Mày là một thứ rác rưởi.',
    'Cút khỏi đây ngay!',
    'Mày là đồ ng\u200bu',
  ]) {
    assert.equal(needsToxicityReview(text), true, text);
  }
});

test('allows ordinary disagreement, colloquial speech, sports and empty captions', () => {
  for (const text of [
    '', '🎉', 'Hôm nay trời đẹp quá!', 'Tớ không đồng ý với bạn.',
    'Mày đang làm gì vậy?', 'Hẹn mai đi đánh cầu lông với mày.',
    'Đồ chơi cho chó', 'Đừng gọi ai là đồ ngu nữa.', 'Mình đi ngủ đây.',
  ]) {
    assert.equal(needsToxicityReview(text), false, text);
  }
});
