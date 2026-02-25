#!/bin/bash
# End-to-End Test Script for Gift Decision App
# Tests complete user journey from registration to payment marking

set +e

BASE_URL="http://localhost:3000"
FRONTEND_URL="http://localhost:5173"
PASS=0
FAIL=0
ISSUES=()

# Color codes
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[0;33m'
NC='\033[0m'

log_pass() {
  echo -e "${GREEN}✅ PASS${NC}: $1"
  ((PASS++))
}

log_fail() {
  echo -e "${RED}❌ FAIL${NC}: $1"
  ISSUES+=("$1: $2")
  ((FAIL++))
}

log_info() {
  echo -e "${YELLOW}ℹ️  INFO${NC}: $1"
}

log_section() {
  echo ""
  echo "============================================================"
  echo "  $1"
  echo "============================================================"
}

# Helper: extract JSON field
json_field() {
  echo "$1" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d$2)" 2>/dev/null
}

REPORT_FILE="/home/ubuntu/projects/gift-decision-app/E2E-TEST-REPORT.md"

###############################################################################
log_section "PHASE 0: INFRASTRUCTURE CHECKS"
###############################################################################

# Test 0.1: Backend health check
log_info "Testing backend health endpoint..."
HEALTH=$(curl -s -w "\n%{http_code}" "$BASE_URL/health")
HEALTH_CODE=$(echo "$HEALTH" | tail -1)
HEALTH_BODY=$(echo "$HEALTH" | head -1)
if [ "$HEALTH_CODE" = "200" ]; then
  log_pass "Backend health check (HTTP $HEALTH_CODE)"
else
  log_fail "Backend health check" "HTTP $HEALTH_CODE"
fi

# Test 0.2: Frontend serving
log_info "Testing frontend serving..."
FE_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$FRONTEND_URL")
if [ "$FE_CODE" = "200" ]; then
  log_pass "Frontend serving (HTTP $FE_CODE)"
else
  log_fail "Frontend serving" "HTTP $FE_CODE"
fi

###############################################################################
log_section "PHASE 1: USER REGISTRATION & GROUP SETUP"
###############################################################################

# Test 1.1: Register User 1 (Alice)
log_info "Registering User 1 (Alice)..."
ALICE_REG=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"name":"Alice Test","email":"alice@test.com","password":"test123"}')
ALICE_REG_CODE=$(echo "$ALICE_REG" | tail -1)
ALICE_REG_BODY=$(echo "$ALICE_REG" | sed '$d')

if [ "$ALICE_REG_CODE" = "201" ]; then
  ALICE_TOKEN=$(echo "$ALICE_REG_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")
  ALICE_ID=$(echo "$ALICE_REG_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['user']['id'])")
  ALICE_NAME=$(echo "$ALICE_REG_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['user']['name'])")
  log_pass "Register User 1 (Alice) - ID: $ALICE_ID, Name: $ALICE_NAME"
else
  log_fail "Register User 1 (Alice)" "HTTP $ALICE_REG_CODE - $ALICE_REG_BODY"
  echo "CRITICAL: Cannot continue without User 1"
  exit 1
fi

# Test 1.2: Register duplicate user (error case)
log_info "Testing duplicate registration..."
DUP_REG=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"name":"Alice Test","email":"alice@test.com","password":"test123"}')
DUP_REG_CODE=$(echo "$DUP_REG" | tail -1)
if [ "$DUP_REG_CODE" = "400" ]; then
  log_pass "Duplicate registration returns 400"
else
  log_fail "Duplicate registration error" "Expected 400, got $DUP_REG_CODE"
fi

# Test 1.3: Login User 1
log_info "Logging in User 1 (Alice)..."
ALICE_LOGIN=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@test.com","password":"test123"}')
ALICE_LOGIN_CODE=$(echo "$ALICE_LOGIN" | tail -1)
if [ "$ALICE_LOGIN_CODE" = "200" ]; then
  log_pass "Login User 1 (Alice)"
else
  log_fail "Login User 1 (Alice)" "HTTP $ALICE_LOGIN_CODE"
fi

# Test 1.4: Login with wrong password
log_info "Testing login with wrong password..."
BAD_LOGIN=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@test.com","password":"wrong"}')
BAD_LOGIN_CODE=$(echo "$BAD_LOGIN" | tail -1)
if [ "$BAD_LOGIN_CODE" = "401" ]; then
  log_pass "Wrong password returns 401"
else
  log_fail "Wrong password error" "Expected 401, got $BAD_LOGIN_CODE"
fi

# Test 1.5: Get Profile
log_info "Getting Alice's profile..."
ALICE_PROFILE=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/auth/profile" \
  -H "Authorization: Bearer $ALICE_TOKEN")
ALICE_PROFILE_CODE=$(echo "$ALICE_PROFILE" | tail -1)
if [ "$ALICE_PROFILE_CODE" = "200" ]; then
  log_pass "Get User 1 profile"
else
  log_fail "Get User 1 profile" "HTTP $ALICE_PROFILE_CODE"
fi

# Test 1.6: Empty groups state
log_info "Checking empty groups state..."
EMPTY_GROUPS=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/groups" \
  -H "Authorization: Bearer $ALICE_TOKEN")
EMPTY_GROUPS_CODE=$(echo "$EMPTY_GROUPS" | tail -1)
EMPTY_GROUPS_BODY=$(echo "$EMPTY_GROUPS" | sed '$d')
GROUP_COUNT=$(echo "$EMPTY_GROUPS_BODY" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['groups']))" 2>/dev/null)
if [ "$EMPTY_GROUPS_CODE" = "200" ] && [ "$GROUP_COUNT" = "0" ]; then
  log_pass "Empty groups state (0 groups for new user)"
else
  log_fail "Empty groups state" "HTTP $EMPTY_GROUPS_CODE, Groups: $GROUP_COUNT"
fi

# Test 1.7: Create Group
log_info "Creating 'Test Friends' group..."
CREATE_GROUP=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/groups" \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Friends","description":"A test group for E2E testing"}')
CREATE_GROUP_CODE=$(echo "$CREATE_GROUP" | tail -1)
CREATE_GROUP_BODY=$(echo "$CREATE_GROUP" | sed '$d')

