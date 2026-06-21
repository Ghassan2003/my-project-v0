#!/bin/bash
# Complete API test for Riadah ERP v0 - fixed auth header
set -o pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

# Kill old server
pkill -f "manage.py runserver" 2>/dev/null
sleep 1

# Start server
python manage.py runserver 0.0.0.0:8000 > /tmp/django_test2.log 2>&1 &
SERVER_PID=$!
sleep 10

# Verify server is up
CHECK=$(curl -s -o /dev/null -w "%{http_code}" --max-time 3 http://localhost:8000/api/v1/auth/login/ 2>/dev/null)
if [ "$CHECK" = "000" ]; then
    echo "SERVER_FAILED"
    cat /tmp/django_test2.log
    exit 1
fi
echo "SERVER_UP"

# Get auth token
TOKEN=$(curl -s --max-time 10 -X POST http://localhost:8000/api/v1/auth/login/ \
    -H "Content-Type: application/json" \
    -d '{"username":"admin","password":"admin123"}' | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('access',''))" 2>/dev/null)

if [ -z "$TOKEN" ]; then
    echo "TOKEN_FAILED"
else
    echo "TOKEN_OK:${TOKEN:0:30}"
fi

# Save token to file for curl to read
echo "Bearer $TOKEN" > /tmp/auth_token.txt

# Test function - use separate curl commands for auth vs no-auth
test_ep_noauth() {
    local label="$1" method="$2" url="$3" data="$4"
    local start end ms http_code tmpf
    start=$(date +%s%N)
    tmpf=$(mktemp)
    
    if [ -n "$data" ]; then
        http_code=$(curl -s -o "$tmpf" -w "%{http_code}" --max-time 8 \
            -X "$method" -H "Content-Type: application/json" \
            -d "$data" "http://localhost:8000$url" 2>/dev/null || echo "000")
    else
        http_code=$(curl -s -o "$tmpf" -w "%{http_code}" --max-time 8 \
            -X "$method" "http://localhost:8000$url" 2>/dev/null || echo "000")
    fi
    
    end=$(date +%s%N)
    ms=$(( (end - start) / 1000000 ))
    body=$(head -c 150 "$tmpf" 2>/dev/null | tr '\n' ' ')
    rm -f "$tmpf"
    
    printf "%s|%s|%s|%s|%s|%s\n" "$label" "$method" "$url" "$http_code" "${ms}ms" "$body"
}

test_ep_auth() {
    local label="$1" method="$2" url="$3" data="$4"
    local start end ms http_code tmpf
    start=$(date +%s%N)
    tmpf=$(mktemp)
    
    if [ -n "$data" ]; then
        http_code=$(curl -s -o "$tmpf" -w "%{http_code}" --max-time 8 \
            -X "$method" -H "Content-Type: application/json" \
            -H "Authorization: Bearer $TOKEN" \
            -d "$data" "http://localhost:8000$url" 2>/dev/null || echo "000")
    else
        http_code=$(curl -s -o "$tmpf" -w "%{http_code}" --max-time 8 \
            -X "$method" -H "Authorization: Bearer $TOKEN" \
            "http://localhost:8000$url" 2>/dev/null || echo "000")
    fi
    
    end=$(date +%s%N)
    ms=$(( (end - start) / 1000000 ))
    body=$(head -c 150 "$tmpf" 2>/dev/null | tr '\n' ' ')
    rm -f "$tmpf"
    
    printf "%s|%s|%s|%s|%s|%s\n" "$label" "$method" "$url" "$http_code" "${ms}ms" "$body"
}

echo ""
echo "=== SECTION 1: NO AUTH (should all be 401 except public endpoints) ==="
# --- Auth ---
test_ep_noauth "Auth Profile" GET "/api/v1/auth/profile/" ""
test_ep_noauth "User List" GET "/api/v1/auth/users/" ""
# --- Sales ---
test_ep_noauth "Sales Orders" GET "/api/v1/sales/orders/" ""
test_ep_noauth "Sales Customers" GET "/api/v1/sales/customers/" ""
test_ep_noauth "Sales Stats" GET "/api/v1/sales/stats/" ""
# --- Projects ---
test_ep_noauth "Projects Stats" GET "/api/v1/projects/stats/" ""
test_ep_noauth "Projects Phases" GET "/api/v1/projects/phases/" ""
test_ep_noauth "Projects Risks" GET "/api/v1/projects/risks/" ""
test_ep_noauth "Budget Items" GET "/api/v1/projects/budget-items/" ""
test_ep_noauth "Time Entries" GET "/api/v1/projects/time-entries/" ""
test_ep_noauth "Proj Contracts" GET "/api/v1/projects/contracts/" ""
test_ep_noauth "Proj Documents" GET "/api/v1/projects/documents/" ""
test_ep_noauth "Milestones" GET "/api/v1/projects/milestones/" ""
test_ep_noauth "Budget Stats" GET "/api/v1/projects/budget-stats/" ""
test_ep_noauth "Risk Matrix" GET "/api/v1/projects/risk-matrix/" ""
test_ep_noauth "Time Report" GET "/api/v1/projects/time-report/" ""
# --- CRM ---
test_ep_noauth "CRM Stats" GET "/api/v1/crm/stats/" ""
test_ep_noauth "CRM Tickets" GET "/api/v1/crm/tickets/" ""
test_ep_noauth "SLA Policies" GET "/api/v1/crm/sla-policies/" ""
test_ep_noauth "Quotations" GET "/api/v1/crm/quotations/" ""
test_ep_noauth "Commissions" GET "/api/v1/crm/commissions/" ""
test_ep_noauth "Ticket Stats" GET "/api/v1/crm/ticket-stats/" ""
test_ep_noauth "Commission Stats" GET "/api/v1/crm/commission-stats/" ""
test_ep_noauth "Pipeline Funnel" GET "/api/v1/crm/pipeline/funnel/" ""
test_ep_noauth "Sales Forecast" GET "/api/v1/crm/sales-forecast/" ""
# --- POS ---
test_ep_noauth "POS Stats" GET "/api/v1/pos/stats/" ""
test_ep_noauth "Price Lists" GET "/api/v1/pos/price-lists/" ""
test_ep_noauth "Discount Rules" GET "/api/v1/pos/discount-rules/" ""
test_ep_noauth "Promo Codes" GET "/api/v1/pos/promo-codes/" ""
test_ep_noauth "Loyalty Programs" GET "/api/v1/pos/loyalty-programs/" ""
test_ep_noauth "POS Tables" GET "/api/v1/pos/tables/" ""
test_ep_noauth "POS Shifts" GET "/api/v1/pos/shifts/" ""
test_ep_noauth "Installments" GET "/api/v1/pos/installments/" ""
# --- Accounting ---
test_ep_noauth "Acct Accounts" GET "/api/v1/accounting/accounts/" ""
test_ep_noauth "Acct Stats" GET "/api/v1/accounting/stats/" ""
test_ep_noauth "Acct Entries" GET "/api/v1/accounting/entries/" ""
# --- HR ---
test_ep_noauth "HR Employees" GET "/api/v1/hr/employees/" ""
test_ep_noauth "HR Departments" GET "/api/v1/hr/departments/" ""
test_ep_noauth "HR Stats" GET "/api/v1/hr/stats/" ""
# --- Purchases ---
test_ep_noauth "Purchase Orders" GET "/api/v1/purchases/orders/" ""
test_ep_noauth "Suppliers" GET "/api/v1/purchases/suppliers/" ""
test_ep_noauth "Purchase Stats" GET "/api/v1/purchases/stats/" ""
# --- Invoicing ---
test_ep_noauth "Invoices" GET "/api/v1/invoicing/" ""
test_ep_noauth "Invoicing Stats" GET "/api/v1/invoicing/stats/" ""
# --- Analytics ---
test_ep_noauth "Anomalies" GET "/api/v1/analytics/anomalies/" ""
test_ep_noauth "Run Forecast" POST "/api/v1/analytics/run-forecast/" "{}"
# --- Chatbot ---
test_ep_noauth "Chatbot Convos" GET "/api/v1/chatbot/conversations/" ""
# --- Notifications ---
test_ep_noauth "Notifications" GET "/api/v1/notifications/" ""
# --- Documents ---
test_ep_noauth "Documents" GET "/api/v1/documents/" ""
# --- Payments ---
test_ep_noauth "Payment Txns" GET "/api/v1/payments/transactions/" ""

echo ""
echo "=== SECTION 2: WITH AUTH (should be 200/201 for list views) ==="
# --- Auth ---
test_ep_auth "Auth Profile" GET "/api/v1/auth/profile/" ""
test_ep_auth "User List" GET "/api/v1/auth/users/" ""
# --- Sales ---
test_ep_auth "Sales Orders" GET "/api/v1/sales/orders/" ""
test_ep_auth "Sales Customers" GET "/api/v1/sales/customers/" ""
test_ep_auth "Sales Stats" GET "/api/v1/sales/stats/" ""
# --- Projects ---
test_ep_auth "Projects Stats" GET "/api/v1/projects/stats/" ""
test_ep_auth "Projects Phases" GET "/api/v1/projects/phases/" ""
test_ep_auth "Projects Risks" GET "/api/v1/projects/risks/" ""
test_ep_auth "Budget Items" GET "/api/v1/projects/budget-items/" ""
test_ep_auth "Time Entries" GET "/api/v1/projects/time-entries/" ""
test_ep_auth "Proj Contracts" GET "/api/v1/projects/contracts/" ""
test_ep_auth "Proj Documents" GET "/api/v1/projects/documents/" ""
test_ep_auth "Milestones" GET "/api/v1/projects/milestones/" ""
test_ep_auth "Budget Stats" GET "/api/v1/projects/budget-stats/" ""
test_ep_auth "Risk Matrix" GET "/api/v1/projects/risk-matrix/" ""
test_ep_auth "Time Report" GET "/api/v1/projects/time-report/" ""
# --- CRM ---
test_ep_auth "CRM Stats" GET "/api/v1/crm/stats/" ""
test_ep_auth "CRM Tickets" GET "/api/v1/crm/tickets/" ""
test_ep_auth "SLA Policies" GET "/api/v1/crm/sla-policies/" ""
test_ep_auth "Quotations" GET "/api/v1/crm/quotations/" ""
test_ep_auth "Commissions" GET "/api/v1/crm/commissions/" ""
test_ep_auth "Ticket Stats" GET "/api/v1/crm/ticket-stats/" ""
test_ep_auth "Commission Stats" GET "/api/v1/crm/commission-stats/" ""
test_ep_auth "Pipeline Funnel" GET "/api/v1/crm/pipeline/funnel/" ""
test_ep_auth "Sales Forecast" GET "/api/v1/crm/sales-forecast/" ""
# --- POS ---
test_ep_auth "POS Stats" GET "/api/v1/pos/stats/" ""
test_ep_auth "Price Lists" GET "/api/v1/pos/price-lists/" ""
test_ep_auth "Discount Rules" GET "/api/v1/pos/discount-rules/" ""
test_ep_auth "Promo Codes" GET "/api/v1/pos/promo-codes/" ""
test_ep_auth "Loyalty Programs" GET "/api/v1/pos/loyalty-programs/" ""
test_ep_auth "POS Tables" GET "/api/v1/pos/tables/" ""
test_ep_auth "POS Shifts" GET "/api/v1/pos/shifts/" ""
test_ep_auth "Installments" GET "/api/v1/pos/installments/" ""
# --- Accounting ---
test_ep_auth "Acct Accounts" GET "/api/v1/accounting/accounts/" ""
test_ep_auth "Acct Stats" GET "/api/v1/accounting/stats/" ""
test_ep_auth "Acct Entries" GET "/api/v1/accounting/entries/" ""
# --- HR ---
test_ep_auth "HR Employees" GET "/api/v1/hr/employees/" ""
test_ep_auth "HR Departments" GET "/api/v1/hr/departments/" ""
test_ep_auth "HR Stats" GET "/api/v1/hr/stats/" ""
# --- Purchases ---
test_ep_auth "Purchase Orders" GET "/api/v1/purchases/orders/" ""
test_ep_auth "Suppliers" GET "/api/v1/purchases/suppliers/" ""
test_ep_auth "Purchase Stats" GET "/api/v1/purchases/stats/" ""
# --- Invoicing ---
test_ep_auth "Invoices" GET "/api/v1/invoicing/" ""
test_ep_auth "Invoicing Stats" GET "/api/v1/invoicing/stats/" ""
# --- Analytics ---
test_ep_auth "Anomalies" GET "/api/v1/analytics/anomalies/" ""
test_ep_auth "Run Forecast" POST "/api/v1/analytics/run-forecast/" "{}"
# --- Chatbot ---
test_ep_auth "Chatbot Convos" GET "/api/v1/chatbot/conversations/" ""
test_ep_auth "Chatbot Chat" POST "/api/v1/chatbot/chat/" '{"message":"مرحبا"}'
# --- Notifications ---
test_ep_auth "Notifications" GET "/api/v1/notifications/" ""
# --- Documents ---
test_ep_auth "Documents" GET "/api/v1/documents/" ""
# --- Payments ---
test_ep_auth "Payment Txns" GET "/api/v1/payments/transactions/" ""

echo ""
echo "=== SECTION 3: CRUD OPERATIONS ==="
test_ep_auth "Phase POST empty" POST "/api/v1/projects/phases/" '{}'
test_ep_auth "Phase POST data" POST "/api/v1/projects/phases/" '{"name":"Test Phase","project":1}'
test_ep_auth "Ticket POST empty" POST "/api/v1/crm/tickets/" '{}'
test_ep_auth "Ticket POST data" POST "/api/v1/crm/tickets/" '{"subject":"Test Ticket","priority":"medium"}'
test_ep_auth "PriceList POST empty" POST "/api/v1/pos/price-lists/" '{}'
test_ep_auth "PriceList POST data" POST "/api/v1/pos/price-lists/" '{"name":"Test Price List"}'
test_ep_auth "SalesOrder POST empty" POST "/api/v1/sales/orders/create/" '{}'

echo ""
echo "=== SECTION 4: ERROR HANDLING ==="
test_ep_noauth "Nonexistent" GET "/api/v1/nonexistent/" ""
test_ep_noauth "Invalid method" DELETE "/api/v1/sales/orders/" ""
test_ep_noauth "Bad login" POST "/api/v1/auth/login/" '{"username":"bad","password":"bad"}'
test_ep_auth "Invalid proj ID" GET "/api/v1/projects/999999/" ""
test_ep_auth "Invalid user ID" GET "/api/v1/auth/users/999999/" ""
# Test wrong task-specified endpoints (404 expected)
test_ep_noauth "WRONG /api/v1/auth/me/" GET "/api/v1/auth/me/" ""
test_ep_noauth "WRONG /api/v1/users/users/" GET "/api/v1/users/users/" ""
test_ep_noauth "WRONG /api/v1/nonexistent/stats/" GET "/api/v1/nonexistent/stats/" ""
test_ep_noauth "WRONG /api/v1/invoicing/invoices/" GET "/api/v1/invoicing/invoices/" ""
test_ep_noauth "WRONG /api/v1/analytics/forecasting/" GET "/api/v1/analytics/forecasting/" ""
test_ep_noauth "WRONG /api/v1/documents/documents/" GET "/api/v1/documents/documents/" ""
test_ep_noauth "WRONG /api/v1/payments/payments/" GET "/api/v1/payments/payments/" ""
test_ep_noauth "WRONG /api/v1/nonexistent/crm-funnel/" GET "/api/v1/nonexistent/crm-funnel/" ""

# Kill server
kill $SERVER_PID 2>/dev/null
echo ""
echo "DONE"
