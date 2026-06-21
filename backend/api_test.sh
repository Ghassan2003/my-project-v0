#!/bin/bash
# Comprehensive API endpoint test script

BASE_URL="http://localhost:8000"
RESULTS_FILE="/tmp/api_test_results.txt"

# Clear previous results
> "$RESULTS_FILE"

echo "=========================================="
echo " Riadah ERP v0 - API Endpoint Test Suite"
echo "=========================================="
echo ""

# Function: test an endpoint
test_endpoint() {
    local method="$1"
    local url="$2"
    local auth="$3"
    local data="$4"
    local label="$5"
    
    local start_time=$(date +%s%N)
    local http_code
    local response
    
    if [ -n "$data" ]; then
        response=$(curl -s -o /tmp/api_response_body.txt -w "%{http_code}" \
            -X "$method" \
            -H "Content-Type: application/json" \
            $([ -n "$auth" ] && echo "-H \"Authorization: Bearer $auth\"" || echo "") \
            -d "$data" \
            "$BASE_URL$url" \
            --max-time 10 2>/dev/null)
    else
        response=$(curl -s -o /tmp/api_response_body.txt -w "%{http_code}" \
            -X "$method" \
            $([ -n "$auth" ] && echo "-H \"Authorization: Bearer $auth\"" || echo "") \
            "$BASE_URL$url" \
            --max-time 10 2>/dev/null)
    fi
    
    local end_time=$(date +%s%N)
    local elapsed=$(( (end_time - start_time) / 1000000 ))
    
    # Truncate response body for display
    local body=$(head -c 200 /tmp/api_response_body.txt 2>/dev/null)
    
    if [ "$response" = "000" ]; then
        echo "| $label | $method | TIMEOUT/CONN_ERR | - | ${elapsed}ms | Connection failed |" >> "$RESULTS_FILE"
        echo "  FAIL: $label $method$url - TIMEOUT/CONN_ERR (${elapsed}ms)"
    else
        echo "| $label | $method | $response | $([ -n "$auth" ] && echo "Yes" || echo "No") | ${elapsed}ms | ${body:0:80} |" >> "$RESULTS_FILE"
        if [ "$response" -ge 500 ] 2>/dev/null; then
            echo "  FAIL: $label $method$url - HTTP $response (${elapsed}ms) - $body"
        else
            echo "  OK:   $label $method$url - HTTP $response (${elapsed}ms)"
        fi
    fi
}

# ========================================
# Step 1: Get Auth Token
# ========================================
echo "=== Getting Auth Token ==="
TOKEN_RESPONSE=$(curl -s -X POST "$BASE_URL/api/v1/auth/login/" \
    -H "Content-Type: application/json" \
    -d '{"username":"admin","password":"admin123"}' \
    --max-time 10 2>/dev/null)

TOKEN=$(echo "$TOKEN_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('access',''))" 2>/dev/null)

if [ -z "$TOKEN" ]; then
    echo "WARNING: Could not extract access token. Response was:"
    echo "$TOKEN_RESPONSE"
    echo "Will test without auth token for 'with auth' tests too."
    echo ""
fi

echo "Token obtained: ${TOKEN:0:30}..."
echo ""

# ========================================
# Step 2: Test endpoints WITHOUT auth
# ========================================
echo "=== Testing endpoints WITHOUT auth ==="
echo ""

NO_AUTH_ENDPOINTS=(
    "GET:/api/v1/auth/profile/:Auth - Me"
    "GET:/api/v1/auth/users/:Users List"
    "GET:/api/v1/dashboard/stats/:Users Stats"
    "GET:/api/v1/sales/orders/:Sales Orders"
    "GET:/api/v1/sales/customers/:Sales Customers"
    "GET:/api/v1/sales/stats/:Sales Stats"
    "GET:/api/v1/projects/stats/:Projects Stats"
    "GET:/api/v1/projects/phases/:Projects Phases"
    "GET:/api/v1/projects/risks/:Projects Risks"
    "GET:/api/v1/projects/budget-items/:Budget Items"
    "GET:/api/v1/projects/time-entries/:Time Entries"
    "GET:/api/v1/projects/contracts/:Projects Contracts"
    "GET:/api/v1/projects/documents/:Project Documents"
    "GET:/api/v1/projects/milestones/:Milestones"
    "GET:/api/v1/projects/budget-stats/:Budget Stats"
    "GET:/api/v1/projects/risk-matrix/:Risk Matrix"
    "GET:/api/v1/projects/time-report/:Time Report"
    "GET:/api/v1/crm/stats/:CRM Stats"
    "GET:/api/v1/crm/tickets/:CRM Tickets"
    "GET:/api/v1/crm/sla-policies/:SLA Policies"
    "GET:/api/v1/crm/quotations/:Quotations"
    "GET:/api/v1/crm/commissions/:Commissions"
    "GET:/api/v1/crm/ticket-stats/:Ticket Stats"
    "GET:/api/v1/crm/commission-stats/:Commission Stats"
    "GET:/api/v1/crm/pipeline/funnel/:Pipeline Funnel"
    "GET:/api/v1/crm/sales-forecast/:Sales Forecast"
    "GET:/api/v1/pos/stats/:POS Stats"
    "GET:/api/v1/pos/price-lists/:Price Lists"
    "GET:/api/v1/pos/discount-rules/:Discount Rules"
    "GET:/api/v1/pos/promo-codes/:Promo Codes"
    "GET:/api/v1/pos/loyalty-programs/:Loyalty Programs"
    "GET:/api/v1/pos/tables/:POS Tables"
    "GET:/api/v1/pos/shifts/:POS Shifts"
    "GET:/api/v1/pos/installments/:Installments"
    "GET:/api/v1/accounting/accounts/:Accounting Accounts"
    "GET:/api/v1/accounting/stats/:Accounting Stats"
    "GET:/api/v1/accounting/entries/:Accounting Entries"
    "GET:/api/v1/hr/employees/:HR Employees"
    "GET:/api/v1/hr/departments/:HR Departments"
    "GET:/api/v1/hr/stats/:HR Stats"
    "GET:/api/v1/purchases/orders/:Purchase Orders"
    "GET:/api/v1/purchases/suppliers/:Suppliers"
    "GET:/api/v1/purchases/stats/:Purchase Stats"
    "GET:/api/v1/invoicing/:Invoices"
    "GET:/api/v1/invoicing/stats/:Invoicing Stats"
    "GET:/api/v1/analytics/forecast/sales/:Analytics Forecasting"
    "GET:/api/v1/analytics/anomalies/:Analytics Anomalies"
    "GET:/api/v1/chatbot/conversations/:Chatbot Conversations"
    "GET:/api/v1/notifications/:Notifications"
    "GET:/api/v1/documents/:Documents"
    "GET:/api/v1/payments/transactions/:Payments"
)

for entry in "${NO_AUTH_ENDPOINTS[@]}"; do
    IFS=':' read -r METHOD URL LABEL <<< "$entry"
    test_endpoint "$METHOD" "$URL" "" "" "$LABEL"
done

echo ""

# ========================================
# Step 3: Test endpoints WITH auth
# ========================================
echo "=== Testing endpoints WITH auth ==="
echo ""

AUTH_ENDPOINTS=(
    "GET:/api/v1/auth/profile/:Auth - Me"
    "GET:/api/v1/auth/users/:Users List"
    "GET:/api/v1/dashboard/stats/:Users Stats"
    "GET:/api/v1/sales/orders/:Sales Orders"
    "GET:/api/v1/sales/customers/:Sales Customers"
    "GET:/api/v1/sales/stats/:Sales Stats"
    "GET:/api/v1/projects/stats/:Projects Stats"
    "GET:/api/v1/projects/phases/:Projects Phases"
    "GET:/api/v1/projects/risks/:Projects Risks"
    "GET:/api/v1/projects/budget-items/:Budget Items"
    "GET:/api/v1/projects/time-entries/:Time Entries"
    "GET:/api/v1/projects/contracts/:Projects Contracts"
    "GET:/api/v1/projects/documents/:Project Documents"
    "GET:/api/v1/projects/milestones/:Milestones"
    "GET:/api/v1/projects/budget-stats/:Budget Stats"
    "GET:/api/v1/projects/risk-matrix/:Risk Matrix"
    "GET:/api/v1/projects/time-report/:Time Report"
    "GET:/api/v1/crm/stats/:CRM Stats"
    "GET:/api/v1/crm/tickets/:CRM Tickets"
    "GET:/api/v1/crm/sla-policies/:SLA Policies"
    "GET:/api/v1/crm/quotations/:Quotations"
    "GET:/api/v1/crm/commissions/:Commissions"
    "GET:/api/v1/crm/ticket-stats/:Ticket Stats"
    "GET:/api/v1/crm/commission-stats/:Commission Stats"
    "GET:/api/v1/crm/pipeline/funnel/:Pipeline Funnel"
    "GET:/api/v1/crm/sales-forecast/:Sales Forecast"
    "GET:/api/v1/pos/stats/:POS Stats"
    "GET:/api/v1/pos/price-lists/:Price Lists"
    "GET:/api/v1/pos/discount-rules/:Discount Rules"
    "GET:/api/v1/pos/promo-codes/:Promo Codes"
    "GET:/api/v1/pos/loyalty-programs/:Loyalty Programs"
    "GET:/api/v1/pos/tables/:POS Tables"
    "GET:/api/v1/pos/shifts/:POS Shifts"
    "GET:/api/v1/pos/installments/:Installments"
    "GET:/api/v1/accounting/accounts/:Accounting Accounts"
    "GET:/api/v1/accounting/stats/:Accounting Stats"
    "GET:/api/v1/accounting/entries/:Accounting Entries"
    "GET:/api/v1/hr/employees/:HR Employees"
    "GET:/api/v1/hr/departments/:HR Departments"
    "GET:/api/v1/hr/stats/:HR Stats"
    "GET:/api/v1/purchases/orders/:Purchase Orders"
    "GET:/api/v1/purchases/suppliers/:Suppliers"
    "GET:/api/v1/purchases/stats/:Purchase Stats"
    "GET:/api/v1/invoicing/:Invoices"
    "GET:/api/v1/invoicing/stats/:Invoicing Stats"
    "GET:/api/v1/analytics/forecast/sales/:Analytics Forecasting"
    "GET:/api/v1/analytics/anomalies/:Analytics Anomalies"
    "GET:/api/v1/chatbot/conversations/:Chatbot Conversations"
    "GET:/api/v1/notifications/:Notifications"
    "GET:/api/v1/documents/:Documents"
    "GET:/api/v1/payments/transactions/:Payments"
)

for entry in "${AUTH_ENDPOINTS[@]}"; do
    IFS=':' read -r METHOD URL LABEL <<< "$entry"
    test_endpoint "$METHOD" "$URL" "$TOKEN" "" "$LABEL"
done

echo ""

# ========================================
# Step 4: CRUD Tests
# ========================================
echo "=== CRUD Tests ==="
echo ""

# POST chatbot message
test_endpoint "POST" "/api/v1/chatbot/chat/" "$TOKEN" '{"message":"مرحبا"}' "Chatbot POST"

# POST project phase (empty data)
test_endpoint "POST" "/api/v1/projects/phases/" "$TOKEN" '{}' "Phase POST empty"

# POST project phase (with data)
test_endpoint "POST" "/api/v1/projects/phases/" "$TOKEN" '{"name":"Test Phase","project":1}' "Phase POST with data"

# POST ticket (empty data)
test_endpoint "POST" "/api/v1/crm/tickets/" "$TOKEN" '{}' "Ticket POST empty"

# POST ticket (with data)
test_endpoint "POST" "/api/v1/crm/tickets/" "$TOKEN" '{"subject":"Test Ticket","priority":"medium"}' "Ticket POST with data"

# POST price list (empty data)
test_endpoint "POST" "/api/v1/pos/price-lists/" "$TOKEN" '{}' "PriceList POST empty"

# POST price list (with data)
test_endpoint "POST" "/api/v1/pos/price-lists/" "$TOKEN" '{"name":"Test Price List"}' "PriceList POST with data"

echo ""

# ========================================
# Step 5: Error Handling Tests
# ========================================
echo "=== Error Handling Tests ==="
echo ""

test_endpoint "GET" "/api/v1/nonexistent/" "" "" "Nonexistent endpoint"
test_endpoint "DELETE" "/api/v1/sales/orders/" "" "" "Invalid method DELETE"
test_endpoint "POST" "/api/v1/projects/phases/" "" '{}' "POST without auth"
test_endpoint "GET" "/api/v1/projects/999999/" "$TOKEN" "" "Invalid project ID"
test_endpoint "GET" "/api/v1/auth/users/999999/" "$TOKEN" "" "Invalid user ID"
test_endpoint "POST" "/api/v1/auth/login/" "" '{"username":"bad","password":"bad"}' "Login bad credentials"

echo ""

# ========================================
# Print summary table
# ========================================
echo "=========================================="
echo " RESULTS TABLE"
echo "=========================================="
echo "| Endpoint | Method | HTTP Status | Auth | Time | Notes |"
echo "|----------|--------|-------------|------|------|-------|"
cat "$RESULTS_FILE"
echo ""

# Count results
TOTAL=$(wc -l < "$RESULTS_FILE")
FAILS=$(grep -c "FAIL\|5[0-9][0-9]" "$RESULTS_FILE" 2>/dev/null || echo 0)
echo "Total tests: $TOTAL"
echo "Failures/Errors: $FAILS"
echo ""

echo "=========================================="
echo " DONE"
echo "=========================================="
