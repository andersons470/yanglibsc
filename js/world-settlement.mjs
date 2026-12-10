export function worldSettlementCall(mode, prizeUsers, founderDays) {
  if (mode === "legacy") return { method: "settleWorldEpochs", args: [1] };
  if (mode !== "batch" && mode !== "batch-v2") throw new Error("结算接口配置无效，已停止操作。");
  const parse = (value, max, label) => {
    const text = String(value ?? "");
    if (!/^\d+$/.test(text)) throw new Error(`${label}必须是 1-${max} 的整数。`);
    const number = Number(text);
    if (!Number.isSafeInteger(number) || number < 1 || number > max) {
      throw new Error(`${label}必须是 1-${max} 的整数。`);
    }
    return number;
  };
  return {
    method: "settleWorldEpochsWithBatch",
    args: mode === "batch-v2"
      ? [1, parse(prizeUsers, 100, "礼池记录数")]
      : [1, parse(prizeUsers, 100, "礼池记录数"), parse(founderDays, 31, "联创天数")]
  };
}
