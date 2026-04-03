import { JSDOM } from "jsdom";
import type { ParsedElement, ComputedStyles, ElementPosition } from "@shared/conversion-types";

// Constants for size estimation in fallback mode
const PPI = 96; // Pixels per inch
const CHAR_WIDTH_AVG = 8; // Average character width in pixels
const LINE_HEIGHT_AVG = 20; // Average line height in pixels
const BLOCK_MARGIN_V = 10; // Vertical margin for block elements (px)
const INLINE_INDENT = 20; // Indentation for nested elements (px)

interface FlowState {
  currentY: number; // Current Y position in flow (pixels)
  paddingLeft: number; // Current left padding/indent (pixels)
}

export class HTMLParser {
  private dom: JSDOM;
  private elementIdCounter = 0;
  private documentWidth = 1280; // Slide width in pixels (13.33" * 96)

  constructor(html: string) {
    // Wrap HTML if it's a fragment
    const fullHtml = html.includes("<!DOCTYPE") ? html : `
      <!DOCTYPE html>
      <html>
        <head><style>body { font-family: Arial; font-size: 16px; margin: 0; padding: 0; }</style></head>
        <body>${html}</body>
      </html>
    `;
    this.dom = new JSDOM(fullHtml);
  }

  parse(): ParsedElement[] {
    const body = this.dom.window.document.body;
    // Start from top of slide with initial padding
    const flowState: FlowState = { currentY: 20, paddingLeft: 20 };
    
    console.log("[HTMLParser] Starting vertical flow parsing (fallback mode)");
    const result = this.processNode(body, flowState);
    console.log(`[HTMLParser] Parsed ${result.length} root elements in fallback mode`);
    
    return result;
  }

  /**
   * Recursively processes nodes, building them in a vertical flow.
   * This approach doesn't try to replicate complex CSS positioning,
   * but instead builds a simple, readable list of elements stacked vertically.
   */
  private processNode(element: Element, flowState: FlowState): ParsedElement[] {
    const result: ParsedElement[] = [];
    const styles = this.extractBasicStyles(element);
    const tagName = element.tagName.toLowerCase();
    
    // 1. Determine if element is block or inline (simplified)
    const isBlock = this.isBlockElement(tagName, styles.display);
    
    // Skip hidden elements
    if (styles.display === 'none' || styles.opacity === '0') {
      return [];
    }

    // 2. Extract direct text content (only immediate text nodes)
    const ownText = this.getDirectTextContent(element);
    
    // 3. Estimate dimensions based on content
    let estimatedHeight = 0;
    let estimatedWidth = this.documentWidth - flowState.paddingLeft - 20; // Right padding

    if (ownText && ownText.length > 0) {
      // Rough height estimation
      const charsPerLine = Math.max(1, Math.floor(estimatedWidth / CHAR_WIDTH_AVG));
      const lines = Math.ceil(ownText.length / charsPerLine) || 1;
      estimatedHeight = lines * LINE_HEIGHT_AVG;
    }
    
    // Add top margin for block elements
    if (isBlock) {
      flowState.currentY += BLOCK_MARGIN_V;
    }

    // 4. Create element if it has visible content (text, background, border, or border-radius with children)
    const currentY = flowState.currentY;
    const currentX = flowState.paddingLeft;
    const hasVisibleContent = ownText || styles.backgroundColor || styles.borderWidth || styles.borderRadius;
    
    if (hasVisibleContent) {
      // Set minimum height for containers
      const displayHeight = estimatedHeight > 0 ? estimatedHeight : (isBlock ? 20 : 0);
      
      const parsedEl: ParsedElement = {
        id: `el-${this.elementIdCounter++}`,
        tagName,
        textContent: ownText,
        styles,
        position: {
          x: currentX / PPI,
          y: currentY / PPI,
          width: Math.max(0.1, estimatedWidth / PPI), // Minimum width to avoid zero-width elements
          height: Math.max(0.1, displayHeight / PPI)  // Minimum height
        },
        children: []
      };
      
      result.push(parsedEl);
      
      // Move Y cursor down for block elements with text
      if (isBlock && ownText) {
        flowState.currentY += displayHeight;
      }

      console.log(
        `[HTMLParser] Created element: <${tagName}> id=${parsedEl.id} ` +
        `text="${ownText.substring(0, 30)}${ownText.length > 30 ? '...' : ''}" ` +
        `pos=(${(currentX/PPI).toFixed(2)}", ${(currentY/PPI).toFixed(2)}") ` +
        `size=(${(estimatedWidth/PPI).toFixed(2)}", ${(displayHeight/PPI).toFixed(2)}")`
      );
    }

    // 5. Process children
    const children = Array.from(element.children);
    if (children.length > 0) {
      // Increase indentation for nested elements
      const oldPadding = flowState.paddingLeft;
      flowState.paddingLeft += INLINE_INDENT;
      
      const childElements: ParsedElement[] = [];
      
      for (const child of children) {
        // Skip non-visual elements
        if (this.shouldSkipElement(child)) {
          continue;
        }
        const processedChildren = this.processNode(child, flowState);
        childElements.push(...processedChildren);
      }

      // Attach children to last element if it exists, otherwise return as siblings
      if (result.length > 0 && childElements.length > 0) {
        result[result.length - 1].children = childElements;
      } else if (childElements.length > 0) {
        result.push(...childElements);
      }
      
      // Restore indentation
      flowState.paddingLeft = oldPadding;
    }

    // Add bottom margin for block elements
    if (isBlock && result.length > 0) {
      flowState.currentY += BLOCK_MARGIN_V;
    }

    return result;
  }

  private isBlockElement(tagName: string, display?: string): boolean {
    if (display === 'block' || display === 'flex' || display === 'grid') return true;
    if (display === 'inline') return false;
    
    const blockTags = [
      'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li', 'section', 'article', 'header', 'footer',
      'table', 'tr', 'td', 'th', 'thead', 'tbody', 'hr'
    ];
    return blockTags.includes(tagName);
  }

  private extractBasicStyles(element: Element): ComputedStyles {
    try {
      const win = this.dom.window;
      const style = win.getComputedStyle(element);
      
      return {
        backgroundColor: this.parseColor(style.backgroundColor),
        color: this.parseColor(style.color),
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        textAlign: style.textAlign,
        borderWidth: style.borderWidth,
        borderStyle: style.borderStyle,
        borderColor: this.parseColor(style.borderColor),
        borderRadius: style.borderRadius,
        display: style.display,
        opacity: style.opacity,
      };
    } catch (e) {
      console.warn("[HTMLParser] Error extracting styles:", e);
      return {};
    }
  }

  private parseColor(color: string | null): string | undefined {
    if (!color || color === 'transparent' || color === 'rgba(0, 0, 0, 0)') {
      return undefined;
    }
    return color;
  }

  private getDirectTextContent(element: Element): string {
    let text = "";
    const nodes = Array.from(element.childNodes);
    for (const node of nodes) {
      if (node.nodeType === 3) { // Text node
        const content = node.textContent;
        if (content && content.trim().length > 0) {
          text += content.trim() + " ";
        }
      }
    }
    return text.trim();
  }

  private shouldSkipElement(element: Element): boolean {
    const tagName = element.tagName.toLowerCase();
    const skipTags = ['script', 'style', 'meta', 'link', 'title', 'noscript'];
    
    if (skipTags.includes(tagName)) {
      return true;
    }

    // Skip hidden elements
    try {
      const win = this.dom.window;
      const style = win.getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') {
        return true;
      }
    } catch (e) {
      // Ignore error
    }

    return false;
  }
}
