# Local test boundary

The local fixtures require 31337. Chain 97 uses a new fixed-supply public tLOT per auction and a pinned cUSDCMock wrapper. Only disposable test wallets should be used. No mainnet support. Verify the deployment hash and the seller before signing. The page checks the exact creation bytecode and transaction receipt. A changed contract build may require opening the original version to recover an older auction. The operator permission is time-limited but has no token amount limit. The auction permits one pull per invited buyer using a caller-bound proof. The wrapper and network infrastructure remain trusted.

The seller chooses the roster, assets and terms before opening. Wallet uniqueness does not prevent one person controlling several bidders. An invited wallet can waste its own slot. There is no protection against collusion or transaction ordering.

In the intended protocol, wallets retain signing keys. Settlement trusts the configured FHE execution, access controls, token accounting and decryption verifier. No application server selects the winner. The local mock does not establish these properties on BSC.

Addresses, order, timing, asset pair, lot, outcome and claims are observable. Once finalization requests public decryption, the winner index may become known even if settlement later times out. Someone must relay the proof before expiry. The seller learns the price and can sometimes infer a losing bid. Funding and redemption can leak amounts. No anonymity guarantee.

## Release blockers

- Verify chain 97 asset contracts, actual credit, permissions, input binding, proof verification and transaction limits independently. Repeat with real wallets and an unrelated observer.
- Test stalled or partial outgoing transfers, zero-value retries, confirmation delays and wallet recovery on the intended network. An event alone does not prove cash moved.
- Recheck dependencies before live use. Installation flagged the local mock utilities and relayer SDK as deprecated. The pinned Hardhat plugin uses those versions.
- Stop release if the seller can change the result, an unfunded bid can win, or recovery cannot reconcile all balances.
