const { ethers, upgrades } = require("hardhat");

async function main() {
  const PROXY_ADDRESS = "YOUR_PROXY_ADDRESS_HERE"; // Replace with your proxy address

  console.log("Upgrading RunesCardV1...");

  const RunesCardV2 = await ethers.getContractFactory("RunesCardV1"); // Or V2 if you have a new version
  
  const upgraded = await upgrades.upgradeProxy(PROXY_ADDRESS, RunesCardV2);

  console.log("RunesCardV1 upgraded");
  console.log("Proxy address:", upgraded.address);
  console.log("New implementation:", await upgrades.erc1967.getImplementationAddress(upgraded.address));

  // Verify upgrade
  const version = await upgraded.version();
  console.log("New version:", version.toString());
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });