import type { ParsedElement, PPTXElement, PPTXShapeType, TableData, TableRow, TableCell, TextRun } from "@shared/conversion-types";

export class ElementClassifier {
  classify(elements: ParsedElement[]): PPTXElement[] {
    // ★ CRITICAL: Filter out table structure elements (tr, td, thead, tbody)
    // They are handled by buildTableData, not rendered as separate elements
    const filtered = elements.filter(el => !['tr', 'td', 'th', 'thead', 'tbody'].includes(el.tagName));
    return filtered.map((el) => this.classifyElement(el));
  }

  /**
   * Detects and merges inline icon elements (spans with emoji/icons) into parent text elements.
   * Example: <h3><span>🔧</span> Заголовок</h3> becomes <h3>🔧 Заголовок</h3>
   * This prevents overlapping textboxes in PPTX output.
   */
  private mergeInlineIcons(element: ParsedElement): ParsedElement {
    // Only merge if this is a text element and has children
    if (!element.tagName.match(/^(h[1-6]|p|span|a|label)$/) || !element.children || element.children.length === 0) {
      return element;
    }

    // If collector already produced explicit per-line text nodes, avoid merging here
    // to preserve per-run styling (colors/fonts) — merging would flatten runs.
    if (element.children.some(c => c.tagName === 'textnode')) {
      return element;
    }

    let modifiedChildren = [...element.children];
    let textParts: string[] = [];

    // Check if any children are icon-only spans (emoji or special characters)
    const iconIndices: number[] = [];
    for (let i = 0; i < modifiedChildren.length; i++) {
      const child = modifiedChildren[i];
      
      // Detect icon spans: spans with short text containing non-alphanumeric characters (emoji/symbols)
      if (
        child.tagName === 'span' &&
        child.textContent &&
        child.textContent.trim().length <= 2 &&
        /[^\w\s]/.test(child.textContent) // Contains non-word characters (emoji indicator)
      ) {
        iconIndices.push(i);
        console.log(`[Classifier] Detected inline icon in ${element.id}: "${child.textContent}"`);
      }
    }

    // If we found inline icons, merge them into parent's text
    if (iconIndices.length > 0) {
      // Rebuild the text content with icons integrated
      const newTextParts: string[] = [];
      const childrenToKeep: ParsedElement[] = [];

      for (let i = 0; i < modifiedChildren.length; i++) {
        if (iconIndices.includes(i)) {
          // Add icon to text
          newTextParts.push(modifiedChildren[i].textContent);
        } else {
          // Keep non-icon children
          const child = modifiedChildren[i];
          if (child.textContent && child.textContent.trim().length > 0) {
            newTextParts.push(child.textContent);
          }
          childrenToKeep.push(child);
        }
      }

      // Create modified element with merged text
      const mergedText = newTextParts.join(' ').trim();
      if (mergedText && mergedText.length > element.textContent.length * 0.5) {
        // Only merge if we're keeping most of the original text (avoid false positives)
        console.log(`[Classifier] Merging inline icons into ${element.id}: "${mergedText.substring(0, 40)}..."`);
        
        // Return new element with merged text but original children kept for structure
        // Note: childrenToKeep intentionally excludes icon children; if childrenToKeep
        // contains any low-level 'textnode' entries they would have been filtered earlier.
        return {
          ...element,
          textContent: mergedText,
          children: childrenToKeep,
        };
      }
    }

    return element;
  }

  /**
   * MERGE STRATEGY: Detect adjacent textnode siblings and merge them into single textnodes.
   * 
   * Example: <p><textnode>"$9"</textnode> <span>/mo</span><textnode>"/mo"</textnode></p>
   * becomes: <p><textnode>"$9/mo"</textnode></p>
   * 
   * This prevents the PptxGenJS text wrapping issue where individual fragments 
   * ("$", "9", "/mo") are rendered on separate lines instead of together.
   */
  private mergeTextnodeSiblings(children: ParsedElement[]): ParsedElement[] {
    if (!children || children.length === 0) return children;
    
    const result: ParsedElement[] = [];
    let textnodeBuffer: ParsedElement[] = [];
    
    for (const child of children) {
      if (child.tagName === 'textnode') {
        // Accumulate consecutive textnodes
        textnodeBuffer.push(child);
      } else {
        // Non-textnode: flush buffer and add the non-textnode
        if (textnodeBuffer.length > 0) {
          if (textnodeBuffer.length === 1) {
            // Single textnode, just add as-is
            result.push(textnodeBuffer[0]);
          } else {
            // Multiple textnodes: merge them
            const mergedText = textnodeBuffer
              .map(t => t.textContent?.trim() || '')
              .filter(t => t.length > 0)
              .join('');
            
            // Use the first textnode as the base, update its text content
            const merged: ParsedElement = {
              ...textnodeBuffer[0],
              textContent: mergedText,
            };
            
            console.log(`[Classifier][MERGE_TEXTNODES] Merged ${textnodeBuffer.length} textnodes: [${textnodeBuffer.map(t => `"${t.textContent?.trim()}"`).join(' + ')}] → "${mergedText}"`);
            result.push(merged);
          }
          textnodeBuffer = [];
        }
        result.push(child);
      }
    }
    
    // Flush any remaining textnodes at the end
    if (textnodeBuffer.length > 0) {
      if (textnodeBuffer.length === 1) {
        result.push(textnodeBuffer[0]);
      } else {
        const mergedText = textnodeBuffer
          .map(t => t.textContent?.trim() || '')
          .filter(t => t.length > 0)
          .join('');
        
        const merged: ParsedElement = {
          ...textnodeBuffer[0],
          textContent: mergedText,
        };
        
        console.log(`[Classifier][MERGE_TEXTNODES] Merged ${textnodeBuffer.length} textnodes at end: [${textnodeBuffer.map(t => `"${t.textContent?.trim()}"`).join(' + ')}] → "${mergedText}"`);
        result.push(merged);
      }
    }
    
    return result;
  }

