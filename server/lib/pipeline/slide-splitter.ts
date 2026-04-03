/**
 * Slide Splitter
 * 
 * Разумно разбивает контент на несколько слайдов по логическим точкам разбиения:
 * - Заголовки (отличные точки)
 * - Большие вертикальные gap'ы между блоками
 * - Горизонтальные разделители (lines, dividers)
 */

import type { PPTXElement } from "@shared/conversion-types";

export interface SplitPoint {
  y: number;
  type: 'header' | 'divider' | 'section' | 'natural';
  score: number; // Приоритет (выше = лучше для разбиения)
  element?: PPTXElement;
}

export interface SlideChunk {
  elements: PPTXElement[];
  startY: number;
  endY: number;
  title?: string;
  slideIndex: number;
}

export class SlideSplitter {
  private readonly MIN_SLIDE_CONTENT = 1.5; // Минимум контента на слайд (дюймы)
  private readonly PREFERRED_SPLIT_GAP = 0.3; // Предпочтительный отступ между секциями
  
  /**
   * Находит оптимальные точки разбиения
   */
  findSplitPoints(elements: PPTXElement[]): SplitPoint[] {
    const points: SplitPoint[] = [];
    
    const analyze = (els: PPTXElement[], parentY = 0) => {
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        const prevEl = els[i - 1];
        
        // Заголовки - отличные точки разбиения
        if (this.isHeader(el)) {
          points.push({
            y: el.position.y,
            type: 'header',
            score: 100,
            element: el
          });
        }
        
        // Большой вертикальный отступ от предыдущего элемента
        if (prevEl) {
          const gap = el.position.y - (prevEl.position.y + prevEl.position.height);
          if (gap > this.PREFERRED_SPLIT_GAP) {
            points.push({
              y: el.position.y,
              type: 'natural',
              score: 50 + Math.min(gap * 100, 50), // До 100 баллов
              element: el
            });
          }
        }
        
        // Горизонтальные разделители
        if (this.isDivider(el)) {
          points.push({
            y: el.position.y + el.position.height,
            type: 'divider',
            score: 80,
            element: el
          });
        }
        
        // Рекурсивно обрабатываем детей
        if (el.children && el.children.length > 0) {
          analyze(el.children, el.position.y);
        }
      }
    };
    
    analyze(elements);
    
