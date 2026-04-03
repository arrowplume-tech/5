/**
 * Content Budget Calculator
 * 
 * Рассчитывает, поместится ли контент на один слайд при приемлемом масштабировании.
 * Если нет - рекомендует разбиение на несколько слайдов.
 * 
 * КЛЮЧЕВАЯ ИДЕЯ: Лучше разбить на несколько читаемых слайдов,
 * чем сжать один на 73% и убить читаемость.
 */

import type { PPTXElement } from "@shared/conversion-types";

export interface SlideContent {
  elements: PPTXElement[];
  estimatedHeight: number;
  title?: string;
  isContinuation: boolean;
}

export interface ContentBudget {
  slides: SlideContent[];
  totalContentHeight: number;
  scaleFactor: number;
  splitRequired: boolean;
}

export interface BudgetConfig {
  slideWidth: number;
  slideHeight: number;
  margins: { top: number; right: number; bottom: number; left: number };
  minFontSize: number;
  preferredMinFont: number;
  maxScaleDown: number; // Минимально допустимый масштаб (0.85 = не меньше 85%)
}

export class ContentBudgetCalculator {
  private config: BudgetConfig;
  
  constructor(config?: Partial<BudgetConfig>) {
    this.config = {
      slideWidth: 13.333,
      slideHeight: 7.5,
      margins: { top: 0.5, right: 0.5, bottom: 0.5, left: 0.5 },
      minFontSize: 8,
      preferredMinFont: 10,
      maxScaleDown: 0.85,
      ...config
    };
  }
  
  /**
   * Главный метод: рассчитывает бюджет контента и определяет
   * нужно ли разбивать на несколько слайдов
   */
  calculate(elements: PPTXElement[]): ContentBudget {
    const { slideWidth, slideHeight, margins, maxScaleDown } = this.config;
    
    // Доступная область для контента
    const availableWidth = slideWidth - margins.left - margins.right;
    const availableHeight = slideHeight - margins.top - margins.bottom;
    
    console.log(`[Budget] Available area: ${availableWidth.toFixed(2)}" x ${availableHeight.toFixed(2)}"`);
    
    // Измеряем контент
    const contentBounds = this.measureContent(elements);
    console.log(`[Budget] Content bounds: ${contentBounds.width.toFixed(2)}" x ${contentBounds.height.toFixed(2)}"`);
    
    // Вычисляем идеальный масштаб
    const scaleX = availableWidth / contentBounds.width;
    const scaleY = availableHeight / contentBounds.height;
    let idealScale = Math.min(scaleX, scaleY, 1.0);
    
    console.log(`[Budget] Ideal scale: ${(idealScale * 100).toFixed(1)}%`);
    
    // Проверяем ограничения по шрифтам
    const fontConstraint = this.checkFontConstraints(elements, idealScale);
    
    if (fontConstraint.violatesMin) {
      console.log(`[Budget] ⚠️ Scale ${(idealScale * 100).toFixed(0)}% would create ${fontConstraint.smallestResultFont}pt fonts`);
      idealScale = Math.max(idealScale, fontConstraint.safeScale);
      console.log(`[Budget] Adjusted to font-safe scale: ${(idealScale * 100).toFixed(1)}%`);
    }
    
    // Если даже с защитой шрифтов масштаб слишком агрессивный - нужно разбивать
    if (idealScale < maxScaleDown) {
      console.log(`[Budget] 🔀 Scale ${(idealScale * 100).toFixed(0)}% < ${(maxScaleDown * 100).toFixed(0)}% - splitting required!`);
      
      return this.splitContent(elements, availableHeight, maxScaleDown);
    }
    
    // Контент помещается на один слайд
    return {
      slides: [{
        elements,
        estimatedHeight: contentBounds.height * idealScale,
        title: this.findTitle(elements),
        isContinuation: false
      }],
      totalContentHeight: contentBounds.height,
      scaleFactor: idealScale,
      splitRequired: false
    };
  }
  
  /**
   * Измеряет границы контента
   */
  private measureContent(elements: PPTXElement[]): {
    width: number;
    height: number;
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  } {
    let minX = Infinity, minY = Infinity;
    let maxX = 0, maxY = 0;
    
    const measure = (els: PPTXElement[]) => {
      for (const el of els) {
        minX = Math.min(minX, el.position.x);
        minY = Math.min(minY, el.position.y);
        maxX = Math.max(maxX, el.position.x + el.position.width);
        maxY = Math.max(maxY, el.position.y + el.position.height);
        
        if (el.children && el.children.length > 0) {
          measure(el.children);
        }
      }
    };
    
    measure(elements);
    
    return {
      width: maxX - minX,
      height: maxY - minY,
      minX, minY, maxX, maxY
    };
  }
  
