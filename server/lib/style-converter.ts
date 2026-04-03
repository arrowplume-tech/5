import type { ParsedElement, PPTXElement, PPTXStyles, GradientFill, GradientStop, SingleSidedBorder } from "@shared/conversion-types";

// --- Color Utilities ---
class ColorUtils {
  static normalizeHex(color: string): string | undefined {
    if (!color || color === "transparent") return undefined;

    // Check for transparent rgba (alpha = 0) - handles shorthand like "rgba(0,0,0,0) none repeat scroll..."
    // Must check BEFORE extracting RGB values to avoid converting transparent to black
    if (/rgba\s*\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)/.test(color)) return undefined;
    
    // Check for any rgba with alpha = 0 (e.g., rgba(255,0,0,0))
    if (/rgba\s*\([^)]*,\s*0\s*\)/.test(color)) return undefined;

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

    // Handle HEX
    if (color.startsWith("#")) {
      let hex = color.slice(1);
      if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
      return hex.toUpperCase();
    }

    return undefined;
  }

  static getOpacity(color: string): number | undefined {
    const match = color.match(/rgba\(\d+,\s*\d+,\s*\d+,\s*([\d.]+)\)/);
    if (match) return parseFloat(match[1]);
    return undefined;
  }
}

export class StyleConverter {
  
