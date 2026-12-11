export async function collectWorldTokenClaims(poolIds, firstEpoch, nextEpoch, readAmounts) {
  const pools = new Map(poolIds.map(id => [id, { total: 0n, claims: [] }]));
  const batch = [];
  async function flush() {
    const amounts = await readAmounts(batch);
    if (amounts.length !== batch.length || amounts.some(amount => typeof amount !== "bigint" || amount < 0n)) {
      throw new Error("Invalid pool token claim results.");
    }
    for (const [index, { id, epoch }] of batch.entries()) {
      const amount = amounts[index];
      if (amount === 0n) continue;
      const pool = pools.get(id);
      pool.total += amount;
      pool.claims.push({ epoch, amount });
    }
    batch.length = 0;
  }
  for (let epoch = nextEpoch - 1n; epoch >= firstEpoch; epoch--) {
    for (const id of poolIds) {
      batch.push({ id, epoch });
      if (batch.length === 90) await flush();
    }
  }
  if (batch.length) await flush();
  return pools;
}
