# Tacitum walkthrough

A three-minute recording plan. Use the public pilot receipts for completed actions and label the refund test as a local simulation. Do not expose permits, wallet settings, hidden bid inputs or private balances on screen.

| Time | Show | Narration |
| --- | --- | --- |
| 0:00–0:15 | [Round 04](https://tacitum.onrender.com/watch.html?round=4) and the original token link | A treasury wants to sell four of its ten tokens. How can it compare offers without showing each buyer what the others offered? |
| 0:15–0:35 | [Auction desk](https://tacitum.onrender.com/) and the existing lot selector | Tacitum lets a seller choose the lot, set a private reserve and accept up to three encrypted offers. The lot, wallet addresses and timing are public. |
| 0:35–1:15 | [Round 03 receipts](https://tacitum.onrender.com/watch.html), from deployment to three submissions, outcome computation and proof verification | In this BSC testnet sale three wallets submitted bids. The rule requires at least two funded offers. If the highest meets the reserve, the winner pays the higher of the reserve and second bid. The contract checks a proof before assigning the lot. |
| 1:15–1:40 | The collection receipt, followed by Round 04 approval and escrow receipts | The second bidder collected all ten tokens. Follow that wallet into the next auction. It became the seller, deposited four of those same tokens and kept six. |
| 1:40–2:10 | Run the focused local tests below, highlighting the stalled and partial withdrawal case | Here the reserve exceeds every offer. The seller gets the lot back. A simulated wrapper pays nothing, then only part of a refund. The unpaid credit survives both attempts and the final retry restores the buyer’s balance. |
| 2:10–2:35 | [OpenFour checker](https://tacitum.onrender.com/openfour.html), select **Try a recorded launch** | We read the registry, compare a real launch receipt with the current Core record, and show the vault phase. This mainnet asset stays outside testnet escrow. A matching record alone cannot prove transfer safety. |
| 2:35–3:00 | [Markets](https://tacitum.onrender.com/markets.html) and [source](https://github.com/Tajudeeen/tacitum) | Anyone can inspect custody without connecting a wallet. Cash claims are public, but the amounts require private checks. The seller can infer a bid from the clearing price. Try the testnet desk or reproduce the receipts from source. |

From the repository root after installing dependencies, run the focused tests in a separate terminal.

```sh
cd packages/contracts
../../node_modules/.bin/hardhat test --grep 'failed resale|protects buyer credit'
```

For an offline recording, capture the real launch result in advance and keep its checked block visible. If live reads fail, use the dated receipt data and describe it as historical.
