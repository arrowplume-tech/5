#!/bin/bash

# Test script for rich text formatting

# Read the HTML file
HTML_FILE="test-rich-text.html"

if [ ! -f "$HTML_FILE" ]; then
    echo "Error: $HTML_FILE not found"
    exit 1
fi

HTML_CONTENT=$(cat "$HTML_FILE")

# Escape newlines for JSON
JSON_HTML=$(echo "$HTML_CONTENT" | jq -Rs .)

# Create the request payload
PAYLOAD=$(jq -n --arg html "$HTML_CONTENT" '{html: $html, options: {slideWidth: 13.333, slideHeight: 7.5}}')

echo "Testing rich text conversion..."
echo ""
echo "Request:"
echo "$PAYLOAD" | jq .
echo ""

# Send request to server
curl -X POST http://localhost:5000/api/convert \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD" \
  -o "output-rich-text.pptx" \
  -v

if [ -f "output-rich-text.pptx" ]; then
    echo ""
    echo "✅ PPTX file created: output-rich-text.pptx"
    ls -lh output-rich-text.pptx
else
    echo ""
    echo "❌ Failed to create PPTX file"
    exit 1
fi