  /**
   * Проверяет ограничения по размеру шрифтов
   */
  private checkFontConstraints(elements: PPTXElement[], scale: number): {
    violatesMin: boolean;
    smallestFont: number;
    smallestResultFont: number;
    safeScale: number;
  } {
    const { minFontSize, preferredMinFont } = this.config;
    let smallestFont = Infinity;
    
    const findFonts = (els: PPTXElement[]) => {
      for (const el of els) {
        if (el.type === 'text' && el.styles?.fontSize) {
          const fontSize = typeof el.styles.fontSize === 'number' 
            ? el.styles.fontSize 
            : parseFloat(el.styles.fontSize as string);
          if (!isNaN(fontSize)) {
            smallestFont = Math.min(smallestFont, fontSize);
          }
        }
        if (el.children) findFonts(el.children);
      }
    };
    
    findFonts(elements);
    
    if (smallestFont === Infinity) {
      return {
        violatesMin: false,
        smallestFont: 12,
        smallestResultFont: 12,
        safeScale: 1.0
      };
    }
    
    const resultFont = Math.round(smallestFont * scale);
    const violatesMin = resultFont < minFontSize;
    const safeScale = preferredMinFont / smallestFont;
    
    return {
      violatesMin,
      smallestFont,
      smallestResultFont: resultFont,
      safeScale: Math.min(safeScale, 1.0)
    };
  }
  
  /**
   * Разбивает контент на несколько слайдов
   */
  private splitContent(
    elements: PPTXElement[], 
    availableHeight: number,
    targetScale: number
  ): ContentBudget {
    const slides: SlideContent[] = [];
    const title = this.findTitle(elements);
    
    // Высота контента, которую можем вместить на слайд при целевом масштабе
    const maxContentHeight = availableHeight / targetScale;
    
    console.log(`[Budget] Max content height per slide: ${maxContentHeight.toFixed(2)}"`);
    
    // Собираем элементы для каждого слайда
    const flatElements = this.flattenElements(elements);
    let currentSlideElements: PPTXElement[] = [];
    let currentSlideBottom = 0;
    let slideStartY = 0;
    let slideIndex = 0;
    
    for (const el of flatElements) {
      const elBottom = el.position.y + el.position.height - slideStartY;
      
      // Проверяем влезает ли элемент
      if (elBottom > maxContentHeight && currentSlideElements.length > 0) {
        // Текущий слайд заполнен - сохраняем и начинаем новый
        slides.push({
          elements: this.adjustElementPositions(currentSlideElements, slideStartY),
          estimatedHeight: currentSlideBottom,
          title: slideIndex === 0 ? title : undefined,
          isContinuation: slideIndex > 0
        });
        
        slideIndex++;
        slideStartY = el.position.y;
        currentSlideElements = [el];
        currentSlideBottom = el.position.height;
      } else {
        currentSlideElements.push(el);
        currentSlideBottom = elBottom;
      }
    }
    
    // Последний слайд
    if (currentSlideElements.length > 0) {
      slides.push({
        elements: this.adjustElementPositions(currentSlideElements, slideStartY),
        estimatedHeight: currentSlideBottom,
        title: slideIndex === 0 ? title : undefined,
        isContinuation: slideIndex > 0
      });
    }
    
    console.log(`[Budget] Split into ${slides.length} slides`);
    
    return {
      slides,
      totalContentHeight: this.measureContent(elements).height,
      scaleFactor: targetScale,
      splitRequired: true
    };
  }
  
  /**
   * Превращает иерархию в плоский список, сохраняя порядок по Y
   */
  private flattenElements(elements: PPTXElement[]): PPTXElement[] {
    const flat: PPTXElement[] = [];
    
    const flatten = (els: PPTXElement[]) => {
      for (const el of els) {
        // Добавляем элемент (без детей для плоского списка)
        flat.push({
          ...el,
          children: []
        });
        
        // Рекурсивно добавляем детей
        if (el.children && el.children.length > 0) {
          flatten(el.children);
        }
      }
    };
    
    flatten(elements);
    
    // Сортируем по Y
    return flat.sort((a, b) => a.position.y - b.position.y);
  }
  
  /**
   * Корректирует Y-позиции элементов относительно начала слайда
   */
  private adjustElementPositions(elements: PPTXElement[], startY: number): PPTXElement[] {
    return elements.map(el => ({
      ...el,
      position: {
        ...el.position,
        y: el.position.y - startY
      }
    }));
  }
  
  /**
   * Ищет заголовок в элементах
   */
  private findTitle(elements: PPTXElement[]): string | undefined {
    for (const el of elements) {
      if (el.type === 'text' && el.styles?.fontSize) {
        const fontSize = Number(el.styles.fontSize);
        if (fontSize >= 18 && el.text) {
          return el.text.substring(0, 60);
        }
      }
    }
    return undefined;
  }
}