  private classifyElement(element: ParsedElement): PPTXElement {
    // STAGE 1: Check for table FIRST (early exit)
    if (element.tagName === "table") {
      const tableData = this.buildTableDataFromHTML(element);
      return {
        id: element.id,
        type: "table",
        position: element.position,
        styles: {},
        tableData: tableData || undefined,
        tagName: element.tagName,
        children: undefined  // ★ CRITICAL: No children for table - all content is in tableData
      };
    }

    // ★ FIX: Handle SVG elements - if they have been converted to PNG screenshot by Playwright, treat as image
    if (element.tagName === "svg" && element.styles.src) {
      console.log(`[Classifier] 🖼️ Processing SVG element ${element.id} as image (PNG screenshot)`);
      return {
        id: element.id,
        type: "image",
        position: element.position,
        styles: {},
        src: element.styles.src,
        tagName: element.tagName,
        children: undefined
      };
    }

    // ★ CRITICAL: Skip table structure elements immediately (tr, td, th, thead, tbody)
    // These are NOT standalone elements - they're only children of <table>
    if (['tr', 'td', 'th', 'thead', 'tbody'].includes(element.tagName)) {
      return {
        id: element.id,
        type: "skip",
        position: element.position,
        styles: {},
        text: "",
      };
    }

    // STEP 0: Merge inline icons into parent text before classification
    const elementWithMergedIcons = this.mergeInlineIcons(element);
    
    const shapeType = this.determineShapeType(elementWithMergedIcons);
    
    // Skip elements marked for skipping
    if (shapeType === "skip") {
      // Return a minimal element that will be filtered out later
      return {
        id: elementWithMergedIcons.id,
        type: "skip",
        position: elementWithMergedIcons.position,
        styles: {},
        text: "",
      };
    }

    // ★ HOTFIX: For visual containers (roundRect, rect, ellipse with gradient/background),
    // collect all text from children and merge into parent, then clear children
    // This prevents text-only containers from showing empty shapes
    const isVisualContainer = ['roundRect', 'rect', 'ellipse'].includes(shapeType) &&
      (elementWithMergedIcons.styles.backgroundColor?.includes('gradient') ||
       (elementWithMergedIcons.styles.backgroundColor && 
        elementWithMergedIcons.styles.backgroundColor !== 'transparent' &&
        elementWithMergedIcons.styles.backgroundColor !== 'rgba(0, 0, 0, 0)'));
    
    if (isVisualContainer && elementWithMergedIcons.children && elementWithMergedIcons.children.length > 0) {
      // Check if children are all text-like elements (h1-h6, p, span, etc. with no visual background)
      const allChildrenAreTextLike = elementWithMergedIcons.children.every(child => {
        const childTag = child.tagName.toLowerCase();
        const hasVisualStyle = child.styles.backgroundColor && 
          child.styles.backgroundColor !== 'transparent' &&
          child.styles.backgroundColor !== 'rgba(0, 0, 0, 0)';
        return !hasVisualStyle && /^(h[1-6]|p|span|a|label|strong|em|b|i|u|textnode)$/i.test(childTag);
      });

      if (allChildrenAreTextLike) {
        // ★ IMPORTANT: Collect textRuns WITH styles BEFORE clearing children
        // This preserves h1 = 32px, p = 16px formatting
        // Also adds breakLine between different block elements (h1, p) to preserve structure
        
        const collectTextRunsWithStyles = (children: ParsedElement[]): TextRun[] => {
          const runs: TextRun[] = [];
          let previousWasBlockElement = false;
          
          for (const child of children) {
            if (child.tagName === 'textnode') {
              // Textnode - extract with PARENT's styles (inherited from strong, em, u, etc)
              if (child.textContent && child.textContent.trim().length > 0) {
                const fontSize = child.styles.fontSize ? parseFloat(child.styles.fontSize) : undefined;
                // ★ FIX: Inherit color from parent if child's color is black (default) or not set
                const childColor = child.styles.color;
                const isDefaultBlack = childColor === '000000' || childColor === 'rgb(0, 0, 0)' || childColor === 'rgba(0, 0, 0, 1)';
                const inheritedColor = (childColor && !isDefaultBlack) ? childColor : (elementWithMergedIcons.styles.color || child.styles.color);
                
                const run: TextRun = {
                  text: child.textContent,
                  fontSize: fontSize,
                  bold: parseInt(child.styles.fontWeight || '400') >= 600,
                  italic: child.styles.fontStyle === 'italic',
                  underline: child.styles.textDecoration?.includes('underline') || false,
                  color: inheritedColor
                };
                runs.push(run);
              }
            } else {
              // For inline elements (strong, em, u, span, etc) or block elements (h1, p, div, etc)
              if (child.children && child.children.length > 0) {
                const isBlockElement = /^(h[1-6]|p|div|blockquote|section|article)$/i.test(child.tagName);
                
                // If switching from one block to another, add line break
                if (isBlockElement && previousWasBlockElement && runs.length > 0) {
                  runs.push({
                    text: '\n',
                    breakLine: true
                  });
                }
                
                const childRuns = collectTextRunsWithStyles(child.children);
                
                // For inline elements (strong, em, u, span), inherit parent's styling
                const isInlineElement = /^(strong|b|em|i|u|span|a|label)$/i.test(child.tagName);
                
                if (isInlineElement) {
                  // Apply inline element's styles to all child runs
                  childRuns.forEach(run => {
                    // Don't override text's own fontSize if it has one
                    if (!run.fontSize && child.styles.fontSize) {
                      run.fontSize = parseFloat(child.styles.fontSize);
                    }
                    
                    // Apply bold from strong/b tags
                    if (child.tagName === 'strong' || child.tagName === 'b') {
                      run.bold = true;
                    }
                    
                    // Apply italic from em/i tags
                    if (child.tagName === 'em' || child.tagName === 'i') {
                      run.italic = true;
                    }
                    
                    // Apply underline from u tags
                    if (child.tagName === 'u') {
                      run.underline = true;
                    }
                    
                    // ★ FIX: Preserve color inheritance from parent
                    if (!run.color && child.styles.color) {
                      run.color = child.styles.color;
                    }
                  });
                } else if (isBlockElement) {
                  // For block elements, inherit parent's fontSize if child didn't specify
                  const parentFontSize = child.styles.fontSize ? parseFloat(child.styles.fontSize) : undefined;
                  childRuns.forEach(run => {
                    if (!run.fontSize && parentFontSize) {
                      run.fontSize = parentFontSize;
                    }
                    // ★ FIX: For block elements, also inherit color if not set or is default black
                    if (!run.color) {
                      run.color = child.styles.color;
                    } else if (run.color === '000000' && child.styles.color && child.styles.color !== '000000') {
                      // If run has default black but parent has different color, use parent's
                      run.color = child.styles.color;
                    }
                  });
                }
                
                runs.push(...childRuns);
                
                if (isBlockElement) {
                  previousWasBlockElement = true;
                }
              }
            }
          }
          
          return runs;
        };

        const textRuns = collectTextRunsWithStyles(elementWithMergedIcons.children);
        
        if (textRuns.length > 0) {
          // ★ CRITICAL: Add spaces between textRuns so they don't merge in PPTX
          // PptxGenJS doesn't auto-space text runs, so "Bold" + "text" becomes "Boldtext"
          // We need to ensure spaces are preserved at run boundaries
          const spacedRuns: TextRun[] = [];
          
          for (let i = 0; i < textRuns.length; i++) {
            const run = textRuns[i];
            const nextRun = textRuns[i + 1];
            
            // Skip empty breakLine runs
            if (run.text === '' && run.breakLine) {
              spacedRuns.push(run);
              continue;
            }
            
            // If this run doesn't end with space/newline and next run exists and isn't empty
            // add space to current run
            const textEndsWithSpace = /[\s\n]$/.test(run.text);
            const nextIsBreakLine = nextRun && nextRun.breakLine && nextRun.text === '\n';
            
            if (!textEndsWithSpace && !nextIsBreakLine && nextRun && nextRun.text && nextRun.text.trim().length > 0) {
              run.text += ' ';
            }
            
            spacedRuns.push(run);
          }
          
          // Store textRuns with formatting info
          (elementWithMergedIcons as any).textRuns = spacedRuns;
          
          // Also create simple text for display/preview
          const plainText = spacedRuns.map(r => r.text).join('').replace(/\s+/g, ' ').trim();
          elementWithMergedIcons.textContent = plainText;
          
          // Clear children - they're absorbed into parent as textRuns
          elementWithMergedIcons.children = [];
          console.log(`[Classifier] ✅ Merged text with styles (${spacedRuns.length} runs, ${spacedRuns.filter(r => r.breakLine).length} breaks) → "${plainText.substring(0, 80)}..."`);
        }
      }
    }
    
    let hasText: boolean = (elementWithMergedIcons.textContent.trim().length > 0) || (elementWithMergedIcons.tagName.match(/^(h[1-6]|p|span|a|button|label)$/) ? true : false);

    // If explicit per-line text nodes exist (collector produced 'textnode' children),
    // prefer those children as authoritative text sources and do NOT set parent's text.
    const hasTextnodeChildren = elementWithMergedIcons.children && elementWithMergedIcons.children.some(c => c.tagName === 'textnode');
    let mergedTextnodeText = "";
    
    if (hasTextnodeChildren) {
      hasText = false;
      
      // ★ NEW: Collect text fragments WITH positions AND styles for rich text support
      interface TextFragment {
        text: string;
        x: number;
        y: number;
        width: number;
        bold?: boolean;
        italic?: boolean;
        underline?: boolean;
      }
      
      const collectAllTextWithPositions = (children: ParsedElement[]): TextFragment[] => {
        const fragments: TextFragment[] = [];
        
        const collect = (elements: ParsedElement[], inheritedStyles: { bold?: boolean; italic?: boolean; underline?: boolean } = {}) => {
          for (const child of elements) {
            // ★ Determine styles based on tag name and CSS
            const childStyles = { ...inheritedStyles };
            const tag = child.tagName.toLowerCase();
            
            if (tag === 'strong' || tag === 'b') {
              childStyles.bold = true;
            }
            if (tag === 'em' || tag === 'i') {
              childStyles.italic = true;
            }
            if (tag === 'u') {
              childStyles.underline = true;
            }
            
            // Also check CSS font-weight
            if (child.styles?.fontWeight === '700' || child.styles?.fontWeight === 'bold') {
              childStyles.bold = true;
            }
            if (child.styles?.fontStyle === 'italic') {
              childStyles.italic = true;
            }
            
            if (tag === 'textnode') {
              const text = child.textContent?.trim();
              if (text) {
                fragments.push({
                  text,
                  x: child.position.x,
                  y: child.position.y,
                  width: child.position.width,
                  ...childStyles
                });
              }
            } else if (tag.match(/^(span|a|label|strong|em|b|i|u)$/i)) {
              // For inline elements, recurse into children with inherited styles
              if (child.children && child.children.length > 0) {
                collect(child.children, childStyles);
              } else if (child.textContent?.trim()) {
                fragments.push({
                  text: child.textContent.trim(),
                  x: child.position.x,
                  y: child.position.y,
                  width: child.position.width,
                  ...childStyles
                });
              }
            }
          }
        };
        
        collect(children);
        return fragments;
      };
      
      const fragments = collectAllTextWithPositions(elementWithMergedIcons.children || []);
      
      if (fragments.length > 0) {
        // ★ FIX: Sort by Y first (different lines), then by X (left to right)
        // This fixes "двиг.22" → "22 двиг." issue
        fragments.sort((a, b) => {
          // First sort by Y (vertical position/line number)
          const yDiff = a.y - b.y;
          if (Math.abs(yDiff) > 0.08) { // 0.08" ≈ 8px = different lines
            return yDiff; // Return to Y value (0 means same Y, positive means b is lower)
          }
          // Same line (Y difference < 0.08") - sort by X (left to right)
          return a.x - b.x;
        });
        
        // ★ NEW: Build text runs for rich text support
        interface TextRun {
          text: string;
          bold?: boolean;
          italic?: boolean;
          underline?: boolean;
        }
        
        const textRuns: TextRun[] = [];
        
        for (let i = 0; i < fragments.length; i++) {
          const frag = fragments[i];
          
          // Add space between fragments if needed
          if (i > 0 && textRuns.length > 0) {
            const prevFrag = fragments[i - 1];
            const gap = frag.x - (prevFrag.x + prevFrag.width);
            
            const lastRun = textRuns[textRuns.length - 1];
            const lastChar = lastRun.text.slice(-1);
            const firstChar = frag.text.charAt(0);
            
            const needsSpace = (() => {
              if (lastRun.text.endsWith(' ') || frag.text.startsWith(' ')) return false;
              if (/[(\[{«"'<]/.test(lastChar)) return false;
              if (/[)\]}.,:;!?»"'>]/.test(firstChar)) return false;
              if (/\d$/.test(lastRun.text) && /^[\/]/.test(firstChar)) return false;
              if (/[$€₽¥£]$/.test(lastChar) && /^\d/.test(firstChar)) return false;
              if (gap >= 0.01) return true;
              const lastIsWord = /[a-zA-Zа-яА-ЯёЁ0-9]$/.test(lastRun.text);
              const firstIsWord = /^[a-zA-Zа-яА-ЯёЁ0-9]/.test(frag.text);
              if (lastIsWord && firstIsWord) return true;
              return false;
            })();
            
            if (needsSpace) {
              // Add space with same style as previous run
              lastRun.text += ' ';
            }
          }
          
          // ★ Check if we can merge with previous run (same styles)
          const lastRun = textRuns[textRuns.length - 1];
          const sameStyles = lastRun && 
            lastRun.bold === frag.bold && 
            lastRun.italic === frag.italic && 
            lastRun.underline === frag.underline;
          
          if (sameStyles) {
            // Merge into existing run
            lastRun.text += frag.text;
          } else {
            // Create new run
            textRuns.push({
              text: frag.text,
              bold: frag.bold,
              italic: frag.italic,
              underline: frag.underline
            });
          }
        }
        
        // Build merged text for display
        mergedTextnodeText = textRuns.map(r => r.text).join('').replace(/\s+/g, ' ').trim();
        hasText = true;
        
        // ★ Store text runs on the element for later use in PPTX generation
        (elementWithMergedIcons as any).textRuns = textRuns;
        
        console.log(`[Classifier] Merged textnode children + inline elements of <${elementWithMergedIcons.tagName}> into text: "${mergedTextnodeText}"`);
        console.log(`[Classifier] Text runs: ${textRuns.map(r => `"${r.text}"${r.bold ? ' [B]' : ''}${r.italic ? ' [I]' : ''}${r.underline ? ' [U]' : ''}`).join(' + ')}`);
      }
      
      // ★ FIX: Only filter out inline text elements, KEEP block elements (div, p, etc.)
      if (elementWithMergedIcons.children) {
        const inlineTextTags = /^(textnode|span|a|label|strong|em|b|i|u|mark|small|sub|sup|s|del|ins)$/i;
        elementWithMergedIcons.children = elementWithMergedIcons.children.filter(c => {
          // Keep all block-level elements
          if (c.tagName.match(/^(div|p|h[1-6]|section|article|header|footer|ul|ol|li|table|tr|td|th)$/i)) {
            return true;
          }
          // Filter out inline text elements that were merged
          return !inlineTextTags.test(c.tagName);
        });
      }
    }

    const pptxElement: PPTXElement = {
      id: elementWithMergedIcons.id,
      type: shapeType,
      position: elementWithMergedIcons.position,
      styles: {},
      text: hasText ? (mergedTextnodeText || elementWithMergedIcons.textContent) : undefined,
      tagName: elementWithMergedIcons.tagName, // Store original HTML tag name
      children: elementWithMergedIcons.children && elementWithMergedIcons.children.length > 0 ? this.classify(this.mergeTextnodeSiblings(elementWithMergedIcons.children)) : undefined,
      // ★ NEW: Preserve text runs with individual styles (bold, italic, underline)
      textRuns: (elementWithMergedIcons as any).textRuns,
      // ★ STAGE 9: Image source
      src: elementWithMergedIcons.styles.src,
    };

    // Если это таблица, собираем структуру таблицы
    if (shapeType === "table") {
      const tableData = this.buildTableData(elementWithMergedIcons);
      if (tableData) {
        pptxElement.tableData = tableData;
        console.log(`[Classifier] Table structure built: ${tableData.rows.length} rows, ${tableData.numCols} columns`);
      }
      // Не обрабатываем children таблицы как отдельные элементы - они уже в структуре таблицы
      pptxElement.children = undefined;
    }

    // Log classification decision with detailed info
    // Suppress "TEXT WILL BE LOST!" for table cells (th/td/tr/thead/tbody) since their text
    // is preserved in the table structure even though individual cells are classified as rect
    const isTableCell = elementWithMergedIcons.tagName.match(/^(th|td|tr|thead|tbody)$/i);
    const textWarning = (hasText && shapeType !== "text" && shapeType !== "table" && !isTableCell) ? " ⚠️ TEXT WILL BE LOST!" : "";
    const textPreview = hasText ? elementWithMergedIcons.textContent.substring(0, 40) : "(no text)";
    const reason = this.getClassificationReason(elementWithMergedIcons, shapeType);
    
    console.log(`[Classifier] ${elementWithMergedIcons.id} <${elementWithMergedIcons.tagName}> → ${shapeType}${textWarning} { text: "${textPreview}", reason: '${reason}' }`);
    
    // Additional detailed logging for roundRect (potential полуовалы!)
    if (shapeType === "roundRect") {
      const pos = elementWithMergedIcons.position;
      const borderRadius = elementWithMergedIcons.styles.borderRadius || "0px";
      console.log(`  → roundRect details: position=(${pos.x.toFixed(2)}", ${pos.y.toFixed(2)}", ${pos.width.toFixed(2)}", ${pos.height.toFixed(2)}"), borderRadius=${borderRadius}, bg=${elementWithMergedIcons.styles.backgroundColor}`);
      
      if (pos.width > 15 || pos.height > 10) {
        console.warn(`  → ⚠️ HUGE roundRect! This might be a decorative wrapper that should be filtered out!`);
      }
    }

    return pptxElement;
  }

  private determineShapeType(element: ParsedElement): PPTXShapeType {
    const { styles, tagName } = element;
    
    // ★ STAGE 9: Images must be detected first
    if (tagName === 'img') {
      return 'image';
    }
    
    // ★ FIX: Support SVG as Image
    if (tagName === 'svg') {
      if (styles.src) {
        console.log(`[Classifier] 🖼️ SVG element ${element.id} classified as image with Data URI`);
        return 'image';
      }
    }
    
    // Skip non-visual elements
    if (['br', 'script', 'style', 'meta', 'link'].includes(tagName)) {
      return 'skip';
    }

    // ★ CRITICAL FIX: Text elements should ALWAYS be text, never rect!
    // Check this BEFORE any background/border checks
    if (/^(h[1-6]|p|span|a|label|textnode)$/i.test(tagName)) {
      return "text";
    }

    const hasText = element.textContent && element.textContent.trim().length > 0;

    // Table cells should stay as text, not become shapes
    if (tagName === 'td' || tagName === 'th') {
      return 'text';
    }

    // Check for native HTML table FIRST
    if (this.isTableElement(element)) {
      return "table";
    }

    // Check for circle
    if (this.isCircle(element)) {
      return "ellipse";
    }

    // Check for triangle
    if (this.isTriangle(element)) {
      return "triangle";
    }

    // ★ Check visual properties - IMPROVED background detection
    const bgStr = styles.backgroundColor || '';
    const hasVisualBackground = this.hasVisualBackground(bgStr);
    const hasGradient = bgStr.includes('gradient');
    
    const hasBorderRadius = styles.borderRadius && parseFloat(styles.borderRadius) > 0;
    const borderWidth = styles.borderWidth ? parseFloat(styles.borderWidth) : 0;
    const hasBorder = borderWidth > 0 && styles.borderStyle && styles.borderStyle !== "none";

    // ★ If element has visual properties (badge/button/card style), it's a shape
    if (hasVisualBackground || hasGradient || hasBorder) {
      if (hasBorderRadius) {
        return "roundRect";
      }
      return "rect";
    }

    // Horizontal rule -> line
    if (tagName === "hr") {
      return "line";
    }

    // Check for rounded rectangle without background (rare case)
    if (hasBorderRadius) {
      return "roundRect";
    }

    // Skip empty decorative divs
    const hasChildren = element.children && element.children.length > 0;
    
    if (tagName === "div") {
      const hasSignificantSize = element.position.width > 1 || element.position.height > 1;
      
      if (!hasText && !hasVisualBackground && !hasGradient && !hasBorder && !hasBorderRadius) {
        if (hasChildren && !hasSignificantSize) {
          return "skip";
        } else if (!hasChildren) {
          return "skip";
        }
      }
    }

    // ★ CRITICAL: If element has text and no visual background, it should be text!
    if (hasText) {
      return "text";
    }

    // Default to rect for containers without text
    return "rect";
  }

  /**
   * Check if background has visible color (not transparent)
   * Handles various formats:
   * - "transparent"
   * - "rgba(0, 0, 0, 0)"
   * - "rgba(0, 0, 0, 0) none repeat scroll..." (Chromium shorthand)
   * - "rgb(255, 255, 255)" (white)
   */
  private hasVisualBackground(bgStr: string): boolean {
    if (!bgStr) return false;
    
    const lower = bgStr.toLowerCase();
    
    // Empty or transparent
    if (lower === 'transparent' || lower === 'none') return false;
    
    // Check for rgba(0, 0, 0, 0) pattern (with any alpha = 0)
    if (/rgba\s*\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)/.test(lower)) return false;
    
    // Check for rgba with alpha 0 anywhere in the string
    if (/rgba\s*\([^)]*,\s*0\s*\)/.test(lower)) return false;
    
    // Check for white backgrounds (usually just default)
    if (/rgb\s*\(\s*255\s*,\s*255\s*,\s*255\s*\)/.test(lower)) return false;
    if (lower === 'white' || lower === '#fff' || lower === '#ffffff') return false;
    
    // Check if there's an actual color in the string
    // Look for rgb(r, g, b) with non-zero values
    const hasRgbColor = /rgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/.test(lower);
    
    // Look for hex color
    const hasHexColor = /#[0-9a-f]{3,8}/i.test(bgStr);
    
    // Look for gradient
    const hasGradient = lower.includes('gradient');
    
    return hasRgbColor || hasHexColor || hasGradient;
  }

  private isTableElement(element: ParsedElement): boolean {
    // Check for native HTML table tags
    return element.tagName === "table";
  }

  // ★ REMOVED: isTableLikeStructure - we don't want to convert CSS grids to tables!
  // CSS Grid layouts should be preserved as positioned elements, not converted to tables.
  // Tables are only for actual <table> elements.

  /**
   * Checks if an element or its descendants contain complex content that indicates
   * this is NOT a simple data table, but rather a layout container with rich content.
   * 
   * Complex content indicators:
   * - Unordered/ordered lists (ul, ol)
   * - List items (li)
   * - Images or SVG elements
   * - Headings (h1-h3) nested within rows
   * - Deeply nested structures (more than 3 levels)
   */
  private isComplexContent(element: ParsedElement): boolean {
    const complexTags = /^(ul|ol|li|img|svg|h[1-3])$/i;

    // Recursive function to check element and descendants
    const checkElement = (el: ParsedElement, depth: number = 0): boolean => {
      // Check for complex tags
      if (complexTags.test(el.tagName)) {
        return true;
      }

      // Check for deeply nested structures (more than 3 levels) which suggest complex layouts
      if (depth > 3 && el.children && el.children.length > 0) {
        return true;
      }

      // Recursively check children
      if (el.children && el.children.length > 0) {
        return el.children.some(child => checkElement(child, depth + 1));
      }

      return false;
    };

    return checkElement(element);
  }

  private isCircle(element: ParsedElement): boolean {
    const { borderRadius } = element.styles;
    const { width, height } = element.position;

    if (!borderRadius) return false;

    // Check if border-radius is 50% or if it's a large radius with similar width/height
    const is50Percent = borderRadius.includes("50%");
    const similarDimensions = Math.abs(width - height) < 0.1; // Within 0.1 inches

    return is50Percent && similarDimensions;
  }

  private hasRoundedCorners(element: ParsedElement): boolean {
    const { borderRadius } = element.styles;
    if (!borderRadius || borderRadius === "0px") return false;

    // Parse border-radius value
    const radiusValue = parseFloat(borderRadius);
    return radiusValue > 0;
  }

  private isTriangle(element: ParsedElement): boolean {
    // Detect CSS triangle trick: width/height = 0 + transparent borders with one colored border
    const { width, height } = element.position;
    const { backgroundColor } = element.styles;
    
    // CSS triangles have zero or near-zero width and height
    const isZeroDimensions = width < 0.05 && height < 0.05; // 0.05 inches ~ 5px tolerance
    
    if (!isZeroDimensions) {
      return false;
    }
    
    // Should not have background color
    if (backgroundColor && backgroundColor !== "transparent" && backgroundColor !== "rgba(0, 0, 0, 0)") {
      return false;
    }
    
    // Check if element has any visible border (the triangle is made from borders)
    const borderInfo = this.getVisibleBorderSide(element);
    
    if (borderInfo) {
      console.log(`[Classifier] Triangle detected for ${element.id}! Direction: ${borderInfo.direction}, Color: ${borderInfo.color}, Width: ${borderInfo.width}px`);
      return true;
    }
    
    return false;
  }

  private getVisibleBorderSide(element: ParsedElement): { direction: string; color: string; width: number } | null {
    // CSS triangles have one solid colored border and transparent borders on other sides
    const { 
      borderTopWidth, borderRightWidth, borderBottomWidth, borderLeftWidth,
      borderTopColor, borderRightColor, borderBottomColor, borderLeftColor,
      borderTopStyle, borderRightStyle, borderBottomStyle, borderLeftStyle
    } = element.styles;

    const borders = [
      { side: 'top', width: borderTopWidth, color: borderTopColor, style: borderTopStyle, direction: 'down' },
      { side: 'right', width: borderRightWidth, color: borderRightColor, style: borderRightStyle, direction: 'left' },
      { side: 'bottom', width: borderBottomWidth, color: borderBottomColor, style: borderBottomStyle, direction: 'up' },
      { side: 'left', width: borderLeftWidth, color: borderLeftColor, style: borderLeftStyle, direction: 'right' },
    ];

    // Find the border that is solid and has a non-transparent color
    for (const border of borders) {
      if (!border.width || !border.color || !border.style) continue;
      
      const widthPx = parseFloat(border.width);
      const isSolid = border.style === 'solid';
      const isNotTransparent = border.color !== 'transparent' && 
                               border.color !== 'rgba(0, 0, 0, 0)' &&
                               !border.color.includes('transparent');
      
      if (widthPx > 0 && isSolid && isNotTransparent) {
        console.log(`[Classifier] Found visible border on ${border.side}: ${widthPx}px, ${border.color}`);
        return {
          direction: border.direction,
          color: border.color,
          width: widthPx,
        };
      }
    }

    return null;
  }

  private getTriangleBorderInfo(element: ParsedElement): { direction: string; color: string } {
    // This method is now deprecated in favor of getVisibleBorderSide
    const borderInfo = this.getVisibleBorderSide(element);
    return borderInfo || { direction: 'up', color: '#000000' };
  }

  private buildTableData(element: ParsedElement): TableData | null {
    // Only build table data for native HTML tables
    if (element.tagName === "table") {
      return this.buildTableDataFromHTML(element);
    }
    return null;
  }

  private buildTableDataFromHTML(tableElement: ParsedElement): TableData | null {
    const rows: TableRow[] = [];
    let numCols = 0;
    let hasHeader = false;
    
    // ★ FIX: Хранилище для реальных ширин колонок из HTML
    const colWidthsMap: number[] = [];

    // Find thead and tbody
    let thead: ParsedElement | undefined;
    let tbody: ParsedElement | undefined;

    for (const child of tableElement.children) {
      if (child.tagName === "thead") {
        thead = child;
      } else if (child.tagName === "tbody") {
        tbody = child;
      } else if (child.tagName === "tr") {
        // Direct tr children (no thead/tbody)
        if (!tbody) {
          tbody = { ...child, tagName: "tbody", children: [child] } as ParsedElement;
        }
      }
    }

    // Helper to process row
    const processRow = (tr: ParsedElement, isHeaderRow: boolean) => {
      if (tr.tagName !== "tr") return;
      
      const cells: TableCell[] = [];
      let colIndex = 0;

      for (const cell of tr.children) {
        if (cell.tagName === "th" || cell.tagName === "td") {
          // ★ FIX: Читаем colspan/rowspan из HTML атрибутов
          const attrs = cell.attributes || {};
          const colspanAttr = attrs.colspan || attrs.colSpan;
          const rowspanAttr = attrs.rowspan || attrs.rowSpan;
          
          const colspan = colspanAttr ? parseInt(colspanAttr) : 1;
          const rowspan = rowspanAttr ? parseInt(rowspanAttr) : 1;

          // ★ КРИТИЧЕСКИЙ FIX: Сохраняем ширину ТОЛЬКО для обычных ячеек (colspan=1)
          // Объединённые ячейки (colspan > 1) имеют огромную ширину,
          // их нельзя использовать для расчета ширины одной колонки!
          if (colspan === 1) {
            if (!colWidthsMap[colIndex] || cell.position.width > colWidthsMap[colIndex]) {
              colWidthsMap[colIndex] = cell.position.width;
            }
          }

          cells.push({
            text: this.collectAllText(cell).trim(),
            textRuns: (this.tryMergeChildren(cell) as any).textRuns,
            isHeader: isHeaderRow || cell.tagName === "th",
            styles: this.extractCellStyles(cell, tr),
            rowSpan: rowspan,
            colSpan: colspan
          });
          colIndex += colspan;  // ★ FIX: Пропускаем колонки согласно colspan
        }
      }
      if (cells.length > 0) {
        rows.push({ cells });
        // ★ FIX: Считаем логическую ширину, учитывая colspan
        numCols = Math.max(numCols, colIndex);
      }
    };

    // Process thead first
    if (thead) {
      thead.children.forEach(tr => processRow(tr, true));
      hasHeader = true;
    }

    // Process tbody
    if (tbody) {
      tbody.children.forEach(tr => processRow(tr, false));
    }

    if (rows.length === 0) {
      return null;
    }

    // Normalize column count - pad rows accounting for colspan
    for (const row of rows) {
      const currentSpans = row.cells.reduce((sum, c) => sum + (c.colSpan || 1), 0);
      const missingCols = numCols - currentSpans;
      for (let i = 0; i < missingCols; i++) {
        row.cells.push({
          text: "",
          isHeader: false,
          styles: {},
          colSpan: 1,
          rowSpan: 1
        });
      }
    }

    return { 
      rows, 
      numCols,
      colWidths: colWidthsMap  // ★ FIX: Передаем реальные ширины!
    };
  }

  private buildTableDataFromPseudoTable(container: ParsedElement): TableData | null {
    const rows: TableRow[] = [];
    let numCols = 0;

    // Filter out heading elements (h1-h6) - they are titles, not table rows
    const tableRowElements = container.children.filter(child => 
      !/^h[1-6]$/i.test(child.tagName)
    );

    // Each child is a row (excluding headings)
    for (let rowIndex = 0; rowIndex < tableRowElements.length; rowIndex++) {
      const rowElement = tableRowElements[rowIndex];
      const cells: TableCell[] = [];

      // Each child of row is a cell
      for (const cellElement of rowElement.children) {
        // Only mark as header if explicitly a header cell (th tag or bold font weight)
        // Don't auto-mark first row as header - let it be determined by cell properties
        const isHeader = this.isHeaderCell(cellElement);
        cells.push({
            text: this.collectAllText(cellElement).trim(),
          isHeader: isHeader,
          styles: this.extractCellStyles(cellElement, rowElement),
        });
      }

      if (cells.length > 0) {
        rows.push({ cells });
        numCols = Math.max(numCols, cells.length);
      }
    }

    if (rows.length === 0) {
      return null;
    }

    // Only mark first row as header if ALL cells in it are headers
    // This prevents marking data rows as headers
    if (rows.length > 0 && rows[0].cells.length > 0 && rows[0].cells.every(cell => cell.isHeader)) {
      // All cells are headers, so this is a header row
      rows[0].cells.forEach(cell => cell.isHeader = true);
    } else if (rows.length > 0) {
      // First row is not a header row - unmark any false positives
      rows[0].cells.forEach(cell => cell.isHeader = false);
    }

    // Normalize column count
    for (const row of rows) {
      while (row.cells.length < numCols) {
        row.cells.push({
          text: "",
          isHeader: row.cells[0]?.isHeader || false,
          styles: {},
        });
      }
    }

    return { rows, numCols };
  }

  private isHeaderCell(cell: ParsedElement): boolean {
    // Check class names
    const className = cell.tagName.toLowerCase();
    if (className.includes('label') || className.includes('header') || className.includes('th')) {
      return true;
    }

    // Check font weight
    const fontWeight = cell.styles.fontWeight;
    if (fontWeight && (fontWeight === "bold" || fontWeight === "700" || parseInt(fontWeight) >= 600)) {
      return true;
    }

    return false;
  }

  private normalizeColor(color: string | undefined): string | undefined {
    if (!color || color === 'transparent' || color === 'rgba(0, 0, 0, 0)') return undefined;
    
    // Handle hex
    if (color.startsWith('#')) return color.substring(1).toUpperCase();
    
    // Handle rgb/rgba
    const rgbMatch = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (rgbMatch) {
      const r = parseInt(rgbMatch[1]).toString(16).padStart(2, '0');
      const g = parseInt(rgbMatch[2]).toString(16).padStart(2, '0');
      const b = parseInt(rgbMatch[3]).toString(16).padStart(2, '0');
      return (r + g + b).toUpperCase();
    }
    return undefined;
  }

  private extractCellStyles(cell: ParsedElement, tr?: ParsedElement): any {
    const styles: any = {};

    // 1. Background (Cell priority > Row priority)
    // Важно: проверяем, не прозрачный ли цвет у ячейки
    let bgColor = cell.styles.backgroundColor;
    if (!bgColor || bgColor === 'rgba(0, 0, 0, 0)' || bgColor === 'transparent') {
      bgColor = tr?.styles.backgroundColor;
    }
    
    const fill = this.normalizeColor(bgColor);
    if (fill) {
      styles.fill = fill;
    }

    // 2. Typography
    if (cell.styles.color) styles.color = this.normalizeColor(cell.styles.color);
    // ★ FIX: Возвращаем 0.75 для точного соответствия размеров (14px -> 10.5pt)
    // Это сделает текст компактнее и исправит раздутую первую колонку
    if (cell.styles.fontSize) styles.fontSize = Math.round(parseFloat(cell.styles.fontSize) * 0.75);
    
    if (cell.styles.fontFamily) styles.fontFace = cell.styles.fontFamily.split(',')[0].replace(/['"]/g, "").trim();
    
    const fw = parseInt(cell.styles.fontWeight || '400');
    if (fw >= 600) styles.bold = true;
    if (cell.styles.fontStyle === 'italic') styles.italic = true;

    // 3. Alignment
    if (cell.styles.textAlign) styles.align = cell.styles.textAlign;
    if (cell.styles.verticalAlign) styles.valign = cell.styles.verticalAlign;

    // 4. ★ STRICT BORDERS
    styles.borders = {};
    const sides = ['Top', 'Right', 'Bottom', 'Left'];
    
    sides.forEach(side => {
      const widthStr = cell.styles[`border${side}Width` as keyof typeof cell.styles];
      const styleStr = cell.styles[`border${side}Style` as keyof typeof cell.styles];
      const colorStr = cell.styles[`border${side}Color` as keyof typeof cell.styles];

      const width = parseFloat(widthStr || '0');
      
      if (width > 0 && styleStr !== 'none' && colorStr && colorStr !== 'transparent') {
        const color = this.normalizeColor(colorStr) || '000000';
        styles.borders[side.toLowerCase()] = {
          color: color,
          width: Math.max(0.75, width * 0.75), // Минимум 0.75pt чтобы было видно
          type: styleStr === 'dashed' ? 'dash' : 'solid'
        };
      }
    });

    return styles;
  }

  private convertColor(cssColor: string): string | undefined {
    if (!cssColor || cssColor === "transparent" || cssColor === "rgba(0, 0, 0, 0)") {
      return undefined;
    }

    // Handle rgb/rgba
    const rgbMatch = cssColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (rgbMatch) {
      const r = parseInt(rgbMatch[1]);
      const g = parseInt(rgbMatch[2]);
      const b = parseInt(rgbMatch[3]);
      return this.rgbToHex(r, g, b);
    }

    // Handle hex colors
    if (cssColor.startsWith("#")) {
      return cssColor.substring(1).toUpperCase();
    }

    // Handle named colors
    const namedColors: Record<string, string> = {
      black: "000000",
      white: "FFFFFF",
      red: "FF0000",
      green: "00FF00",
      blue: "0000FF",
      yellow: "FFFF00",
      cyan: "00FFFF",
      magenta: "FF00FF",
    };

    return namedColors[cssColor.toLowerCase()];
  }

  private rgbToHex(r: number, g: number, b: number): string {
    const toHex = (n: number) => {
      const hex = n.toString(16);
      return hex.length === 1 ? "0" + hex : hex;
    };
    return (toHex(r) + toHex(g) + toHex(b)).toUpperCase();
  }

  private getClassificationReason(element: ParsedElement, shapeType: PPTXShapeType): string {
    if (shapeType === "table") return "native HTML table";
    if (shapeType === "text") return "text tag without visual background";
    if (shapeType === "line") return "hr tag";
    if (shapeType === "ellipse") return "border-radius: 50% + equal dimensions";
    if (shapeType === "roundRect") {
      const hasBg = element.styles.backgroundColor && 
        element.styles.backgroundColor !== "transparent" &&
        element.styles.backgroundColor !== "rgba(0, 0, 0, 0)";
      const hasGradient = element.styles.backgroundColor?.includes('gradient');
      if (hasGradient) return `gradient + border-radius: ${element.styles.borderRadius}`;
      if (hasBg) return `background + border-radius: ${element.styles.borderRadius}`;
      return `border-radius: ${element.styles.borderRadius}`;
    }
    return "default rectangle";
  }

    /**
     * Recursively collect all text from an element and its children.
     * Used for table cells that contain nested lists, headings, etc.
     */
    private collectAllText(element: ParsedElement): string {
      let text = "";
    
      // Recursively collect from children
      if (element.children && element.children.length > 0) {
        for (const child of element.children) {
          const childText = this.collectAllText(child);
          if (childText.trim().length > 0) {
            // Add space separator if we already have text (no newlines in table cells)
            if (text.length > 0) {
              text += " ";
            }
            text += childText;
          }
        }
      }
    
      // If no children, use direct text content
      if (text.length === 0 && element.textContent && element.textContent.trim().length > 0) {
        text = element.textContent.trim();
      }
    
      return text;
    }

    /**
     * ★ STAGE 8: Smart text merging supporting rich text, links, and line breaks.
     * Tries to merge textual children into parent container with full formatting support.
     * 
     * Features:
     * - Preserves nested styles (bold > italic > underline)
     * - Handles <br> elements as line break markers
     * - Detects links and marks them with blue color + underline
     * - Preserves spacing between inline elements
     */
    private tryMergeChildren(element: ParsedElement): { 
      mergedText?: string; 
      textRuns?: Array<{ text: string; bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; color?: string; fontSize?: number; breakLine?: boolean }>;
      remainingChildren: ParsedElement[];
      isComposite: boolean;
    } {
      if (!element.children || element.children.length === 0) {
        const ownText = element.textContent?.trim();
        return { 
          mergedText: ownText || undefined, 
          remainingChildren: [], 
          isComposite: !!ownText 
        };
      }

      // Block-level elements that cannot be merged (except <br> which we handle)
      const blockTags = ['div', 'p', 'section', 'article', 'table', 'ul', 'ol', 'img', 'svg'];
      // We filter out <br> since it's inline for text
      const hasBlockChildren = element.children.some(child => 
        blockTags.includes(child.tagName.toLowerCase()) && child.tagName.toLowerCase() !== 'br'
      );

      if (hasBlockChildren) {
        return { remainingChildren: element.children, isComposite: false };
      }

      const textRuns: Array<{ text: string; bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; color?: string; fontSize?: number; breakLine?: boolean }> = [];
      let fullText = "";

      // Recursive text collector with style inheritance
      const collectText = (el: ParsedElement, parentStyles: any = {}, parentHref?: string) => {
        // Determine current element styles
        const currentStyles = {
          bold: parentStyles.bold || el.tagName === 'strong' || el.tagName === 'b' || el.styles.fontWeight === 'bold' || parseInt(el.styles.fontWeight || '0') >= 600,
          italic: parentStyles.italic || el.tagName === 'em' || el.tagName === 'i' || el.styles.fontStyle === 'italic',
          underline: parentStyles.underline || el.tagName === 'u' || el.styles.textDecoration?.includes('underline'),
          strike: parentStyles.strike || el.tagName === 's' || el.tagName === 'strike' || el.styles.textDecoration?.includes('line-through'),
          color: el.styles.color || parentStyles.color,
          fontSize: el.styles.fontSize ? parseFloat(el.styles.fontSize) : parentStyles.fontSize
        };

        // Handle links: mark as blue + underline (href extraction is future enhancement)
        let currentHref = parentHref;
        if (el.tagName === 'a') {
          currentStyles.underline = true;
          if (!currentStyles.color) currentStyles.color = '0563C1'; // Standard link color
        }

        // Handle <br> elements: add line break marker
        if (el.tagName === 'br') {
          textRuns.push({
            text: "", 
            breakLine: true // This signals PPTXGenerator to add line break
          });
          fullText += "\n";
          return;
        }

        // Handle text nodes
        if (el.tagName === 'textnode') {
          const txt = el.textContent; // Don't trim() to preserve spacing between spans
          if (txt) {
            textRuns.push({
              text: txt,
              bold: currentStyles.bold,
              italic: currentStyles.italic,
              underline: currentStyles.underline,
              strike: currentStyles.strike,
              color: currentStyles.color,
              fontSize: currentStyles.fontSize
              // hyperlink: currentHref // Future: pass href through collectText signature
            });
            fullText += txt;
          }
        } else if (el.children) {
          // Recurse into children with inherited styles
          el.children.forEach(child => collectText(child, currentStyles, currentHref));
        }
      };

      // Start collection
      element.children.forEach(child => collectText(child));

      // If no text collected, return as non-composite
      if (fullText.trim().length === 0) {
        return { remainingChildren: element.children, isComposite: false };
      }

      return {
        mergedText: fullText.replace(/\s+/g, ' ').trim(), // For preview
        textRuns: textRuns,
        remainingChildren: [],
        isComposite: true
      };
    }
}
