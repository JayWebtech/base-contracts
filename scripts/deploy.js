const { ethers, upgrades } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying contracts with the account:", deployer.address);
  console.log("Account balance:", (await ethers.provider.getBalance(deployer.address)).toString());

  // Deploy RunesCardV1
  const RunesCardV1 = await ethers.getContractFactory("RunesCardV1");
  
  const initialFee = 100; // 1% fee (100 basis points)
  const ownerAddress = deployer.address;

  console.log("Deploying RunesCardV1 proxy...");
  const proxy = await upgrades.deployProxy(
    RunesCardV1,
    [ownerAddress, initialFee],
    {
      initializer: "initialize",
      kind: "uups",
    }
  );

  await proxy.waitForDeployment();

  const proxyAddress = await proxy.getAddress();
  console.log("RunesCardV1 Proxy deployed to:", proxyAddress);
  console.log("Implementation address:", await upgrades.erc1967.getImplementationAddress(proxyAddress));
  console.log("Admin address:", await upgrades.erc1967.getAdminAddress(proxyAddress));

  // Verify deployment
  const version = await proxy.version();
  const owner = await proxy.owner();
  const protocolFee = await proxy.protocolFee();

  console.log("\nDeployment verification:");
  console.log("Version:", version.toString());
  console.log("Owner:", owner);
  console.log("Protocol Fee:", protocolFee.toString(), "basis points");

  console.log("\n⚠️  Save these addresses for verification and upgrades!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
