import type { PPTXElement } from "@shared/conversion-types";
import { TimelineStrategy } from "./patterns/timeline-strategy";
import { GridStrategy } from "./patterns/grid-strategy";
import { IconRowStrategy } from "./patterns/icon-row-strategy";
import { ListStrategy } from "./patterns/list-strategy";
import { PatternStrategy, DetectedPattern } from "./patterns/types";

export class LayoutPatternDetector {
  private strategies: PatternStrategy[] = [
    new ListStrategy(),      // Lists first (most specific)
    new GridStrategy(),      // Grid before Timeline (buttons are grid, not timeline)
    new IconRowStrategy(),
    new TimelineStrategy(),  // Timeline last (most specific, least common)
  ];

  private stats = {
    scannedGroups: 0,
    detected: [] as string[],
    corrections: 0
  };

  // ★ FIX: Limit recursion depth to prevent infinite loops
  private maxDepth = 10;
  private processedIds = new Set<string>();

  public process(rootElements: PPTXElement[]): void {
    console.log("\n[Sieve] 🕵️‍♂️ Starting Semantic Layout Analysis...");
    this.stats = { scannedGroups: 0, detected: [], corrections: 0 };
    this.processedIds.clear();

    this.traverse(rootElements, 0);
    
    // ★ FIX: Compact summary log instead of per-iteration logs
    if (this.stats.scannedGroups > 0 || this.stats.detected.length > 0) {
      console.log(`[Sieve] ✅ Complete: ${this.stats.scannedGroups} groups, ${this.stats.detected.length} patterns`);
      if (this.stats.detected.length > 0) {
        const uniquePatterns = [...new Set(this.stats.detected)];
        console.log(`[Sieve] 🧩 Applied: ${uniquePatterns.join(", ")}`);
      }
    }
  }

  private traverse(elements: PPTXElement[], depth: number): void {
    // ★ FIX: Prevent infinite recursion
    if (depth > this.maxDepth) {
      console.warn(`[Sieve] ⚠️ Max recursion depth reached`);
      return;
    }

    if (!elements || elements.length === 0) return;

    // ★ FIX: Create unique key for this element set to prevent re-processing
    const groupKey = elements.map(e => e.id).sort().join('|');
    if (this.processedIds.has(groupKey)) {
      return;
    }
    this.processedIds.add(groupKey);

    if (elements.length >= 2) {
      this.stats.scannedGroups++;
      
      // Filter out already-processed elements
      const unprocessed = elements.filter(el => !(el as any)._patternProcessed);
      
      if (unprocessed.length >= 2) {
        for (const strategy of this.strategies) {
          const pattern = strategy.detect(unprocessed);
          
          if (pattern && pattern.confidence >= 0.85) {
            // ★ FIX: Only log once per pattern, not per recursion level
            console.log(`[Sieve] ⭐ ${pattern.type.toUpperCase()}: ${pattern.elements.length} items (${(pattern.confidence * 100).toFixed(0)}%)`);
            
            strategy.normalize(pattern);
            this.stats.detected.push(pattern.type);
            
            // Mark elements as processed
            pattern.elements.forEach(el => {
              (el as any)._patternProcessed = true;
            });
            
            break; // One pattern per group
          }
        }
      }
      
      // Apply snap alignment for unmatched elements
      this.applySnapAlignment(elements);
    }

    // Recurse into children
    elements.forEach(el => {
      if (el.children && el.children.length > 0 && !(el as any)._patternProcessed) {
        this.traverse(el.children, depth + 1);
      }
    });
  }

  /**
   * Generic Snap Alignment
   * Если элементы почти на одной линии (погрешность < 0.05"), выравниваем их идеально.
   */
  private applySnapAlignment(elements: PPTXElement[]): void {
      // Группируем по Y (Строки)
      const rows: { y: number, els: PPTXElement[] }[] = [];
      
      elements.forEach(el => {
          // Ищем существующую группу, куда этот элемент подходит
          const match = rows.find(r => Math.abs(r.y - el.position.y) < 0.05);
          if (match) {
              match.els.push(el);
              // Обновляем средний Y группы для точности
              match.y = (match.y * (match.els.length - 1) + el.position.y) / match.els.length;
          } else {
              rows.push({ y: el.position.y, els: [el] });
          }
      });

      // Применяем выравнивание
      let snappedCount = 0;
      rows.forEach(row => {
          if (row.els.length > 1) { // Только если в ряду больше 1 элемента
              row.els.forEach(el => {
                  if (Math.abs(el.position.y - row.y) > 0.001) {
                      el.position.y = row.y;
                      snappedCount++;
                  }
              });
          }
      });

      if (snappedCount > 0) {
          // console.log(`[Sieve] 🧲 Snapped ${snappedCount} elements to grid lines.`);
          this.stats.corrections += snappedCount;
      }
  }
}