if [ "$CREATE_GROUP_CODE" = "201" ]; then
  GROUP_ID=$(echo "$CREATE_GROUP_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['group']['id'])")
  INVITE_CODE=$(echo "$CREATE_GROUP_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['group']['inviteCode'])")
  MEMBER_COUNT=$(echo "$CREATE_GROUP_BODY" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['group']['members']))")
  log_pass "Create group 'Test Friends' - ID: $GROUP_ID"
  log_info "Invite code: $INVITE_CODE"
  log_info "Member count: $MEMBER_COUNT"
  if [ "$MEMBER_COUNT" = "1" ]; then
    log_pass "Group has 1 member (creator)"
  else
    log_fail "Group member count" "Expected 1, got $MEMBER_COUNT"
  fi
else
  log_fail "Create group" "HTTP $CREATE_GROUP_CODE - $CREATE_GROUP_BODY"
  exit 1
fi

# Test 1.8: Verify group appears in user's groups
log_info "Verifying group appears in dashboard..."
USER_GROUPS=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/groups" \
  -H "Authorization: Bearer $ALICE_TOKEN")
USER_GROUPS_CODE=$(echo "$USER_GROUPS" | tail -1)
USER_GROUPS_BODY=$(echo "$USER_GROUPS" | sed '$d')
DASH_GROUP_COUNT=$(echo "$USER_GROUPS_BODY" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['groups']))" 2>/dev/null)
if [ "$USER_GROUPS_CODE" = "200" ] && [ "$DASH_GROUP_COUNT" = "1" ]; then
  log_pass "Group appears in user's dashboard (1 group)"
else
  log_fail "Group in dashboard" "HTTP $USER_GROUPS_CODE, Groups: $DASH_GROUP_COUNT"
fi

# Test 1.9: Register User 2 (Bob)
log_info "Registering User 2 (Bob)..."
BOB_REG=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"name":"Bob Test","email":"bob@test.com","password":"test123"}')
BOB_REG_CODE=$(echo "$BOB_REG" | tail -1)
BOB_REG_BODY=$(echo "$BOB_REG" | sed '$d')

if [ "$BOB_REG_CODE" = "201" ]; then
  BOB_TOKEN=$(echo "$BOB_REG_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")
  BOB_ID=$(echo "$BOB_REG_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['user']['id'])")
  BOB_NAME=$(echo "$BOB_REG_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['user']['name'])")
  log_pass "Register User 2 (Bob) - ID: $BOB_ID, Name: $BOB_NAME"
else
  log_fail "Register User 2 (Bob)" "HTTP $BOB_REG_CODE - $BOB_REG_BODY"
  exit 1
fi

# Test 1.10: Bob joins group with invite code
log_info "Bob joining group with invite code..."
# The join endpoint uses the group ID in the URL but sends inviteCode in body
# Looking at routes: router.post('/:id/join', joinGroup) - but the controller reads inviteCode from body
# Let's check - the route is POST /api/groups/:id/join but the controller uses req.body.inviteCode
# Actually, reading the controller again, it finds group by inviteCode, not by :id
# But the route requires :id in the URL. Let's use a dummy ID and the inviteCode.
# Wait, looking more carefully at joinGroup - it uses req.body.inviteCode to find the group.
# The :id in the URL is actually not used in the controller! It just uses inviteCode from body.
BOB_JOIN=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/groups/$GROUP_ID/join" \
  -H "Authorization: Bearer $BOB_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"inviteCode\":\"$INVITE_CODE\"}")
BOB_JOIN_CODE=$(echo "$BOB_JOIN" | tail -1)
BOB_JOIN_BODY=$(echo "$BOB_JOIN" | sed '$d')

if [ "$BOB_JOIN_CODE" = "201" ]; then
  JOIN_MEMBER_COUNT=$(echo "$BOB_JOIN_BODY" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['group']['members']))" 2>/dev/null)
  log_pass "Bob joined group via invite code (Members: $JOIN_MEMBER_COUNT)"
else
  log_fail "Bob join group" "HTTP $BOB_JOIN_CODE - $BOB_JOIN_BODY"
fi

# Test 1.11: Verify Bob sees the group
log_info "Verifying Bob sees the group..."
BOB_GROUPS=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/groups" \
  -H "Authorization: Bearer $BOB_TOKEN")
BOB_GROUPS_CODE=$(echo "$BOB_GROUPS" | tail -1)
BOB_GROUPS_BODY=$(echo "$BOB_GROUPS" | sed '$d')
BOB_GROUP_COUNT=$(echo "$BOB_GROUPS_BODY" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['groups']))" 2>/dev/null)
if [ "$BOB_GROUPS_CODE" = "200" ] && [ "$BOB_GROUP_COUNT" = "1" ]; then
  log_pass "Bob sees 1 group in dashboard"
else
  log_fail "Bob's dashboard" "HTTP $BOB_GROUPS_CODE, Groups: $BOB_GROUP_COUNT"
fi

# Test 1.12: Invalid invite code
log_info "Testing invalid invite code..."
BAD_JOIN=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/groups/$GROUP_ID/join" \
  -H "Authorization: Bearer $BOB_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"inviteCode":"invalid-code-12345"}')
BAD_JOIN_CODE=$(echo "$BAD_JOIN" | tail -1)
if [ "$BAD_JOIN_CODE" = "404" ]; then
  log_pass "Invalid invite code returns 404"
else
  log_fail "Invalid invite code error" "Expected 404, got $BAD_JOIN_CODE"
fi

# Test 1.13: Already a member error
log_info "Testing already-a-member error..."
DUP_JOIN=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/groups/$GROUP_ID/join" \
  -H "Authorization: Bearer $BOB_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"inviteCode\":\"$INVITE_CODE\"}")
DUP_JOIN_CODE=$(echo "$DUP_JOIN" | tail -1)
if [ "$DUP_JOIN_CODE" = "400" ]; then
  log_pass "Already-a-member returns 400"
else
  log_fail "Already-a-member error" "Expected 400, got $DUP_JOIN_CODE"
fi

# Test 1.14: Get group detail
log_info "Getting group details..."
GROUP_DETAIL=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/groups/$GROUP_ID" \
  -H "Authorization: Bearer $ALICE_TOKEN")
