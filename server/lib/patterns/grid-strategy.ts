import type { PPTXElement } from "@shared/conversion-types";
import type { PatternStrategy, DetectedPattern } from "./types";

export class GridStrategy implements PatternStrategy {
  detect(elements: PPTXElement[]): DetectedPattern | null {
    // Ищем элементы, которые стоят рядом горизонтально (похожий Y, разный X)
    // и имеют похожую ширину/высоту.
    
    // Группируем элементы по Y (с допуском 0.5 дюйма)
    const rows: PPTXElement[][] = [];
    
    elements.forEach(el => {
      // Игнорируем мелочь (слишком маленькие элементы)
      if (el.position.width < 2.0 || el.position.height < 1.0) return;

      const matchRow = rows.find(r => Math.abs(r[0].position.y - el.position.y) < 0.5);
      if (matchRow) {
        matchRow.push(el);
      } else {
        rows.push([el]);
      }
    });

    // Ищем ряд с 3 элементами (идеальный случай для твоих колонок)
    let bestRow = rows.find(r => r.length === 3);
    
    // Если не нашли 3, ищем 2 или более
    if (!bestRow) {
      bestRow = rows.find(r => r.length >= 2);
    }

    if (!bestRow || bestRow.length < 2) return null;

    // Проверяем, похожи ли они (ширина отличается не более чем на 20%)
    const w0 = bestRow[0].position.width;
    const isSimilar = bestRow.every(el => Math.abs(el.position.width - w0) / w0 < 0.2);

    if (!isSimilar) return null;

    return {
      type: 'grid',
      elements: bestRow,
      confidence: 0.9,
      metadata: { rows: [bestRow] }
    };
  }

  normalize(pattern: DetectedPattern): void {
    const columns = pattern.elements;
    
    // 1. Выравниваем Верх (Top Align)
    // Берем самый верхний Y
    const minY = Math.min(...columns.map(c => c.position.y));
    
    // 2. Выравниваем Высоту (Stretch to Max)
    // Чтобы фоны колонок были одинаковые
    const maxHeight = Math.max(...columns.map(c => c.position.height));

    columns.forEach(col => {
      // Mark this column and all its children as grid members
      // This prevents LayoutEngine from applying gravity/overlap logic
      this.markAsGridChild(col);
      
      // Выравниваем Y
      if (Math.abs(col.position.y - minY) > 0.01) {
        const diff = minY - col.position.y;
        this.shiftRecursively(col, diff); // Сдвигаем колонку и всё внутри неё!
      }
      
      // Выравниваем высоту (только контейнера)
      col.position.height = maxHeight;
    });
    
    // 3. Распределяем горизонтально (Distribute Horizontally)
    // Сортируем слева направо
    columns.sort((a, b) => a.position.x - b.position.x);
    
    // Гармонизация шрифтов внутри колонок
    const fontSizes: number[] = [];
    columns.forEach(col => {
      this.collectFontSizes(col, fontSizes);
    });
    
    if (fontSizes.length > 1) {
      const targetSize = Math.max(...fontSizes);
      columns.forEach(col => {
        this.applyFontSize(col, targetSize);
      });
      console.log(`       🎨 Typography: Harmonized grid fonts to ${targetSize}pt`);
    }

    console.log(`[Sieve] 🏗️ Normalized Grid: Aligned ${columns.length} columns to Top Y=${minY.toFixed(2)}", Height=${maxHeight.toFixed(2)}"`);
  }

  private markAsGridChild(el: PPTXElement): void {
    (el as any).isGridChild = true;
    el.children?.forEach(child => this.markAsGridChild(child));
  }

  private shiftRecursively(el: PPTXElement, dy: number): void {
    el.position.y += dy;
    el.children?.forEach(child => this.shiftRecursively(child, dy));
  }

  private collectFontSizes(el: PPTXElement, sizes: number[]): void {
    if (el.styles?.fontSize) {
      sizes.push(Number(el.styles.fontSize));
    }
    el.children?.forEach(child => this.collectFontSizes(child, sizes));
  }

  private applyFontSize(el: PPTXElement, size: number): void {
    if (el.styles?.fontSize) {
      const current = Number(el.styles.fontSize);
      // Применяем только если шрифт близок к целевому (не слишком отличается)
      if (Math.abs(current - size) < 4) {
        el.styles.fontSize = size;
      }
    }
    el.children?.forEach(child => this.applyFontSize(child, size));
  }
}
