import { chromium, Browser, Page } from "playwright";
import type { ParsedElement, ComputedStyles, ElementPosition } from "@shared/conversion-types";

export interface BrowserElementData {
  id: string;
  tagName: string;
  textContent: string;
  position: ElementPosition;
  styles: ComputedStyles;
  attributes: Record<string, string>;
  children: BrowserElementData[];
}

export class PlaywrightLayoutCollector {
  private browser: Browser | null = null;

  async initialize(): Promise<void> {
    try {
      console.log("[PlaywrightLayoutCollector] Launching Chromium headless browser...");
      
      this.browser = await chromium.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--disable-software-rasterizer',
          '--disable-extensions',
          '--disable-background-networking',
          '--disable-sync',
          '--metrics-recording-only',
          '--no-first-run',
          '--disable-default-apps',
          '--disable-translate',
          '--disable-component-extensions-with-background-pages',
        ],
      });
      console.log("[PlaywrightLayoutCollector] Chromium browser launched successfully");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : '';
      console.error("[PlaywrightLayoutCollector] Failed to launch browser:", errorMessage);
      console.error("[PlaywrightLayoutCollector] Error stack:", errorStack);
      throw new Error(`Не удалось запустить браузер для анализа HTML. Ошибка: ${errorMessage}`);
    }
  }

  async collectLayout(html: string): Promise<BrowserElementData[]> {
    if (!this.browser) {
      await this.initialize();
    }

    const page = await this.browser!.newPage();
    
    try {
      // Log input HTML structure for debugging
      console.log("[PlaywrightLayoutCollector] 📥 Input HTML length: " + html.length);
      console.log("[PlaywrightLayoutCollector] 📥 Input HTML preview (first 500 chars): " + html.substring(0, 500));
      
      // Count different CSS sources
      const styleTagCount = (html.match(/<style[^>]*>/gi) || []).length;
      const linkTagCount = (html.match(/<link[^>]*>/gi) || []).length;
      const stylesheetLinkCount = (html.match(/<link[^>]*stylesheet[^>]*>/gi) || []).length;
      const inlineStyleCount = (html.match(/style\s*=/gi) || []).length;
      
      console.log(`[PlaywrightLayoutCollector] 📊 HTML structure analysis:`);
      console.log(`[PlaywrightLayoutCollector]    - <style> tags: ${styleTagCount}`);
      console.log(`[PlaywrightLayoutCollector]    - <link> tags: ${linkTagCount}`);
      console.log(`[PlaywrightLayoutCollector]    - stylesheet links: ${stylesheetLinkCount}`);
      console.log(`[PlaywrightLayoutCollector]    - inline styles: ${inlineStyleCount}`);
      
      // Route handler - only block images, fonts, media. ALLOW stylesheets!
      await page.route('**/*', (route) => {
        const req = route.request();
        const resourceType = req.resourceType();
        const url = req.url();
        
        const isExternal = url.startsWith('http://') || url.startsWith('https://');
        
        // Block only images, fonts, media - NOT stylesheets!
        if (isExternal && ['image', 'font', 'media'].includes(resourceType)) {
          console.log(`[PlaywrightLayoutCollector] 🚫 Blocked external ${resourceType}: ${url.substring(0, 60)}...`);
          route.abort();
        } else {
          if (resourceType === 'stylesheet') {
            console.log(`[PlaywrightLayoutCollector] ✅ Allowing stylesheet: ${url.substring(0, 60)}...`);
          }
          route.continue();
        }
      });

      await page.setViewportSize({
        width: 1280,
        height: 720,
      });

      console.log("[PlaywrightLayoutCollector] Setting HTML content...");
      
      // DO NOT remove stylesheet links - they need to load!
      // Only remove @import for external fonts (which we can't load)
      let processedHtml = html;
      
      // Remove @import statements for external URLs (fonts, etc)
      const importMatches = processedHtml.match(/@import[^;]+;/gi) || [];
      console.log(`[PlaywrightLayoutCollector] 📦 Found ${importMatches.length} @import statements`);
      importMatches.forEach((m, i) => {
        console.log(`[PlaywrightLayoutCollector]    @import[${i}]: ${m.substring(0, 80)}...`);
      });
      
      processedHtml = processedHtml.replace(/@import\s+url\s*\(\s*['"][^'"]+['"]\s*\)\s*;?/gi, '');
      processedHtml = processedHtml.replace(/@import\s+url\s*\(\s*[^)]+\s*\)\s*;?/gi, '');
      processedHtml = processedHtml.replace(/@import\s+['"][^'"]+['"]\s*;?/gi, '');
      
      // Keep ALL <link> tags - including external stylesheets!
      // The route handler will allow them to load
      
      // Build proper HTML structure
      let fullHtml: string;
      
      if (processedHtml.includes('<!DOCTYPE') || processedHtml.includes('<html')) {
        // HTML already has structure - use as-is but ensure proper head
        // Just make sure stylesheets are preserved
        fullHtml = processedHtml;
        console.log("[PlaywrightLayoutCollector] 📄 Using HTML with existing structure");
      } else {
        // Extract any <style> tags to place in head
        const styleTags: string[] = [];
        const htmlWithoutStyles = processedHtml.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, (match) => {
          styleTags.push(match);
          return '';
        });
        
        if (styleTags.length > 0) {
          console.log(`[PlaywrightLayoutCollector] 📦 Extracted ${styleTags.length} <style> tags for <head>`);
        }
        
        fullHtml = `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="UTF-8">
              <style>
                body { 
                  margin: 0; 
                  padding: 0; 
                  width: 1280px; 
                  height: 720px;
                  overflow: hidden;
                }
              </style>
              ${styleTags.join('\n')}
            </head>
            <body>${htmlWithoutStyles}</body>
          </html>
        `;
        console.log("[PlaywrightLayoutCollector] 📄 Built new HTML structure");
      }

      // Log final HTML structure
      const finalStyleCount = (fullHtml.match(/<style[^>]*>/gi) || []).length;
      const finalLinkCount = (fullHtml.match(/<link[^>]*stylesheet[^>]*>/gi) || []).length;
      console.log(`[PlaywrightLayoutCollector] 📊 Final HTML: ${finalStyleCount} <style> tags, ${finalLinkCount} stylesheet links`);

      await page.setContent(fullHtml, { 
        waitUntil: "networkidle",
        timeout: 30000
      });
      console.log("[PlaywrightLayoutCollector] ✓ Page loaded");
      
      // Wait for CSS to be applied
      await page.waitForTimeout(1000);
      
      // Force a reflow to ensure styles are computed
      await page.evaluate(() => {
        document.body.offsetHeight;
        if ((document as any).fonts && (document as any).fonts.ready) {
          return (document as any).fonts.ready;
        }
      });
      
      await page.waitForTimeout(500);
      console.log("[PlaywrightLayoutCollector] ✓ Styles applied");

      console.log("[PlaywrightLayoutCollector] Extracting layout data from DOM...");

      // Execute script in browser context to collect all element data  
      // Using string-based function to ensure browser compatibility
      const pageFunction = `
      (function() {
        var elementIdCounter = 0;

        function getDirectTextContent(element) {
          var text = "";
          var nodes = Array.from(element.childNodes);
          for (var i = 0; i < nodes.length; i++) {
            var node = nodes[i];
            if (node.nodeType === 3) {
              var content = node.textContent;
              if (content) {
                text += content.trim();
              }
            }
          }
          return text;
        }

        // Create text segments for a text node using Range.getClientRects()
        function getTextSegmentsFromNode(textNode, parentElement) {
          var raw = textNode.nodeValue || '';
          if (!raw || raw.trim().length === 0) return [];

          var segments = [];
          var pxToInches = function(px) { return px / 96; };

          // Walk characters and group by line using rect.top
          var segStart = 0;
          var segTop = null;
          for (var i = 0; i < raw.length; i++) {
            try {
              var r = (function(s, e){
                var range = document.createRange();
                range.setStart(textNode, s);
                range.setEnd(textNode, e);
                var cr = range.getClientRects();
                return cr && cr.length ? cr[0] : null;
              })(i, i+1);
            } catch (err) {
              var r = null;
            }

            if (!r) continue;

            if (segTop === null) {
              segTop = r.top;
              segStart = i;
            } else {
              // If this char's top differs significantly, finalize previous segment
              if (Math.abs(r.top - segTop) > 1) {
                // finalize segStart..i
                try {
                  var rangeFinal = document.createRange();
                  rangeFinal.setStart(textNode, segStart);
                  rangeFinal.setEnd(textNode, i);
                  var br = rangeFinal.getBoundingClientRect();
                  if (br && br.width > 0 && br.height > 0) {
                    segments.push({
                      text: raw.substring(segStart, i),
                      rect: { left: br.left, top: br.top, width: br.width, height: br.height }
                    });
                  }
                } catch (err2) {
                  // ignore
                }

                // start new segment
                segStart = i;
                segTop = r.top;
              }
            }
          }

          // finalize last
          if (segStart < raw.length) {
            try {
              var rangeLast = document.createRange();
              rangeLast.setStart(textNode, segStart);
              rangeLast.setEnd(textNode, raw.length);
              var brLast = rangeLast.getBoundingClientRect();
              if (brLast && brLast.width > 0 && brLast.height > 0) {
                segments.push({
                  text: raw.substring(segStart).trim(),
                  rect: { left: brLast.left, top: brLast.top, width: brLast.width, height: brLast.height }
                });
              }
            } catch (e) {
              // ignore
            }
          }

          // Map to inches and attach computed styles from parentElement
          var style = window.getComputedStyle(parentElement);
          return segments.map(function(s) {
            return {
              id: "el-" + (Math.random().toString(36).substr(2, 9)),
              tagName: 'textnode',
              textContent: s.text,
              position: {
                x: pxToInches(s.rect.left),
                y: pxToInches(s.rect.top),
                width: pxToInches(s.rect.width),
                height: pxToInches(s.rect.height),
              },
              styles: {
                color: style.color,
                fontSize: style.fontSize,
                fontFamily: style.fontFamily,
                fontWeight: style.fontWeight,
                fontStyle: style.fontStyle,
                textAlign: style.textAlign,
                lineHeight: style.lineHeight
              },
              children: []
            };
          });
        }

        function shouldSkipElement(element) {
          var tagName = element.tagName.toLowerCase();
          var skipTags = ["script", "style", "meta", "link", "title", "head"];
          if (skipTags.includes(tagName)) return true;

          var style = window.getComputedStyle(element);
          if (style.display === "none" || style.visibility === "hidden") return true;

          return false;
        }

        function collectElementData(element) {
          if (shouldSkipElement(element)) return null;

          var rect = element.getBoundingClientRect();
          var style = window.getComputedStyle(element);

          var pxToInches = function(px) { return px / 96; };

          // Try to get background from inline style first (for gradients), then computed style
          var finalBackground = '';
          
          // Method 1: Check inline style attribute (for style="background: ...")
          var inlineStyle = element.getAttribute('style');
          if (inlineStyle) {
            var bgMatch = inlineStyle.match(/background\s*:\s*([^;]+)/i) || inlineStyle.match(/background-image\s*:\s*([^;]+)/i);
            if (bgMatch && bgMatch[1].includes('gradient')) {
              finalBackground = bgMatch[1].trim();
            }
          }
          
          // Method 2: Check element.style properties (for JS-set styles)
          if (!finalBackground) {
            var inlineBackground = element.style.background || element.style.backgroundImage || element.style.backgroundColor;
            if (inlineBackground && inlineBackground !== 'none' && inlineBackground !== 'transparent' && inlineBackground !== 'rgba(0, 0, 0, 0)') {
              finalBackground = inlineBackground;
            }
          }
          
          // Method 3: Check computed background-image (for CSS gradients)
          if (!finalBackground || !finalBackground.includes('gradient')) {
            var bgImage = style.backgroundImage || style.getPropertyValue('background-image');
            if (bgImage && bgImage !== 'none' && bgImage.includes('gradient')) {
              finalBackground = bgImage;
            }
          }
          
          // Method 4: Check computed background shorthand
          if (!finalBackground || !finalBackground.includes('gradient')) {
            var backgroundShorthand = style.getPropertyValue('background');
            if (backgroundShorthand && backgroundShorthand !== 'none' && backgroundShorthand.includes('gradient')) {
              finalBackground = backgroundShorthand;
            }
          }
          
          // Method 5: Check computed backgroundColor (for solid colors)
          if (!finalBackground) {
            var bgColor = style.backgroundColor;
            // Also try getPropertyValue for better color extraction
            var bgColorProp = style.getPropertyValue('background-color');
            bgColor = bgColorProp || bgColor;
            
            if (bgColor && bgColor !== 'transparent' && bgColor !== 'rgba(0, 0, 0, 0)' && bgColor !== 'rgb(0, 0, 0)') {
              finalBackground = bgColor;
            }
          }
          
          // Method 6: Check if element has a background from CSS classes (not inline)
          // Sometimes computed style.backgroundColor doesn't work, try all CSS properties
          if (!finalBackground) {
            var allBgProps = [
              style.getPropertyValue('background'),
              style.getPropertyValue('background-color'),
              style.getPropertyValue('background-image'),
              element.style?.background,
              element.style?.backgroundColor,
              element.style?.backgroundImage
            ].filter(function(v) { return v && v !== 'none' && v !== 'transparent' && v !== 'rgba(0, 0, 0, 0)'; });
            
            if (allBgProps.length > 0) {
              finalBackground = allBgProps[0];
            }
          }
          
          // Log gradient detection for debugging
          if (finalBackground && finalBackground.includes('gradient')) {
            console.log('[Playwright] Gradient detected for ' + element.tagName + ': ' + finalBackground.substring(0, 80) + '...');
          } else if (finalBackground && finalBackground !== 'transparent' && finalBackground !== 'rgba(0, 0, 0, 0)') {
            console.log('[Playwright] Background for ' + element.tagName + ': ' + finalBackground.substring(0, 60) + '...');
          }

          // Extract HTML attributes for all elements (class, id, colspan, rowspan, etc.)
          var attributes = {};
          var tagName = element.tagName.toLowerCase();
          
          // Get class attribute
          var classAttr = element.getAttribute('class');
          if (classAttr) attributes.class = classAttr;
          
          // Get id attribute
          var idAttr = element.getAttribute('id');
          if (idAttr) attributes.id = idAttr;
          
          // Get table-specific attributes
          if (tagName === 'td' || tagName === 'th') {
            var colspan = element.getAttribute('colspan');
            var rowspan = element.getAttribute('rowspan');
            if (colspan) attributes.colspan = colspan;
            if (rowspan) attributes.rowspan = rowspan;
          }

          // ★ STAGE 11: Handle IMG elements - extract src
          var src = undefined;
          if (element.tagName.toLowerCase() === 'img') {
            src = element.currentSrc || element.src || element.getAttribute('src');
          }
          // Note: SVG elements will be screenshotted separately in collectLayout()

          var elementId = "el-" + (elementIdCounter++);
          
          // Determine final background color
          var finalBgColor = '';
          
          // Priority 1: Inline gradient (highest priority)
          if (finalBackground && finalBackground.includes('gradient')) {
            finalBgColor = finalBackground;
          }
          // Priority 2: Inline solid color
          else if (finalBackground && finalBackground !== 'transparent' && 
                   finalBackground !== 'rgba(0, 0, 0, 0)' && finalBackground !== 'rgba(0,0,0,0)') {
            finalBgColor = finalBackground;
          }
          // Priority 3: Computed style backgroundColor (but not transparent)
          else if (style.backgroundColor && style.backgroundColor !== 'transparent' && 
                   style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.backgroundColor !== 'rgba(0,0,0,0)') {
            finalBgColor = style.backgroundColor;
          }
          // Priority 4: Computed background shorthand (but not transparent)
          else if (style.getPropertyValue('background') && 
                   style.getPropertyValue('background') !== 'transparent' &&
                   style.getPropertyValue('background') !== 'rgba(0, 0, 0, 0)' &&
                   !style.getPropertyValue('background').includes('none')) {
            finalBgColor = style.getPropertyValue('background');
          }
          
          // Debug logging
          if (tagName !== 'body' && tagName !== 'html' && tagName !== 'head') {
            console.log('[Playwright] Element:', tagName, '| bg:', finalBgColor ? finalBgColor.substring(0,50) : '(none)');
          }

          // Mark SVG with element ID for later screenshot matching
          if (element.tagName.toLowerCase() === 'svg') {
            element.setAttribute('data-el-id', elementId);
          }

          var data = {
            id: elementId,
            tagName: element.tagName.toLowerCase(),
            textContent: getDirectTextContent(element),
            position: {
              x: pxToInches(rect.left),
              y: pxToInches(rect.top),
              width: pxToInches(rect.width),
              height: pxToInches(rect.height),
            },
            styles: {
              backgroundColor: finalBgColor,
              color: style.color,
              fontSize: style.fontSize,
              fontFamily: style.fontFamily,
              fontWeight: style.fontWeight,
              fontStyle: style.fontStyle,
              textAlign: style.textAlign,
              width: style.width,
              height: style.height,
              borderRadius: style.borderRadius,
              borderWidth: style.borderWidth,
              borderStyle: style.borderStyle,
              borderColor: style.borderColor,
              borderTopWidth: style.borderTopWidth,
              borderRightWidth: style.borderRightWidth,
              borderBottomWidth: style.borderBottomWidth,
              borderLeftWidth: style.borderLeftWidth,
              borderTopColor: style.borderTopColor,
              borderRightColor: style.borderRightColor,
              borderBottomColor: style.borderBottomColor,
              borderLeftColor: style.borderLeftColor,
              borderTopStyle: style.borderTopStyle,
              borderRightStyle: style.borderRightStyle,
              borderBottomStyle: style.borderBottomStyle,
              borderLeftStyle: style.borderLeftStyle,
              padding: style.padding,
              margin: style.margin,
              display: style.display,
              position: style.position,
              opacity: style.opacity,
              // ★ STAGE 9: Extract src for <img> elements
              src: src,
            },
            attributes: attributes,
            children: [],
          };

          // Process child nodes (elements and text nodes). For TEXT_NODEs we create
          // per-line text segments using Range.getClientRects() so inline flows are represented.
          var childNodes = Array.from(element.childNodes || []);
          for (var j = 0; j < childNodes.length; j++) {
            var node = childNodes[j];
            if (node.nodeType === 1) { // ELEMENT_NODE
              var childData = collectElementData(node);
              if (childData) data.children.push(childData);
            } else if (node.nodeType === 3) { // TEXT_NODE
              var textSegments = getTextSegmentsFromNode(node, element);
              for (var si = 0; si < textSegments.length; si++) {
                data.children.push(textSegments[si]);
              }
            }
          }

          return data;
        }

        try {
          var body = document.body;
          if (!body) {
            throw new Error("document.body is null");
          }
          var bodyData = collectElementData(body);
          return bodyData ? bodyData.children : [];
        } catch (error) {
          console.error("Error in page.evaluate:", error);
          throw error;
        }
      })();
      `;
      
      const layoutData = await page.evaluate(pageFunction) as BrowserElementData[];

      console.log(`[PlaywrightLayoutCollector] Collected layout data for ${this.countElements(layoutData)} elements`);
      
      // ★ Screenshot SVG elements
      await this.screenshotSVGElements(page, layoutData);
      
      // Normalize coordinates - find min x,y and shift all elements to start from (0,0)
      const normalized = this.normalizeCoordinates(layoutData);
      console.log(`[PlaywrightLayoutCollector] Coordinates normalized to start from (0, 0)`);
      
      // Log detailed information about each top-level element
      this.logDetailedElementInfo(normalized, 0);

      return normalized;

    } finally {
      await page.close();
    }
  }

  private countElements(elements: BrowserElementData[]): number {
    let count = elements.length;
    for (const element of elements) {
      if (element.children) {
        count += this.countElements(element.children);
      }
    }
    return count;
  }

  private logDetailedElementInfo(elements: BrowserElementData[], depth: number): void {
    const indent = "  ".repeat(depth);
    
    for (const el of elements) {
      const pos = el.position;
      const styles = el.styles;
      
      const posStr = `x:${pos.x.toFixed(2)}" y:${pos.y.toFixed(2)}" w:${pos.width.toFixed(2)}" h:${pos.height.toFixed(2)}"`;
      
      const bgColor = styles.backgroundColor || 'transparent';
      const borderRadius = styles.borderRadius || '0px';
      const fontSize = styles.fontSize || 'inherit';
      const textPreview = el.textContent.substring(0, 30) + (el.textContent.length > 30 ? '...' : '');
      const classAttr = el.attributes?.class || '';
      
      console.log(`${indent}[Playwright] ${el.id} <${el.tagName}> {`);
      console.log(`${indent}  text: "${textPreview || '(no text)'}"`);
      console.log(`${indent}  position: ${posStr}`);
      console.log(`${indent}  background: ${bgColor}`);
      console.log(`${indent}  class: "${classAttr}"`);
      console.log(`${indent}  borderRadius: ${borderRadius}`);
      console.log(`${indent}  fontSize: ${fontSize}`);
      
      // Warning for huge elements
      if (pos.width > 15 || pos.height > 10) {
        console.warn(`${indent}  ⚠️ HUGE ELEMENT! Exceeds slide bounds (10" x 7.5")`);
      }
      
      // Warning for large border-radius
      const radiusValue = parseFloat(borderRadius);
      if (radiusValue > 100) {
        console.warn(`${indent}  ⚠️ LARGE BORDER-RADIUS: ${borderRadius} - may create unwanted roundRect`);
      }
      
      console.log(`${indent}}`);
      
      // Recursively log children
      if (el.children && el.children.length > 0) {
        this.logDetailedElementInfo(el.children, depth + 1);
      }
    }
  }

  private normalizeCoordinates(elements: BrowserElementData[]): BrowserElementData[] {
    const SLIDE_WIDTH = 13.333;
    const SLIDE_HEIGHT = 7.5;
    const MARGIN = 0.1;

    let foundContainer: BrowserElementData | undefined;

    const findSlideContainer = (els: BrowserElementData[]): void => {
      for (const el of els) {
        const className = el.attributes?.class || '';
        const elementId = el.attributes?.id || '';
        
        const isSlideByClass = className.split(' ').some(c => 
          ['slide', 'slide-container'].includes(c.toLowerCase())
        );
        const isSlideById = ['slide', 'slide-container'].includes(elementId.toLowerCase());
        const isSlideByName = el.id.toLowerCase().includes('slide');
        
        if (isSlideByClass || isSlideById || isSlideByName) {
          foundContainer = el;
          console.log(`[PlaywrightLayoutCollector] 🎯 Found slide container: <${el.tagName}> class="${className}" id="${elementId}"`);
          return;
        }
        if (el.children && el.children.length > 0) {
          findSlideContainer(el.children);
          if (foundContainer) return;
        }
      }
    };

    findSlideContainer(elements);

    let offsetX = 0;
    let offsetY = 0;

    if (foundContainer !== undefined) {
      const container = foundContainer;
      offsetX = container.position.x;
      offsetY = container.position.y;
      console.log(`[PlaywrightLayoutCollector] 📍 Found slide container: ${container.id} at (${offsetX.toFixed(2)}", ${offsetY.toFixed(2)}")`);
    } else {
      let minX = Infinity;
      let minY = Infinity;

      const findMinCoordinates = (els: BrowserElementData[]): void => {
        for (const el of els) {
          if (el.position.width > 0 && el.position.height > 0) {
            minX = Math.min(minX, el.position.x);
            minY = Math.min(minY, el.position.y);
          }
          if (el.children && el.children.length > 0) {
            findMinCoordinates(el.children);
          }
        }
      };

      findMinCoordinates(elements);
      offsetX = minX === Infinity ? 0 : minX;
      offsetY = minY === Infinity ? 0 : minY;
      console.log(`[PlaywrightLayoutCollector] Shifting coordinates by (-${offsetX.toFixed(2)}", -${offsetY.toFixed(2)}")`);
    }

    const shiftCoordinates = (els: BrowserElementData[]): BrowserElementData[] => {
      const result: BrowserElementData[] = [];
      
      for (const el of els) {
        const newX = el.position.x - offsetX;
        const newY = el.position.y - offsetY;
        
        if (newX > SLIDE_WIDTH + MARGIN || newY > SLIDE_HEIGHT + MARGIN) {
          continue;
        }

        const newWidth = Math.max(0.01, el.position.width);
        const newHeight = Math.max(0.01, el.position.height);

        result.push({
          ...el,
          position: {
            x: Math.max(0, newX),
            y: Math.max(0, newY),
            width: newWidth,
            height: newHeight,
          },
          children: el.children ? shiftCoordinates(el.children) : [],
        });
      }
      
      return result;
    };

    if (foundContainer !== undefined && foundContainer.children) {
      const container = foundContainer;
      const shiftedChildren = shiftCoordinates(container.children);
      console.log(`[PlaywrightLayoutCollector] ✅ Extracted ${shiftedChildren.length} elements from slide container`);
      return shiftedChildren;
    }

    return shiftCoordinates(elements);
  }

  private async screenshotSVGElements(page: Page, elements: BrowserElementData[]): Promise<void> {
    // Find all SVG elements by selector
    const svgCount = await page.locator('svg').count();
    
    if (svgCount === 0) {
      return;
    }
    
    console.log(`[PlaywrightLayoutCollector] Found ${svgCount} SVG elements to screenshot`);
    
    // Screenshot each SVG element
    for (let i = 0; i < svgCount; i++) {
      try {
        const svgLocator = page.locator('svg').nth(i);
        
        // Get the element ID from data attribute
        const elementId = await svgLocator.getAttribute('data-el-id');
        if (!elementId) {
          console.log(`[PlaywrightLayoutCollector] ⚠️ SVG #${i} has no data-el-id`);
          continue;
        }
        
        // Get bounding box to verify SVG is visible
        const boundingBox = await svgLocator.boundingBox();
        if (!boundingBox || boundingBox.width < 5 || boundingBox.height < 5) {
          console.log(`[PlaywrightLayoutCollector] ⚠️ SVG #${i} too small to screenshot`);
          continue;
        }
        
        // Take screenshot of just this SVG element
        const screenshotBuffer = await svgLocator.screenshot();
        
        // Convert buffer to base64 data URL
        const base64 = screenshotBuffer.toString('base64');
        const pngDataUrl = `data:image/png;base64,${base64}`;
        
        // Find corresponding element in our data structure and assign src
        this.assignSVGScreenshot(elements, elementId, pngDataUrl);
        
        console.log(`[PlaywrightLayoutCollector] ✅ Screenshotted SVG #${i} (${elementId})`);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        console.log(`[PlaywrightLayoutCollector] ⚠️ Failed to screenshot SVG #${i}: ${msg}`);
      }
    }
  }

  private assignSVGScreenshot(elements: BrowserElementData[], elementId: string, dataUrl: string): void {
    for (const el of elements) {
      if (el.id === elementId && el.tagName === 'svg') {
        el.styles.src = dataUrl;
        return;
      }
      if (el.children && el.children.length > 0) {
        this.assignSVGScreenshot(el.children, elementId, dataUrl);
      }
    }
  }

  async close(): Promise<void> {
    if (this.browser) {
      console.log("[PlaywrightLayoutCollector] Closing browser...");
      await this.browser.close();
      this.browser = null;
    }
  }
}
