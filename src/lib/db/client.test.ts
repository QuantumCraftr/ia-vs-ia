import { describe, it, expect } from 'vitest';
import { createDb } from './client';

describe('createDb', () => {
  it('creates all three tables', () => {
    const db = createDb(':memory:');
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((r: any) => r.name);
    expect(tables).toEqual(expect.arrayContaining(['conversations', 'participants', 'messages']));
  });
});
