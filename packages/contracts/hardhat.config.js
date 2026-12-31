require("@nomicfoundation/hardhat-ethers");
require("@fhevm/hardhat-plugin");
const { subtask } = require("hardhat/config");
subtask("compile:solidity:solc:get-build").setAction(async () => ({
  compilerPath: require.resolve("solc/soljson.js"),
  isSolcJs: true,
  version: require("solc").version().split("+")[0],
  longVersion: require("solc").version(),
}));
module.exports = {
  paths: { sources: "./src" },
  solidity: {
    version: require("solc").version().split("+")[0],
    settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun" },
  },
  mocha: { timeout: 90000 },
};
