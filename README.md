# Tacitum

A treasury escrows one public token lot. Accept up to three sealed offers through a public link or restrict participation to three addresses. The seller cannot choose which funded bid wins.

**BSC testnet pilot.** [Wallet walkthrough](USAGE.md) · [Read-only probe](evidence/bsc-probe.txt) · [Network settings](deployments/97.json). The new open mode is a testnet pilot. The local suite uses simulated FHE. The desk uses an injected wallet and Zama SDK for chain 97.

## Check an OpenFour launch

[Read-only launch checker](https://tacitum.onrender.com/openfour.html) · [Recorded example](evidence/openfour-launch.json) · [Three-minute walkthrough](DEMO.md)

Select **Try a recorded launch** or enter a BSC mainnet launch transaction. The checker reads the current Core from the OpenFour registry, requires one matching TokenCreated event and compares its creator, token, vault, preset, token module, quote asset and creation block with the Core record. It checks the token’s vault, curve, trade, migration, token module and custom data addresses against Core at the same block. It displays the module descriptor, pause state, vault phase and decimals. No wallet is required. All mainnet tokens are blocked from testnet auctions.

Run `node scripts/check-openfour.mjs` or pass a launch hash as the first argument. Set `BSC_MAINNET_RPC` to change the CLI endpoint. Later checks can show a different phase or pause state. The example is for provenance only. It is not an endorsement. After building, run `node scripts/launch-test.mjs` with Playwright Chromium for the read-only browser smoke test.

## Reuse an existing lot

[Prepare a 4 tLOT resale](https://tacitum.onrender.com/?resale=3#setup) with the original Round 03 token or choose **Use existing tLOT** on the [seller desk](https://tacitum.onrender.com/). The auction accepts partial quantities from contracts matching the reviewed PilotLot runtime. It checks the seller balance at deployment and verifies actual escrow and delivery. The default still issues a new 10 tLOT supply. [Test a partial sale and a failed reserve](USAGE.md). The Round 04 seller recovered the lot. A successful existing-token sale has local coverage only. OpenFour assets cannot enter escrow.

## Live test evidence

[Round 06 monitor](https://tacitum.onrender.com/watch.html?round=6) · [Recorded transactions](evidence/round-6.json)

Round 06 issued a new 10 tLOT supply. Run `node scripts/audit-six.mjs` after building to reproduce the 11 recorded transactions through block 151950599. The verified outcome was no sale. The seller recovered all 10 tLOT and all three buyer cash claim calls succeeded. The receipts cannot establish private payment amounts, remaining credits or whether the reserve alone caused the outcome. The seller recovered the Round 04 lot in [this transaction](https://testnet.bscscan.com/tx/0x57db380856dcfb9af9f4eb64f7f5560df7df982c581d5bc33d4baacb0f70af92). The Round 05 draft did not enter escrow.

[Markets](https://tacitum.onrender.com/markets.html) · [Portfolio](https://tacitum.onrender.com/markets.html?view=portfolio)

[Watch Round 04](https://tacitum.onrender.com/watch.html?round=4) · [Resale receipts](evidence/round-4.json)

The Round 03 recipient collected 10 tLOT. At block 151891189, the same wallet held 6 tLOT and the Round 04 auction held 4 of that same token. The remaining allowance was zero. Run `node scripts/audit-resale.mjs` with an archival BSC testnet RPC to check the original delivery, constructor, approval, transfer and historical balances. The snapshot covers opening only. A live submission count cannot prove a positive deposit.

The directory covers three original rounds in deployments/97.json and the recorded sales in evidence/round-4.json and evidence/round-6.json. It does not discover new contracts automatically. Rounds 01 and 02 link to historical lot returns. Round 03 links to completed claims. Round 06 reads current status and public bidder addresses at one block from BSC testnet. Portfolio matches sellers and accepted submissions locally by public address. It never requests signatures or publishes the search address. For private receipts, open the matching auction with the wallet that participated.

[Watch Round 03 without a wallet](https://tacitum.onrender.com/watch.html) · [Recorded receipts](evidence/round-3.json) · [Auction desk](https://tacitum.onrender.com/?tx=0x4f304d3ebf073d54682b03d82700c2c432a9282216ee88dcf8e30b7abaddbdd9)

On 1 January 2027 the open auction held 10 tLOT and three encrypted deposit records from distinct addresses at BSC testnet block 151879216. Those records do not prove positive funding, distinct people, a winner or withdrawals. The monitor reads the latest phase and lot balance separately. Its live reads use PublicNode and dRPC, which can see request metadata. The recorded timeline remains available when a current read fails.

After building, run `node scripts/audit-round.mjs` to independently reproduce the JSON. This requires a chain 97 RPC with historical state at the third bid. Set BSC_RPC to an archival endpoint if the node has pruned that block. To run the monitor checks, use `node scripts/watch-test.mjs` with Playwright Chromium installed or CHROMIUM_PATH set. The checks use live public reads through a Node relay and simulate a network failure.

## Reproduce

Use Node 24 and pnpm 11.25.0 from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm check
```

The check compiles Solidity 0.8.30 and runs the [auction tests](packages/contracts/test/auction.js). The local check also builds the browser desk. No RPC URL, wallet key or faucet is needed. Run pnpm dev for local development, pnpm browser for Chromium checks after building and pnpm probe for the optional online read-only test. The local compiler and Hardhat harness let us reuse Matchlock's mock setup while testing encrypted operations. Foundry coverage is pending.

## Follow the money

All numbers below are raw fixture units. The lot is 10 units. The private reserve is 150.

| Wallet | Cash deposited | Cash withdrawn | Lot withdrawn |
| --- | ---: | ---: | ---: |
| First bidder | 100 | 100 | 0 |
| Second bidder | 300 | 100 | 10 |
| Third bidder | 200 | 200 | 0 |
| Seller | 0 | 200 | 0 |

The second bidder wins and pays 200. All 600 deposited units are accounted for. Raising the reserve to 350 returns the lot to the seller and every deposit to its owner.

## Contract lifecycle

1. Deploy [one contract](packages/contracts/src/Tacitum.sol) per sale with a fixed lot, deadline and either open access or three invited addresses. The seller approves the lot and calls createRFQ with an encrypted reserve. The contract checks the incoming lot balance.
2. Each eligible buyer authorizes the contract as a temporary cash operator and calls submitBid once. Only actual ERC-7984 credit counts. A zero transfer uses the wallet's slot but cannot qualify.
3. After close, anyone can call finalizeRFQ. Two positive deposits are required. The earliest highest offer wins if it meets reserve. The price is the higher of reserve and second place, including ties.
4. Anyone can relay the outcome with resolve. The contract checks a signed decryption covering its own address and the computed result. Zero means no sale. The contract assigns the lot and cash credits together.
5. Call claimLot and claimCash separately. Cash credit falls by the amount actually moved. Check balances after each attempt. The seller can cancel before any submission. Anyone can expire an unresolved auction one hour after the bidding deadline.

See [assumptions and release gates](SECURITY.md), [product evidence](ANALYSIS.md) and [attribution](ATTRIBUTION.md).

[Local test log](evidence/local-test.txt) · 23 passing on 31 December 2026.

### Settlement and withdrawals

[Round 03 settlement receipts](evidence/round-3-claims.json) record the outcome computation, successful proof verification, assignment to the second bidder and four successful cash claim calls. The tester reported that the withdrawals worked. The public events cannot establish the amounts received or the remaining private credits. Lot collection is a separate transaction. After building, run `node scripts/audit-claims.mjs` to reproduce the settlement checks. The final receipt verifies the transfer of 10 tLOT to Buyer 2.

## License

[MIT](LICENSE) covers original Tacitum code. See [attribution](ATTRIBUTION.md) for prior work. Dependencies and third-party assets retain their own terms.