    // Сортируем по Y, затем по приоритету (для одинаковых Y)
    return points.sort((a, b) => {
      const yDiff = a.y - b.y;
      if (Math.abs(yDiff) < 0.1) {
        return b.score - a.score; // Выше приоритет первым
      }
      return yDiff;
    });
  }
  
  /**
   * Разбивает контент на слайды
   */
  split(
    elements: PPTXElement[], 
    maxHeightPerSlide: number,
    splitPoints: SplitPoint[]
  ): SlideChunk[] {
    const chunks: SlideChunk[] = [];
    
    // Получаем все элементы с абсолютными позициями
    const allElements = this.collectAllElements(elements);
    
    if (allElements.length === 0) {
      return chunks;
    }
    
    // Находим границы контента
    const contentTop = Math.min(...allElements.map(e => e.position.y));
    const contentBottom = Math.max(...allElements.map(e => e.position.y + e.position.height));
    
    console.log(`[Splitter] Content range: ${contentTop.toFixed(2)}" - ${contentBottom.toFixed(2)}"`);
    console.log(`[Splitter] Max height per slide: ${maxHeightPerSlide.toFixed(2)}"`);
    
    // Определяем сколько слайдов нужно минимум
    const contentHeight = contentBottom - contentTop;
    const minSlides = Math.ceil(contentHeight / maxHeightPerSlide);
    
    console.log(`[Splitter] Need at least ${minSlides} slides`);
    
    // Находим оптимальные точки разбиения
    const optimalSplits = this.findOptimalSplits(
      allElements, 
      splitPoints, 
      maxHeightPerSlide,
      contentTop,
      contentBottom
    );
    
    // Создаём chunks
    let currentStart = contentTop;
    let slideIndex = 0;
    
    for (const splitY of optimalSplits) {
      const chunkElements = allElements.filter(el => {
        const elTop = el.position.y;
        const elBottom = el.position.y + el.position.height;
        // Элемент входит если хотя бы частично попадает в диапазон
        return elTop < splitY && elBottom > currentStart;
      });
      
      if (chunkElements.length > 0) {
        chunks.push({
          elements: this.adjustPositions(chunkElements, currentStart),
          startY: currentStart,
          endY: splitY,
          title: this.findChunkTitle(chunkElements),
          slideIndex: slideIndex++
        });
      }
      
      currentStart = splitY;
    }
    
    // Последний chunk (от последнего split до конца)
    const remainingElements = allElements.filter(el => 
      el.position.y + el.position.height > currentStart
    );
    
    if (remainingElements.length > 0) {
      chunks.push({
        elements: this.adjustPositions(remainingElements, currentStart),
        startY: currentStart,
        endY: contentBottom,
        title: this.findChunkTitle(remainingElements),
        slideIndex: slideIndex
      });
    }
    
    console.log(`[Splitter] Created ${chunks.length} chunks`);
    chunks.forEach((c, i) => {
      console.log(`  Slide ${i + 1}: ${c.elements.length} elements, ${(c.endY - c.startY).toFixed(2)}" height`);
    });
    
    return chunks;
  }
  
  /**
   * Находит оптимальные Y-координаты для разбиения
   */
  private findOptimalSplits(
    elements: PPTXElement[],
    splitPoints: SplitPoint[],
    maxHeight: number,
    contentTop: number,
    contentBottom: number
  ): number[] {
    const splits: number[] = [];
    let currentY = contentTop;
    
    while (currentY + maxHeight < contentBottom) {
      const targetY = currentY + maxHeight;
      
      // Ищем лучшую точку разбиения около targetY
      const candidates = splitPoints.filter(sp => {
        const distance = Math.abs(sp.y - targetY);
        // Рассматриваем точки в пределах 20% от maxHeight
        return distance < maxHeight * 0.2;
      });
      
      let bestSplitY: number;
      
      if (candidates.length > 0) {
        // Выбираем точку с лучшим score
        const best = candidates.reduce((a, b) => a.score > b.score ? a : b);
        bestSplitY = best.y;
        console.log(`[Splitter] Using split point at ${bestSplitY.toFixed(2)}" (${best.type}, score: ${best.score})`);
      } else {
        // Нет хороших кандидатов - режем по maxHeight
        // Но стараемся не резать посередине элемента
        bestSplitY = this.findSafeSlitY(elements, targetY, currentY, maxHeight);
        console.log(`[Splitter] Using safe split at ${bestSplitY.toFixed(2)}" (no good candidates)`);
      }
      
      splits.push(bestSplitY);
      currentY = bestSplitY;
    }
    
    return splits;
  }
  
  /**
   * Находит безопасную точку разрёза (между элементами)
   */
  private findSafeSlitY(
    elements: PPTXElement[], 
    targetY: number,
    minY: number,
    maxHeight: number
  ): number {
    // Сортируем элементы по Y
    const sorted = elements
      .filter(e => e.position.y > minY)
      .sort((a, b) => a.position.y - b.position.y);
    
    // Ищем gap между элементами ближайший к targetY
    let bestGapY = targetY;
    let bestDistance = Infinity;
    
    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i];
      const next = sorted[i + 1];
      
      const gapStart = current.position.y + current.position.height;
      const gapEnd = next.position.y;
      
      if (gapEnd > gapStart) { // Есть gap
        const gapMid = (gapStart + gapEnd) / 2;
        const distance = Math.abs(gapMid - targetY);
        
        if (distance < bestDistance && gapMid > minY + this.MIN_SLIDE_CONTENT) {
          bestDistance = distance;
          bestGapY = gapMid;
        }
      }
    }
    
    return bestGapY;
  }
  
  /**
   * Собирает все элементы в плоский список
   */
  private collectAllElements(elements: PPTXElement[]): PPTXElement[] {
    const result: PPTXElement[] = [];
    
    const collect = (els: PPTXElement[]) => {
      for (const el of els) {
        // Пропускаем чистые контейнеры без визуального представления
        const hasVisual = el.type !== 'skip' && (
          el.text ||
          el.styles?.fill ||
          el.styles?.line ||
          el.type === 'rect' ||
          el.type === 'roundRect' ||
          el.type === 'ellipse'
        );
        
        if (hasVisual) {
          result.push(el);
        }
        
        if (el.children) {
          collect(el.children);
        }
      }
    };
    
    collect(elements);
    return result.sort((a, b) => a.position.y - b.position.y);
  }
  
  /**
   * Корректирует позиции элементов для нового слайда
   */
  private adjustPositions(elements: PPTXElement[], offsetY: number): PPTXElement[] {
    return elements.map(el => ({
      ...el,
      position: {
        ...el.position,
        y: el.position.y - offsetY
      }
    }));
  }
  
  /**
   * Проверяет является ли элемент заголовком
   */
  private isHeader(el: PPTXElement): boolean {
    if (el.styles?.fontSize && Number(el.styles.fontSize) >= 16) return true;
    if (el.styles?.bold && el.text && el.text.length < 100) return true;
    return false;
  }
  
  /**
   * Проверяет является ли элемент разделителем
   */
  private isDivider(el: PPTXElement): boolean {
    return (
      (el.type === 'rect' || el.type === 'line') &&
      el.position.height < 0.1 &&
      el.position.width > 2
    );
  }
  
  /**
   * Находит заголовок для chunk'а
   */
  private findChunkTitle(elements: PPTXElement[]): string | undefined {
    const sorted = [...elements].sort((a, b) => a.position.y - b.position.y);
    
    for (const el of sorted) {
      if (this.isHeader(el) && el.text) {
        return el.text.substring(0, 60);
      }
    }
    
    return undefined;
  }
}
