/**
 * Multi-Slide Generator
 * 
 * Генерирует PowerPoint презентацию из нескольких слайдов с правильной нумерацией,
 * индикаторами продолжения и навигацией.
 */

import PptxGenJS from "pptxgenjs";
import type { PPTXElement, ConversionOptions } from "@shared/conversion-types";

export interface SlideMetadata {
  title?: string;
  slideNumber: number;
  totalSlides: number;
  isContinuation: boolean;
}

export class MultiSlideGenerator {
  private pptx: any;
  private options: ConversionOptions;
  
  constructor(options: ConversionOptions) {
    const PptxConstructor = (PptxGenJS as any).default || PptxGenJS;
    this.pptx = new PptxConstructor();
    this.options = options;
    
    // Настраиваем размер слайда
    this.pptx.defineLayout({
      name: "CUSTOM",
      width: options.slideWidth || 13.333,
      height: options.slideHeight || 7.5
    });
    this.pptx.layout = "CUSTOM";
    
    console.log(`[MultiSlideGenerator] Initialized with ${options.slideWidth || 13.333}" x ${options.slideHeight || 7.5}"`);
  }
  
  /**
   * Генерирует презентацию из нескольких слайдов
   */
  generate(slides: PPTXElement[][], mainTitle?: string): any {
    const totalSlides = slides.length;
    
    console.log(`[MultiSlideGenerator] Generating ${totalSlides} slides`);
    
    for (let i = 0; i < slides.length; i++) {
      const elements = slides[i];
      const metadata: SlideMetadata = {
        title: mainTitle,
        slideNumber: i + 1,
        totalSlides,
        isContinuation: i > 0
      };
      
      this.generateSlide(elements, metadata);
    }
    
    return this.pptx;
  }
  
  /**
   * Генерирует один слайд
   */
  private generateSlide(elements: PPTXElement[], metadata: SlideMetadata): void {
    const slide = this.pptx.addSlide();
    const { slideWidth = 13.333, slideHeight = 7.5 } = this.options;
    
    console.log(`[MultiSlideGenerator] Slide ${metadata.slideNumber}/${metadata.totalSlides}: ${elements.length} elements`);
    
    // Добавляем индикатор продолжения
    if (metadata.isContinuation && metadata.title) {
      slide.addText(`${metadata.title} (продолжение)`, {
        x: 0.5,
        y: 0.15,
        w: slideWidth - 1,
        h: 0.25,
        fontSize: 10,
        color: '666666',
        italic: true,
        align: 'left'
      });
    }
    
    // Добавляем номер слайда
    slide.addText(`${metadata.slideNumber} / ${metadata.totalSlides}`, {
      x: slideWidth - 1,
      y: slideHeight - 0.4,
      w: 0.8,
      h: 0.25,
      fontSize: 8,
      color: '999999',
      align: 'right'
    });
    
    // Добавляем элементы
    this.addElements(slide, elements);
  }
  
  /**
   * Добавляет элементы на слайд
   */
  private addElements(slide: any, elements: PPTXElement[]): void {
    // Сортируем по Z-index (background элементы сначала)
    const sorted = this.sortByZIndex(elements);
    
    for (const el of sorted) {
      this.addElement(slide, el);
    }
  }
  
  /**
   * Сортирует элементы по визуальному порядку
   */
  private sortByZIndex(elements: PPTXElement[]): PPTXElement[] {
    return [...elements].sort((a, b) => {
      // Фоновые элементы (rect без текста) идут первыми
      const aIsBackground = (a.type === 'rect' || a.type === 'roundRect') && !a.text;
      const bIsBackground = (b.type === 'rect' || b.type === 'roundRect') && !b.text;
      
      if (aIsBackground && !bIsBackground) return -1;
      if (!aIsBackground && bIsBackground) return 1;
      
      // Затем по Y
      return a.position.y - b.position.y;
    });
  }
  
  /**
   * Добавляет один элемент на слайд
   */
  private addElement(slide: any, element: PPTXElement): void {
    const { type, position, styles, text } = element;
    
    const baseProps: any = {
      x: position.x,
      y: position.y,
      w: position.width,
      h: position.height
    };
    
    // Fill
    if (styles?.fill) {
      baseProps.fill = this.convertFill(styles.fill);
    }
    
    // Border
    if (styles?.line) {
      baseProps.line = {
        color: this.extractColorString(styles.line.color),
        pt: this.extractLineWidth(styles.line.width)
      };
    }
    
    switch (type) {
      case 'text':
        this.addTextBox(slide, element, baseProps);
        break;
        
      case 'rect':
        slide.addShape(this.pptx.ShapeType.rect, baseProps);
        break;
        
      case 'roundRect':
        if (styles?.borderRadius) {
          baseProps.rectRadius = this.extractBorderRadius(styles.borderRadius);
        }
        slide.addShape(this.pptx.ShapeType.roundRect, baseProps);
        break;
        
      case 'ellipse':
        slide.addShape(this.pptx.ShapeType.ellipse, baseProps);
        break;
        
      case 'line':
        baseProps.h = 0;
        slide.addShape(this.pptx.ShapeType.line, baseProps);
        break;
    }
    
    // Если shape имеет текст - добавляем отдельным textbox поверх
    if (type !== 'text' && text && text.trim()) {
      this.addTextOverlay(slide, element, baseProps);
    }
  }
  
