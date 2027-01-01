# Tacitum · Four.meme submission draft

**Private Moves, Public Memes** · Tajudeen Isah · [@Deeen_Codes](https://x.com/Deeen_Codes) · [Application](https://tacitum.onrender.com/) · [Source](https://github.com/Tajudeeen/tacitum) · [MIT](LICENSE)

A treasury selling a block of tokens can collect offers privately, but buyers cannot verify how the seller selected a winner from direct messages. Tacitum escrows the lot, ranks up to three encrypted deposits on BSC testnet and checks an auction-specific proof before assigning the lot. The seller commits to a private reserve before bidding. A sale needs at least two positive deposits. The highest funded offer wins if it reaches the reserve. The price is the greater of the reserve and the second offer.

## Verify without a wallet

1. [Round 03](https://tacitum.onrender.com/watch.html) shows three bids, proof acceptance and delivery of 10 tLOT to Buyer 2.
2. [Round 04](https://tacitum.onrender.com/watch.html?round=4) shows that buyer escrowing four units of the original ten. [The seller recovered them](https://testnet.bscscan.com/tx/0x57db380856dcfb9af9f4eb64f7f5560df7df982c581d5bc33d4baacb0f70af92). Successful partial resale has local test coverage only.
3. [Round 06](https://tacitum.onrender.com/watch.html?round=6) shows a new lot, three bids, a verified no-sale outcome, seller recovery and three buyer withdrawal calls. The public evidence cannot establish private amounts or the reason for no sale.
4. [Check an OpenFour launch](https://tacitum.onrender.com/openfour.html) using **Try a recorded launch**. The checker cross-checks the receipt, registry, Core and token links at one BSC mainnet read height, then displays the vault phase and token module descriptor. The [example](evidence/openfour-launch.json) reports a tax module. A fee could leave the recipient short.

## Scope and next milestone

The checker is read-only. Escrow supports reviewed testnet tLOT only. The next milestone is a reviewed OpenFour test deployment with exact delivery and refund tests across supported decimals. Exclude transfer fees, rebasing and restrictions. We need guidance from the partner on a supported test deployment and whether this read-only integration qualifies.

Wallet addresses, timestamps and results are public. Payment can reveal a competing bid. Multiple wallets can occupy all three slots or manipulate the price. Neither access mode proves buyer independence. See [architecture and test commands](README.md), [wallet instructions](USAGE.md), [security review](SECURITY.md) and [prior work](ATTRIBUTION.md). The encrypted ranking, proof binding, escrow and wallet desk are specific to Tacitum.

## Publication checklist

- [ ] Confirm dates and eligibility against the [partner brief](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) and [OpenFour builder form](https://forms.gle/PHLkDp7UPaMd7tog8).
- [ ] Publish the approved walkthrough and copy its public URL.
- [ ] Publish an introduction on X and copy its URL.
- [ ] Submit the two public URLs alongside the application and repository. Keep Matchlock on its separate track.

Suggested X introduction

> How do you prove the best offer won without sharing the bids? I built Tacitum on BSC testnet. Follow one sale and one no-sale from escrow to collection, then try the read-only OpenFour launch check. https://tacitum.onrender.com/markets.html #BNBChain
