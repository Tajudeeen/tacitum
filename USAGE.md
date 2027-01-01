# Test a sale on BSC testnet

Use separate test wallets on chain 97. No buyer connection or signature is needed to create an auction. Each wallet signs its own transactions and needs test BNB for gas. Never share private keys.

## Sell part of a previous lot

Connect the wallet that collected the lot. Under **Sale asset**, choose **Use existing tLOT**. Select the round or paste its token contract address. Click **Check token and balance** and compare the full address with the collection receipt. Different rounds have different contracts. A matching symbol does not establish identity.

For a partial sale, use 4 of the 10 Round 3 tokens. Leave 6 in the seller wallet. Follow the steps below, approving only 4 and checking that the winner receives 4 from the same token contract. For a separate failed-reserve test, use a reserve of 4 with funded bids of 1, 3 and 2. The seller should collect the lot back and buyers should recover their deposits. Gas requires test BNB. Do not use mainnet assets.

## Auction walkthrough

1. Connect the seller. Leave **Open bidding** selected to accept the first three submissions from distinct non-seller wallets. Anyone can discover the contract. For **Invite only**, enter three distinct public buyer addresses and check them in full. Choose a duration. Deployment starts the clock. Only the new-token option mints 10 tLOT. Save the deployment transaction hash.
2. Approve the displayed lot quantity and encrypt a reserve of 1.5 cUSDCMock. Confirm the opening transaction. Use **Copy auction link** and share it with the three buyers. Check the seller, auction address and closing time in every profile.
3. Each buyer can use existing cUSDCMock or mint, approve and wrap 10 USDCMock. Read the private balance. Wallet permits authorize reads. They are separate from transaction confirmations. If the private read fails, retry before bidding.
4. Authorize the verified auction until close, then submit 1, 3 and 2 respectively. Confirm the receipt in each profile. Read the actual deposit. A transfer of zero uses a slot. Do not retry a confirmed bid.
5. After closing, refresh. Anyone can compute the outcome and, once the relayer is ready, verify the proof and settle. The auction checks the result and contract address on-chain. If stalled, refresh and retry. At one hour after close anyone can trigger refunds instead. A late proof then fails.
6. Expect buyer two to collect the full listed quantity and the seller to withdraw 2 cUSDCMock. Expected refunds are 1, 1 and 2. Read credits before and after withdrawal and compare wallet balances. A transaction receipt alone does not verify private amounts.

A seller can cancel before any submission. Wallet rejection leaves the action available. After switching accounts or networks, reconnect and load the original deployment hash. Keep encrypted inputs, signed permits and wallet secrets out of reports.

## Evidence boundary

The public RPC probe does not broadcast transactions. It runs contract creation, token setup, encrypted computation and a separate synthetic input check via eth_call. It cannot prove live balance persistence, public outcome retrieval, final proof acceptance or withdrawals. Record those transaction hashes only after a real test. Local browser checks use a simulated provider. Run with CHROMIUM_PATH pointing at Chromium or install Playwright Chromium.

## Round 03 settlement checklist

The [read-only view](https://tacitum.onrender.com/watch.html) shows the chain phase. Switch to the auction desk to sign. The timestamps below are for 1 January 2027 in Lagos.

- Before 14:33:06 WAT, each buyer can read their own deposit. Keep amounts and read permits private. If an actual deposit was zero, that buyer cannot submit twice.
- From 14:33:06 until 15:33:06 WAT, a connected wallet can refresh and compute the outcome. After confirmation, refresh again. If the phase is awaiting proof, verify and settle. Keep both transaction hashes. No action runs automatically.
- If settlement is still pending at 15:33:06 WAT, anyone can trigger timeout refunds. The seller recovers the lot. Buyers still claim their credits individually.
- Once closed, the assigned wallet collects the lot. Each participant should record their own balance before and after claiming cash and check the remaining credit. Share only transaction hashes for public review. Claims have no one-hour deadline once the auction is closed.
