#!/usr/bin/env bash

# AetherFlow Automated Setup and Deployment Script
# Usage:
#   cp .env.example .env
#   # (edit .env)
#   bash setup.sh

set -e

# Color helpers
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}=== AetherFlow Setup & Provisioning Pipeline ===${NC}\n"

# 1. Check for .env file
if [ ! -f .env ]; then
  echo -e "${RED}✗ Error: .env file not found.${NC}"
  echo -e "Please run: ${YELLOW}cp .env.example .env${NC} and fill in your keys."
  exit 1
fi

# Load environment variables
export $(grep -v '^#' .env | xargs)

# Validate critical CF vars
if [ -z "$CLOUDFLARE_API_TOKEN" ] || [ -z "$CLOUDFLARE_ACCOUNT_ID" ]; then
  echo -e "${RED}✗ Error: CLOUDFLARE_API_TOKEN or CLOUDFLARE_ACCOUNT_ID is missing in .env${NC}"
  exit 1
fi

export CLOUDFLARE_API_TOKEN
export CLOUDFLARE_ACCOUNT_ID

# Function to upload wrangler secret if key is present
upload_secret() {
  local secret_name=$1
  local secret_val=$2
  local config_path=$3

  if [ -n "$secret_val" ] && [ "$secret_val" != "YOUR_${secret_name}_HERE" ]; then
    echo -e "  Setting secret ${YELLOW}${secret_name}${NC}..."
    echo -n "$secret_val" | npx wrangler secret put "$secret_name" --config "$config_path"
  else
    echo -e "  ${YELLOW}Skipping ${secret_name} (empty or placeholder)${NC}"
  fi
}

echo -e "${BLUE}[1/5] Deploying Worker 1: ai-router...${NC}"
npx wrangler deploy --config workers/wrangler.ai-router.toml

echo -e "${BLUE}Uploading AI keys to ai-router secrets...${NC}"
upload_secret "GROQ_API_KEY" "$GROQ_API_KEY" "workers/wrangler.ai-router.toml"
upload_secret "GEMINI_API_KEY" "$GEMINI_API_KEY" "workers/wrangler.ai-router.toml"
upload_secret "XAI_API_KEY" "$XAI_API_KEY" "workers/wrangler.ai-router.toml"
upload_secret "MINIMAX_API_KEY" "$MINIMAX_API_KEY" "workers/wrangler.ai-router.toml"
upload_secret "NVIDIA_API_KEY" "$NVIDIA_API_KEY" "workers/wrangler.ai-router.toml"
upload_secret "OPENROUTER_API_KEY" "$OPENROUTER_API_KEY" "workers/wrangler.ai-router.toml"
echo -e "${GREEN}✓ ai-router deployed successfully!${NC}\n"

echo -e "${BLUE}[2/5] Deploying Worker 2: ten-layer-pipeline...${NC}"
npx wrangler deploy --config workers/wrangler.ten-layer-pipeline.toml
echo -e "${GREEN}✓ ten-layer-pipeline deployed successfully!${NC}\n"

echo -e "${BLUE}[3/5] Deploying Worker 3: plain-english-generator...${NC}"
npx wrangler deploy --config workers/wrangler.plain-english-generator.toml
echo -e "${GREEN}✓ plain-english-generator deployed successfully!${NC}\n"

echo -e "${BLUE}[4/5] Deploying Worker 4: deploy-pipeline...${NC}"
npx wrangler deploy --config workers/wrangler.deploy-pipeline.toml

echo -e "${BLUE}Uploading Vercel & GitHub tokens to deploy-pipeline secrets...${NC}"
upload_secret "VERCEL_TOKEN" "$VERCEL_TOKEN" "workers/wrangler.deploy-pipeline.toml"
upload_secret "GITHUB_TOKEN" "$GITHUB_TOKEN" "workers/wrangler.deploy-pipeline.toml"
echo -e "${GREEN}✓ deploy-pipeline deployed successfully!${NC}\n"

echo -e "${BLUE}[5/5] Provisioning Supabase Database Schema...${NC}"
node -e "
const fs = require('fs');
const https = require('https');

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const match = line.match(/^\s*([\w_]+)\s*=\s*[\"']?(.*?)[\"']?\s*$/);
  if (match) {
    env[match[1]] = match[2];
  }
});

const token = env.SUPABASE_ACCESS_TOKEN;
const projectRef = env.SUPABASE_PROJECT_REF;

if (!token || !projectRef) {
  console.error('❌ Missing SUPABASE_ACCESS_TOKEN or SUPABASE_PROJECT_REF in .env');
  process.exit(1);
}

const sql = fs.readFileSync('supabase/schema.sql', 'utf-8');
const data = JSON.stringify({ query: sql });

console.log('⏳ Sending schema.sql query to Supabase Management API...');

const req = https.request({
  hostname: 'api.supabase.com',
  path: '/v1/projects/' + projectRef + '/query',
  method: 'POST',
  headers: {
    'Authorization': 'Bearer ' + token,
    'Content-Type': 'application/json',
    'Content-Length': data.length
  }
}, (res) => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      console.log('✅ Supabase database schema successfully provisioned!');
    } else {
      console.error('❌ Supabase error (status ' + res.statusCode + '):', body);
      process.exit(1);
    }
  });
});

req.on('error', (e) => {
  console.error('❌ Failed to query Supabase API:', e.message);
  process.exit(1);
});

req.write(data);
req.end();
"

echo -e "\n${GREEN}=== AetherFlow Setup Completed Successfully ===${NC}"
echo -e "All workers have been deployed and linked."
echo -e "Your Supabase project schema is provisioned."
echo -e "Copy the deployed URLs from above and set them in your React frontend SettingsModal."
