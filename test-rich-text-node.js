#!/usr/bin/env node

/**
 * Test script for rich text formatting support
 * Tests: bold, italic, underline, and combined formatting
 */

import fs from 'fs';
import fetch from 'node-fetch';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const API_URL = 'http://localhost:5000/api/convert';
const TEST_HTML_FILE = path.join(__dirname, 'test-rich-text.html');
const OUTPUT_FILE = path.join(__dirname, 'output-rich-text.pptx');

async function runTest() {
  try {
    console.log('🧪 Rich Text Formatting Test');
    console.log('============================\n');

    // Check if server is running
    console.log('1️⃣  Checking if server is running...');
    try {
      const healthCheck = await fetch(API_URL.replace('/api/convert', '/health'));
      if (!healthCheck.ok) {
        console.log('⚠️  Server health check returned:', healthCheck.status);
      } else {
        console.log('✅ Server is running\n');
      }
    } catch (err) {
      console.log('⚠️  Could not reach server at', API_URL);
      console.log('   Make sure to run: npm run dev\n');
    }

    // Read test HTML
    console.log('2️⃣  Reading test HTML file...');
    if (!fs.existsSync(TEST_HTML_FILE)) {
      console.error('❌ Test file not found:', TEST_HTML_FILE);
      process.exit(1);
    }
    const htmlContent = fs.readFileSync(TEST_HTML_FILE, 'utf8');
    console.log('✅ HTML file loaded (' + htmlContent.length + ' bytes)\n');

    // Send conversion request
    console.log('3️⃣  Sending conversion request...');
    const payload = {
      html: htmlContent,
      options: {
        slideWidth: 13.333,
        slideHeight: 7.5,
        preserveImages: true,
        optimizeShapes: true,
        mergeTextBoxes: false,
        useBrowserLayout: true
      }
    };

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      console.error('❌ Server returned error:', response.status);
      const text = await response.text();
      console.error('Response:', text);
      process.exit(1);
    }

    console.log('✅ Conversion request successful\n');

    // Save PPTX file
    console.log('4️⃣  Saving PPTX file...');
    const buffer = await response.buffer();
    fs.writeFileSync(OUTPUT_FILE, buffer);
    const stats = fs.statSync(OUTPUT_FILE);
    console.log('✅ PPTX file saved:', OUTPUT_FILE);
    console.log('   File size:', (stats.size / 1024).toFixed(1), 'KB\n');

    console.log('✨ Test completed successfully!');
    console.log('Open the PPTX file to verify text formatting is preserved:\n');
    console.log('  - Bold text should appear in bold');
    console.log('  - Italic text should appear in italic');
    console.log('  - Underlined text should appear underlined');
    console.log('  - Mixed formatting should work correctly\n');
    console.log('File location:', OUTPUT_FILE);

  } catch (error) {
    console.error('❌ Test failed with error:');
    console.error(error.message);
    if (error.response) {
      console.error('Response status:', error.response.status);
    }
    process.exit(1);
  }
}

runTest();
