# Local test boundary

Both fixture tokens and the auction require chain 31337. Use disposable local accounts. Never send funds or keys. Only the supplied standard lot and mock confidential cash are in scope. Matching decimals alone cannot establish token safety. A deployment must restrict assets to independently verified implementations.

The seller chooses the roster, assets and terms before opening. Wallet uniqueness does not prevent one person controlling several bidders. An invited wallet can waste its own slot. There is no protection against collusion or transaction ordering.

In the intended protocol, wallets retain signing keys. Settlement trusts the configured FHE execution, access controls, token accounting and decryption verifier. No application server selects the winner. The local mock does not establish these properties on BSC.

Addresses, order, timing, asset pair, lot, outcome and claims are observable. Once finalization requests public decryption, the winner index may become known even if settlement later times out. Someone must relay the proof before expiry. The seller learns the price and can sometimes infer a losing bid. Funding and redemption can leak amounts. No anonymity guarantee.

## Release blockers

- Verify chain 97 asset contracts, actual credit, permissions, input binding, proof verification and transaction limits independently. Repeat with real wallets and an unrelated observer.
- Test stalled or partial outgoing transfers, zero-value retries, confirmation delays and wallet recovery on the intended network. An event alone does not prove cash moved.
- Recheck dependencies before live use. Installation flagged the local mock utilities and relayer SDK as deprecated. The pinned Hardhat plugin uses those versions.
- Stop release if the seller can change the result, an unfunded bid can win, or recovery cannot reconcile all balances.
