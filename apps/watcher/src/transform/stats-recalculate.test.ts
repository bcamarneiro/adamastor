import { describe, expect, it, mock } from 'bun:test';

let rpcResult: { error: { message: string } | null } = { error: null };
mock.module('../supabase.js', () => ({
  supabase: { rpc: async () => rpcResult },
}));

const { recalculateAllStats } = await import('./stats.js');

describe('recalculateAllStats', () => {
  it('throws when the database function fails', async () => {
    rpcResult = { error: { message: 'invalid reference to FROM-clause entry for table "ds"' } };
    await expect(recalculateAllStats()).rejects.toThrow('recalculate_all_stats failed');
  });

  it('resolves when the database function succeeds', async () => {
    rpcResult = { error: null };
    await expect(recalculateAllStats()).resolves.toBeUndefined();
  });
});
