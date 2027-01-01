import {
  inspectLaunch,
  publicReader,
  example,
} from "../packages/web/openfour.mjs";
const rpc = publicReader(
  process.env.BSC_MAINNET_RPC || "https://bsc-rpc.publicnode.com",
);
console.log(
  JSON.stringify(await inspectLaunch(process.argv[2] || example, rpc), null, 2),
);
