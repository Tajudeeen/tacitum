import assert from "node:assert/strict";
import { Interface, getAddress, keccak256, ZeroAddress } from "ethers";
import artifact from "../packages/contracts/artifacts/src/Tacitum.sol/Tacitum.json" with {type:"json"};
import cfg from "../deployments/97.json" with {type:"json"};
const abi = new Interface([...artifact.abi,
  "event Transfer(address indexed from,address indexed to,uint256 amount)",
  "event Approval(address indexed from,address indexed to,uint256 amount)",
]);
const tx = "0x08557f463822972681b106bfc037def9172a8f65237bf30e5782e36efb3ecc30";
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
const [chain,creation,receipt] = await Promise.all([
  rpc("eth_chainId"),rpc("eth_getTransactionByHash",tx),rpc("eth_getTransactionReceipt",tx)
]);
assert.equal(Number(chain),97);
assert.equal(receipt.status,"0x1");
assert.equal(creation.to,null);
assert.equal(creation.hash,tx);
assert.equal(receipt.transactionHash,tx);
assert.equal(keccak256(creation.input.slice(0,-512)),"0x5740546e09a51ed6fc183042a6c94d9fa0a7ebc29df6dabde5bf685fbf527571");
const auction = getAddress(receipt.contractAddress);
const read = async (name,...args) => abi.decodeFunctionResult(name,
  await rpc("eth_call",{to:auction,data:abi.encodeFunctionData(name,args)},"latest"))[0];
const [seller,lot,size,end,timeout,cash,open,runtime] = await Promise.all([
  ...["seller","lot","size","end","timeout","cash","publicBidding"].map(k=>read(k)),
  rpc("eth_getCode",auction,"latest")
]);
assert.equal(seller,getAddress(creation.from));
assert.equal(cash,cfg.wrapper);
assert(open);
assert.equal(size,10000000n);
const snapshotBlock=151948222;
const logs=await rpc("eth_getLogs",{address:[auction,lot],fromBlock:receipt.blockNumber,toBlock:"0x"+snapshotBlock.toString(16)});
const events=[];
function record(address,name,args,label,actor) {
  const log=logs.find(l=>getAddress(l.address)===address && l.topics[0]===abi.getEvent(name).topicHash &&
    abi.parseLog(l).args.every((v,j)=>v===args[j]));
  assert(log,label);
  events.push({label,tx:log.transactionHash,block:Number(log.blockNumber),actor});
}
record(lot,"Transfer",[ZeroAddress,seller,size],"Deployed and minted 10 tLOT",seller);
assert.equal(events[0].tx,tx);
record(lot,"Approval",[seller,auction,size],"10 tLOT approved",seller);
record(lot,"Transfer",[seller,auction,size],"10 tLOT escrowed",seller);
const buyers=await Promise.all([0,1,2].map(index=>read("buyers",index)));
assert.equal(new Set([...buyers,seller]).size,4);
buyers.forEach((buyer,j)=>record(auction,"Bid",[buyer],"Bid "+(j+1)+" submitted",buyer));
assert.equal(events.at(-1).block,snapshotBlock);
console.log(JSON.stringify({chainId:97,round:6,access:"Open",tx,auction,seller,lot,units:Number(size),
  runtimeCodeHash:keccak256(runtime),end:Number(end),timeout:Number(timeout),snapshotBlock,events},null,2));
