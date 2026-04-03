/**
 * Text Merger: Правильно объединяет текстовые фрагменты с сохранением пробелов
 * 
 * PROBLEM: "после" + "аварийного" → "послеаварийного"
 * SOLUTION: Анализируем горизонтальные gap'ы между элементами
 */

export interface TextFragment {
  text: string;
  rect: { x: number; y: number; width: number; height: number };
  styles: {
    fontSize: number;
    fontWeight: string;
    color: string;
    fontFamily: string;
  };
}

export interface MergedText {
  text: string;
  fragments: TextFragment[];
  boundingBox: { x: number; y: number; width: number; height: number };
  dominantStyles: TextFragment['styles'];
}

export class TextMerger {
  // Минимальный горизонтальный gap для вставки пробела (в пикселях)
  private readonly SPACE_THRESHOLD_PX = 3;
  
  // Максимальный gap для считывания как одна строка
  private readonly MAX_INLINE_GAP_PX = 50;
  
  // Вертикальный порог для определения одной строки
  private readonly SAME_LINE_THRESHOLD_PX = 5;

  /**
   * Собирает все текстовые фрагменты из элемента с точными координатами
   */
  collectFragments(element: any, page?: any): TextFragment[] {
    const fragments: TextFragment[] = [];
    
    if (typeof document === 'undefined') {
      return fragments;
    }
    
    const walker = (document as any).createTreeWalker(
      element,
      (NodeFilter as any).SHOW_TEXT,
      {
        acceptNode: (node: any) => {
          const text = node.textContent?.trim();
          return text && text.length > 0 
            ? (NodeFilter as any).FILTER_ACCEPT 
            : (NodeFilter as any).FILTER_REJECT;
        }
      }
    );
    
    let node: Text | null;
    while ((node = walker.nextNode() as Text | null)) {
      const text = node.textContent || '';
      if (!text.trim()) continue;
      
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = range.getClientRects();
      
      for (let i = 0; i < rects.length; i++) {
        const rect = rects[i];
        const parent = node.parentElement;
        const computed = parent ? window.getComputedStyle(parent) : null;
        
        const textPortion = this.getTextPortionForRect(text, i, rects.length);
        
        if (textPortion.trim()) {
          fragments.push({
            text: textPortion,
            rect: {
              x: rect.x,
              y: rect.y,
              width: rect.width,
              height: rect.height
            },
            styles: {
              fontSize: parseFloat(computed?.fontSize || '16'),
              fontWeight: computed?.fontWeight || '400',
              color: computed?.color || 'rgb(0, 0, 0)',
              fontFamily: computed?.fontFamily || 'Arial'
            }
          });
        }
      }
    }
    
    return fragments;
  }

  /**
   * Объединяет фрагменты в логические текстовые блоки
   * КЛЮЧЕВАЯ ЛОГИКА: Вставляет пробелы между фрагментами на основе gap'а
   */
  mergeFragments(fragments: TextFragment[]): MergedText[] {
    if (fragments.length === 0) return [];
    
    // Сортируем по Y, затем по X
    const sorted = [...fragments].sort((a, b) => {
      const yDiff = a.rect.y - b.rect.y;
      if (Math.abs(yDiff) > this.SAME_LINE_THRESHOLD_PX) {
        return yDiff;
      }
      return a.rect.x - b.rect.x;
    });
    
    const results: MergedText[] = [];
    let currentLine: TextFragment[] = [sorted[0]];
    let currentY = sorted[0].rect.y;
    
    for (let i = 1; i < sorted.length; i++) {
      const fragment = sorted[i];
      const yDiff = Math.abs(fragment.rect.y - currentY);
      
      if (yDiff <= this.SAME_LINE_THRESHOLD_PX) {
        // Та же строка
        currentLine.push(fragment);
      } else {
        // Новая строка - финализируем текущую
        results.push(this.buildMergedText(currentLine));
        currentLine = [fragment];
        currentY = fragment.rect.y;
      }
    }
    
    // Не забываем последнюю строку
    if (currentLine.length > 0) {
      results.push(this.buildMergedText(currentLine));
    }
    
    return results;
  }

