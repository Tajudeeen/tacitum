export function nextAction(phase, now, end, timeout) {
  if (phase === 3)
    return [
      "CLOSED",
      null,
      "Participants can now check their private credits and withdraw. The assigned recipient can collect the lot. Verify balances after each claim.",
    ];
  if (phase !== 1 && phase !== 2) throw Error("Unexpected auction phase");
  if (now >= timeout)
    return [
      "REFUND AVAILABLE",
      null,
      "Anyone can select Refund after timeout in the auction desk. After confirmation the seller can collect the lot and each buyer can withdraw their credit.",
    ];
  if (phase === 2)
    return [
      "PROOF PENDING · TIME LEFT",
      timeout,
      "Select Verify proof and settle before the refund deadline. If the proof is still being prepared, refresh and retry. Anyone can relay the result.",
    ];
  if (now >= end)
    return [
      "READY TO COMPUTE · TIME LEFT",
      timeout,
      "Open the auction and click Refresh, then Compute outcome. Once confirmed, select Verify proof and settle before the refund deadline.",
    ];
  return [
    "ALL SLOTS FILLED · CLOSES IN",
    end,
    "No more bids can be submitted. After bidding closes, any wallet can select Compute outcome. Settlement then requires a verified proof.",
  ];
}
