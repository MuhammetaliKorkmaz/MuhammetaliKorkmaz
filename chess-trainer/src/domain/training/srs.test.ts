import { newSrsState, review } from './srs';

const DAY = 86400000;
describe('aralıklı tekrar', () => {
  it('doğru cevaplarda aralık büyür', () => {
    let s = newSrsState(0);
    s = review(s, 'good', 0);
    expect(s.interval).toBe(1);
    s = review(s, 'good', s.due);
    expect(s.interval).toBe(6);
    const prev = s.interval;
    s = review(s, 'good', s.due);
    expect(s.interval).toBeGreaterThan(prev);
  });
  it('yanlışta sıfırlanır ve kısa süre sonra tekrar gelir', () => {
    let s = review(review(newSrsState(0), 'good', 0), 'good', DAY);
    s = review(s, 'again', 10 * DAY);
    expect(s.repetitions).toBe(0);
    expect(s.lapses).toBe(1);
    expect(s.due - 10 * DAY).toBeLessThan(DAY);
    expect(s.ease).toBeGreaterThanOrEqual(1.3);
  });
});
