/**
 * Font Guard
 * 
 * Защищает минимальный размер шрифтов при масштабировании.
 * Абсолютный минимум: 8pt (НЕЧИТАЕМО ниже)
 * Предпочтительный минимум: 10pt (комфортно читать)
 */

import type { PPTXElement } from "@shared/conversion-types";

export interface FontGuardConfig {
  absoluteMin: number;    // Абсолютный минимум (8pt) - ниже нечитаемо
  preferredMin: number;   // Предпочтительный минимум (10pt) - комфортно читать
  headerMin: number;      // Минимум для заголовков (12pt)
  maxIncrease: number;    // Максимальное увеличение при корректировке (1.2 = 20%)
}

export interface FontGuardResult {
  element: PPTXElement;
  originalSize: number;
  adjustedSize: number;
  wasAdjusted: boolean;
  reason?: string;
}

export class FontGuard {
  private config: FontGuardConfig;
  
  constructor(config?: Partial<FontGuardConfig>) {
    this.config = {
      absoluteMin: 8,
      preferredMin: 10,
      headerMin: 12,
      maxIncrease: 1.2,
      ...config
    };
  }
  
  /**
   * Проверяет и корректирует размеры шрифтов во всём дереве элементов
   */
  guard(elements: PPTXElement[]): FontGuardResult[] {
    const results: FontGuardResult[] = [];
    
    const process = (els: PPTXElement[]) => {
      for (const el of els) {
        if (el.type === 'text' && el.styles?.fontSize) {
          const result = this.guardElement(el);
          if (result.wasAdjusted) {
            results.push(result);
          }
        }
        
        if (el.children) {
          process(el.children);
        }
      }
    };
    
    process(elements);
    
    if (results.length > 0) {
      console.log(`[FontGuard] Adjusted ${results.length} font sizes`);
      results.forEach(r => {
        console.log(`  → ${r.originalSize}pt → ${r.adjustedSize}pt (${r.reason})`);
      });
    }
    
    return results;
  }
  
  /**
   * Проверяет один элемент
   */
  private guardElement(el: PPTXElement): FontGuardResult {
    const originalSize = Number(el.styles!.fontSize);
    let adjustedSize = originalSize;
    let reason: string | undefined;
    
    // Определяем тип элемента
    const isHeader = this.isHeader(el);
    const isBodyText = this.isBodyText(el);
    
    // Применяем соответствующий минимум
    const minSize = isHeader 
      ? this.config.headerMin 
      : (isBodyText ? this.config.preferredMin : this.config.absoluteMin);
    
    if (originalSize < minSize) {
      adjustedSize = minSize;
      reason = isHeader 
        ? 'header minimum' 
        : (isBodyText ? 'body text minimum' : 'absolute minimum');
    }
    
    // Применяем изменение
    if (adjustedSize !== originalSize) {
      el.styles!.fontSize = adjustedSize;
    }
    
    return {
      element: el,
      originalSize,
      adjustedSize,
      wasAdjusted: adjustedSize !== originalSize,
      reason
    };
  }
  
  /**
   * Определяет является ли элемент заголовком
   */
  private isHeader(el: PPTXElement): boolean {
    // По размеру шрифта
    if (el.styles?.fontSize && Number(el.styles.fontSize) >= 16) {
      return true;
    }
    
    // По жирности
    if (el.styles?.bold) {
      const text = el.text || '';
      // Короткий жирный текст скорее всего заголовок
      if (text.length < 100 && !text.includes('\n')) {
        return true;
      }
    }
    
    return false;
  }
  
  /**
   * Определяет является ли элемент основным текстом
   */
  private isBodyText(el: PPTXElement): boolean {
    const text = el.text || '';
    
    // Длинный текст или многострочный
    if (text.length > 50 || text.includes('\n')) {
      return true;
    }
    
    // Текст в параграфах или списках
    if (text.match(/^[\-•●]\s/) || text.match(/^\d+\.\s/)) {
      return true;
    }
    
    return false;
  }
  
  /**
   * Вычисляет минимально допустимый масштаб для сохранения читаемости
   */
  calculateMinScale(elements: PPTXElement[]): number {
    let smallestFont = Infinity;
    let smallestFontIsHeader = false;
    
    const findSmallest = (els: PPTXElement[]) => {
      for (const el of els) {
        if (el.type === 'text' && el.styles?.fontSize) {
          const size = Number(el.styles.fontSize);
          if (size < smallestFont) {
            smallestFont = size;
            smallestFontIsHeader = this.isHeader(el);
          }
        }
        if (el.children) findSmallest(el.children);
      }
    };
    
    findSmallest(elements);
    
    if (smallestFont === Infinity) return 1.0;
    
    const targetMin = smallestFontIsHeader 
      ? this.config.headerMin 
      : this.config.preferredMin;
    
    return Math.min(targetMin / smallestFont, 1.0);
  }
}
