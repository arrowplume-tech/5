import PptxGenJS from "pptxgenjs";
import { writeFileSync, mkdirSync, existsSync, unlinkSync, rmdirSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { setTimeout as setTimeoutPromise } from "timers/promises";
import type { 
  PPTXElement, 
  ConversionOptions, 
  TextRun, 
  PPTXStyles 
} from "@shared/conversion-types";

const IMAGE_DOWNLOAD_TIMEOUT_MS = 5000;
const IMAGE_MAX_SIZE_BYTES = 5 * 1024 * 1024;

export class PPTXGenerator {
  private pptx: PptxGenJS;
  private options: ConversionOptions;
  private tempImageDir: string;
  private imageCounter: number = 0;
  private downloadedImages: Map<string, string> = new Map();

  constructor(options: ConversionOptions) {
    // Инициализация библиотеки (поддержка ESM/CommonJS)
    const PptxConstructor = (PptxGenJS as any).default || PptxGenJS;
    this.pptx = new PptxConstructor();
    this.options = options;
    
    // Create temp directory for images
    this.tempImageDir = join(tmpdir(), `pptx-images-${Date.now()}`);
    try {
      mkdirSync(this.tempImageDir, { recursive: true });
    } catch (e) {
      console.warn(`[PPTXGenerator] ⚠️ Could not create temp image dir:`, e);
    }
    
    // Настройка макета слайда
    const slideWidth = options.slideWidth || 13.333;
    const slideHeight = options.slideHeight || 7.5;
    
    this.pptx.layout = "LAYOUT_WIDE"; // Сброс дефолта
    this.pptx.defineLayout({
      name: "CUSTOM",
      width: slideWidth,
      height: slideHeight,
    });
    this.pptx.layout = "CUSTOM";
    
    console.log(`[PPTXGenerator] Initialized with slide: ${slideWidth}" x ${slideHeight}"`);
  }

  /**
   * Main entry point
   */
  async generate(elements: PPTXElement[]): Promise<void> {
    const slide = this.pptx.addSlide();
    
    console.log(`[PPTXGenerator] Rendering ${elements.length} root elements...`);
    await this.renderElementsRecursively(slide, elements);
  }

  private validateElement(el: PPTXElement): boolean {
    const MIN_SIZE = 0.01;
    const MAX_X = 20;
    const MAX_Y = 15;
    
    if (el.position.width < MIN_SIZE || el.position.height < MIN_SIZE) {
      console.warn(`[PPTXGenerator] ⚠️ Skipping ${el.id}: invalid size (${el.position.width.toFixed(3)}" x ${el.position.height.toFixed(3)}")`);
      return false;
    }
    
    if (el.position.x < 0 || el.position.y < 0) {
      console.warn(`[PPTXGenerator] ⚠️ Skipping ${el.id}: negative position (${el.position.x.toFixed(3)}", ${el.position.y.toFixed(3)}")`);
      return false;
    }
    
    if (el.position.x > MAX_X || el.position.y > MAX_Y) {
      console.warn(`[PPTXGenerator] ⚠️ Skipping ${el.id}: position outside slide (${el.position.x.toFixed(3)}", ${el.position.y.toFixed(3)}")`);
      return false;
    }
    
    return true;
  }

  /**
   * Recursive rendering loop
   */
  private async renderElementsRecursively(slide: PptxGenJS.Slide, elements: PPTXElement[]): Promise<void> {
    for (const el of elements) {
      if (el.type === 'skip') continue;

      if (!this.validateElement(el)) continue;

      if (el.type === 'table' && el.tableData) {
        this.renderTable(slide, el);
        continue;
      }

      if (el.type === 'image' && el.src) {
        await this.renderImage(slide, el);
        continue;
      }

      if (['rect', 'roundRect', 'ellipse', 'triangle', 'line', 'text'].includes(el.type)) {
        this.renderCompositeShape(slide, el);
      }

      if (el.children && el.children.length > 0 && !el.isComposite) {
        await this.renderElementsRecursively(slide, el.children);
      }
    }
  }

  private async downloadImage(url: string): Promise<string | null> {
    if (this.downloadedImages.has(url)) {
      return this.downloadedImages.get(url)!;
    }

    console.log(`[PPTXGenerator] 📥 Downloading external image: ${url.substring(0, 60)}...`);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), IMAGE_DOWNLOAD_TIMEOUT_MS);

      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'SlideShot/3.0',
          'Accept': 'image/*'
        }
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        console.warn(`[PPTXGenerator] ⚠️ Image download failed: HTTP ${response.status}`);
        return null;
      }

      const contentLength = response.headers.get('content-length');
      if (contentLength && parseInt(contentLength) > IMAGE_MAX_SIZE_BYTES) {
        console.warn(`[PPTXGenerator] ⚠️ Image too large: ${contentLength} bytes`);
        return null;
      }

      const contentType = response.headers.get('content-type') || 'image/png';
      const format = contentType.split('/')[1]?.split(';')[0] || 'png';
      
      const buffer = Buffer.from(await response.arrayBuffer());
      
      const fileName = `downloaded-${this.imageCounter++}.${format}`;
      const filePath = join(this.tempImageDir, fileName);
      writeFileSync(filePath, buffer);
      
      this.downloadedImages.set(url, filePath);
      console.log(`[PPTXGenerator] ✅ Downloaded image saved: ${fileName} (${buffer.length} bytes)`);
      
      return filePath;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.warn(`[PPTXGenerator] ⚠️ Failed to download image: ${errorMessage}`);
      return null;
    }
  }

  /**
   * ★ STAGE 9: Render image element.
   * Inserts an image from URL or Base64 into the slide.
   */
  private async renderImage(slide: PptxGenJS.Slide, el: PPTXElement): Promise<void> {
    if (!el.src) return;

    let imagePath: string | null = null;

    if (typeof el.src === 'string' && el.src.startsWith('data:image/')) {
      try {
        const matches = el.src.match(/^data:image\/(\w+);base64,(.+)$/);
        if (matches) {
          const format = matches[1];
          const base64Data = matches[2];
          const buffer = Buffer.from(base64Data, 'base64');
          
          const fileName = `img-${this.imageCounter++}.${format}`;
          imagePath = join(this.tempImageDir, fileName);
          writeFileSync(imagePath, buffer);
          
          console.log(`[PPTXGenerator] 📦 Saved data URL to temp file: ${fileName} (${buffer.length} bytes)`);
        }
      } catch (convError) {
        console.error(`[PPTXGenerator] ⚠️ Failed to process data URL:`, convError);
        this.renderImagePlaceholder(slide, el);
        return;
      }
    } else if (typeof el.src === 'string' && (el.src.startsWith('http://') || el.src.startsWith('https://'))) {
      imagePath = await this.downloadImage(el.src);
      if (!imagePath) {
        console.warn(`[PPTXGenerator] ⚠️ Using placeholder for failed image: ${el.src.substring(0, 50)}...`);
        this.renderImagePlaceholder(slide, el);
        return;
      }
    } else {
      imagePath = el.src;
    }

    if (!imagePath) {
      this.renderImagePlaceholder(slide, el);
      return;
    }

    const opts: any = {
      path: imagePath,
      x: el.position.x,
      y: el.position.y,
      w: el.position.width,
      h: el.position.height,
    };

    try {
      slide.addImage(opts);
      console.log(`[PPTXGenerator] 🖼️ Image added: ${imagePath.substring(imagePath.length - 30)}`);
    } catch (e) {
      console.error(`[PPTXGenerator] ⚠️ Failed to render image: ${el.src?.substring(0, 50)}`, e);
      this.renderImagePlaceholder(slide, el);
    }
  }

  private renderImagePlaceholder(slide: PptxGenJS.Slide, el: PPTXElement): void {
    slide.addShape(this.pptx.ShapeType.rect, {
      x: el.position.x,
      y: el.position.y,
      w: el.position.width,
      h: el.position.height,
      fill: { color: "EEEEEE" },
      line: { color: "CCCCCC", width: 1 }
    });
    slide.addText("Image", {
      x: el.position.x,
      y: el.position.y,
      w: el.position.width,
      h: el.position.height,
      align: "center",
      valign: "middle",
      fontSize: 10,
      color: "999999"
    });
  }

  /**
   * The Heart of Stage 4: Renders a shape, potentially with text inside it.
   * Maps CSS styles to PPTX properties accurately.
   */
  private renderCompositeShape(slide: PptxGenJS.Slide, el: PPTXElement) {
    const opts: any = {
      x: el.position.x,
      y: el.position.y,
      w: el.position.width,
      h: el.position.height,
    };

    // --- 1. Appearance (Fill & Border) ---
    const fill = this.getFill(el.styles);
    if (fill) {
      opts.fill = fill;
    }

    const line = this.getLine(el.styles);
    if (line) opts.line = line;

    if (el.styles.shadow) {
      opts.shadow = {
        type: el.styles.shadow.type,
        color: el.styles.shadow.color,
        blur: el.styles.shadow.blur,
        offset: { x: el.styles.shadow.offset.x * 72, y: el.styles.shadow.offset.y * 72 },
        opacity: el.styles.shadow.opacity
      };
    }

    // --- 2. Shape Geometry ---
    if (el.type !== 'text') {
      opts.shape = this.mapShapeType(el.type);
      
      if (el.type === 'roundRect' && el.styles.borderRadius) {
        opts.rectRadius = Math.min(1, el.styles.borderRadius / (Math.min(el.position.width, el.position.height) / 2)) * 0.5;
      }
    }

    // --- 3. Content (Text or List) ---
    
    // ★ A) LISTS (Stage 6)
    if (el.isListContainer && el.listItems && el.listItems.length > 0) {
      
      // Setup padding for list
      if (el.styles.padding) {
        opts.inset = {
          pt: {
            t: el.styles.padding.top * 72,
            r: el.styles.padding.right * 72,
            b: el.styles.padding.bottom * 72,
            l: el.styles.padding.left * 72
          }
        };
      } else {
        opts.inset = 5;
      }
      
      opts.align = el.styles.align || 'left';
      opts.valign = el.styles.valign || 'top';
      opts.wrap = true;

      // Map ListItemData to PptxGenJS TextProps
      const listContent = el.listItems.map(item => ({
        text: item.text,
        options: {
          bullet: item.bullet ? { type: 'bullet' as const, characterCode: '2022' } : true, // 2022 = standard bullet
          fontSize: item.fontSize || el.styles.fontSize || 12,
          fontFace: item.fontFace || el.styles.fontFace || "Arial",
          color: (item.color || el.styles.color || "000000").replace('#', ''),
          bold: item.bold ?? el.styles.bold,
          italic: item.italic ?? el.styles.italic,
          breakLine: true, // Each list item on new line
          indentLevel: item.level || 0
        }
      }));

      slide.addText(listContent, opts);
      return; // Exit after rendering list
    }

    // ★ B) REGULAR TEXT (Stage 4-5)
    const hasText = (el.textRuns && el.textRuns.length > 0) || (el.text && el.text.trim().length > 0);

    if (hasText) {
      // Mapping padding (inset)
      if (el.styles.padding) {
        opts.inset = {
          pt: {
            t: el.styles.padding.top * 72,
            r: el.styles.padding.right * 72,
            b: el.styles.padding.bottom * 72,
            l: el.styles.padding.left * 72
          }
        };
      } else {
        opts.inset = 5; // Default 5pt
      }

      // Alignment
      opts.align = el.styles.align || 'left';
      opts.valign = el.styles.valign || 'top';
      
      // Word Wrap - disable for short text without spaces (prevents vertical line breaking of numbers like "25")
      const isShortText = el.text && el.text.trim().length < 20 && !el.text.includes(' ');
      opts.wrap = !isShortText;
      opts.autoFit = false;

      // Prepare content using helper
      const textContent = this.prepareTextContent(el.text, el.textRuns, el.styles);
      
      // Log what we're adding
      const contentPreview = typeof textContent === 'string' 
        ? textContent.substring(0, 50)
        : textContent.map(r => `"${r.text.substring(0, 15)}"`).join(', ').substring(0, 60);
      
      console.log(`[PPTXGenerator] 📦 Render ${el.type} ${el.id}: pos=(${el.position.x.toFixed(2)}", ${el.position.y.toFixed(2)}"), size=(${el.position.width.toFixed(2)}" x ${el.position.height.toFixed(2)}"), hasShape=${!!opts.shape}, content=[${contentPreview}...]`);
      
      // Apply base styles for simple text
      // ★ FIX: Detect language for simple text (non-rich text)
      const textLang = this.detectLanguage(el.text || '');
      if (typeof textContent === 'string') {
        opts.fontSize = el.styles.fontSize || 12;
        opts.fontFace = el.styles.fontFace || "Arial";
        opts.color = (el.styles.color || "000000").replace('#', '');
        opts.bold = el.styles.bold;
        opts.italic = el.styles.italic;
        if (el.styles.underline) opts.underline = { style: "sng" };
        opts.lang = textLang; // ★ Set language for spellcheck
      }

      // ★ CRITICAL: Handle shape with text separately
      if (opts.shape) {
        // First: Add the shape (without text)
        slide.addShape(opts.shape as any, opts);
        console.log(`[PPTXGenerator] ✅ Shape rendered: ${el.id}`);
        
        // Second: Add text ON TOP of the shape (overlaid)
        // Create text options that match the shape boundaries
        const textOpts: any = {
          x: el.position.x,
          y: el.position.y,
          w: el.position.width,
          h: el.position.height,
          align: opts.align,
          valign: opts.valign,
          inset: [0.1, 0.08, 0.1, 0.08],  // [top, right, bottom, left] padding
          wrap: true,  // Always enable word wrap for shapes
          fontSize: opts.fontSize,
          fontFace: opts.fontFace,
          color: opts.color,
          bold: opts.bold,
          italic: opts.italic,
          lineSpacing: 14,  // Reduce line spacing to fit text better
          lang: textLang, // ★ Set language for spellcheck
        };
        
        slide.addText(textContent, textOpts);
        console.log(`[PPTXGenerator] ✅ Text overlaid on shape: ${el.id}`);
      } else {
        // For pure text elements (no shape), use addText normally
        slide.addText(textContent, opts);
        console.log(`[PPTXGenerator] ✅ Text rendered: ${el.id}`);
      }

    } else {
      // --- 4. Visual Only (No Text) ---
      if (opts.shape) {
        slide.addShape(opts.shape as any, opts);
      }
    }

    // --- 5. Single Sided Borders (Overlay) ---
    if (el.styles.singleSidedBorders) {
      this.renderSingleSidedBorders(slide, el);
    }
  }

  /**
   * Helper: Prepares text content (Simple or Rich) for Shapes and Table Cells
   */
  private prepareTextContent(
    text: string | undefined, 
    textRuns: TextRun[] | undefined, 
    containerStyles: PPTXStyles
  ): string | any[] {
    
    // ★ STAGE 8: Rich Text with breakLine support
    if (textRuns && textRuns.length > 0) {
      console.log(`[PPTXGenerator] 📝 Using ${textRuns.length} textRuns:`, 
        textRuns.map(r => `"${r.text.substring(0, 20)}" (${r.fontSize}px, break=${r.breakLine})`).join(', ')
      );
      
      return textRuns.map(run => {
        // ★ FIX: Automatic contrast detection
        const containerBg = typeof containerStyles.fill === 'string' ? containerStyles.fill : undefined;
        let textColor = run.color || containerStyles.color || "000000";
        
        // If container background is dark and text is also dark, switch text to white
        if (containerBg && this.isDarkColor(containerBg)) {
          if (this.isDarkColor(textColor)) {
            console.log(`[PPTXGenerator] 🔄 Contrast Fix: Dark text on dark background, switching to white`);
            textColor = "FFFFFF";
          }
        }

        // ★ FIX: Detect text language for proper spellcheck
        const textLang = this.detectLanguage(run.text);

        // Base options
        const options: any = {
          fontSize: run.fontSize || containerStyles.fontSize || 12,
          fontFace: run.fontFace || containerStyles.fontFace || "Arial",
          color: this.normalizeColor(textColor),
          bold: run.bold ?? containerStyles.bold,
          italic: run.italic ?? containerStyles.italic,
          lang: textLang, // ★ Set language for spellcheck
        };

        // Handle strikethrough
        if (run.strike) {
          options.strike = true;
        }

        // Handle underline
        if (run.underline) {
          options.underline = { style: "sng" };
        }

        // ★ STAGE 8: Handle line breaks from <br> or block element separation
        if (run.breakLine) {
          options.breakLine = true;
        }

        return {
          text: run.text,
          options: options
        };
      });
    }

    // 2. Simple Text
    if (text && text.trim().length > 0) {
      return text;
    }

    return "";
  }

  private renderTable(slide: PptxGenJS.Slide, el: PPTXElement) {
    if (!el.tableData) return;

    const { rows, numCols, colWidths } = el.tableData;
    
    // --- 1. Ширины колонок (Scale to Fit) ---
    let finalColWidths: number[] = [];
    if (colWidths && colWidths.length > 0) {
        for (let i = 0; i < numCols; i++) finalColWidths[i] = colWidths[i] || (el.position.width / numCols);
    } else {
        finalColWidths = new Array(numCols).fill(el.position.width / numCols);
    }
    const totalCalculatedWidth = finalColWidths.reduce((sum, w) => sum + w, 0);
    const targetWidth = el.position.width;
    
    // ★ SAFETY SQUEEZE: Сжимаем таблицу чуть сильнее (98% от контейнера), чтобы точно не вылезала
    if (totalCalculatedWidth > targetWidth * 0.98) {
        const scaleFactor = (targetWidth * 0.98) / totalCalculatedWidth;
        finalColWidths = finalColWidths.map(w => w * scaleFactor);
    }

    // --- 2. Рендер строк ---
    const pptxRows: any[] = rows.map(row => {
      return row.cells.map(cell => {
        const styles = cell.styles;
        const cellText = this.prepareTextContent(cell.text, cell.textRuns, styles);
        
        // Шрифт уже масштабирован в classifier (0.75), используем как есть
        const baseFontSize = styles.fontSize || 10;

        // ★ ГРАНИЦЫ: Инициализируем как "Нет границ"
        const noBorder = { type: 'none' };
        const borderOpts: any = { top: noBorder, right: noBorder, bottom: noBorder, left: noBorder };

        // Если есть CSS границы, применяем их
        if (styles.borders) {
          if (styles.borders.top) borderOpts.top = { pt: styles.borders.top.width, color: styles.borders.top.color.replace('#', '') };
          if (styles.borders.right) borderOpts.right = { pt: styles.borders.right.width, color: styles.borders.right.color.replace('#', '') };
          if (styles.borders.bottom) borderOpts.bottom = { pt: styles.borders.bottom.width, color: styles.borders.bottom.color.replace('#', '') };
          if (styles.borders.left) borderOpts.left = { pt: styles.borders.left.width, color: styles.borders.left.color.replace('#', '') };
        } 
        
        // ★ WHITE GAP HACK (Белые полосы между строками)
        const hasFill = !!styles.fill;
        const isHeader = cell.isHeader;
        
        // Применяем хак только к данным. 
        // Важно: не трогаем строку "Итого", у которой есть верхняя граница.
        const hasTopBorder = !!styles.borders?.top;

        if (hasFill && !isHeader && !hasTopBorder) {
            // Рисуем белую линию сверху и снизу, чтобы отделить строки
            borderOpts.top = { pt: 6, color: 'FFFFFF' };
            borderOpts.bottom = { pt: 6, color: 'FFFFFF' };
        }

        const cellOpts: any = {
          fontFace: styles.fontFace || "Arial",
          fontSize: baseFontSize,
          color: (styles.color || "000000").replace('#', ''),
          bold: styles.bold || cell.isHeader,
          italic: styles.italic,
          align: styles.align || 'left',
          valign: styles.valign || 'middle',
          wrap: true,
          
          border: borderOpts,

          rowspan: cell.rowSpan,
          colspan: cell.colSpan,
          margin: [2, 4, 2, 4] // Компактные отступы
        };

        if (styles.fill) {
            if (typeof styles.fill === 'string') {
                cellOpts.fill = { color: styles.fill.replace('#', '') };
            } else if (typeof styles.fill === 'object' && (styles.fill as any).type === 'linear') {
                 const stops = (styles.fill as any).stops;
                 if (stops && stops.length > 0) {
                     cellOpts.fill = { color: stops[0].color.replace('#', '') };
                 }
            }
        }

        return { text: cellText, options: cellOpts };
      });
    });

    slide.addTable(pptxRows, {
      x: el.position.x,
      y: el.position.y,
      w: targetWidth,
      colW: finalColWidths,
      autoPage: false,
      verbose: false
    });
    
    console.log(`[PPTXGenerator] 📊 Rendered table with CLEAN borders`);
  }

  private renderSingleSidedBorders(slide: PptxGenJS.Slide, el: PPTXElement) {
    const pos = el.position;
    el.styles.singleSidedBorders?.forEach(border => {
      let x = pos.x, y = pos.y, w = 0, h = 0;
      
      // ★ FIX: Increase minimum line width for visibility
      const lineWidth = Math.max(border.width, 2); // Minimum 2 pt instead of default

      switch (border.side) {
        case 'top': 
          w = pos.width; 
          // Offset slightly inward so line is visible inside the shape
          y += 0.05;
          break;
        case 'bottom': 
          y += pos.height - lineWidth / 72; // Adjust Y for line thickness
          w = pos.width; 
          break;
        case 'left': 
          h = pos.height; 
          // Offset slightly inward
          x += 0.05;
          break;
        case 'right': 
          x += pos.width - lineWidth / 72; // Adjust X for line thickness
          h = pos.height; 
          break;
      }

      // ★ Debug logging
      console.log(`[PPTXGenerator] 📏 Drawing ${border.side} border: x=${x.toFixed(3)}", y=${y.toFixed(3)}", w=${w.toFixed(3)}", h=${h.toFixed(3)}", color=${border.color}, width=${lineWidth}pt`);

      slide.addShape(this.pptx.ShapeType.line, {
        x, y, w, h,
        line: {
          color: border.color.replace('#', ''),
          width: lineWidth,
          dashType: border.dashType as any
        }
      });
    });
  }

  // --- Helpers ---

  private mapShapeType(type: string): any {
    switch (type) {
      case 'rect': return this.pptx.ShapeType.rect;
      case 'roundRect': return this.pptx.ShapeType.roundRect;
      case 'ellipse': return this.pptx.ShapeType.ellipse;
      case 'triangle': return this.pptx.ShapeType.triangle;
      case 'line': return this.pptx.ShapeType.line;
      default: return this.pptx.ShapeType.rect;
    }
  }

  private getFill(styles: PPTXStyles): any {
    if (!styles.fill) return undefined;
    
    if (typeof styles.fill === 'string') {
      // Handle RGB(a) or HEX strings
      let color = styles.fill.trim();
      const rgbMatch = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (rgbMatch) {
        const r = parseInt(rgbMatch[1]);
        const g = parseInt(rgbMatch[2]);
        const b = parseInt(rgbMatch[3]);
        color = ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
      } else {
        // HEX or short HEX
        color = color.replace('#', '');
      }
      return { color, transparency: styles.fillOpacity ? (1 - styles.fillOpacity) * 100 : 0 };
    }

    // GradientFill - PptxGenJS has limited gradient support
    if (typeof styles.fill === 'object' && (styles.fill as any).type) {
      const grad = styles.fill as any;
      if (grad.type === 'linear' && grad.stops && grad.stops.length >= 2) {
        // Use first and last color for a simple 2-color gradient
        const firstStop = grad.stops[0];
        const lastStop = grad.stops[grad.stops.length - 1];
        
        // Convert RGB to hex if needed
        const convertColor = (c: string | undefined) => {
          if (!c) return '667EEA';
          const match = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
          if (match) {
            const r = parseInt(match[1]);
            const g = parseInt(match[2]);
            const b = parseInt(match[3]);
            return ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
          }
          return c.replace('#', '');
        };
        
        const fill = {
          type: 'solid',
          color: convertColor(firstStop.color),
          transparency: 0
        };
        
        return fill;
      }
    }
    return undefined;
  }

  private getLine(styles: PPTXStyles): any {
    if (!styles.line) return undefined;
    return {
      color: styles.line.color.replace('#', ''),
      width: styles.line.width,
      dashType: styles.line.dashType as any,
      transparency: styles.line.transparency
    };
  }

  /**
   * Normalize color from any format (hex, rgb, rgba, named) to hex string
   */
  private normalizeColor(color: string): string {
    if (!color || color === "transparent") return "000000";

    // Handle named colors
    const namedColors: Record<string, string> = {
      black: "000000", white: "FFFFFF", red: "FF0000", green: "00FF00", blue: "0000FF",
      yellow: "FFFF00", cyan: "00FFFF", magenta: "FF00FF", gray: "808080", grey: "808080",
      orange: "FFA500", purple: "800080", navy: "000080", teal: "008080"
    };
    if (namedColors[color.toLowerCase()]) return namedColors[color.toLowerCase()];

    // Handle RGB/RGBA
    const rgbMatch = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (rgbMatch) {
      const r = parseInt(rgbMatch[1]);
      const g = parseInt(rgbMatch[2]);
      const b = parseInt(rgbMatch[3]);
      return ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
    }

    // Handle HEX (with or without #)
    const hexColor = color.startsWith("#") ? color.slice(1) : color;
    if (/^[a-fA-F0-9]{6}$/.test(hexColor)) {
      return hexColor.toUpperCase();
    }
    if (/^[a-fA-F0-9]{3}$/.test(hexColor)) {
      return hexColor.split('').map(c => c + c).join('').toUpperCase();
    }

    return "000000"; // Fallback
  }

  /**
   * ★ FIX: Determine if a color is dark or light
   * Uses luminance formula: (0.299 * R + 0.587 * G + 0.114 * B) / 255
   * Returns true if luminance < 0.5 (dark color)
   */
  private isDarkColor(color: string | undefined): boolean {
    if (!color) return true; // Default to dark for safety
    
    // Handle hex colors without #
    let hex = color;
    if (!color.startsWith("#") && !color.startsWith("rgb")) {
      // Might be plain hex like "FFFFFF" - normalize it first
      const normalized = this.normalizeColor(color);
      if (normalized !== "000000") {
        hex = normalized;
      }
    } else {
      hex = this.normalizeColor(color);
    }
    
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    
    // Calculate luminance
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance < 0.5;
  }

  /**
   * ★ FIX: Detect text language based on character patterns
   * Returns appropriate language code for PowerPoint spellcheck
   * Supports: Russian (ru-RU), English (en-US), and mixed content
   */
  private detectLanguage(text: string): string {
    if (!text || text.trim().length === 0) {
      return 'en-US'; // Default to English
    }

    // Count Cyrillic characters (Russian, Ukrainian, Bulgarian, etc.)
    const cyrillicPattern = /[\u0400-\u04FF]/g;
    const cyrillicMatches = text.match(cyrillicPattern);
    const cyrillicCount = cyrillicMatches ? cyrillicMatches.length : 0;

    // Count Latin characters
    const latinPattern = /[a-zA-Z]/g;
    const latinMatches = text.match(latinPattern);
    const latinCount = latinMatches ? latinMatches.length : 0;

    const totalLetters = cyrillicCount + latinCount;
    
    if (totalLetters === 0) {
      return 'en-US'; // No letters detected, default to English
    }

    // If more than 50% of letters are Cyrillic, mark as Russian
    if (cyrillicCount / totalLetters > 0.5) {
      return 'ru-RU';
    }

    // Otherwise default to English
    return 'en-US';
  }


  async toBuffer(): Promise<Buffer> {
    const uint8Array = await this.pptx.write({ outputType: "arraybuffer" });
    return Buffer.from(uint8Array as ArrayBuffer);
  }
}
