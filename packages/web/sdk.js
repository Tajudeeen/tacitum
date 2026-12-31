import { ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { web } from "@zama-fhe/sdk/web";
import { createConfig } from "@zama-fhe/sdk/ethers";
import cfg from "../../deployments/97.json";
export function makeSDK(ethereum) {
  for (const key of [
    "gatewayChainId",
    "aclContractAddress",
    "kmsContractAddress",
    "inputVerifierContractAddress",
    "relayerUrl",
  ])
    if (cfg[key] !== bscTestnet[key]) throw Error("SDK configuration changed");
  return new ZamaSDK(
    createConfig({
      ethereum,
      chains: [bscTestnet],
      relayers: { 97: web({ offloadEncrypt: false }) },
    }),
  );
}
