#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}   Genesis Platform Startup Script${NC}"
echo -e "${BLUE}========================================${NC}\n"

# Function to cleanup background processes on exit
cleanup() {
    echo -e "\n${YELLOW}Shutting down services...${NC}"
    if [ ! -z "$HARDHAT_PID" ]; then
        kill $HARDHAT_PID 2>/dev/null
        echo -e "${GREEN}✓ Hardhat node stopped${NC}"
    fi
    if [ ! -z "$FRONTEND_PID" ]; then
        kill $FRONTEND_PID 2>/dev/null
        echo -e "${GREEN}✓ Frontend stopped${NC}"
    fi
    docker compose down 2>/dev/null
    echo -e "${GREEN}✓ Blockscout stopped${NC}"
    exit 0
}

# Set up trap to catch Ctrl+C and other termination signals
trap cleanup SIGINT SIGTERM EXIT

# Step 1: Start Hardhat node in background
echo -e "${BLUE}[1/3]${NC} Starting Hardhat local node..."
npx hardhat node > hardhat.log 2>&1 &
HARDHAT_PID=$!

# Wait for Hardhat node to be ready (check if port 8545 is listening)
echo -e "${YELLOW}⏳ Waiting for Hardhat node to start...${NC}"
MAX_WAIT=30
COUNTER=0
while ! nc -z localhost 8545 2>/dev/null; do
    sleep 1
    COUNTER=$((COUNTER + 1))
    if [ $COUNTER -ge $MAX_WAIT ]; then
        echo -e "${RED}✗ Hardhat node failed to start within ${MAX_WAIT} seconds${NC}"
        echo -e "${YELLOW}Check hardhat.log for details${NC}"
        exit 1
    fi
done
echo -e "${GREEN}✓ Hardhat node is running on http://127.0.0.1:8545${NC}\n"

# Step 2: Deploy contracts
echo -e "${BLUE}[2/3]${NC} Deploying smart contracts..."
npx hardhat run scripts/deploy.js --network localhost
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Contracts deployed successfully${NC}\n"
else
    echo -e "${RED}✗ Contract deployment failed${NC}"
    exit 1
fi

# Step 3: Start Blockscout block explorer
echo -e "${BLUE}[3/4]${NC} Starting Blockscout block explorer..."
docker compose up -d 2>/dev/null
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Blockscout starting (takes ~2 min to index)${NC}\n"
else
    echo -e "${YELLOW}⚠ Blockscout failed to start (Docker may not be running)${NC}\n"
fi

# Step 4: Start frontend
echo -e "${BLUE}[4/4]${NC} Starting frontend application..."
cd frontend
npm run dev &
FRONTEND_PID=$!
cd ..

echo -e "\n${GREEN}========================================${NC}"
echo -e "${GREEN}   🚀 Genesis Platform is Running!${NC}"
echo -e "${GREEN}========================================${NC}"
echo -e "${BLUE}Blockchain:${NC} http://127.0.0.1:8545"
echo -e "${BLUE}Explorer:${NC}   http://localhost (Blockscout)"
echo -e "${BLUE}Frontend:${NC}   http://localhost:5173"
echo -e "\n${YELLOW}Press Ctrl+C to stop all services${NC}\n"

# Keep script running and show logs
tail -f hardhat.log
