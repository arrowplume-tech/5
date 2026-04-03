import type { PPTXElement } from "@shared/conversion-types";
import type { PatternStrategy, DetectedPattern } from "./types";

export class IconRowStrategy implements PatternStrategy {
  detect(elements: PPTXElement[]): DetectedPattern | null {
    // ★ FIX: This strategy should ONLY detect icon + text pairs
    // where icon is a VISUAL element (ellipse, rect with small size, image)
    // NOT text + text pairs (that's a heading + description, not icon + text)
    
    if (elements.length < 2) return null;

    const pairs: { icon: PPTXElement; text: PPTXElement }[] = [];

    for (let i = 0; i < elements.length - 1; i++) {
      const el1 = elements[i];
      const el2 = elements[i + 1];

      // Check if el1 is an icon (small visual element, NOT text)
      const isIcon1 = this.isIconElement(el1);
      const isIcon2 = this.isIconElement(el2);
      
      // Check if el2 is text
      const isText1 = el1.type === 'text' && el1.text && el1.text.trim().length > 0;
      const isText2 = el2.type === 'text' && el2.text && el2.text.trim().length > 0;

      // ★ KEY FIX: Only match icon + text, NOT text + text
      // text + text is likely heading + description, not icon + label
      if (isIcon1 && isText2 && !isText1) {
        // el1 is icon, el2 is text
        const sameLine = Math.abs(el1.position.y - el2.position.y) < 0.3;
        const iconLeftOfText = el1.position.x < el2.position.x;
        
        if (sameLine && iconLeftOfText) {
          pairs.push({ icon: el1, text: el2 });
        }
      } else if (isIcon2 && isText1 && !isText2) {
        // el1 is text, el2 is icon (icon on right)
        const sameLine = Math.abs(el1.position.y - el2.position.y) < 0.3;
        
        if (sameLine) {
          pairs.push({ icon: el2, text: el1 });
        }
      }
      // ★ If both are text, DO NOT treat as icon-text pair
    }

    if (pairs.length === 0) return null;

    // Flatten to array of elements
    const allElements: PPTXElement[] = [];
    pairs.forEach(p => {
      if (!allElements.includes(p.icon)) allElements.push(p.icon);
      if (!allElements.includes(p.text)) allElements.push(p.text);
    });

    return {
      type: 'icon-text-row',
      elements: allElements,
      confidence: 0.85,
      metadata: { pairs }
    };
  }

  // ★ NEW: Helper to determine if element is an icon (small visual, not text)
  private isIconElement(el: PPTXElement): boolean {
    // Must NOT be a text element
    if (el.type === 'text') return false;
    
    // Must be a small visual element
    const isSmall = el.position.width < 0.5 && el.position.height < 0.5;
    const isVisual = el.type === 'ellipse' || el.type === 'rect' || el.type === 'roundRect';
    const hasVisualStyle = !!(el.styles?.fill || el.styles?.line);
    
    return isSmall && isVisual && hasVisualStyle;
  }

  normalize(pattern: DetectedPattern): void {
    const pairs = pattern.metadata?.pairs as { icon: PPTXElement; text: PPTXElement }[] | undefined;
    
    if (!pairs || pairs.length === 0) return;

    pairs.forEach(({ icon, text }) => {
      // Mark as processed
      (icon as any)._patternProcessed = true;
      (text as any)._patternProcessed = true;

      // Align icon and text vertically (center Y)
      const iconCenterY = icon.position.y + icon.position.height / 2;
      const textCenterY = text.position.y + text.position.height / 2;
      const targetY = Math.min(iconCenterY, textCenterY);

      // Align both to same Y
      icon.position.y = targetY - icon.position.height / 2;
      text.position.y = targetY - text.position.height / 2;

      // Ensure proper gap between icon and text
      const currentGap = text.position.x - (icon.position.x + icon.position.width);
      const desiredGap = 0.08; // 0.08" gap

      if (currentGap < desiredGap) {
        text.position.x = icon.position.x + icon.position.width + desiredGap;
      } else if (currentGap > desiredGap * 3) {
        // Too much gap, tighten
        text.position.x = icon.position.x + icon.position.width + desiredGap;
      }
    });

    console.log(`[Sieve] ✨ Aligned ${pairs.length} icon-text pairs`);
  }
}
