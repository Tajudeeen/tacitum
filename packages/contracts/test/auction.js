const assert = require("node:assert/strict");
const { ethers, fhevm, network } = require("hardhat");
const { FhevmType } = require("@fhevm/hardhat-plugin");
const send = async tx => (await tx).wait();
const at = async time => network.provider.send("evm_setNextBlockTimestamp", [time]);
const read = async (contract, handle, user) =>
  fhevm.userDecryptEuint(FhevmType.euint64, await handle, contract.target, user);

describe("Single-lot RFQ / local FHE simulation", function () {
  let s, a, b, c, x, buyers, lot, cash, q, end;
  async function input(user, amount) {
    const data = await fhevm.createEncryptedInput(q.target, user.address).add64(amount).encrypt();
    return [data.handles[0], data.inputProof];
  }
  async function open(reserve = 150, unrestricted = false, units = 10) {
    end = (await ethers.provider.getBlock("latest")).timestamp + 100;
    q = await ethers.deployContract("Tacitum", [lot.target, cash.target, units, end, unrestricted, buyers.map(u=>unrestricted?ethers.ZeroAddress:u.address)]);
    await send(lot.approve(q.target, units));
    await send(q.createRFQ(...await input(s, reserve)));
    for (const u of buyers) await send(cash.connect(u).setOperator(q.target, end));
  }
  const bid = async (u,n) => send(q.connect(u).submitBid(...await input(u,n)));
  async function freeze(amounts) {
    for (const [i,n] of amounts.entries()) await bid(buyers[i],n);
    await at(end);
    await send(q.connect(x).finalizeRFQ());
    if (amounts.length < 2) return;
    const handles = [await q.outcome(),await q.domain()];
    return (await fhevm.publicDecrypt(handles)).decryptionProof;
  }
  beforeEach(async () => {
    [s,a,b,c,x] = await ethers.getSigners();
    buyers = [a,b,c];
    lot = await ethers.deployContract("TestLot");
    cash = await ethers.deployContract("TestCash");
    for (const u of buyers) await send(cash.mint(u.address,1000));
  });
  // Both fixtures use OpenZeppelin ERC20 storage. Keep the existing balance
  // while installing the actual chain-97 runtime without its chain-only constructor.
  for (const reserve of [150,350]) {
    it("delivers exactly a partial existing lot at reserve " + reserve, async () => {
      const review = await ethers.deployContract("LotReviewFixture");
      await assert.rejects(review.check(lot.target,375), /unsupported lot/);
      const pilot = require("../artifacts/src/Pilot.sol/PilotLot.json");
      await network.provider.send("hardhat_setCode", [lot.target, pilot.deployedBytecode]);
      await review.check(lot.target,375);
      await assert.rejects(review.check(lot.target,1001), /insufficient lot/);
      await open(reserve,true,375);
      assert.equal(await lot.balanceOf(s.address),625n);
      assert.equal(await lot.balanceOf(q.target),375n);
      assert.equal(await lot.allowance(s.address,q.target),0n);
      const proof = await freeze([100,300,200]);
      const sold = reserve <= 300;
      await send(q.resolve(sold ? 2 : 0,proof));
      await send(q.connect(sold ? b : s).claimLot());
      assert.equal(await lot.balanceOf(q.target),0n);
      assert.equal(await lot.balanceOf(s.address),sold ? 625n : 1000n);
      assert.equal(await lot.balanceOf(b.address),sold ? 375n : 0n);
      assert.equal(await lot.totalSupply(),1000n);
    });
  }
  it("failed resale returns the lot and preserves unpaid credit through stalled and partial withdrawals", async () => {
    await open(400,true,400);
    const proof = await freeze([100,300,200]);
    await send(q.connect(x).resolve(0,proof));
    await assert.rejects(q.claimCash(),/no credit/);
    await assert.rejects(q.connect(b).claimLot(),/not owner/);
    await send(q.claimLot());
    assert.equal(await lot.balanceOf(s.address),1000n);
    assert.equal(await lot.balanceOf(q.target),0n);
    const credit = () => read(q,q.credit(b.address),b);
    const balance = u => read(cash,cash.confidentialBalanceOf(u.address),u);
    for (const [cap,remaining] of [[0,300],[125,175],[300,0],[300,0]]) {
      await send(cash.setCap(q.target,cap));
      await send(q.connect(b).claimCash());
      assert.equal(await credit(),BigInt(remaining));
      assert.equal(await balance(b),1000n-BigInt(remaining));
    }
    for (const u of [a,c]) {
      await send(q.connect(u).claimCash());
      assert.equal(await balance(u),1000n);
      assert.equal(await read(q,q.credit(u.address),u),0n);
    }
  });
  it("rejects bids at the exact closing block and protects buyer credit after settlement", async () => {
    await open(400,true,400);
    await bid(a,100);
    await bid(b,300);
    await at(end);
    await assert.rejects(bid(c,200),/closed/);
    await send(q.finalizeRFQ());
    const proof = (await fhevm.publicDecrypt([await q.outcome(),await q.domain()])).decryptionProof;
    await send(q.resolve(0,proof));
    const handle = await q.credit(b.address);
    assert.equal(await read(q,handle,b),300n);
    for (const u of [s,a,c,x]) await assert.rejects(read(q,handle,u));
    await assert.rejects(fhevm.publicDecrypt([handle]));
  });
  const cases = [
    [100,300,200],[100,200,300],[300,100,200],[300,200,100],[200,100,300],[200,300,100],
    [300,300,100],[300,200,100,250],[100,300,200,350],[0,300,0],[1001,150,110],[1001,300,0],
    [150,100],[300],[]
  ];
  for (const row of cases) {
    const amounts = row.slice(0,3), reserve = row[3] ?? 150;
    it('withdrawals for ['+amounts+'] reserve '+reserve, async () => {
      await open(reserve);
      const proof = await freeze(amounts);
      const funded = amounts.map(n=>n>1000?0:n);
      const sorted = funded.filter(Boolean).sort((a,b)=>b-a);
      const sold = sorted.length>=2 && sorted[0]>=reserve;
      const index = sold ? funded.indexOf(sorted[0])+1 : 0;
      const cost = sold ? Math.max(reserve,sorted[1]) : 0;
      if (proof) await send(q.connect(x).resolve(index,proof));
      const owner = [s,...buyers][index];
      assert.equal(await q.lotOwner(),owner.address);
      await assert.rejects(q.connect(x).claimLot(),/not owner/);
      await send(q.connect(owner).claimLot());
      await assert.rejects(q.connect(owner).claimLot(),/not owner/);
      assert.equal(await lot.balanceOf(owner.address),sold?10n:1000n);
      for (const [i,u] of buyers.slice(0,amounts.length).entries()) {
        const charge = index===i+1 ? cost : 0;
        assert.equal(await read(q,q.credit(u.address),u),BigInt(funded[i]-charge));
        await send(q.connect(u).claimCash());
        await send(q.connect(u).claimCash());
        assert.equal(await read(cash,cash.confidentialBalanceOf(u.address),u),BigInt(1000-charge));
      }
      if (sold) {
        await send(q.claimCash());
        await send(q.claimCash());
        assert.equal(await read(cash,cash.confidentialBalanceOf(s.address),s),BigInt(cost));
      }
    });
  }
  it("denies seller, rival and observer access to buyer deposit",async()=>{
    await open();
    await bid(a,100);
    const handle = await q.deposit(a.address);
    assert.equal(await read(q,handle,a),100n);
    for (const u of [s,b,x]) await assert.rejects(read(q,handle,u));
    await assert.rejects(fhevm.publicDecrypt([handle]));
    await assert.rejects(bid(a,200),/ineligible/);
    await assert.rejects(bid(s,200),/ineligible/);
    await assert.rejects(q.cancel(),/cannot cancel/);
  });
  it("rejects altered result, foreign proof, repeated finalization and replay",async()=>{
    await open();
    const proof = await freeze([100,300,200]);
    await assert.rejects(q.resolve(1,proof));
    await assert.rejects(q.finalizeRFQ(),/window/);
    await send(q.resolve(2,proof));
    await assert.rejects(q.resolve(2,proof),/not pending/);
    await open();
    const fresh = await freeze([100,300,200]);
    await assert.rejects(q.resolve(2,proof));
    await send(q.resolve(2,fresh));
  });
  it("refunds after timeout and discards late proof",async()=>{
    await open();
    const proof = await freeze([100,300,200]);
    await assert.rejects(q.expire(),/not expired/);
    await at(end+3600);
    await send(q.connect(x).expire());
    await assert.rejects(q.resolve(2,proof),/not pending/);
    await send(q.claimLot());
    for (const u of buyers) {
      await send(q.connect(u).claimCash());
      assert.equal(await read(cash,cash.confidentialBalanceOf(u.address),u),1000n);
    }
  });
  it("permits cancellation before bids and rejects expired operators",async()=>{
    await open();
    await send(cash.connect(a).setOperator(q.target,0));
    await assert.rejects(bid(a,100));
    await send(q.cancel());
    await send(q.claimLot());
    assert.equal(await lot.balanceOf(s.address),1000n);
  });
  it("requires a proof for this buyer and rejects late bids",async()=>{
    await open();
    const data = await input(a,100);
    await assert.rejects(q.connect(b).submitBid(...data));
    await assert.rejects(q.connect(a).submitBid(data[0],"0x"),/missing proof/);
    await send(q.connect(a).submitBid(...data));
    await at(end);
    await assert.rejects(bid(b,150),/closed/);
  });
  it("recovers without a finalizer",async()=>{
    await open();
    await bid(a,100);
    await at(end+3600);
    await send(q.connect(x).expire());
    await send(q.claimLot());
    await send(q.connect(a).claimCash());
    assert.equal(await lot.balanceOf(s.address),1000n);
    assert.equal(await read(cash,cash.confidentialBalanceOf(a.address),a),1000n);
  });

  it("opens without invites, excludes seller, blocks repeats and caps at three",async()=>{
    await open(150,true);
    assert.equal(await q.publicBidding(),true);
    await assert.rejects(bid(s,400),/ineligible/);
    await bid(a,100);
    await assert.rejects(bid(a,101),/ineligible/);
    await bid(b,300);
    await bid(c,200);
    await assert.rejects(bid(x,400),/full/);
    const proof=await freezeAfterBids();
    await send(q.connect(x).resolve(2,proof));
    await send(q.connect(b).claimLot());
    await send(q.claimCash());
    assert.equal(await lot.balanceOf(b.address),10n);
    assert.equal(await read(cash,cash.confidentialBalanceOf(s.address),s),200n);
  });
  async function freezeAfterBids(){
    await at(end);
    await send(q.connect(x).finalizeRFQ());
    return (await fhevm.publicDecrypt([await q.outcome(),await q.domain()])).decryptionProof;
  }
  it("rejects outsiders and ambiguous access settings",async()=>{
    await open();
    await assert.rejects(bid(x,200),/ineligible/);
    for (const [mode,list,reason] of [
      [true,buyers.map(u=>u.address),/unexpected roster/],
      [false,Array(3).fill(ethers.ZeroAddress),/roster/],
      [false,[a.address,b.address,b.address],/roster/]
    ]) await assert.rejects(ethers.deployContract("Tacitum",[lot.target,cash.target,10,end,mode,list]),reason);
  });
});
