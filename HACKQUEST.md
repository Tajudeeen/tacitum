# Track decision · 31 December 2026

Target Four.meme — Private Moves, Public Memes. Matchlock already targets Zama. The organiser reply supplied by the builder permits distinct tracks and disallows two projects on one track. No Tacitum entry has been submitted.

[HackQuest partner brief](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) · [Builder guide](https://app.notion.com/p/OpenFour-Builder-Guide-41c82432581b808f939ec82bfda3b890) · [Partner form](https://forms.gle/PHLkDp7UPaMd7tog8)

## OpenFour launch checks and proposed escrow support

A project treasury that already holds a transferable token after a launch can invite competing buyers for a fixed block. Bids stay sealed while the allocation follows a published rule. The creator still controls invitations. This does not make an initial distribution fair or prevent wash trades.

The pilot can create 10 tLOT or reuse an existing reviewed PilotLot balance. A partial sale and failed reserve have been simulated locally. Round 04 reused 4 of the original 10 tLOT on testnet. See [opening evidence](evidence/round-4.json). Resale settlement still needs live verification. It cannot sell an existing Four.meme token. The [launch checker](https://tacitum.onrender.com/openfour.html) reads the current BSC mainnet registry, Core and vault using the [integration guide](https://github.com/four-meme-community/openfour-docs/blob/main/docs/integration-guide.md). [One historical example](evidence/openfour-launch.json) matched a launch receipt and returned 18 decimals. A future testnet adapter needs a reviewed token implementation, explicit decimal handling, and successful deposit, delivery and refund tests. Refuse unsupported tokens, including fee-on-transfer, rebasing and restricted-transfer assets. Require explicit asset review. Never infer compatibility from symbol or decimals.

Prove both a funded sale and a failed reserve with test assets. Publish custody deltas, denied reads and recovery. Identify public fields, timing leaks, the price inference and controller collusion. See SECURITY.md and ATTRIBUTION.md. OpenFour support is read-only. The pilot has no Nym routing.

## Submission gaps

Confirm the partner deadline and form, source licensing, eligibility of a read-only integration, and the final rules. Prepare a reproducible 2–3 minute demo. The Nym alternative would need measured network routing, clearnet exceptions, IP comparisons, bypass checks and timings for three real flows. Wallet-controlled RPC traffic is outside the current page's control.