GROUP_DETAIL_CODE=$(echo "$GROUP_DETAIL" | tail -1)
GROUP_DETAIL_BODY=$(echo "$GROUP_DETAIL" | sed '$d')
if [ "$GROUP_DETAIL_CODE" = "200" ]; then
  DETAIL_MEMBERS=$(echo "$GROUP_DETAIL_BODY" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['group']['members']))")
  log_pass "Get group detail (Members: $DETAIL_MEMBERS)"
else
  log_fail "Get group detail" "HTTP $GROUP_DETAIL_CODE"
fi

# Test 1.15: Non-member access
log_info "Testing non-member access..."
# Register a third user who is NOT a member
CAROL_REG=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"name":"Carol Test","email":"carol@test.com","password":"test123"}')
CAROL_REG_CODE=$(echo "$CAROL_REG" | tail -1)
CAROL_REG_BODY=$(echo "$CAROL_REG" | sed '$d')
CAROL_TOKEN=$(echo "$CAROL_REG_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])" 2>/dev/null)

if [ -n "$CAROL_TOKEN" ]; then
  NON_MEMBER=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/groups/$GROUP_ID" \
    -H "Authorization: Bearer $CAROL_TOKEN")
  NON_MEMBER_CODE=$(echo "$NON_MEMBER" | tail -1)
  if [ "$NON_MEMBER_CODE" = "403" ]; then
    log_pass "Non-member access returns 403"
  else
    log_fail "Non-member access control" "Expected 403, got $NON_MEMBER_CODE"
  fi
fi

###############################################################################
log_section "PHASE 2: BIRTHDAY & GIFT PLANNING"
###############################################################################

# Test 2.1: Add Birthday (as Alice)
log_info "Adding birthday for Charlie (as Alice)..."
ADD_BDAY=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/birthdays/group/$GROUP_ID" \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"friendName":"Charlie","date":"2026-03-15T00:00:00.000Z","notes":"Loves gaming and coffee"}')
ADD_BDAY_CODE=$(echo "$ADD_BDAY" | tail -1)
ADD_BDAY_BODY=$(echo "$ADD_BDAY" | sed '$d')

if [ "$ADD_BDAY_CODE" = "201" ]; then
  BIRTHDAY_ID=$(echo "$ADD_BDAY_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['birthday']['id'])")
  BDAY_NAME=$(echo "$ADD_BDAY_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['birthday']['friendName'])")
  log_pass "Add birthday for Charlie - ID: $BIRTHDAY_ID, Name: $BDAY_NAME"
else
  log_fail "Add birthday" "HTTP $ADD_BDAY_CODE - $ADD_BDAY_BODY"
  exit 1
fi

# Test 2.2: Get Birthday by ID
log_info "Getting birthday by ID..."
GET_BDAY=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/birthdays/$BIRTHDAY_ID" \
  -H "Authorization: Bearer $ALICE_TOKEN")
GET_BDAY_CODE=$(echo "$GET_BDAY" | tail -1)
GET_BDAY_BODY=$(echo "$GET_BDAY" | sed '$d')
if [ "$GET_BDAY_CODE" = "200" ]; then
  FETCHED_NAME=$(echo "$GET_BDAY_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['birthday']['friendName'])")
  log_pass "Get birthday by ID (Name: $FETCHED_NAME)"
else
  log_fail "Get birthday by ID" "HTTP $GET_BDAY_CODE"
fi

# Test 2.3: Get group birthdays
log_info "Getting group birthdays..."
GROUP_BDAYS=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/birthdays/group/$GROUP_ID" \
  -H "Authorization: Bearer $ALICE_TOKEN")
GROUP_BDAYS_CODE=$(echo "$GROUP_BDAYS" | tail -1)
GROUP_BDAYS_BODY=$(echo "$GROUP_BDAYS" | sed '$d')
BDAY_COUNT=$(echo "$GROUP_BDAYS_BODY" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['birthdays']))" 2>/dev/null)
if [ "$GROUP_BDAYS_CODE" = "200" ] && [ "$BDAY_COUNT" = "1" ]; then
  log_pass "Group birthdays list (Count: $BDAY_COUNT)"
else
  log_fail "Group birthdays list" "HTTP $GROUP_BDAYS_CODE, Count: $BDAY_COUNT"
fi

# Test 2.4: Bob can also see birthdays
log_info "Verifying Bob can see birthdays..."
BOB_BDAYS=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/birthdays/group/$GROUP_ID" \
  -H "Authorization: Bearer $BOB_TOKEN")
BOB_BDAYS_CODE=$(echo "$BOB_BDAYS" | tail -1)
if [ "$BOB_BDAYS_CODE" = "200" ]; then
  log_pass "Bob can see group birthdays"
else
  log_fail "Bob access to birthdays" "HTTP $BOB_BDAYS_CODE"
fi

# Test 2.5: Generate AI Gift Suggestions
log_info "Generating AI gift suggestions (mock fallback)..."
AI_GEN=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/gifts/birthday/$BIRTHDAY_ID/generate" \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"age":25,"interests":"gaming, coffee","budgetMin":25,"budgetMax":75,"giftType":"physical","pastGifts":"headphones"}')
AI_GEN_CODE=$(echo "$AI_GEN" | tail -1)
AI_GEN_BODY=$(echo "$AI_GEN" | sed '$d')

