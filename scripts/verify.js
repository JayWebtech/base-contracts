const { ethers } = require("hardhat");

async function main() {
  const contractAddress = "0xa200bda26a8d027035bd6a19df9434a3c5b4edff";
  
  console.log("Verifying contract at:", contractAddress);
  
  try {
    // If this is a proxy contract, you might need to verify the implementation
    // First, let's try to verify the contract directly
    
    // For a constructor-based contract, you need the constructor arguments
    // Based on your contract, the constructor parameters are:
    // constructor(address _owner, uint256 _initialFee, address _usdcToken)
    
    // You'll need to provide these values:
    // 1. _owner: The owner address used during deployment
    // 2. _initialFee: The initial protocol fee (likely 100 for 1%)
    // 3. _usdcToken: The USDC token address on Base Sepolia
    
    // Example USDC address on Base Sepolia (verify this is correct):
    const usdcAddress = "0x036CbD53842c5426634e7929541eC2318f3dCF7e"; // Base Sepolia USDC
    const ownerAddress = "YOUR_OWNER_ADDRESS"; // Replace with actual owner address
    const initialFee = 100; // 1% in basis points
    
    console.log("\nTo verify your contract, run one of these commands:");
    console.log("\n1. If verifying the proxy contract:");
    console.log(`npx hardhat verify --network baseSepolia ${contractAddress} "${ownerAddress}" ${initialFee} "${usdcAddress}"`);
    
    console.log("\n2. If you need to verify the implementation contract:");
    console.log("First, get the implementation address:");
    console.log(`npx hardhat run scripts/getImplementation.js --network baseSepolia`);
    console.log("Then verify the implementation with the same constructor args.");
    
    console.log("\n3. Alternative: Use the hardhat verify task directly:");
    console.log("npx hardhat verify --network baseSepolia <CONTRACT_ADDRESS> <CONSTRUCTOR_ARG1> <CONSTRUCTOR_ARG2> <CONSTRUCTOR_ARG3>");
    
    console.log("\n⚠️  Important notes:");
    console.log("- Replace YOUR_OWNER_ADDRESS with the actual owner address used during deployment");
    console.log("- Verify the USDC address is correct for Base Sepolia");
    console.log("- Make sure your .env file has BASESCAN_API_KEY set");
    
  } catch (error) {
    console.error("Verification failed:", error.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
