import { ElementClassifier } from "../lib/element-classifier";
import type { ParsedElement } from "@shared/conversion-types";

/**
 * Test: Table Trap Fix
 * 
 * PROBLEM: Complex layouts with lists, icons, and nested content were being
 * converted to native PPTX tables, which:
 * 1. Lost all child elements (lists, icons, headers)
 * 2. Rendered as empty or broken tables
 * 3. Prevented LayoutEngine and PatternDetector from working
 * 
 * SOLUTION: isComplexContent() method detects complex layouts and prevents
 * them from being converted to tables. They are instead rendered as regular
 * layout containers with recursive child classification.
 */

const classifier = new ElementClassifier();

// Test 1: Column layout with bullet list (COMPLEX - should NOT be table)
console.log("\n" + "=".repeat(80));
console.log("TEST 1: Column Layout with Bullet List");
console.log("=".repeat(80));

const complexLayout: ParsedElement = {
  id: "container-1",
  tagName: "div",
  textContent: "Column with List",
  styles: {},
  position: { x: 0, y: 0, width: 6, height: 4 },
  children: [
    // Column 1 - Title + List
    {
      id: "col-1",
      tagName: "div",
      textContent: "Features",
      styles: {},
      position: { x: 0, y: 0, width: 3, height: 4 },
      children: [
        {
          id: "title-1",
          tagName: "h2",
          textContent: "Key Features",
          styles: {},
          position: { x: 0, y: 0, width: 3, height: 0.5 },
          children: [],
        },
        {
          id: "list-1",
          tagName: "ul",
          textContent: "Item 1\nItem 2\nItem 3",
          styles: {},
          position: { x: 0, y: 0.5, width: 3, height: 3 },
          children: [
            {
              id: "li-1",
              tagName: "li",
              textContent: "Item 1",
              styles: {},
              position: { x: 0, y: 0.5, width: 3, height: 0.8 },
              children: [],
            },
            {
              id: "li-2",
              tagName: "li",
              textContent: "Item 2",
              styles: {},
              position: { x: 0, y: 1.3, width: 3, height: 0.8 },
              children: [],
            },
            {
              id: "li-3",
              tagName: "li",
              textContent: "Item 3",
              styles: {},
              position: { x: 0, y: 2.1, width: 3, height: 0.8 },
              children: [],
            },
          ],
        },
      ],
    },
    // Column 2 - Icon + text
    {
      id: "col-2",
      tagName: "div",
      textContent: "Icon Section",
      styles: {},
      position: { x: 3.2, y: 0, width: 3, height: 4 },
      children: [
        {
          id: "icon-1",
          tagName: "svg",
          textContent: "",
          styles: {},
          position: { x: 3.2, y: 0.5, width: 1, height: 1 },
          children: [],
        },
        {
          id: "text-1",
          tagName: "p",
          textContent: "Description text",
          styles: {},
          position: { x: 4.2, y: 0.5, width: 1.8, height: 1 },
          children: [],
        },
      ],
    },
  ],
};

console.log("\nInput structure:");
console.log("  Container (div)");
console.log("    ├─ Column 1");
console.log("    │  ├─ h2 (heading)");
console.log("    │  └─ ul (list)");
console.log("    │     ├─ li");
console.log("    │     ├─ li");
console.log("    │     └─ li");
console.log("    └─ Column 2");
console.log("       ├─ svg (icon)");
console.log("       └─ p (text)");

const result1 = classifier["classifyElement"](complexLayout);

console.log("\n📊 Classification Result:");
console.log(`  Type: ${result1.type}`);
console.log(`  Expected: "rect" (layout container) ❌ or "table" (broken) ✅`);

if (result1.type === "table") {
  console.log("\n❌ FAILED: Layout was converted to table!");
  console.log("   Children discarded: " + (result1.children === undefined ? "YES ❌" : "NO ✅"));
} else if (result1.type === "rect") {
  console.log("\n✅ PASSED: Layout preserved as rect container!");
  console.log(`   Children preserved: ${result1.children?.length || 0} children`);
  if (result1.children && result1.children.length > 0) {
    console.log("   Children can now be processed by LayoutEngine and PatternDetector!");
  }
} else {
  console.log(`\n⚠️  Unexpected type: ${result1.type}`);
}

// Test 2: Simple data table (SIMPLE - should still be table)
console.log("\n" + "=".repeat(80));
console.log("TEST 2: Simple Data Table (Should Remain Table)");
console.log("=".repeat(80));