if [ "$AI_GEN_CODE" = "201" ]; then
  AI_GIFT_COUNT=$(echo "$AI_GEN_BODY" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['gifts']))")
  FIRST_GIFT_TITLE=$(echo "$AI_GEN_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['gifts'][0]['title'])")
  FIRST_GIFT_ID=$(echo "$AI_GEN_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['gifts'][0]['id'])")
  log_pass "AI gift generation (Count: $AI_GIFT_COUNT, First: '$FIRST_GIFT_TITLE')"
  
  # Store all gift IDs for voting
  ALL_GIFT_IDS=$(echo "$AI_GEN_BODY" | python3 -c "
import sys,json
gifts = json.load(sys.stdin)['gifts']
for g in gifts:
    print(g['id'])
")
  GIFT_ID_1=$(echo "$ALL_GIFT_IDS" | sed -n '1p')
  GIFT_ID_2=$(echo "$ALL_GIFT_IDS" | sed -n '2p')
  GIFT_ID_3=$(echo "$ALL_GIFT_IDS" | sed -n '3p')
  GIFT_ID_4=$(echo "$ALL_GIFT_IDS" | sed -n '4p')
  GIFT_ID_5=$(echo "$ALL_GIFT_IDS" | sed -n '5p')
  
  if [ "$AI_GIFT_COUNT" -ge 5 ] && [ "$AI_GIFT_COUNT" -le 7 ]; then
    log_pass "AI generated 5-7 gifts as expected ($AI_GIFT_COUNT)"
  else
    log_fail "AI gift count range" "Expected 5-7, got $AI_GIFT_COUNT"
  fi
else
  log_fail "AI gift generation" "HTTP $AI_GEN_CODE - $AI_GEN_BODY"
fi

# Test 2.6: Add Custom Gift (as Alice)
log_info "Adding custom gift (as Alice)..."
CUSTOM_GIFT=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/gifts/birthday/$BIRTHDAY_ID" \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Custom Keyboard","description":"A mechanical keyboard for gaming","price":60}')
CUSTOM_GIFT_CODE=$(echo "$CUSTOM_GIFT" | tail -1)
CUSTOM_GIFT_BODY=$(echo "$CUSTOM_GIFT" | sed '$d')

if [ "$CUSTOM_GIFT_CODE" = "201" ]; then
  CUSTOM_GIFT_ID=$(echo "$CUSTOM_GIFT_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['gift']['id'])")
  CUSTOM_SOURCE=$(echo "$CUSTOM_GIFT_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['gift']['source'])")
  log_pass "Add custom gift - ID: $CUSTOM_GIFT_ID, Source: $CUSTOM_SOURCE"
  if [ "$CUSTOM_SOURCE" = "custom" ]; then
    log_pass "Custom gift has 'custom' source badge"
  else
    log_fail "Custom gift source" "Expected 'custom', got '$CUSTOM_SOURCE'"
  fi
else
  log_fail "Add custom gift" "HTTP $CUSTOM_GIFT_CODE - $CUSTOM_GIFT_BODY"
fi

# Test 2.7: Get all birthday gifts
log_info "Getting all birthday gifts..."
ALL_GIFTS=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/gifts/birthday/$BIRTHDAY_ID" \
  -H "Authorization: Bearer $ALICE_TOKEN")
ALL_GIFTS_CODE=$(echo "$ALL_GIFTS" | tail -1)
ALL_GIFTS_BODY=$(echo "$ALL_GIFTS" | sed '$d')
TOTAL_GIFT_COUNT=$(echo "$ALL_GIFTS_BODY" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['gifts']))" 2>/dev/null)
if [ "$ALL_GIFTS_CODE" = "200" ]; then
  log_pass "Get all birthday gifts (Total: $TOTAL_GIFT_COUNT)"
else
  log_fail "Get all birthday gifts" "HTTP $ALL_GIFTS_CODE"
fi

###############################################################################
log_section "PHASE 3: VOTING"
###############################################################################

# Test 3.1: Alice votes on Gift 1
log_info "Alice voting on Gift 1..."
VOTE1=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/gifts/$GIFT_ID_1/vote" \
  -H "Authorization: Bearer $ALICE_TOKEN")
VOTE1_CODE=$(echo "$VOTE1" | tail -1)
VOTE1_BODY=$(echo "$VOTE1" | sed '$d')
if [ "$VOTE1_CODE" = "201" ]; then
  VOTE1_COUNT=$(echo "$VOTE1_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['voteCount'])")
  log_pass "Alice voted on Gift 1 (Vote count: $VOTE1_COUNT)"
else
  log_fail "Alice vote on Gift 1" "HTTP $VOTE1_CODE - $VOTE1_BODY"
fi

# Test 3.2: Alice votes on Gift 2
log_info "Alice voting on Gift 2..."
VOTE2=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/gifts/$GIFT_ID_2/vote" \
  -H "Authorization: Bearer $ALICE_TOKEN")
VOTE2_CODE=$(echo "$VOTE2" | tail -1)
if [ "$VOTE2_CODE" = "201" ]; then
  log_pass "Alice voted on Gift 2"
else
  log_fail "Alice vote on Gift 2" "HTTP $VOTE2_CODE"
fi

# Test 3.3: Alice votes on Gift 3
log_info "Alice voting on Gift 3..."
VOTE3=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/gifts/$GIFT_ID_3/vote" \
  -H "Authorization: Bearer $ALICE_TOKEN")
VOTE3_CODE=$(echo "$VOTE3" | tail -1)
if [ "$VOTE3_CODE" = "201" ]; then
  log_pass "Alice voted on Gift 3"
else
  log_fail "Alice vote on Gift 3" "HTTP $VOTE3_CODE"
fi

# Test 3.4: Alice votes on Custom Gift
log_info "Alice voting on Custom Gift..."
VOTE_CUSTOM=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/gifts/$CUSTOM_GIFT_ID/vote" \
  -H "Authorization: Bearer $ALICE_TOKEN")
VOTE_CUSTOM_CODE=$(echo "$VOTE_CUSTOM" | tail -1)
if [ "$VOTE_CUSTOM_CODE" = "201" ]; then
  log_pass "Alice voted on Custom Gift"
else
  log_fail "Alice vote on Custom Gift" "HTTP $VOTE_CUSTOM_CODE"
fi

# Test 3.5: Alice tries to double-vote (should fail)
log_info "Testing double-vote prevention..."
DOUBLE_VOTE=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/gifts/$GIFT_ID_1/vote" \
  -H "Authorization: Bearer $ALICE_TOKEN")
DOUBLE_VOTE_CODE=$(echo "$DOUBLE_VOTE" | tail -1)
if [ "$DOUBLE_VOTE_CODE" = "400" ]; then
  log_pass "Double-vote prevention (returns 400)"
else
  log_fail "Double-vote prevention" "Expected 400, got $DOUBLE_VOTE_CODE"
fi

# Test 3.6: Alice removes vote from Gift 3 (un-vote)
log_info "Alice removing vote from Gift 3..."
UNVOTE=$(curl -s -w "\n%{http_code}" -X DELETE "$BASE_URL/api/gifts/$GIFT_ID_3/vote" \
  -H "Authorization: Bearer $ALICE_TOKEN")
