import type { PPTXElement, TextRun } from "@shared/conversion-types";

export interface OptimizationStats {
  removedEmptyElements: number;
  mergedTextRuns: number;
  simplifiedShapes: number;
  removedDuplicates: number;
  totalBefore: number;
  totalAfter: number;
}

export class ElementOptimizer {
  private stats: OptimizationStats = {
    removedEmptyElements: 0,
    mergedTextRuns: 0,
    simplifiedShapes: 0,
    removedDuplicates: 0,
    totalBefore: 0,
    totalAfter: 0,
  };

  optimize(elements: PPTXElement[]): { elements: PPTXElement[]; stats: OptimizationStats } {
    this.stats = {
      removedEmptyElements: 0,
      mergedTextRuns: 0,
      simplifiedShapes: 0,
      removedDuplicates: 0,
      totalBefore: this.countElements(elements),
      totalAfter: 0,
    };

    let result = this.removeEmptyElements(elements);
    result = this.mergeAdjacentTexts(result);
    result = this.simplifyShapes(result);
    result = this.removeDuplicates(result);
    result = this.sortByZIndex(result);
    result = this.optimizePositions(result);

    this.stats.totalAfter = this.countElements(result);

    console.log(`[Optimizer] 📊 Optimization complete: ${this.stats.totalBefore} → ${this.stats.totalAfter} elements`);
    console.log(`[Optimizer]    Removed empty: ${this.stats.removedEmptyElements}`);
    console.log(`[Optimizer]    Merged texts: ${this.stats.mergedTextRuns}`);
    console.log(`[Optimizer]    Simplified: ${this.stats.simplifiedShapes}`);
    console.log(`[Optimizer]    Duplicates: ${this.stats.removedDuplicates}`);

    return { elements: result, stats: this.stats };
  }

  private countElements(elements: PPTXElement[]): number {
    let count = 0;
    const traverse = (els: PPTXElement[]) => {
      els.forEach(el => {
        count++;
        if (el.children) traverse(el.children);
      });
    };
    traverse(elements);
    return count;
  }

  private removeEmptyElements(elements: PPTXElement[]): PPTXElement[] {
    return elements
      .filter(el => {
        if (el.type === 'skip') {
          this.stats.removedEmptyElements++;
          return false;
        }

        const hasText = el.text && el.text.trim().length > 0;
        const hasTextRuns = el.textRuns && el.textRuns.length > 0;
        const hasTableData = el.tableData && el.tableData.rows.length > 0;
        const hasListItems = el.listItems && el.listItems.length > 0;
        const hasImage = el.type === 'image' && el.src;
        const hasVisualStyles = el.styles.fill || el.styles.line || el.styles.shadow;
        const hasChildren = el.children && el.children.length > 0;
        const hasValidSize = el.position.width > 0.01 && el.position.height > 0.01;

        if (!hasText && !hasTextRuns && !hasTableData && !hasListItems && 
            !hasImage && !hasVisualStyles && !hasChildren && !hasValidSize) {
          this.stats.removedEmptyElements++;
          return false;
        }

        return true;
      })
      .map(el => ({
        ...el,
        children: el.children ? this.removeEmptyElements(el.children) : undefined,
      }));
  }

  private mergeAdjacentTexts(elements: PPTXElement[]): PPTXElement[] {
    const result: PPTXElement[] = [];
    let i = 0;

    while (i < elements.length) {
      const current = elements[i];

      if (current.type === 'text' && current.text && !current.textRuns) {
        const merged: PPTXElement = { ...current };
        const runs: TextRun[] = [{ text: current.text }];
        let lastY = current.position.y;
        let lastHeight = current.position.height;
        let j = i + 1;

        while (j < elements.length) {
          const next = elements[j];
          if (next.type !== 'text' || !next.text || next.textRuns) break;

          const sameLine = Math.abs(next.position.y - lastY) < 0.1;
          const adjacent = Math.abs(next.position.x - (current.position.x + current.position.width)) < 0.1;

          if (sameLine || adjacent) {
            runs.push({ text: next.text });
            current.position.width += next.position.width + 0.05;
            if (next.position.y + next.position.height > lastY + lastHeight) {
              current.position.height = next.position.y + next.position.height - current.position.y;
            }
            this.stats.mergedTextRuns++;
            j++;
          } else {
            break;
          }
        }

        if (runs.length > 1) {
          merged.text = runs.map(r => r.text).join(' ');
          merged.textRuns = runs;
        }

        result.push(merged);
        i = j;
      } else {
        result.push({
          ...current,
          children: current.children ? this.mergeAdjacentTexts(current.children) : undefined,
        });
        i++;
      }
    }

    return result;
  }

