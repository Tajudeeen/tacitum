# Local test boundary

The local fixtures require 31337. Chain 97 uses either a new fixed-supply public tLOT or an existing reviewed tLOT and a pinned cUSDCMock wrapper. Only disposable test wallets should be used. No mainnet signing or asset transfers. Verify the deployment hash and the seller before signing. The page checks the exact creation bytecode and transaction receipt. A changed contract build may require opening the original version to recover an older auction. The operator permission is time-limited but has no token amount limit. The auction permits one pull per eligible buyer using a caller-bound proof. The wrapper and network infrastructure remain trusted.

Existing lots must have the exact reviewed PilotLot runtime code hash. A hash match verifies the deployed logic, not the issuer or the initial distribution. Always compare the full token address. No proxy, fee-token or arbitrary ERC-20 support is intended. No admin can widen this policy on an existing auction. A different implementation requires a new build and auction. Holdings can change after deployment. An insufficient balance at opening reverts and a draft can expire unused.

The seller chooses the bidding mode and duration at deployment. Wallet uniqueness does not prevent one person controlling several bidders. An invited wallet can waste its own slot. There is no protection against collusion or transaction ordering.

In the intended protocol, wallets retain signing keys. Settlement trusts the configured FHE execution, access controls, token accounting and decryption verifier. No application server selects the winner. The local mock does not establish these properties on BSC.

Addresses, order, timing, asset pair, lot, outcome and claims are observable. Once finalization requests public decryption, the winner index may become known even if settlement later times out. Someone must relay the proof before expiry. The seller learns the price and can sometimes infer a losing bid. Funding and redemption can leak amounts. No anonymity guarantee.

## Release blockers

- Verify chain 97 asset contracts, actual credit, permissions, input binding, proof verification and transaction limits independently. Repeat with real wallets and an unrelated observer.
- Test stalled or partial outgoing transfers, zero-value retries, confirmation delays and wallet recovery on the intended network. An event alone does not prove cash moved.
- Recheck dependencies before live use. Installation flagged the local mock utilities and relayer SDK as deprecated. The pinned Hardhat plugin uses those versions.
- Stop release if the seller can change the result, an unfunded bid can win, or recovery cannot reconcile all balances.

## Access modes

Open bidding accepts the first three distinct non-seller addresses. The URL is public and does not grant exclusive access. A zero-credit submission still consumes a slot. Multiple wallets can fill the auction or influence the price. For a controlled treasury sale, use invite-only mode and verify the three public addresses independently. A seller can still control other wallets. Neither mode authenticates human identity.

The desk checks the previous creation bytecode by its exact hash for legacy seven-word deployments. The exact Round 04, 05 and 06 deployment hashes use their recorded addresses and deployed runtime hashes, including immutables, because some wallets omit historical receipts. The desk also checks the seller, lot, size, payment wrapper, access and deadlines on chain 97. Other eight-word deployments must match the Round 03 creation hash or the current build. The contract fixes the access mode at deployment. No browser signature checklist or local buyer list is used.


## Internal review on 1 January 2027

The auction is immutable. There is no administrator pause, proxy upgrade or forced recovery. A new version requires a new auction. The desktop timer estimates elapsed time from a block read. Refresh the desk at a deadline. The chain determines eligibility and a successful receipt determines whether a transition occurred.

A local failed-reserve test checked that the seller recovered the whole lot and that three buyers restored their starting balances. One simulated payout was capped at zero, then 125 of 300 units, then allowed to complete. The remaining credit was 300, 175 and zero respectively. A fourth attempt did not increase the balance. These are raw fixture units. A separate test rejected a bid at the exact closing timestamp and denied the seller, other bidders, an observer and public decryption access to a buyer's encrypted credit. The cap exists only in the local fixture. Live partial payouts and live denial checks remain unverified.

## OpenFour boundary

The launch page uses only public BSC mainnet RPC reads. It never requests a wallet, token approval or transfer. The RPC can see the public hash and network metadata. The configured endpoint and the registry's current Core are trusted. A dishonest endpoint could falsify the display. A Core change can exclude historical launches. Failed receipts, absent or multiple matching events, missing records and inconsistent fields stop the check. A match cannot rule out taxes, restrictions, governance changes or a malicious issuer. No checker result authorizes an auction. The seller desk still validates the reviewed tLOT runtime on chain 97.

The checker compares the token's six linked addresses with the Core record and launch event at a single read height. A module descriptor is self-reported. A tax label warrants review even when the vault is trading. Its absence cannot rule out fees.

The resale shortcut selects a fixed testnet contract and four units. It accepts no asset, amount or buyer list from the URL. The desk still requires wallet review of the token, rechecks the runtime and balance before deployment, and checks the receipt's contract address against the deploying account and nonce for ordinary creation transactions. Wallet and RPC integrity remain assumptions. The shortcut never signs or starts a timer. This review is internal. Independent review, live denial of private reads and a funded partial resale through delivery remain outstanding.