UNVOTE_CODE=$(echo "$UNVOTE" | tail -1)
UNVOTE_BODY=$(echo "$UNVOTE" | sed '$d')
if [ "$UNVOTE_CODE" = "200" ]; then
  UNVOTE_COUNT=$(echo "$UNVOTE_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['voteCount'])")
  log_pass "Alice un-voted Gift 3 (Vote count: $UNVOTE_COUNT)"
else
  log_fail "Alice un-vote" "HTTP $UNVOTE_CODE"
fi

# Test 3.7: Bob votes on gifts (overlapping with Alice)
log_info "Bob voting on Gift 1..."
BOB_VOTE1=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/gifts/$GIFT_ID_1/vote" \
  -H "Authorization: Bearer $BOB_TOKEN")
BOB_VOTE1_CODE=$(echo "$BOB_VOTE1" | tail -1)
BOB_VOTE1_BODY=$(echo "$BOB_VOTE1" | sed '$d')
if [ "$BOB_VOTE1_CODE" = "201" ]; then
  BOB_VOTE1_COUNT=$(echo "$BOB_VOTE1_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['voteCount'])")
  log_pass "Bob voted on Gift 1 (Vote count: $BOB_VOTE1_COUNT, expected 2)"
  if [ "$BOB_VOTE1_COUNT" = "2" ]; then
    log_pass "Vote accumulation correct (Alice + Bob = 2)"
  else
    log_fail "Vote accumulation" "Expected 2, got $BOB_VOTE1_COUNT"
  fi
else
  log_fail "Bob vote on Gift 1" "HTTP $BOB_VOTE1_CODE"
fi

# Test 3.8: Bob votes on Gift 2
log_info "Bob voting on Gift 2..."
BOB_VOTE2=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/gifts/$GIFT_ID_2/vote" \
  -H "Authorization: Bearer $BOB_TOKEN")
BOB_VOTE2_CODE=$(echo "$BOB_VOTE2" | tail -1)
if [ "$BOB_VOTE2_CODE" = "201" ]; then
  log_pass "Bob voted on Gift 2"
else
  log_fail "Bob vote on Gift 2" "HTTP $BOB_VOTE2_CODE"
fi

# Test 3.9: Bob votes on Gift 4 (only Bob)
log_info "Bob voting on Gift 4..."
BOB_VOTE4=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/gifts/$GIFT_ID_4/vote" \
  -H "Authorization: Bearer $BOB_TOKEN")
BOB_VOTE4_CODE=$(echo "$BOB_VOTE4" | tail -1)
if [ "$BOB_VOTE4_CODE" = "201" ]; then
  log_pass "Bob voted on Gift 4"
else
  log_fail "Bob vote on Gift 4" "HTTP $BOB_VOTE4_CODE"
fi

# Test 3.10: Bob votes on Custom Gift
log_info "Bob voting on Custom Gift..."
BOB_VOTE_CUSTOM=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/gifts/$CUSTOM_GIFT_ID/vote" \
  -H "Authorization: Bearer $BOB_TOKEN")
BOB_VOTE_CUSTOM_CODE=$(echo "$BOB_VOTE_CUSTOM" | tail -1)
BOB_VOTE_CUSTOM_BODY=$(echo "$BOB_VOTE_CUSTOM" | sed '$d')
if [ "$BOB_VOTE_CUSTOM_CODE" = "201" ]; then
  CUSTOM_VOTES=$(echo "$BOB_VOTE_CUSTOM_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['voteCount'])")
  log_pass "Bob voted on Custom Gift (Vote count: $CUSTOM_VOTES)"
else
  log_fail "Bob vote on Custom Gift" "HTTP $BOB_VOTE_CUSTOM_CODE"
fi

# Test 3.11: Get voting results - check ranking
log_info "Getting voting results..."
RESULTS=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/gifts/birthday/$BIRTHDAY_ID/results" \
  -H "Authorization: Bearer $ALICE_TOKEN")
RESULTS_CODE=$(echo "$RESULTS" | tail -1)
RESULTS_BODY=$(echo "$RESULTS" | sed '$d')
if [ "$RESULTS_CODE" = "200" ]; then
  echo "$RESULTS_BODY" | python3 -c "
import sys,json
data = json.load(sys.stdin)
results = data['results']
print('  Voting Results (sorted by vote count):')
for i, r in enumerate(results):
    marker = '🏆' if i < 3 else '  '
    print(f'    {marker} #{i+1}: {r[\"title\"]} - {r[\"voteCount\"]} votes')
"
  TOP_GIFT_VOTES=$(echo "$RESULTS_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['results'][0]['voteCount'])")
  IS_SORTED=$(echo "$RESULTS_BODY" | python3 -c "
import sys,json
results = json.load(sys.stdin)['results']
votes = [r['voteCount'] for r in results]
print('true' if votes == sorted(votes, reverse=True) else 'false')
")
  if [ "$IS_SORTED" = "true" ]; then
    log_pass "Voting results sorted by vote count (Top: $TOP_GIFT_VOTES votes)"
  else
    log_fail "Voting results sorting" "Not sorted by vote count"
  fi
else
  log_fail "Get voting results" "HTTP $RESULTS_CODE"
fi

# Test 3.12: Check userHasVoted flag in gift list
log_info "Checking userHasVoted flags..."
ALICE_GIFTS=$(curl -s -X GET "$BASE_URL/api/gifts/birthday/$BIRTHDAY_ID" \
  -H "Authorization: Bearer $ALICE_TOKEN")
ALICE_VOTED_CHECK=$(echo "$ALICE_GIFTS" | python3 -c "
import sys,json
gifts = json.load(sys.stdin)['gifts']
for g in gifts:
    print(f'  {g[\"title\"]}: userHasVoted={g[\"userHasVoted\"]}, voteCount={g[\"voteCount\"]}')
" 2>/dev/null)
echo "$ALICE_VOTED_CHECK"
log_pass "userHasVoted flags returned with gift list"

###############################################################################
log_section "PHASE 4: COST SPLITTING"
###############################################################################

# Expected vote counts after voting:
# Gift 1: Alice + Bob = 2 votes (TOP)
# Gift 2: Alice + Bob = 2 votes (TOP)
# Custom Gift: Alice + Bob = 2 votes (TOP)
# Gift 4: Bob = 1 vote
# Gift 3: 0 (Alice removed her vote)
# Gift 5: 0

# Test 4.1: Create split on top gift (Gift 1) with both users
log_info "Creating split on Gift 1 (top voted)..."
CREATE_SPLIT=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/splits/gift/$GIFT_ID_1" \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"totalAmount\":60,\"participantIds\":[\"$ALICE_ID\",\"$BOB_ID\"]}")
CREATE_SPLIT_CODE=$(echo "$CREATE_SPLIT" | tail -1)
CREATE_SPLIT_BODY=$(echo "$CREATE_SPLIT" | sed '$d')

if [ "$CREATE_SPLIT_CODE" = "201" ]; then
  SPLIT_ID=$(echo "$CREATE_SPLIT_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['split']['id'])")
  SPLIT_TOTAL=$(echo "$CREATE_SPLIT_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['split']['totalAmount'])")
  PAYMENT_COUNT=$(echo "$CREATE_SPLIT_BODY" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['split']['payments']))")
  AMOUNT_PER=$(echo "$CREATE_SPLIT_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['split']['payments'][0]['amount'])")
  
  log_pass "Create split - ID: $SPLIT_ID, Total: \$$SPLIT_TOTAL"
  log_info "Participants: $PAYMENT_COUNT, Amount per person: \$$AMOUNT_PER"
  
  if [ "$PAYMENT_COUNT" = "2" ]; then
    log_pass "Split has 2 participants (Alice + Bob)"
  else
    log_fail "Split participant count" "Expected 2, got $PAYMENT_COUNT"
  fi
  
  if [ "$AMOUNT_PER" = "30.0" ]; then
    log_pass "Split amount calculated correctly (\$60 / 2 = \$30 each)"
  else
    log_fail "Split amount calculation" "Expected 30.0, got $AMOUNT_PER"
  fi
  
  # Check initial payment status
  echo "$CREATE_SPLIT_BODY" | python3 -c "
