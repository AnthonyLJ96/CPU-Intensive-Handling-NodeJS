#!/bin/bash

# Load test configuration
URL="http://localhost:3000/excel/upload"
FILE_PATH="./test_file.xlsx"
CONCURRENT=50  # Number of concurrent requests
TOTAL=500       # Total number of requests

echo "🚀 Starting test..."
echo "URL: $URL"
echo "File: $FILE_PATH"
echo "Concurrent requests: $CONCURRENT"
echo "Total requests: $TOTAL"
echo ""

# Check if file exists
if [ ! -f "$FILE_PATH" ]; then
    echo "❌ Error: File $FILE_PATH not found"
    exit 1
fi

# Function to send a single request
send_request() {
    local id=$1
    
    # Use curl's timing instead of bash date (macOS compatible)
    response=$(curl -s -w "\n%{http_code}\n%{time_total}" -X POST "$URL" \
        -F "file=@$FILE_PATH;type=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" \
        -H "Accept: application/json")
    
    local status=$(echo "$response" | tail -n 2 | head -n 1)
    local duration=$(echo "$response" | tail -n 1)
    
    echo "[$id] Status: $status | Time: ${duration}s"
}

export -f send_request
export URL FILE_PATH

# Run requests in parallel batches
echo "📊 Running load test..."
echo ""

seq 1 $TOTAL | xargs -n 1 -P $CONCURRENT bash -c 'send_request "$@"' _

echo ""
echo "✅ Load test completed!"