  /**
   * Main entry point: Converts DOM styles to PPTX styles
   */
  convertStyles(parsedElement: ParsedElement, pptxElement: PPTXElement): void {
    if (!pptxElement) return;

    const domStyles = parsedElement.styles;
    const styles: PPTXStyles = {};

    // 1. Fill & Opacity
    if (domStyles.backgroundColor) {
      if (domStyles.backgroundColor.includes("gradient")) {
        styles.fill = this.simplifyGradient(domStyles.backgroundColor);
      } else {
        const solidColor = ColorUtils.normalizeHex(domStyles.backgroundColor);
        if (solidColor) {
          styles.fill = solidColor;
          const bgOpacity = ColorUtils.getOpacity(domStyles.backgroundColor);
          if (bgOpacity !== undefined && bgOpacity < 1) styles.fillOpacity = bgOpacity;
        }
      }
    }
    // Global opacity
    if (domStyles.opacity) {
      const op = parseFloat(domStyles.opacity);
      if (!isNaN(op) && op < 1) styles.opacity = op;
    }

    // 2. Borders
    this.processBorders(domStyles, styles);

    // 3. Typography
    if (domStyles.color) {
      styles.color = ColorUtils.normalizeHex(domStyles.color);
      console.log(`[StyleConverter] Set color for ${parsedElement.id}: ${domStyles.color} → ${styles.color}`);
    }
    if (domStyles.fontSize) styles.fontSize = this.pxToPt(domStyles.fontSize);
    if (domStyles.fontFamily) styles.fontFace = domStyles.fontFamily.replace(/['"]/g, "").split(",")[0].trim();
    
    const weight = this.parseFontWeight(domStyles.fontWeight);
    if (weight >= 600) styles.bold = true;
    if (domStyles.fontStyle === "italic") styles.italic = true;
    if (domStyles.textDecoration?.includes("underline") || parsedElement.tagName === 'u') styles.underline = true;

    // ★ 4. ALIGNMENT (Stage 7 - Enhanced Logic)
    styles.align = this.detectHorizontalAlign(domStyles);
    styles.valign = this.detectVerticalAlign(domStyles, parsedElement);

    // ★ 5. PADDING / INSET (Stage 7 - Smart defaults)
    // Scale web padding by 0.6 to fit better in PPTX
    if (domStyles.padding) {
      styles.padding = this.parsePadding(domStyles.padding, 0.6);
    } 
    
    // Heuristic: If no padding but has fill/border (button-like), add safe default
    if (!styles.padding && (styles.fill || styles.line)) {
      styles.padding = { top: 0.05, right: 0.1, bottom: 0.05, left: 0.1 };
    }

    // 6. Effects
    if (domStyles.boxShadow && domStyles.boxShadow !== "none") {
      styles.shadow = this.simplifyShadow(domStyles.boxShadow);
    }

    // 7. Geometry
    if (domStyles.borderRadius) {
      const px = parseFloat(domStyles.borderRadius);
      if (!isNaN(px) && px > 0) styles.borderRadius = px / 96;
    }

    pptxElement.styles = styles;
  }

  // ★ NEW: Detect horizontal alignment (Stage 7)
  private detectHorizontalAlign(styles: any): "left" | "center" | "right" | "justify" {
    // 1. Explicit text-align
    if (styles.textAlign) {
      const align = styles.textAlign.toLowerCase();
      if (["left", "center", "right", "justify"].includes(align)) return align as any;
    }

    // 2. Flexbox justify-content
    if (styles.display?.includes("flex") || styles.display?.includes("grid")) {
      const justify = styles.justifyContent?.toLowerCase();
      if (justify === "center") return "center";
      if (justify === "flex-end" || justify === "end") return "right";
    }

    return "left";
  }

  // ★ NEW: Detect vertical alignment (Stage 7)
  private detectVerticalAlign(styles: any, element: ParsedElement): "top" | "middle" | "bottom" {
    // 1. Explicit vertical-align
    if (styles.verticalAlign === "middle") return "middle";
    if (styles.verticalAlign === "bottom") return "bottom";

    // 2. Flexbox align-items (Most common for buttons)
    if (styles.display?.includes("flex") || styles.display?.includes("grid")) {
      const alignItems = styles.alignItems?.toLowerCase();
      if (alignItems === "center") return "middle";
      if (alignItems === "flex-end" || alignItems === "end") return "bottom";
    }

    // 3. Button Heuristic: Small height + background/border = likely centered
    const h = element.position.height;
    const hasBackground = styles.backgroundColor && styles.backgroundColor !== 'transparent';
    const hasBorder = parseFloat(styles.borderWidth || '0') > 0;
    
    if (h < 0.6 && (hasBackground || hasBorder)) {
      return "middle";
    }

    // 4. Line-height heuristic
    if (styles.lineHeight && styles.height) {
        const lh = parseFloat(styles.lineHeight);
        const height = parseFloat(styles.height);
        if (!isNaN(lh) && !isNaN(height) && Math.abs(lh - height) < 5) {
            return "middle";
        }
    }

    return "top";
  }

  // --- Helpers ---

  private pxToPt(pxStr: string): number {
    const px = parseFloat(pxStr);
    return isNaN(px) ? 12 : Math.round(px * 0.75);
  }

  private parseFontWeight(weight?: string): number {
    if (!weight) return 400;
    if (weight === "bold") return 700;
    if (weight === "normal") return 400;
    return parseInt(weight) || 400;
  }

  /**
   * Turns CSS gradients into PPTX GradientFill objects.
   * Handles linear gradients only (radial is mapped to solid fallback usually, or simple radial).
   */
  private simplifyGradient(cssGradient: string): GradientFill | string | undefined {
    // Extract ONLY color values (hex or rgb), NOT keywords like "linear", "gradient", "deg"
    const hexColors = cssGradient.match(/#[a-fA-F0-9]{3,8}/g) || [];
    const rgbColors = cssGradient.match(/rgba?\([^)]+\)/gi) || [];
    const colors = [...hexColors, ...rgbColors];
    
    if (!colors || colors.length < 2) return undefined;

    // Try to parse linear gradient angle
    let angle = 90; // Default to right
    const degMatch = cssGradient.match(/(\d+)deg/);
    if (degMatch) angle = parseInt(degMatch[1]);
    else if (cssGradient.includes("to bottom")) angle = 270;
    else if (cssGradient.includes("to right")) angle = 0;

    // Convert CSS colors to Gradient Stops
    const stops: GradientStop[] = colors.map((c, index) => {
      const normalized = ColorUtils.normalizeHex(c);
      return {
        color: normalized || "CCCCCC",
        position: Math.round((index / (colors.length - 1)) * 100) / 100
      };
    }).filter(s => s.color);

    return {
      type: "linear",
      angle: angle,
      stops: stops
    };
  }

  private processBorders(domStyles: any, pptxStyles: PPTXStyles): void {
    const sides = ['Top', 'Right', 'Bottom', 'Left'];
    const borders = sides.map(side => ({
      side: side.toLowerCase(),
      width: parseFloat(domStyles[`border${side}Width`] || '0'),
      style: domStyles[`border${side}Style`] || 'none',
      color: ColorUtils.normalizeHex(domStyles[`border${side}Color`] || '')
    }));

    // Filter visible borders
    const visible = borders.filter(b => b.width > 0 && b.style !== 'none' && b.color);

    if (visible.length === 0) return;

    // Check for uniformity (All 4 sides are same)
    const first = visible[0];
    const isUniform = visible.length === 4 && visible.every(b => 
      b.width === first.width && 
      b.style === first.style && 
      b.color === first.color
    );

    if (isUniform) {
      pptxStyles.line = {
        color: first.color!,
        width: Math.max(1, first.width * 0.75), // px to pt
        dashType: this.mapDashType(first.style)
      };
    } else {
      // Single sided borders
      pptxStyles.singleSidedBorders = visible.map(b => ({
        side: b.side as any,
        color: b.color!,
        width: Math.max(1, b.width * 0.75),
        dashType: this.mapDashType(b.style)
      }));
    }
  }

  private mapDashType(style: string): any {
    if (style === 'dashed') return 'dash';
    if (style === 'dotted') return 'dot';
    return 'solid';
  }

  private simplifyShadow(boxShadow: string): PPTXStyles['shadow'] | undefined {
    // Regex to find numbers: offsets, blur
    const nums = boxShadow.match(/-?[\d.]+(px|em)?/g);
    // Regex to find color
    const colorMatch = boxShadow.match(/(rgba?\([^)]+\)|#[a-fA-F0-9]{3,8})/);
    
    if (!nums || nums.length < 2 || !colorMatch) return undefined;

    const values = nums.map(n => parseFloat(n));
    const x = values[0] || 0;
    const y = values[1] || 0;
    const blur = values[2] || 0;

    // Determine opacity from rgba or default to 0.4
    const opacity = ColorUtils.getOpacity(colorMatch[0]) ?? 0.4;
    const color = ColorUtils.normalizeHex(colorMatch[0]) || "000000";

    return {
      type: "outer",
      blur: blur * 0.75, // px to pt approx
      offset: { x: x / 96, y: y / 96 }, // px to inches
      color: color,
      opacity: opacity
    };
  }

  private parsePadding(paddingStr: string, scaleFactor: number): { top: number, right: number, bottom: number, left: number } | undefined {
    const parts = paddingStr.replace(/px/g, "").split(/\s+/).map(Number).filter(n => !isNaN(n));
    const toInch = (px: number) => (px / 96) * scaleFactor;

    if (parts.length === 0) return undefined;
    
    let top, right, bottom, left;
    
    if (parts.length === 1) { [top, right, bottom, left] = [parts[0], parts[0], parts[0], parts[0]]; }
    else if (parts.length === 2) { [top, right, bottom, left] = [parts[0], parts[1], parts[0], parts[1]]; }
    else if (parts.length === 3) { [top, right, bottom, left] = [parts[0], parts[1], parts[2], parts[1]]; }
    else { [top, right, bottom, left] = [parts[0], parts[1], parts[2], parts[3]]; }

    return { top: toInch(top), right: toInch(right), bottom: toInch(bottom), left: toInch(left) };
  }
}