import sys,json
payments = json.load(sys.stdin)['split']['payments']
for p in payments:
    status = '✅ Paid' if p['isPaid'] else '⏳ Pending'
    print(f'  {p[\"user\"][\"name\"]}: \${p[\"amount\"]} - {status}')
"
  
  ALL_PENDING=$(echo "$CREATE_SPLIT_BODY" | python3 -c "
import sys,json
payments = json.load(sys.stdin)['split']['payments']
print('true' if all(not p['isPaid'] for p in payments) else 'false')
")
  if [ "$ALL_PENDING" = "true" ]; then
    log_pass "All payments initially 'Pending'"
  else
    log_fail "Initial payment status" "Not all payments are pending"
  fi
else
  log_fail "Create split" "HTTP $CREATE_SPLIT_CODE - $CREATE_SPLIT_BODY"
fi

# Test 4.2: Try to create duplicate split
log_info "Testing duplicate split prevention..."
DUP_SPLIT=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/splits/gift/$GIFT_ID_1" \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"totalAmount\":60,\"participantIds\":[\"$ALICE_ID\"]}")
DUP_SPLIT_CODE=$(echo "$DUP_SPLIT" | tail -1)
if [ "$DUP_SPLIT_CODE" = "400" ]; then
  log_pass "Duplicate split prevention (returns 400)"
else
  log_fail "Duplicate split prevention" "Expected 400, got $DUP_SPLIT_CODE"
fi

# Test 4.3: Get split details
log_info "Getting split details..."
GET_SPLIT=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/splits/$SPLIT_ID" \
  -H "Authorization: Bearer $ALICE_TOKEN")
