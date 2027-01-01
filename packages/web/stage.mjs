export function nextAction(phase, now, end, timeout, count = 3) {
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
  if (phase === 1 && now >= end && count < 2)
    return [
      "READY TO CLOSE · TIME LEFT",
      timeout,
      "Fewer than two submissions were received. Select Compute outcome to close the sale and release the lot back to the seller.",
    ];
  if (now >= end)
    return [
      "READY TO COMPUTE · TIME LEFT",
      timeout,
      "Open the auction and click Refresh, then Compute outcome. Once confirmed, select Verify proof and settle before the refund deadline.",
    ];
  if (count < 3)
    return [
      "BIDDING OPEN · CLOSES IN",
      end,
      (3 - count) + (count === 2 ? " slot remains." : " slots remain.") +
        " Each non-seller wallet can submit once. Check your private balance before bidding.",
    ];
  return [
    "ALL SLOTS FILLED · CLOSES IN",
    end,
    "No more bids can be submitted. After bidding closes, any wallet can select Compute outcome. Settlement then requires a verified proof.",
  ];
}
