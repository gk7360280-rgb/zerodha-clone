// Round to paise to avoid floating-point drift in balances
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
module.exports = { round2 };