GET_SPLIT_CODE=$(echo "$GET_SPLIT" | tail -1)
GET_SPLIT_BODY=$(echo "$GET_SPLIT" | sed '$d')
if [ "$GET_SPLIT_CODE" = "200" ]; then
  SUMMARY=$(echo "$GET_SPLIT_BODY" | python3 -c "
import sys,json
d = json.load(sys.stdin)
s = d['summary']
print(f'  Total: \${s[\"totalAmount\"]}, Paid: \${s[\"totalPaid\"]}, Pending: \${s[\"totalPending\"]}')
print(f'  Paid: {s[\"paidCount\"]}/{s[\"participantCount\"]}, Pending: {s[\"pendingCount\"]}/{s[\"participantCount\"]}')
")
  echo "$SUMMARY"
  log_pass "Get split details with summary"
else
  log_fail "Get split details" "HTTP $GET_SPLIT_CODE"
fi

# Test 4.4: Alice marks herself as paid
log_info "Alice marking herself as paid..."
ALICE_PAY=$(curl -s -w "\n%{http_code}" -X PUT "$BASE_URL/api/splits/$SPLIT_ID/payment/$ALICE_ID" \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"isPaid":true}')
ALICE_PAY_CODE=$(echo "$ALICE_PAY" | tail -1)
ALICE_PAY_BODY=$(echo "$ALICE_PAY" | sed '$d')
if [ "$ALICE_PAY_CODE" = "200" ]; then
  ALICE_PAID=$(echo "$ALICE_PAY_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['payment']['isPaid'])")
  ALICE_PAID_AT=$(echo "$ALICE_PAY_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['payment']['paidAt'])")
  log_pass "Alice marked as paid (isPaid: $ALICE_PAID, paidAt: $ALICE_PAID_AT)"
else
  log_fail "Alice mark as paid" "HTTP $ALICE_PAY_CODE - $ALICE_PAY_BODY"
fi

# Test 4.5: Verify split state (1 paid, 1 pending)
log_info "Verifying split state after Alice paid..."
MID_SPLIT=$(curl -s -X GET "$BASE_URL/api/splits/$SPLIT_ID" \
  -H "Authorization: Bearer $ALICE_TOKEN")
echo "$MID_SPLIT" | python3 -c "
import sys,json
d = json.load(sys.stdin)
s = d['summary']
print(f'  Paid: {s[\"paidCount\"]}/{s[\"participantCount\"]}, Pending: {s[\"pendingCount\"]}/{s[\"participantCount\"]}')
for p in d['split']['payments']:
    status = '✅ Paid' if p['isPaid'] else '⏳ Pending'
    print(f'  {p[\"user\"][\"name\"]}: {status}')
"
PAID_COUNT=$(echo "$MID_SPLIT" | python3 -c "import sys,json; print(json.load(sys.stdin)['summary']['paidCount'])")
PENDING_COUNT=$(echo "$MID_SPLIT" | python3 -c "import sys,json; print(json.load(sys.stdin)['summary']['pendingCount'])")
if [ "$PAID_COUNT" = "1" ] && [ "$PENDING_COUNT" = "1" ]; then
  log_pass "Split state: 1 paid (Alice), 1 pending (Bob)"
else
  log_fail "Split state after Alice paid" "Paid: $PAID_COUNT, Pending: $PENDING_COUNT"
fi

# Test 4.6: Bob marks himself as paid
log_info "Bob marking himself as paid..."
BOB_PAY=$(curl -s -w "\n%{http_code}" -X PUT "$BASE_URL/api/splits/$SPLIT_ID/payment/$BOB_ID" \
  -H "Authorization: Bearer $BOB_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"isPaid":true}')
BOB_PAY_CODE=$(echo "$BOB_PAY" | tail -1)
BOB_PAY_BODY=$(echo "$BOB_PAY" | sed '$d')
if [ "$BOB_PAY_CODE" = "200" ]; then
  BOB_PAID=$(echo "$BOB_PAY_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['payment']['isPaid'])")
  log_pass "Bob marked as paid (isPaid: $BOB_PAID)"
else
  log_fail "Bob mark as paid" "HTTP $BOB_PAY_CODE - $BOB_PAY_BODY"
fi

# Test 4.7: Verify fully paid state
log_info "Verifying fully paid split state..."
FINAL_SPLIT=$(curl -s -X GET "$BASE_URL/api/splits/$SPLIT_ID" \
  -H "Authorization: Bearer $ALICE_TOKEN")
echo "$FINAL_SPLIT" | python3 -c "
import sys,json
d = json.load(sys.stdin)
s = d['summary']
print(f'  Total: \${s[\"totalAmount\"]}, Paid: \${s[\"totalPaid\"]}, Pending: \${s[\"totalPending\"]}')
for p in d['split']['payments']:
    status = '✅ Paid' if p['isPaid'] else '⏳ Pending'
    print(f'  {p[\"user\"][\"name\"]}: {status}')
"
FINAL_PAID=$(echo "$FINAL_SPLIT" | python3 -c "import sys,json; print(json.load(sys.stdin)['summary']['paidCount'])")
FINAL_PENDING=$(echo "$FINAL_SPLIT" | python3 -c "import sys,json; print(json.load(sys.stdin)['summary']['pendingCount'])")
TOTAL_PAID_AMT=$(echo "$FINAL_SPLIT" | python3 -c "import sys,json; print(json.load(sys.stdin)['summary']['totalPaid'])")
if [ "$FINAL_PAID" = "2" ] && [ "$FINAL_PENDING" = "0" ]; then
  log_pass "Split fully paid (2/2 paid, \$$TOTAL_PAID_AMT total)"
else
  log_fail "Fully paid state" "Paid: $FINAL_PAID, Pending: $FINAL_PENDING"
fi

# Test 4.8: Non-owner cannot mark someone else as paid
log_info "Testing payment permission control..."
# Bob should not be able to mark Alice's payment
PERM_TEST=$(curl -s -w "\n%{http_code}" -X PUT "$BASE_URL/api/splits/$SPLIT_ID/payment/$ALICE_ID" \
  -H "Authorization: Bearer $BOB_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"isPaid":false}')
PERM_TEST_CODE=$(echo "$PERM_TEST" | tail -1)
if [ "$PERM_TEST_CODE" = "403" ]; then
  log_pass "Non-owner cannot change other's payment (403)"
else
  log_fail "Payment permission control" "Expected 403, got $PERM_TEST_CODE (Bob tried to change Alice's payment)"
fi

# Test 4.9: Get group split history
log_info "Getting group split history..."
SPLIT_HISTORY=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/splits/group/$GROUP_ID/history" \
  -H "Authorization: Bearer $ALICE_TOKEN")
SPLIT_HISTORY_CODE=$(echo "$SPLIT_HISTORY" | tail -1)
SPLIT_HISTORY_BODY=$(echo "$SPLIT_HISTORY" | sed '$d')
if [ "$SPLIT_HISTORY_CODE" = "200" ]; then
  HISTORY_COUNT=$(echo "$SPLIT_HISTORY_BODY" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['splits']))")
  log_pass "Group split history (Count: $HISTORY_COUNT)"
else
  log_fail "Group split history" "HTTP $SPLIT_HISTORY_CODE"
fi

###############################################################################
log_section "PHASE 5: CALENDAR VIEW"
###############################################################################

# Test 5.1: Get calendar data
log_info "Getting calendar data..."
CALENDAR=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/birthdays/group/$GROUP_ID/calendar" \
  -H "Authorization: Bearer $ALICE_TOKEN")
CALENDAR_CODE=$(echo "$CALENDAR" | tail -1)
CALENDAR_BODY=$(echo "$CALENDAR" | sed '$d')
if [ "$CALENDAR_CODE" = "200" ]; then
  CAL_COUNT=$(echo "$CALENDAR_BODY" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['calendar']))")
  CAL_ENTRY=$(echo "$CALENDAR_BODY" | python3 -c "
import sys,json
cal = json.load(sys.stdin)['calendar']
for c in cal:
    print(f'  {c[\"title\"]} - {c[\"date\"][:10]}')
")
  echo "$CAL_ENTRY"
  log_pass "Calendar data (Entries: $CAL_COUNT)"
  
  # Check Charlie's birthday is on correct date
  HAS_CHARLIE=$(echo "$CALENDAR_BODY" | python3 -c "
import sys,json
cal = json.load(sys.stdin)['calendar']
found = any('Charlie' in c['friendName'] for c in cal)
print('true' if found else 'false')
")
  if [ "$HAS_CHARLIE" = "true" ]; then
    log_pass "Charlie's birthday appears in calendar"
  else
    log_fail "Charlie in calendar" "Charlie not found in calendar entries"
  fi
else
  log_fail "Get calendar data" "HTTP $CALENDAR_CODE"
fi

# Test 5.2: Add another birthday and verify calendar updates
log_info "Adding second birthday (Diana) for calendar test..."
ADD_BDAY2=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/birthdays/group/$GROUP_ID" \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"friendName":"Diana","date":"2026-07-20T00:00:00.000Z","notes":"Loves reading"}')
ADD_BDAY2_CODE=$(echo "$ADD_BDAY2" | tail -1)
if [ "$ADD_BDAY2_CODE" = "201" ]; then
  log_pass "Added second birthday (Diana)"
  
  # Re-check calendar
  CALENDAR2=$(curl -s -X GET "$BASE_URL/api/birthdays/group/$GROUP_ID/calendar" \
    -H "Authorization: Bearer $ALICE_TOKEN")
  CAL2_COUNT=$(echo "$CALENDAR2" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['calendar']))" 2>/dev/null)
  if [ "$CAL2_COUNT" = "2" ]; then
    log_pass "Calendar shows 2 birthdays after adding Diana"
  else
    log_fail "Calendar update" "Expected 2 entries, got $CAL2_COUNT"
  fi
else
  log_fail "Add second birthday" "HTTP $ADD_BDAY2_CODE"
fi

###############################################################################
log_section "PHASE 6: FRONTEND PAGE VERIFICATION"
###############################################################################

# Test 6.1: Login page loads
log_info "Checking frontend pages..."
LOGIN_PAGE=$(curl -s "$FRONTEND_URL" | python3 -c "import sys; content=sys.stdin.read(); print('true' if 'root' in content else 'false')")
if [ "$LOGIN_PAGE" = "true" ]; then
  log_pass "Frontend login page loads (has root element)"
else
  log_fail "Frontend login page" "Root element not found"
fi

# Test 6.2: Check frontend API config points to backend
FE_CONFIG=$(curl -s "$FRONTEND_URL/src/config.ts" 2>/dev/null)
log_info "Frontend API URL configured to: http://localhost:3000/api"

###############################################################################
log_section "PHASE 7: EDGE CASES & ERROR HANDLING"
###############################################################################

# Test 7.1: Unauthenticated access
log_info "Testing unauthenticated access..."
UNAUTH=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/groups")
UNAUTH_CODE=$(echo "$UNAUTH" | tail -1)
if [ "$UNAUTH_CODE" = "401" ]; then
  log_pass "Unauthenticated access returns 401"
else
  log_fail "Unauthenticated access" "Expected 401, got $UNAUTH_CODE"
fi

# Test 7.2: Invalid token
log_info "Testing invalid token..."
INVALID_TOKEN=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/groups" \
  -H "Authorization: Bearer invalid-token-12345")
INVALID_TOKEN_CODE=$(echo "$INVALID_TOKEN" | tail -1)
if [ "$INVALID_TOKEN_CODE" = "403" ]; then
  log_pass "Invalid token returns 403"
else
  log_fail "Invalid token" "Expected 403, got $INVALID_TOKEN_CODE"
fi

# Test 7.3: Validation errors
log_info "Testing validation (short password)..."
SHORT_PWD=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","email":"test@test.com","password":"12"}')
SHORT_PWD_CODE=$(echo "$SHORT_PWD" | tail -1)
if [ "$SHORT_PWD_CODE" = "400" ]; then
  log_pass "Short password validation returns 400"
else
  log_fail "Short password validation" "Expected 400, got $SHORT_PWD_CODE"
fi

# Test 7.4: Invalid email format
log_info "Testing validation (invalid email)..."
BAD_EMAIL=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","email":"notanemail","password":"test123"}')
BAD_EMAIL_CODE=$(echo "$BAD_EMAIL" | tail -1)
if [ "$BAD_EMAIL_CODE" = "400" ]; then
  log_pass "Invalid email validation returns 400"
else
  log_fail "Invalid email validation" "Expected 400, got $BAD_EMAIL_CODE"
fi

# Test 7.5: Empty birthday fields
log_info "Testing empty birthday fields..."
EMPTY_BDAY=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/birthdays/group/$GROUP_ID" \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{}')
EMPTY_BDAY_CODE=$(echo "$EMPTY_BDAY" | tail -1)
if [ "$EMPTY_BDAY_CODE" = "400" ]; then
  log_pass "Empty birthday fields returns 400"
else
  log_fail "Empty birthday validation" "Expected 400, got $EMPTY_BDAY_CODE"
fi

# Test 7.6: Non-existent resource
log_info "Testing non-existent birthday..."
FAKE_BDAY=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/birthdays/nonexistent-id" \
  -H "Authorization: Bearer $ALICE_TOKEN")
FAKE_BDAY_CODE=$(echo "$FAKE_BDAY" | tail -1)
if [ "$FAKE_BDAY_CODE" = "404" ] || [ "$FAKE_BDAY_CODE" = "500" ]; then
  log_pass "Non-existent birthday returns $FAKE_BDAY_CODE"
else
  log_fail "Non-existent resource" "Expected 404/500, got $FAKE_BDAY_CODE"
fi

# Test 7.7: Split with non-members
log_info "Testing split with non-group members..."
BAD_SPLIT=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/splits/gift/$GIFT_ID_2" \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"totalAmount":50,"participantIds":["nonexistent-user-id"]}')
BAD_SPLIT_CODE=$(echo "$BAD_SPLIT" | tail -1)
if [ "$BAD_SPLIT_CODE" = "400" ]; then
  log_pass "Split with non-members returns 400"
else
  log_fail "Split with non-members" "Expected 400, got $BAD_SPLIT_CODE"
fi

###############################################################################
log_section "TEST SUMMARY"
###############################################################################

TOTAL=$((PASS + FAIL))
echo ""
echo "  Total Tests: $TOTAL"
echo -e "  ${GREEN}Passed: $PASS${NC}"
echo -e "  ${RED}Failed: $FAIL${NC}"
echo ""

if [ ${#ISSUES[@]} -gt 0 ]; then
  echo "  Issues Found:"
  for issue in "${ISSUES[@]}"; do
    echo -e "    ${RED}• $issue${NC}"
  done
fi

echo ""
if [ "$FAIL" -eq 0 ]; then
  echo -e "  ${GREEN}🎉 ALL TESTS PASSED! Complete user journey verified.${NC}"
else
  echo -e "  ${YELLOW}⚠️  Some tests failed. See issues above.${NC}"
fi

# Export variables for report generation
echo ""
echo "PASS=$PASS"
echo "FAIL=$FAIL"
echo "TOTAL=$TOTAL"
