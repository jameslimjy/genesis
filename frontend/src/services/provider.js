import { ethers } from 'ethers';

// Shared provider for the local Hardhat node
export const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');

// Hardhat's well-known private keys (accounts 0-7)
const HARDHAT_PRIVATE_KEYS = [
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80', // account 0 - deployer
  '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d', // account 1 - fundManagerA
  '0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a', // account 2 - fundManagerB
  '0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6', // account 3 - fundManagerC
  '0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a', // account 4 - investor1
  '0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba', // account 5 - investor2
  '0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e', // account 6 - investor3
  '0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356', // account 7 - other investors
];

// Map demo account addresses to their private key index
const ADDRESS_TO_KEY_INDEX = {
  '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266': 0, // deployer
  '0x70997970C51812dc3A010C7d01b50e0d17dc79C8': 1, // fundManagerA
  '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC': 2, // fundManagerB
  '0x90F79bf6EB2c4f870365E785982E1f101E93b906': 3, // fundManagerC
  '0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65': 4, // investor1
  '0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc': 5, // investor2
  '0x976EA74026E726554dB657fA54763abd0C3a0aa9': 6, // investor3
  '0x14dC79964da2C08b23698B3D3cc7Ca32193d9955': 7, // other investors
};

// Get a signer wallet for a given address
export function getSigner(address) {
  const idx = ADDRESS_TO_KEY_INDEX[address];
  if (idx === undefined) throw new Error(`Unknown address: ${address}`);
  return new ethers.Wallet(HARDHAT_PRIVATE_KEYS[idx], provider);
}

// Get the deployer signer (account 0)
export function getDeployerSigner() {
  return new ethers.Wallet(HARDHAT_PRIVATE_KEYS[0], provider);
}
