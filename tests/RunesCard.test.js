const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("RunesCardV1", function () {
  let runesCard;
  let mockToken;
  let owner;
  let user1;
  let user2;
  const INITIAL_FEE = 100; // 1%

  beforeEach(async function () {
    [owner, user1, user2] = await ethers.getSigners();

    // Deploy mock ERC20
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    mockToken = await MockERC20.deploy(
      "Mock Token",
      "MTK",
      ethers.parseEther("1000000")
    );
    await mockToken.waitForDeployment();

    // Deploy RunesCard
    const RunesCardV1 = await ethers.getContractFactory("RunesCardV1");
    runesCard = await upgrades.deployProxy(
      RunesCardV1,
      [owner.address, INITIAL_FEE],
      { initializer: "initialize", kind: "uups" }
    );
    await runesCard.waitForDeployment();

    // Transfer tokens to users
    await mockToken.transfer(user1.address, ethers.parseEther("10000"));
    await mockToken.transfer(user2.address, ethers.parseEther("10000"));
  });

  describe("Deployment", function () {
    it("Should set the correct owner", async function () {
      expect(await runesCard.owner()).to.equal(owner.address);
    });

    it("Should set the correct initial fee", async function () {
      expect(await runesCard.protocolFee()).to.equal(INITIAL_FEE);
    });

    it("Should start with version 1", async function () {
      expect(await runesCard.version()).to.equal(1);
    });

    it("Should start with card counter at 0", async function () {
      expect(await runesCard.cardCounter()).to.equal(0);
    });
  });

  describe("Create Card", function () {
    it("Should create a card successfully", async function () {
      const amount = ethers.parseEther("100");
      const redeemCode = "SECRET123";
      const redeemCodeHash = ethers.keccak256(ethers.toUtf8Bytes(redeemCode));

      await mockToken.connect(user1).approve(await runesCard.getAddress(), amount);

      const tx = await runesCard.connect(user1).createCard(
        await mockToken.getAddress(),
        amount,
        redeemCodeHash,
        "Test Card",
        "https://example.com",
        1
      );

      await expect(tx)
        .to.emit(runesCard, "CardCreated")
        .withArgs(1, user1.address, await mockToken.getAddress(), amount, await getLatestBlockTimestamp());

      const card = await runesCard.getCardById(1);
      expect(card.creator).to.equal(user1.address);
      expect(card.amount).to.equal(amount);
      expect(card.isRedeemed).to.equal(false);
      expect(card.cardType).to.equal(1);
    });

    it("Should increment card counter", async function () {
      const amount = ethers.parseEther("100");
      const redeemCodeHash = ethers.keccak256(ethers.toUtf8Bytes("SECRET"));

      await mockToken.connect(user1).approve(await runesCard.getAddress(), amount);
      await runesCard.connect(user1).createCard(
        await mockToken.getAddress(),
        amount,
        redeemCodeHash,
        "Test",
        "https://example.com",
        1
      );

      expect(await runesCard.cardCounter()).to.equal(1);
    });

    it("Should fail if token address is zero", async function () {
      const amount = ethers.parseEther("100");
      const redeemCodeHash = ethers.keccak256(ethers.toUtf8Bytes("SECRET"));

      await expect(
        runesCard.connect(user1).createCard(
          ethers.ZeroAddress,
          amount,
          redeemCodeHash,
          "Test",
          "https://example.com",
          1
        )
      ).to.be.revertedWithCustomError(runesCard, "InvalidTokenAddress");
    });

    it("Should fail if amount is zero", async function () {
      const redeemCodeHash = ethers.keccak256(ethers.toUtf8Bytes("SECRET"));

      await expect(
        runesCard.connect(user1).createCard(
          await mockToken.getAddress(),
          0,
          redeemCodeHash,
          "Test",
          "https://example.com",
          1
        )
      ).to.be.revertedWithCustomError(runesCard, "AmountMustBeGreaterThanZero");
    });

    it("Should fail if redeem code hash is zero", async function () {
      const amount = ethers.parseEther("100");

      await expect(
        runesCard.connect(user1).createCard(
          await mockToken.getAddress(),
          amount,
          ethers.ZeroHash,
          "Test",
          "https://example.com",
          1
        )
      ).to.be.revertedWithCustomError(runesCard, "InvalidRedeemCode");
    });

    it("Should fail if description is empty", async function () {
      const amount = ethers.parseEther("100");
      const redeemCodeHash = ethers.keccak256(ethers.toUtf8Bytes("SECRET"));

      await mockToken.connect(user1).approve(await runesCard.getAddress(), amount);

      await expect(
        runesCard.connect(user1).createCard(
          await mockToken.getAddress(),
          amount,
          redeemCodeHash,
          "",
          "https://example.com",
          1
        )
      ).to.be.revertedWithCustomError(runesCard, "InvalidDescription");
    });

    it("Should fail if card type is zero", async function () {
      const amount = ethers.parseEther("100");
      const redeemCodeHash = ethers.keccak256(ethers.toUtf8Bytes("SECRET"));

      await mockToken.connect(user1).approve(await runesCard.getAddress(), amount);

      await expect(
        runesCard.connect(user1).createCard(
          await mockToken.getAddress(),
          amount,
          redeemCodeHash,
          "Test",
          "https://example.com",
          0
        )
      ).to.be.revertedWithCustomError(runesCard, "InvalidCardType");
    });

    it("Should fail when paused", async function () {
      await runesCard.pause();

      const amount = ethers.parseEther("100");
      const redeemCodeHash = ethers.keccak256(ethers.toUtf8Bytes("SECRET"));

      await mockToken.connect(user1).approve(await runesCard.getAddress(), amount);

      await expect(
        runesCard.connect(user1).createCard(
          await mockToken.getAddress(),
          amount,
          redeemCodeHash,
          "Test",
          "https://example.com",
          1
        )
      ).to.be.revertedWithCustomError(runesCard, "EnforcedPause");
    });
  });

  describe("Redeem Card", function () {
    let cardId;
    const amount = ethers.parseEther("100");
    const redeemCode = "SECRET123";
    let redeemCodeHash;

    beforeEach(async function () {
      redeemCodeHash = ethers.keccak256(ethers.toUtf8Bytes(redeemCode));

      await mockToken.connect(user1).approve(await runesCard.getAddress(), amount);
      await runesCard.connect(user1).createCard(
        await mockToken.getAddress(),
        amount,
        redeemCodeHash,
        "Test Card",
        "https://example.com",
        1
      );
      cardId = 1;
    });

    it("Should redeem card successfully", async function () {
      const feeAmount = (amount * BigInt(INITIAL_FEE)) / 10000n;
      const redeemAmount = amount - feeAmount;

      const initialBalance = await mockToken.balanceOf(user2.address);

      await runesCard.connect(user2).redeemCard(redeemCode, cardId);

      const card = await runesCard.getCardById(cardId);
      expect(card.isRedeemed).to.equal(true);
      expect(card.redeemedBy).to.equal(user2.address);

      const finalBalance = await mockToken.balanceOf(user2.address);
      expect(finalBalance - initialBalance).to.equal(redeemAmount);
    });

    it("Should emit CardRedeemed event", async function () {
      const feeAmount = (amount * BigInt(INITIAL_FEE)) / 10000n;
      const redeemAmount = amount - feeAmount;

      await expect(runesCard.connect(user2).redeemCard(redeemCode, cardId))
        .to.emit(runesCard, "CardRedeemed")
        .withArgs(cardId, user2.address, redeemAmount, await getLatestBlockTimestamp());
    });

    it("Should transfer fee to owner", async function () {
      const feeAmount = (amount * BigInt(INITIAL_FEE)) / 10000n;
      const initialOwnerBalance = await mockToken.balanceOf(owner.address);

      await runesCard.connect(user2).redeemCard(redeemCode, cardId);

      const finalOwnerBalance = await mockToken.balanceOf(owner.address);
      expect(finalOwnerBalance - initialOwnerBalance).to.equal(feeAmount);
    });

    it("Should fail with wrong redeem code", async function () {
      await expect(
        runesCard.connect(user2).redeemCard("WRONG_CODE", cardId)
      ).to.be.revertedWithCustomError(runesCard, "InvalidRedeemCode");
    });

    it("Should fail if card already redeemed", async function () {
      await runesCard.connect(user2).redeemCard(redeemCode, cardId);

      await expect(
        runesCard.connect(user2).redeemCard(redeemCode, cardId)
      ).to.be.revertedWithCustomError(runesCard, "CardAlreadyRedeemed");
    });

    it("Should fail with invalid card ID", async function () {
      await expect(
        runesCard.connect(user2).redeemCard(redeemCode, 999)
      ).to.be.revertedWithCustomError(runesCard, "InvalidCardId");
    });

    it("Should fail when paused", async function () {
      await runesCard.pause();

      await expect(
        runesCard.connect(user2).redeemCard(redeemCode, cardId)
      ).to.be.revertedWithCustomError(runesCard, "EnforcedPause");
    });
  });

  describe("View Functions", function () {
    beforeEach(async function () {
      const amount = ethers.parseEther("100");
      const redeemCodeHash = ethers.keccak256(ethers.toUtf8Bytes("SECRET"));

      await mockToken.connect(user1).approve(await runesCard.getAddress(), amount);
      await runesCard.connect(user1).createCard(
        await mockToken.getAddress(),
        amount,
        redeemCodeHash,
        "Test Card",
        "https://example.com",
        1
      );
    });

    it("Should get card balance", async function () {
      const balance = await runesCard.getCardBalance(1);
      expect(balance).to.equal(ethers.parseEther("100"));
    });

    it("Should return zero for redeemed card balance", async function () {
      await runesCard.connect(user2).redeemCard("SECRET", 1);
      const balance = await runesCard.getCardBalance(1);
      expect(balance).to.equal(0);
    });

    it("Should get user cards", async function () {
      const cards = await runesCard.getUsersCards(user1.address);
      expect(cards.length).to.equal(1);
      expect(cards[0].id).to.equal(1);
    });

    it("Should get user card count", async function () {
      const count = await runesCard.getUserCardCount(user1.address);
      expect(count).to.equal(1);
    });

    it("Should get user redeemed card count", async function () {
      await runesCard.connect(user2).redeemCard("SECRET", 1);
      const count = await runesCard.getUserRedeemedCardCount(user2.address);
      expect(count).to.equal(1);
    });
  });

  describe("Pagination", function () {
    beforeEach(async function () {
      // Create 5 cards
      for (let i = 0; i < 5; i++) {
        const amount = ethers.parseEther("100");
        const redeemCodeHash = ethers.keccak256(ethers.toUtf8Bytes(`SECRET${i}`));

        await mockToken.connect(user1).approve(await runesCard.getAddress(), amount);
        await runesCard.connect(user1).createCard(
          await mockToken.getAddress(),
          amount,
          redeemCodeHash,
          `Card ${i}`,
          "https://example.com",
          1
        );
      }
    });

    it("Should paginate user cards correctly", async function () {
      const [cards, total] = await runesCard.getUsersCardsPaginated(0, 2, user1.address);
      expect(cards.length).to.equal(2);
      expect(total).to.equal(5);
      expect(cards[0].id).to.equal(1);
      expect(cards[1].id).to.equal(2);
    });

    it("Should handle last page correctly", async function () {
      const [cards, total] = await runesCard.getUsersCardsPaginated(2, 2, user1.address);
      expect(cards.length).to.equal(1);
      expect(total).to.equal(5);
      expect(cards[0].id).to.equal(5);
    });

    it("Should fail with zero page size", async function () {
      await expect(
        runesCard.getUsersCardsPaginated(0, 0, user1.address)
      ).to.be.revertedWithCustomError(runesCard, "PageSizeMustBeGreaterThanZero");
    });

    it("Should fail with page size too large", async function () {
      await expect(
        runesCard.getUsersCardsPaginated(0, 51, user1.address)
      ).to.be.revertedWithCustomError(runesCard, "PageSizeTooLarge");
    });
  });

  describe("Admin Functions", function () {
    it("Should allow owner to change protocol fee", async function () {
      const newFee = 200;

      await expect(runesCard.setProtocolFee(newFee))
        .to.emit(runesCard, "ProtocolFeeChanged")
        .withArgs(INITIAL_FEE, newFee);

      expect(await runesCard.protocolFee()).to.equal(newFee);
    });

    it("Should allow owner to pause and unpause", async function () {
      await runesCard.pause();
      expect(await runesCard.paused()).to.equal(true);

      await runesCard.unpause();
      expect(await runesCard.paused()).to.equal(false);
    });

    it("Should allow owner to withdraw fees", async function () {
      // Create and redeem a card to generate fees
      const amount = ethers.parseEther("100");
      const redeemCodeHash = ethers.keccak256(ethers.toUtf8Bytes("SECRET"));

      await mockToken.connect(user1).approve(await runesCard.getAddress(), amount);
      await runesCard.connect(user1).createCard(
        await mockToken.getAddress(),
        amount,
        redeemCodeHash,
        "Test",
        "https://example.com",
        1
      );
      await runesCard.connect(user2).redeemCard("SECRET", 1);

      const contractBalance = await mockToken.balanceOf(await runesCard.getAddress());
      
      if (contractBalance > 0n) {
        await expect(
          runesCard.withdrawFees(
            await mockToken.getAddress(),
            contractBalance,
            owner.address
          )
        ).to.emit(runesCard, "FeesWithdrawn");
      }
    });

    it("Should fail if non-owner tries to change fee", async function () {
      await expect(
        runesCard.connect(user1).setProtocolFee(200)
      ).to.be.revertedWithCustomError(runesCard, "OwnableUnauthorizedAccount");
    });

    it("Should fail if non-owner tries to pause", async function () {
      await expect(
        runesCard.connect(user1).pause()
      ).to.be.revertedWithCustomError(runesCard, "OwnableUnauthorizedAccount");
    });

    it("Should fail if non-owner tries to withdraw", async function () {
      await expect(
        runesCard.connect(user1).withdrawFees(
          await mockToken.getAddress(),
          ethers.parseEther("1"),
          user1.address
        )
      ).to.be.revertedWithCustomError(runesCard, "OwnableUnauthorizedAccount");
    });
  });

  describe("Token Balance Views", function () {
    it("Should get contract token balance", async function () {
      const amount = ethers.parseEther("100");
      const redeemCodeHash = ethers.keccak256(ethers.toUtf8Bytes("SECRET"));

      await mockToken.connect(user1).approve(await runesCard.getAddress(), amount);
      await runesCard.connect(user1).createCard(
        await mockToken.getAddress(),
        amount,
        redeemCodeHash,
        "Test",
        "https://example.com",
        1
      );

      const balance = await runesCard.getContractTokenBalance(await mockToken.getAddress());
      expect(balance).to.equal(amount);
    });

    it("Should track total fees collected", async function () {
      const amount = ethers.parseEther("100");
      const redeemCodeHash = ethers.keccak256(ethers.toUtf8Bytes("SECRET"));

      await mockToken.connect(user1).approve(await runesCard.getAddress(), amount);
      await runesCard.connect(user1).createCard(
        await mockToken.getAddress(),
        amount,
        redeemCodeHash,
        "Test",
        "https://example.com",
        1
      );
      await runesCard.connect(user2).redeemCard("SECRET", 1);

      const expectedFee = (amount * BigInt(INITIAL_FEE)) / 10000n;
      const totalFees = await runesCard.getTotalFeesCollected(await mockToken.getAddress());
      expect(totalFees).to.equal(expectedFee);
    });
  });

  async function getLatestBlockTimestamp() {
    const block = await ethers.provider.getBlock("latest");
    return block.timestamp;
  }
});