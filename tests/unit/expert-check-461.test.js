import { describe, it, expect } from 'vitest';
const ex = require('../../lib/expert.js');

describe('Batch 461: the second checker reads less, not different', () => {
  it('keeps cited sources, rules and updates whole and shortens the rest', () => {
    const long = 'x'.repeat(3000);
    const list = [{ src: 'rule', title: 'Rule', text: long }, { src: 'kb', module: 'M', title: 'Cited', text: long }, { src: 'kb', module: 'M', title: 'Other', text: long }, { src: 'update', title: 'Upd', text: long }];
    const out = ex._checkCtx(list, [2]);
    expect(out).toContain('[S1] [RULE]');
    expect(out).toContain('[S4] [UPDATE]');
    expect((out.match(/rest of this source left out/g) || []).length).toBe(1);
    expect(out).toContain('[S3]');
    expect(out.length).toBeLessThan(3 * 3000 + 1500);
  });
  it('leaves short sources alone', () => {
    const out = ex._checkCtx([{ src: 'kb', module: 'M', title: 'T', text: 'short text' }], []);
    expect(out).not.toContain('left out');
  });
});
