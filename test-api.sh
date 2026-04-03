#!/bin/bash

# Read test HTML file
HTML=$(cat /Users/oleg/Desktop/333/PastedSlideShot/test-conversion.html)

# Send to API
curl -X POST http://localhost:5000/api/convert \
  -H "Content-Type: application/json" \
  -d "{
    \"html\": \"$HTML\",
    \"options\": {
      \"slideWidth\": 13.333,
      \"slideHeight\": 7.5,
      \"preserveImages\": true,
      \"optimizeShapes\": true,
      \"mergeTextBoxes\": false,
      \"useBrowserLayout\": true
    }
  }" \
  --output /Users/oleg/Desktop/333/PastedSlideShot/test-output.pptx \
  --silent

echo "✅ PPTX file saved to: /Users/oleg/Desktop/333/PastedSlideShot/test-output.pptx"
