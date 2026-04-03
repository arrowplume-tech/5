import { ElementClassifier } from "../lib/element-classifier";
import type { ParsedElement } from "@shared/conversion-types";

/**
 * Test: Inline icon merging
 * Scenario: <h3><span>🔧</span> Заголовок</h3>
 * Expected: Icon should be merged into h3 text, not create separate element
 */

const testElement: ParsedElement = {
  id: "el-1",
  tagName: "h3",
  textContent: "Проблема 1: Частые операционные ремонты",
  styles: {
    color: "#15293F",
    fontSize: "20px",
    fontWeight: "700",
  },
  position: { x: 0.22, y: 0.22, width: 12.9, height: 0.31 },
  children: [
    {
      id: "el-4",
      tagName: "span",
      textContent: "️",
      styles: {
        color: "#FB8C00",
        fontSize: "24px",
        fontWeight: "700",
      },
      position: { x: 0.22, y: 0.22, width: 0.15, height: 0.31 },
      children: [],
    },
  ],
};

console.log("=== INLINE ICON MERGE TEST ===\n");
console.log("Input HTML structure:");
console.log("<h3>");
console.log("  <span>️</span>");
console.log("  Проблема 1: Частые операционные ремонты");
console.log("</h3>\n");

console.log("Before merge:");
console.log(`  h3 children: ${testElement.children.length}`);
console.log(`  h3 text: "${testElement.textContent}"\n`);

const classifier = new ElementClassifier();
const result = classifier["classify"]([testElement]);

console.log("\nAfter classification:");
console.log(`  Elements count: ${result.length}`);
console.log(`  Type: ${result[0].type}`);
console.log(`  Text: "${result[0].text}"`);
console.log(`  Children: ${result[0].children?.length || 0}`);

if (result[0].children && result[0].children.length > 0) {
  console.log("\n⚠️  WARNING: Icon span still exists as separate element!");
  console.log("   This will cause overlapping in PPTX!");
  result[0].children.forEach((child, idx) => {
    console.log(`   [${idx}] ${child.id} <${child.type}>: "${child.text}"`);
  });
} else {
  console.log("\n✅ SUCCESS: Icon has been merged into parent text!");
  console.log(`   Final text: "${result[0].text}"`);
}

console.log("\n=== TEST END ===");