  private simplifyShapes(elements: PPTXElement[]): PPTXElement[] {
    return elements.map(el => {
      const simplified = { ...el };

      if (simplified.type === 'roundRect') {
        const borderRadius = simplified.styles.borderRadius || 0;
        const minDimension = Math.min(simplified.position.width, simplified.position.height);
        
        if (borderRadius > minDimension * 0.4) {
          simplified.type = 'ellipse';
          this.stats.simplifiedShapes++;
          console.log(`[Optimizer] 🔄 roundRect → ellipse (borderRadius: ${borderRadius}")`);
        }
      }

      if (simplified.type === 'rect' || simplified.type === 'roundRect') {
        if (simplified.position.width < 0.1 || simplified.position.height < 0.1) {
          simplified.type = 'line';
          this.stats.simplifiedShapes++;
        }
      }

      if (simplified.children) {
        simplified.children = this.simplifyShapes(simplified.children);
      }

      return simplified;
    });
  }

  private removeDuplicates(elements: PPTXElement[]): PPTXElement[] {
    const seen = new Map<string, PPTXElement>();

    return elements.filter(el => {
      const key = this.getElementKey(el);
      
      if (seen.has(key)) {
        const existing = seen.get(key)!;
        const posDiff = Math.abs(el.position.x - existing.position.x) +
                       Math.abs(el.position.y - existing.position.y);
        const sizeDiff = Math.abs(el.position.width - existing.position.width) +
                        Math.abs(el.position.height - existing.position.height);

        if (posDiff < 0.05 && sizeDiff < 0.05) {
          this.stats.removedDuplicates++;
          return false;
        }
      }

      seen.set(key, el);
      return true;
    }).map(el => ({
      ...el,
      children: el.children ? this.removeDuplicates(el.children) : undefined,
    }));
  }

  private getElementKey(el: PPTXElement): string {
    const text = el.text || '';
    const type = el.type;
    const fill = typeof el.styles.fill === 'string' ? el.styles.fill : '';
    return `${type}:${text.substring(0, 20)}:${fill}`;
  }

  private sortByZIndex(elements: PPTXElement[]): PPTXElement[] {
    return elements.map(el => {
      if (el.children && el.children.length > 0) {
        const sortedChildren = [...el.children].sort((a, b) => {
          const aZ = (a.styles as any).zIndex || 0;
          const bZ = (b.styles as any).zIndex || 0;
          return aZ - bZ;
        });
        return { ...el, children: this.sortByZIndex(sortedChildren) };
      }
      return el;
    });
  }

  private optimizePositions(elements: PPTXElement[]): PPTXElement[] {
    const OFFSET_THRESHOLD = 0.01;
    
    return elements.map(el => {
      const optimized = { ...el };

      if (optimized.position.x < OFFSET_THRESHOLD && optimized.position.x > -OFFSET_THRESHOLD) {
        optimized.position = { ...optimized.position, x: 0 };
      }
      if (optimized.position.y < OFFSET_THRESHOLD && optimized.position.y > -OFFSET_THRESHOLD) {
        optimized.position = { ...optimized.position, y: 0 };
      }

      if (optimized.children) {
        optimized.children = this.optimizePositions(optimized.children);
      }

      return optimized;
    });
  }

  findOverlappingElements(elements: PPTXElement[]): Array<{ el1: PPTXElement; el2: PPTXElement; overlap: number }> {
    const overlaps: Array<{ el1: PPTXElement; el2: PPTXElement; overlap: number }> = [];

    for (let i = 0; i < elements.length; i++) {
      for (let j = i + 1; j < elements.length; j++) {
        const el1 = elements[i];
        const el2 = elements[j];

        const overlap = this.calculateOverlap(el1.position, el2.position);
        if (overlap > 0.5) {
          overlaps.push({ el1, el2, overlap });
        }
      }
    }

    return overlaps;
  }

  private calculateOverlap(
    pos1: { x: number; y: number; width: number; height: number },
    pos2: { x: number; y: number; width: number; height: number }
  ): number {
    const x1 = Math.max(pos1.x, pos2.x);
    const y1 = Math.max(pos1.y, pos2.y);
    const x2 = Math.min(pos1.x + pos1.width, pos2.x + pos2.width);
    const y2 = Math.min(pos1.y + pos1.height, pos2.y + pos2.height);

    if (x2 <= x1 || y2 <= y1) return 0;

    const overlapArea = (x2 - x1) * (y2 - y1);
    const area1 = pos1.width * pos1.height;
    const area2 = pos2.width * pos2.height;
    const minArea = Math.min(area1, area2);

    return minArea > 0 ? overlapArea / minArea : 0;
  }
}
