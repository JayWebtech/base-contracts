const { ethers, upgrades } = require("hardhat");

async function main() {
  const proxyAddress = "0xa200bda26a8d027035bd6a19df9434a3c5b4edff";
  
  console.log("Getting implementation details for proxy:", proxyAddress);
  
  try {
    // Get the implementation address
    const implementationAddress = await upgrades.erc1967.getImplementationAddress(proxyAddress);
    console.log("Implementation address:", implementationAddress);
    
    // Get the admin address
    const adminAddress = await upgrades.erc1967.getAdminAddress(proxyAddress);
    console.log("Admin address:", adminAddress);
    
    // Try to get some contract info
    const proxy = await ethers.getContractAt("RunesCardV1", proxyAddress);
    const owner = await proxy.owner();
    const protocolFee = await proxy.protocolFee();
    const version = await proxy.version();
    
    console.log("\nContract state:");
    console.log("Owner:", owner);
    console.log("Protocol Fee:", protocolFee.toString());
    console.log("Version:", version.toString());
    
    console.log("\nTo verify the implementation contract:");
    console.log(`npx hardhat verify --network baseSepolia ${implementationAddress} "${owner}" ${protocolFee} "0x036CbD53842c5426634e7929541eC2318f3dCF7e"`);
    
    console.log("\nNote: Replace the USDC address with the correct one used during deployment if different.");
    
  } catch (error) {
    console.error("Error getting implementation details:", error.message);
    console.log("\nThis might not be a proxy contract, or there might be an issue with the contract address.");
    console.log("Try verifying it directly as a regular contract.");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