const simpleTable: ParsedElement = {
  id: "table-container",
  tagName: "div",
  textContent: "Simple Table",
  styles: {},
  position: { x: 0, y: 0, width: 6, height: 2 },
  children: [
    // Row 1
    {
      id: "row-1",
      tagName: "div",
      textContent: "Name | Value",
      styles: { className: "table-row" },
      position: { x: 0, y: 0, width: 6, height: 0.8 },
      children: [
        {
          id: "cell-1-1",
          tagName: "div",
          textContent: "Name",
          styles: {},
          position: { x: 0, y: 0, width: 3, height: 0.8 },
          children: [],
        },
        {
          id: "cell-1-2",
          tagName: "div",
          textContent: "Value",
          styles: {},
          position: { x: 3, y: 0, width: 3, height: 0.8 },
          children: [],
        },
      ],
    },
    // Row 2
    {
      id: "row-2",
      tagName: "div",
      textContent: "Item 1 | 100",
      styles: { className: "table-row" },
      position: { x: 0, y: 0.8, width: 6, height: 0.8 },
      children: [
        {
          id: "cell-2-1",
          tagName: "div",
          textContent: "Item 1",
          styles: {},
          position: { x: 0, y: 0.8, width: 3, height: 0.8 },
          children: [],
        },
        {
          id: "cell-2-2",
          tagName: "div",
          textContent: "100",
          styles: {},
          position: { x: 3, y: 0.8, width: 3, height: 0.8 },
          children: [],
        },
      ],
    },
    // Row 3
    {
      id: "row-3",
      tagName: "div",
      textContent: "Item 2 | 200",
      styles: { className: "table-row" },
      position: { x: 0, y: 1.6, width: 6, height: 0.8 },
      children: [
        {
          id: "cell-3-1",
          tagName: "div",
          textContent: "Item 2",
          styles: {},
          position: { x: 0, y: 1.6, width: 3, height: 0.8 },
          children: [],
        },
        {
          id: "cell-3-2",
          tagName: "div",
          textContent: "200",
          styles: {},
          position: { x: 3, y: 1.6, width: 3, height: 0.8 },
          children: [],
        },
      ],
    },
  ],
};

console.log("\nInput structure:");
console.log("  Container (div) - 3 rows, 2 columns");
console.log("    ├─ Row 1: [Name] [Value]");
console.log("    ├─ Row 2: [Item 1] [100]");
console.log("    └─ Row 3: [Item 2] [200]");

const result2 = classifier["classifyElement"](simpleTable);

console.log("\n📊 Classification Result:");
console.log(`  Type: ${result2.type}`);
console.log(`  Expected: "table" ✅`);

if (result2.type === "table") {
  console.log("\n✅ PASSED: Simple table correctly identified!");
  console.log(`   Table structure: ${result2.tableData?.rows.length} rows, ${result2.tableData?.numCols} columns`);
} else {
  console.log(`\n❌ FAILED: Expected table, got ${result2.type}`);
}

// Test 3: Deeply nested structure (COMPLEX - should NOT be table)
console.log("\n" + "=".repeat(80));
console.log("TEST 3: Deeply Nested Structure");
console.log("=".repeat(80));

const deeplyNested: ParsedElement = {
  id: "deep-1",
  tagName: "div",
  textContent: "Deep",
  styles: {},
  position: { x: 0, y: 0, width: 4, height: 2 },
  children: [
    {
      id: "deep-2",
      tagName: "div",
      textContent: "Level 2",
      styles: {},
      position: { x: 0, y: 0, width: 4, height: 2 },
      children: [
        {
          id: "deep-3",
          tagName: "div",
          textContent: "Level 3",
          styles: {},
          position: { x: 0, y: 0, width: 4, height: 2 },
          children: [
            {
              id: "deep-4",
              tagName: "div",
              textContent: "Level 4",
              styles: {},
              position: { x: 0, y: 0, width: 4, height: 2 },
              children: [
                {
                  id: "deep-5",
                  tagName: "div",
                  textContent: "Level 5",
                  styles: {},
                  position: { x: 0, y: 0, width: 4, height: 2 },
                  children: [],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "deep-2b",
      tagName: "div",
      textContent: "Level 2b",
      styles: {},
      position: { x: 4.2, y: 0, width: 4, height: 2 },
      children: [],
    },
  ],
};

console.log("\nInput structure: 2 rows with deep nesting (depth > 3)");
const result3 = classifier["classifyElement"](deeplyNested);

console.log("\n📊 Classification Result:");
console.log(`  Type: ${result3.type}`);

if (result3.type === "table") {
  console.log("\n❌ FAILED: Deeply nested layout was converted to table!");
} else {
  console.log("\n✅ PASSED: Deeply nested layout preserved as container!");
}

// Summary
console.log("\n" + "=".repeat(80));
console.log("SUMMARY");
console.log("=".repeat(80));

const test1Pass = result1.type === "rect";
const test2Pass = result2.type === "table";
const test3Pass = result3.type !== "table";

console.log(`
Test 1 (Complex Layout with List): ${test1Pass ? "✅ PASS" : "❌ FAIL"}
Test 2 (Simple Data Table):         ${test2Pass ? "✅ PASS" : "❌ FAIL"}
Test 3 (Deeply Nested Layout):      ${test3Pass ? "✅ PASS" : "❌ FAIL"}

Overall: ${test1Pass && test2Pass && test3Pass ? "✅ ALL TESTS PASSED" : "❌ SOME TESTS FAILED"}

The Table Trap fix prevents complex layouts from being incorrectly converted to tables
while preserving the ability to detect and handle true data tables.
`);

console.log("=".repeat(80));
