# Test a sale on BSC testnet

For this solo pilot use four disposable accounts with test BNB in the same browser tab. Before deployment, connect the first buyer and click **Verify connected buyer**. Read the message, confirm the domain and address and sign only the wallet check. Repeat with the other two accounts using the extension picker and **Use selected address**. The three checks must be current in this tab. A page refresh preserves the list. Clear the buyer list to restart. Then reconnect the seller. After deployment, buyers may use separate profiles. Use a fifth observer for permission checks. Never paste a private key. Every write requires wallet approval. Use the wallet estimate for gas. No real assets are involved.

1. Seller connects on chain 97, reviews the three verified buyer addresses and chooses a duration. Deploy creates a new auction and 10 public tLOT for this sale alone. Save the deployment transaction hash immediately. If the page closes, paste that hash into Open an auction.
2. Approve 10 tLOT and encrypt a reserve of 1.5 cUSDCMock. Confirm the opening transaction. Share the verified page URL with the three buyers. Check the seller, auction address and closing time in every profile.
3. Each buyer can use existing cUSDCMock or mint, approve and wrap 10 USDCMock. Read the private balance. Wallet permits authorize reads. They are separate from transaction confirmations. If the private read fails, retry before bidding.
4. Authorize the verified auction until close, then submit 1, 3 and 2 respectively. Confirm the receipt in each profile. Read the actual deposit. A transfer of zero uses a slot. Do not retry a confirmed bid.
5. After closing, refresh. Anyone can compute the outcome and, once the relayer is ready, verify the proof and settle. The auction checks the result and contract address on-chain. If stalled, refresh and retry. At one hour after close anyone can trigger refunds instead. A late proof then fails.
6. Expect buyer two to collect 10 tLOT and the seller to withdraw 2 cUSDCMock. Expected refunds are 1, 1 and 2. Read credits before and after withdrawal and compare wallet balances. A transaction receipt alone does not verify private amounts.

A seller can cancel before any submission. Wallet rejection leaves the action available. After switching accounts or networks, reconnect and load the original deployment hash. Keep encrypted inputs, signed permits and wallet secrets out of reports.

## Evidence boundary

The public RPC probe does not broadcast transactions. It runs contract creation, token setup, encrypted computation and a separate synthetic input check via eth_call. It cannot prove live balance persistence, public outcome retrieval, final proof acceptance or withdrawals. Record those transaction hashes only after a real test. Local browser checks use a simulated provider. Run with CHROMIUM_PATH pointing at Chromium or install Playwright Chromium.