  /**
   * Добавляет текстовый элемент
   */
  private addTextBox(slide: any, element: PPTXElement, baseProps: any): void {
    const { text, styles } = element;
    if (!text) return;
    
    const textProps: any = {
      ...baseProps,
      text,
      fontSize: this.extractFontSize(styles?.fontSize),
      color: this.extractColorString(styles?.color) || '000000',
      align: this.extractTextAlign(styles?.align),
      valign: this.extractVerticalAlign(styles?.valign),
      fontFace: this.extractFontFamily(styles?.fontFamily),
      bold: Boolean(styles?.bold),
      italic: Boolean(styles?.italic),
      underline: Boolean(styles?.underline)
    };
    
    // Line spacing
    const fontSize = this.extractFontSize(styles?.fontSize);
    const lineSpacing = Math.round(fontSize * 1.3);
    textProps.lineSpacing = lineSpacing;
    
    // Добавляем buffer для ширины чтобы избежать нежелательных переносов
    if (styles?.align !== 'center') {
      textProps.w = (baseProps.w || 0) * 1.15;
    }
    
    slide.addText(text, textProps);
  }
  
  /**
   * Добавляет текст поверх shape
   */
  private addTextOverlay(slide: any, element: PPTXElement, baseProps: any): void {
    const { text, styles } = element;
    if (!text) return;
    
    slide.addText(text, {
      x: baseProps.x,
      y: baseProps.y,
      w: baseProps.w,
      h: baseProps.h,
      fontSize: this.extractFontSize(styles?.fontSize),
      color: this.extractColorString(styles?.color) || '000000',
      align: 'center',
      valign: 'middle',
      fontFace: this.extractFontFamily(styles?.fontFamily),
      bold: Boolean(styles?.bold)
    });
  }
  
  /**
   * Конвертирует fill в формат PptxGenJS
   */
  private convertFill(fill: any): any {
    if (typeof fill === 'string') {
      return { color: this.extractColorString(fill) };
    }
    
    if (fill.type === 'gradient') {
      // PptxGenJS поддерживает градиенты ограниченно
      // Используем первый цвет как fallback
      return {
        color: fill.colors?.[0]?.color ? this.extractColorString(fill.colors[0].color) : 'FFFFFF'
      };
    }
    
    return { color: fill.color ? this.extractColorString(fill.color) : 'FFFFFF' };
  }
  
  /**
   * Извлекает размер шрифта
   */
  private extractFontSize(size: any): number {
    if (typeof size === 'number') return size;
    if (typeof size === 'string') {
      const num = parseFloat(size);
      return isNaN(num) ? 12 : num;
    }
    return 12;
  }
  
  /**
   * Извлекает цвет в hex формате
   */
  private extractColorString(color: any): string {
    if (!color) return '000000';
    if (typeof color !== 'string') return '000000';
    
    // Если уже hex
    if (color.startsWith('#')) {
      return color.substring(1);
    }
    
    // rgb() формат
    const rgbMatch = color.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/);
    if (rgbMatch) {
      const r = parseInt(rgbMatch[1], 10).toString(16).padStart(2, '0');
      const g = parseInt(rgbMatch[2], 10).toString(16).padStart(2, '0');
      const b = parseInt(rgbMatch[3], 10).toString(16).padStart(2, '0');
      return (r + g + b).toUpperCase();
    }
    
    // Именованные цвета
    const colorMap: Record<string, string> = {
      'white': 'FFFFFF',
      'black': '000000',
      'red': 'FF0000',
      'green': '00FF00',
      'blue': '0000FF',
      'gray': '808080',
      'grey': '808080'
    };
    
    return colorMap[color.toLowerCase()] || '000000';
  }
  
  /**
   * Извлекает выравнивание текста
   */
  private extractTextAlign(align: any): string {
    if (align === 'center' || align === 'middle') return 'center';
    if (align === 'right') return 'right';
    return 'left';
  }
  
  /**
   * Извлекает вертикальное выравнивание
   */
  private extractVerticalAlign(valign: any): string {
    if (valign === 'middle' || valign === 'center') return 'middle';
    if (valign === 'bottom') return 'bottom';
    return 'top';
  }
  
  /**
   * Извлекает семейство шрифта
   */
  private extractFontFamily(family: any): string {
    if (!family) return 'Arial';
    if (typeof family === 'string') return family.split(',')[0].trim();
    return 'Arial';
  }
  
  /**
   * Извлекает border radius
   */
  private extractBorderRadius(radius: any): number {
    if (typeof radius === 'number') return radius;
    if (typeof radius === 'string') {
      const num = parseFloat(radius);
      return isNaN(num) ? 0 : num;
    }
    return 0;
  }
  
  /**
   * Извлекает ширину линии
   */
  private extractLineWidth(width: any): number {
    if (typeof width === 'number') return width;
    if (typeof width === 'string') {
      const num = parseFloat(width);
      return isNaN(num) ? 1 : num;
    }
    return 1;
  }
  
  async toBuffer(): Promise<Buffer> {
    const arrayBuffer = await this.pptx.write({ outputType: "arraybuffer" });
    return Buffer.from(arrayBuffer as ArrayBuffer);
  }
}