  /**
   * Собирает фрагменты одной строки в единый текст
   * КРИТИЧНО: Правильно вставляет пробелы!
   */
  private buildMergedText(lineFragments: TextFragment[]): MergedText {
    // Сортируем по X для правильного порядка
    const sorted = [...lineFragments].sort((a, b) => a.rect.x - b.rect.x);
    
    const textParts: string[] = [];
    let lastRightEdge = sorted[0].rect.x;
    
    for (let i = 0; i < sorted.length; i++) {
      const fragment = sorted[i];
      const gap = fragment.rect.x - lastRightEdge;
      
      // Определяем нужен ли пробел между фрагментами
      if (i > 0) {
        if (gap > this.MAX_INLINE_GAP_PX) {
          // Слишком большой gap - это разные блоки, но мы всё равно соединяем
          textParts.push('  '); // Двойной пробел для визуального разделения
        } else if (gap > this.SPACE_THRESHOLD_PX) {
          // Есть gap - нужен пробел
          textParts.push(' ');
        } else if (gap > 0) {
          // Минимальный gap - проверяем нужен ли пробел по контексту
          const prevText = textParts[textParts.length - 1] || '';
          const currText = fragment.text;
          
          if (this.needsSpaceBetween(prevText, currText)) {
            textParts.push(' ');
          }
        }
        // gap <= 0 означает перекрытие или касание - пробел не нужен
      }
      
      textParts.push(fragment.text);
      lastRightEdge = fragment.rect.x + fragment.rect.width;
    }
    
    // Вычисляем bounding box
    const minX = Math.min(...sorted.map(f => f.rect.x));
    const minY = Math.min(...sorted.map(f => f.rect.y));
    const maxX = Math.max(...sorted.map(f => f.rect.x + f.rect.width));
    const maxY = Math.max(...sorted.map(f => f.rect.y + f.rect.height));
    
    // Определяем доминирующие стили (по самому большому фрагменту)
    const largestFragment = sorted.reduce((a, b) => 
      a.rect.width > b.rect.width ? a : b
    );
    
    return {
      text: textParts.join(''),
      fragments: sorted,
      boundingBox: {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY
      },
      dominantStyles: largestFragment.styles
    };
  }

  /**
   * Определяет нужен ли пробел между двумя текстами на основе контента
   */
  private needsSpaceBetween(prev: string, next: string): boolean {
    if (!prev || !next) return false;
    
    const lastChar = prev[prev.length - 1];
    const firstChar = next[0];
    
    // Не нужен пробел после открывающих скобок и кавычек
    if (/[(\[{«"']/.test(lastChar)) return false;
    
    // Не нужен пробел перед закрывающими скобками и знаками препинания
    if (/[)\]}.,:;!?»"']/.test(firstChar)) return false;
    
    // Не нужен пробел между цифрой и единицей измерения
    if (/\d$/.test(prev) && /^(pt|px|%|руб|шт|млн|тыс)/.test(next)) return false;
    
    // Не нужен пробел внутри чисел с разделителями
    if (/\d$/.test(prev) && /^\d/.test(next)) return false;
    
    // Не нужен пробел между валютой и числом
    if (/[$€₽]$/.test(prev) && /^\d/.test(next)) return false;
    if (/\d$/.test(prev) && /^[$€₽]/.test(next)) return false;
    
    // Во всех остальных случаях между буквами/словами нужен пробел
    if (/[a-zA-Zа-яА-ЯёЁ]$/.test(prev) && /^[a-zA-Zа-яА-ЯёЁ]/.test(next)) {
      return true;
    }
    
    return true; // По умолчанию лучше добавить пробел
  }

  /**
   * Вспомогательный метод для разделения текста по rect'ам
   */
  private getTextPortionForRect(text: string, rectIndex: number, totalRects: number): string {
    if (totalRects === 1) return text;
    
    const words = text.split(/\s+/);
    const wordsPerRect = Math.ceil(words.length / totalRects);
    const start = rectIndex * wordsPerRect;
    const end = Math.min(start + wordsPerRect, words.length);
    
    return words.slice(start, end).join(' ');
  }
}
