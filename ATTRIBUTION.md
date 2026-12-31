# Development references

[PugarHuda / Diam](https://github.com/PugarHuda/diam/blob/a1b7bc3478b5f73231b1799d93f95f049af22ded/packages/contracts/src/PrivateOTC.sol) inspired the private RFQ and second-price workflow. Its maker supplies a winner index. Tacitum verifies an outcome proof instead. No Diam code or visual assets were copied.

[Tajudeeen / Matchlock](https://github.com/Tajudeeen/matchlock/tree/b69057c271aa7ae740c435f73882ed6663835843/chain) supplied the Hardhat compiler setup, adapted with a custom source path. The local cash fixture adapts LocalAsset.sol with new metadata. The transfer accounting and test helpers follow MatchVault and its local tests. The lot, auction state machine, ranking, proof binding and auction scenarios are new. No deployment or evidence is inherited.

The BSC pilot adapts Matchlock's chain configuration, mock wrapping probe, SDK setup, WASM packaging and synthetic input test. The wallet desk and deployment validation are specific to Tacitum. The SDK preset and [Zama testnet token list](https://github.com/zama-ai/protocol-registry/blob/main/tokenlist/bsc_testnet.tokenlist.json) were checked on 31 December 2026. Only cUSDCMock was listed, so the lot is public.
