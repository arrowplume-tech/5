import type { PPTXElement, ParsedElement } from "@shared/conversion-types";

export interface StackingContext {
  id: string;
  zIndex: number;
  elements: PPTXElement[];
  children: StackingContext[];
}

export interface ZIndexAnalysis {
  maxDepth: number;
  totalContexts: number;
  reorderedElements: number;
}

export class ZIndexProcessor {
  private contextIdCounter = 0;
  private analysis: ZIndexAnalysis = {
    maxDepth: 0,
    totalContexts: 0,
    reorderedElements: 0,
  };

  process(elements: PPTXElement[]): { elements: PPTXElement[]; analysis: ZIndexAnalysis } {
    this.analysis = {
      maxDepth: 0,
      totalContexts: 0,
      reorderedElements: 0,
    };

    const result = this.processElements(elements, 0);
    return { elements: result, analysis: this.analysis };
  }

  private processElements(elements: PPTXElement[], depth: number): PPTXElement[] {
    if (!elements || elements.length === 0) return elements;

    const withZIndex = elements.map(el => ({
      element: el,
      zIndex: this.extractZIndex(el),
      hasStackingContext: this.hasStackingContext(el),
    }));

    const sorted = withZIndex.sort((a, b) => {
      if (a.hasStackingContext && !b.hasStackingContext) return 1;
      if (!a.hasStackingContext && b.hasStackingContext) return -1;
      return a.zIndex - b.zIndex;
    });

    let reordered = 0;
    for (let i = 0; i < elements.length; i++) {
      if (elements[i].id !== sorted[i].element.id) {
        reordered++;
      }
    }
    this.analysis.reorderedElements += reordered;

    return sorted.map(item => {
      const processed = { ...item.element };
      (processed.styles as any).zIndex = item.zIndex;

      if (processed.children && processed.children.length > 0) {
        processed.children = this.processElements(processed.children, depth + 1);
      }

      return processed;
    });
  }

  private extractZIndex(element: PPTXElement): number {
    const styles = element.styles as any;
    
    if (styles.zIndex !== undefined) {
      const z = parseInt(styles.zIndex);
      if (!isNaN(z)) return z;
    }

    if (element.type === 'text') return 100;
    if (element.type === 'image') return 50;
    if (element.type === 'table') return 30;
    if (element.type === 'rect' || element.type === 'roundRect') {
      if (element.styles.fill) return 10;
      return 0;
    }

    return 0;
  }

  private hasStackingContext(element: PPTXElement): boolean {
    const styles = element.styles as any;

    if (styles.zIndex !== undefined && styles.zIndex !== 'auto') {
      return true;
    }

    if (styles.opacity !== undefined && parseFloat(styles.opacity) < 1) {
      return true;
    }

    if (styles.transform && styles.transform !== 'none') {
      return true;
    }

    if (styles.position === 'fixed' || styles.position === 'sticky') {
      return true;
    }

    if (styles.mixBlendMode && styles.mixBlendMode !== 'normal') {
      return true;
    }

    if (styles.filter && styles.filter !== 'none') {
      return true;
    }

    if (styles.isolation === 'isolate') {
      return true;
    }

    if (styles.willChange === 'transform') {
      return true;
    }

    return false;
  }

  buildStackingTree(elements: PPTXElement[]): StackingContext {
    const root: StackingContext = {
      id: 'root',
      zIndex: 0,
      elements: [],
      children: [],
    };

    this.buildTree(elements, root, 0);
    return root;
  }

  private buildTree(elements: PPTXElement[], parent: StackingContext, depth: number): void {
    if (depth > this.analysis.maxDepth) {
      this.analysis.maxDepth = depth;
    }

    for (const el of elements) {
      const zIndex = this.extractZIndex(el);

      if (this.hasStackingContext(el)) {
        this.analysis.totalContexts++;
        const newContext: StackingContext = {
          id: `ctx-${this.contextIdCounter++}`,
          zIndex,
          elements: [el],
          children: [],
        };
        parent.children.push(newContext);

        if (el.children && el.children.length > 0) {
          this.buildTree(el.children, newContext, depth + 1);
        }
      } else {
        parent.elements.push(el);

        if (el.children && el.children.length > 0) {
          this.buildTree(el.children, parent, depth);
        }
      }
    }

    parent.children.sort((a, b) => a.zIndex - b.zIndex);
    parent.elements.sort((a, b) => this.extractZIndex(a) - this.extractZIndex(b));
  }

  flattenStackingTree(root: StackingContext): PPTXElement[] {
    const result: PPTXElement[] = [];
    this.flattenRecursive(root, result);
    return result;
  }

  private flattenRecursive(context: StackingContext, result: PPTXElement[]): void {
    const allElements: Array<{ zIndex: number; item: PPTXElement | StackingContext }> = [
      ...context.elements.map(el => ({ zIndex: this.extractZIndex(el), item: el as PPTXElement | StackingContext })),
      ...context.children.map(ctx => ({ zIndex: ctx.zIndex, item: ctx as PPTXElement | StackingContext })),
    ];

    allElements.sort((a, b) => a.zIndex - b.zIndex);

    for (const { item } of allElements) {
      if ('type' in item) {
        result.push(item);
      } else {
        this.flattenRecursive(item as StackingContext, result);
      }
    }
  }
}

export function processZIndex(parsedElements: ParsedElement[]): Map<string, number> {
  const zIndexMap = new Map<string, number>();
  
  const extractRecursive = (elements: ParsedElement[], inheritedZ: number = 0) => {
    for (const el of elements) {
      const styles = el.styles as any;
      let currentZ = inheritedZ;
      
      if (styles.zIndex) {
        const z = parseInt(styles.zIndex);
        if (!isNaN(z)) {
          currentZ = z;
        }
      }
      
      zIndexMap.set(el.id, currentZ);
      
      if (el.children) {
        extractRecursive(el.children, currentZ);
      }
    }
  };
  
  extractRecursive(parsedElements);
  return zIndexMap;
}
