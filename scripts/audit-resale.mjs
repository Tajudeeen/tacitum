// Reproduce the Round 04 opening from public receipts and historical balances.
import assert from "node:assert/strict";
import { Interface, getAddress, keccak256 } from "ethers";
import previous from "../evidence/round-3.json" with { type: "json" };
import claims from "../evidence/round-3-claims.json" with { type: "json" };
import cfg from "../deployments/97.json" with { type: "json" };
const hashes = [
  "0x540249bb7a06d445de8c3d4b5e6149610062ba224e89650dbecf7e531a368912",
  "0x488d4b8190a71f3f0647a4ac67addfdd920383e9a4e97356f99b967032aaa74c",
  "0x1a7b929c40766408817ddbcc92cda49307e498154b13e6adbef26b1f75f38866",
];
const abi = new Interface([
  "event Approval(address indexed owner,address indexed spender,uint256 amount)",
  "event Transfer(address indexed from,address indexed to,uint256 amount)",
  "function balanceOf(address) view returns(uint256)",
  "function allowance(address,address) view returns(uint256)",
  ...Object.entries({seller:"address",lot:"address",cash:"address",size:"uint256",
    end:"uint256",timeout:"uint256",phase:"uint8",publicBidding:"bool"})
    .map(([key,type]) => "function " + key + "() view returns(" + type + ")"),
]);
let id = 0;
async function rpc(method,...params) {
  const res = await fetch(process.env.BSC_RPC || "https://bsc-testnet-rpc.publicnode.com", {
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({id:++id,jsonrpc:"2.0",method,params}),
    signal:AbortSignal.timeout(20000),
  });
  const {result,error} = await res.json();
  assert(result, error?.message || method);
  return result;
}
const seller = claims.winner, lot = previous.lot;
assert.equal(Number(await rpc("eth_chainId")),97);
const [deploy,approve,open,delivery] = await Promise.all(
  [...hashes, claims.events.at(-1).tx].map(h=>rpc("eth_getTransactionReceipt",h)));
const auction = getAddress(deploy.contractAddress);
const runtimeCodeHash = keccak256(await rpc("eth_getCode",auction,"latest"));
assert.equal(runtimeCodeHash,"0x4a349fcd41621549f75c782eb45fcc3234a478101286d236c3a89ea7950660dd");
const tx = await rpc("eth_getTransactionByHash",hashes[0]);
const creationCodeHash = keccak256(tx.input.slice(0,-512));
assert.equal(creationCodeHash,"0x5740546e09a51ed6fc183042a6c94d9fa0a7ebc29df6dabde5bf685fbf527571");
function verifyEvent(receipt,name,args) {
  assert.equal(receipt.status,"0x1");
  const log = receipt.logs.find(l=>getAddress(l.address)===lot &&
    l.topics[0]===abi.getEvent(name).topicHash);
  assert(log);
  assert.deepEqual([...abi.parseLog(log).args],args);
}
verifyEvent(delivery,"Transfer",[previous.auction,seller,10000000n]);
verifyEvent(approve,"Approval",[seller,auction,4000000n]);
verifyEvent(open,"Transfer",[seller,auction,4000000n]);
const events = [deploy,approve,open].map((r,index)=>{
  assert.equal(r.status,"0x1");
  assert.equal(getAddress(r.from),seller);
  assert.equal(r.transactionHash,hashes[index]);
  return {label:["Resale deployed","4 tLOT approved","4 tLOT escrowed"][index],
    tx:r.transactionHash,block:Number(r.blockNumber),actor:seller};
});
async function read(name,args=[],to=auction,block=open.blockNumber) {
  const data = abi.encodeFunctionData(name,args);
  return abi.decodeFunctionResult(name,await rpc("eth_call",{to,data},block))[0];
}
const terms = {seller,lot,cash:cfg.wrapper,size:4000000n,phase:1n,publicBidding:true};
await Promise.all(Object.entries(terms).map(async ([k,v])=>assert.equal(await read(k),v)));
const [end,timeout,before,retained,escrow,allowance] = await Promise.all([
  read("end"),read("timeout"),read("balanceOf",[seller],lot,approve.blockNumber),
  read("balanceOf",[seller],lot),read("balanceOf",[auction],lot),
  read("allowance",[seller,auction],lot),
]);
assert.deepEqual([before,retained,escrow,allowance],[10000000n,6000000n,4000000n,0n]);
console.log(JSON.stringify({chainId:97,round:4,access:"Open",auction,lot,seller,creationCodeHash,runtimeCodeHash,
  end:Number(end),timeout:Number(timeout),snapshotBlock:Number(open.blockNumber),
  escrowUnits:Number(escrow),retainedUnits:Number(retained),events},null,2));
