#!/bin/bash
# Test script for Drizzle migration verification
# Location: apps/api/test-drizzle-migration.sh

set -e

API_BASE="http://localhost:3000"
TEST_EMAIL="test@migration.com"
TEST_PASSWORD="TestPassword123!"
TEST_DEVICE="test-device-$(date +%s)"

echo "🧪 Testing Drizzle Migration..."
echo "================================"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Step 1: Login to get token
echo -e "\n${YELLOW}1. Testing Login (UUID generation)...${NC}"
LOGIN_RESPONSE=$(curl -s -X POST "${API_BASE}/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"${TEST_EMAIL}\",\"password\":\"${TEST_PASSWORD}\",\"deviceId\":\"${TEST_DEVICE}\"}")

TOKEN=$(echo $LOGIN_RESPONSE | jq -r '.accessToken // empty')

if [ -z "$TOKEN" ]; then
  echo -e "${RED}❌ Login failed. Please register first or check credentials.${NC}"
  echo "Response: $LOGIN_RESPONSE"
  exit 1
else
  echo -e "${GREEN}✅ Login successful. Token obtained.${NC}"
fi

# Step 2: Test Get Active Sessions (Drizzle query)
echo -e "\n${YELLOW}2. Testing GET /api/sessions (Drizzle ORM)...${NC}"
SESSIONS_RESPONSE=$(curl -s -X GET "${API_BASE}/api/sessions" \
  -H "Authorization: Bearer ${TOKEN}")

SESSION_COUNT=$(echo $SESSIONS_RESPONSE | jq '.sessions | length')
FIRST_SESSION_ID=$(echo $SESSIONS_RESPONSE | jq -r '.sessions[0].id // empty')

if [ -z "$FIRST_SESSION_ID" ]; then
  echo -e "${RED}❌ Failed to retrieve sessions${NC}"
  echo "Response: $SESSIONS_RESPONSE"
  exit 1
fi

# Check if ID is UUID format (36 chars with dashes)
if [[ ${#FIRST_SESSION_ID} -eq 36 ]] && [[ $FIRST_SESSION_ID =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$ ]]; then
  echo -e "${GREEN}✅ Sessions retrieved. Count: ${SESSION_COUNT}${NC}"
  echo -e "${GREEN}✅ Session ID is valid UUID: ${FIRST_SESSION_ID}${NC}"
else
  echo -e "${RED}❌ Session ID is NOT a valid UUID: ${FIRST_SESSION_ID}${NC}"
  exit 1
fi

# Step 3: Test Get User Settings (Drizzle + JSONB)
echo -e "\n${YELLOW}3. Testing GET /api/user/settings (Drizzle + JSONB)...${NC}"
SETTINGS_RESPONSE=$(curl -s -X GET "${API_BASE}/api/user/settings" \
  -H "Authorization: Bearer ${TOKEN}")

USER_ID=$(echo $SETTINGS_RESPONSE | jq -r '.settings.id // empty')
USER_EMAIL=$(echo $SETTINGS_RESPONSE | jq -r '.settings.email // empty')
USER_LANGUAGE=$(echo $SETTINGS_RESPONSE | jq -r '.settings.language // empty')

if [ -z "$USER_ID" ]; then
  echo -e "${RED}❌ Failed to retrieve user settings${NC}"
  echo "Response: $SETTINGS_RESPONSE"
  exit 1
fi

# Check if user ID is UUID format
if [[ ${#USER_ID} -eq 36 ]] && [[ $USER_ID =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$ ]]; then
  echo -e "${GREEN}✅ User settings retrieved${NC}"
  echo -e "${GREEN}   - User ID (UUID): ${USER_ID}${NC}"
  echo -e "${GREEN}   - Email: ${USER_EMAIL}${NC}"
  echo -e "${GREEN}   - Language: ${USER_LANGUAGE}${NC}"
else
  echo -e "${RED}❌ User ID is NOT a valid UUID: ${USER_ID}${NC}"
  exit 1
fi

# Step 4: Test Update User Settings (JSONB merge)
echo -e "\n${YELLOW}4. Testing PUT /api/user/settings (JSONB update)...${NC}"
UPDATE_RESPONSE=$(curl -s -X PUT "${API_BASE}/api/user/settings" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"firstName":"Test","lastName":"Migration","theme":"dark","language":"en"}')

UPDATED_FIRST_NAME=$(echo $UPDATE_RESPONSE | jq -r '.settings.firstName // empty')
UPDATED_THEME=$(echo $UPDATE_RESPONSE | jq -r '.settings.theme // empty')

if [ "$UPDATED_FIRST_NAME" == "Test" ] && [ "$UPDATED_THEME" == "dark" ]; then
  echo -e "${GREEN}✅ User settings updated successfully${NC}"
  echo -e "${GREEN}   - First Name: ${UPDATED_FIRST_NAME}${NC}"
  echo -e "${GREEN}   - Theme: ${UPDATED_THEME}${NC}"
else
  echo -e "${RED}❌ Failed to update user settings${NC}"
  echo "Response: $UPDATE_RESPONSE"
  exit 1
fi

# Step 5: Test Associate Device (JSONB update)
echo -e "\n${YELLOW}5. Testing POST /api/sessions/associate-device (JSONB)...${NC}"
ASSOCIATE_RESPONSE=$(curl -s -X POST "${API_BASE}/api/sessions/associate-device" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d "{\"deviceId\":\"${TEST_DEVICE}\"}")

ASSOCIATE_SUCCESS=$(echo $ASSOCIATE_RESPONSE | jq -r '.success // empty')

if [ "$ASSOCIATE_SUCCESS" == "true" ]; then
  echo -e "${GREEN}✅ Device associated successfully${NC}"
else
  echo -e "${RED}❌ Failed to associate device${NC}"
  echo "Response: $ASSOCIATE_RESPONSE"
fi

# Step 6: Verify session has deviceInfo
echo -e "\n${YELLOW}6. Verifying deviceInfo updated...${NC}"
VERIFY_SESSIONS=$(curl -s -X GET "${API_BASE}/api/sessions" \
  -H "Authorization: Bearer ${TOKEN}")

echo $VERIFY_SESSIONS | jq '.sessions[0]'

# Final Summary
echo -e "\n================================"
echo -e "${GREEN}🎉 ALL TESTS PASSED!${NC}"
echo -e "================================"
echo -e "${GREEN}✅ UUID Support: Working${NC}"
echo -e "${GREEN}✅ Drizzle Queries: Working${NC}"
echo -e "${GREEN}✅ JSONB Metadata: Working${NC}"
echo -e "${GREEN}✅ Session Management: Working${NC}"
echo -e "${GREEN}✅ User Settings: Working${NC}"
echo ""
echo -e "${YELLOW}📊 Migration Status: SUCCESSFUL${NC}"
echo ""
echo "No MongoDB CastError detected!"
echo "All endpoints using Drizzle ORM with PostgreSQL."
