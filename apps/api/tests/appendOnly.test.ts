import { describe, expect, it } from 'vitest';
import { assertAppendOnly } from '../src/models/Visit';

describe('visit log is append-only', () => {
  it('allows pushing new entries and the account-closure name rewrite', () => {
    expect(() => assertAppendOnly({ $push: { history: { action: 'edited' } }, $set: { startTime: '10:00' } })).not.toThrow();
    expect(() => assertAppendOnly({ $push: { handoffs: { action: 'picked_up' } } })).not.toThrow();
    expect(() => assertAppendOnly({ $set: { 'history.$[h].byName': 'Deleted account' } })).not.toThrow();
  });

  it('refuses edits, removals, reordering and wholesale replacement', () => {
    expect(() => assertAppendOnly({ $set: { history: [] } })).toThrow(/append-only/);
    expect(() => assertAppendOnly({ $set: { 'history.0.action': 'confirmed' } })).toThrow(/append-only/);
    expect(() => assertAppendOnly({ $set: { 'handoffs.0.note': 'x' } })).toThrow(/append-only/);
    expect(() => assertAppendOnly({ $pull: { handoffs: { action: 'picked_up' } } })).toThrow(/append-only/);
    expect(() => assertAppendOnly({ $pop: { history: 1 } })).toThrow(/append-only/);
    expect(() => assertAppendOnly({ $unset: { handoffs: '' } })).toThrow(/append-only/);
    expect(() => assertAppendOnly({ history: [] })).toThrow(/append-only/);
  });
});
