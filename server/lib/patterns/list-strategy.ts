import { PatternStrategy, DetectedPattern } from "./types";
import type { PPTXElement, ListItemData } from "@shared/conversion-types";

export class ListStrategy implements PatternStrategy {
    detect(elements: PPTXElement[]): DetectedPattern | null {
        // ★ Stage 6: Пропускаем уже обработанные элементы
        const candidates = elements.filter(el => !el.type.includes('skip') && !(el as any)._patternProcessed);
        
        const lists: PPTXElement[][] = [];
        let currentList: PPTXElement[] = [];

        for (let i = 0; i < candidates.length; i++) {
            const el = candidates[i];
            
            // Эвристика: элемент списка должен содержать текст
            const text = el.text?.trim() || "";
            if (!text) continue;

            // Эвристика: маркеры списка (•, -, *, 1.)
            const isBullet = /^([•\-*]|(\d+\.))\s+/.test(text);
            
            if (isBullet) {
                if (currentList.length > 0) {
                    const prev = currentList[currentList.length - 1];
                    
                    // Проверяем выравнивание по X (на одной линии)
                    const isAlignedX = Math.abs(el.position.x - prev.position.x) < 0.2;
                    // Проверяем расстояние по Y (не слишком далеко)
                    const isCloseY = (el.position.y - (prev.position.y + prev.position.height)) < 0.5;

                    if (isAlignedX && isCloseY) {
                        currentList.push(el);
                    } else {
                        // Разрыв списка
                        if (currentList.length > 1) lists.push([...currentList]);
                        currentList = [el];
                    }
                } else {
                    currentList = [el];
                }
            } else {
                // Не элемент списка -> закрываем текущий список
                if (currentList.length > 1) lists.push([...currentList]);
                currentList = [];
            }
        }
        
        // Добавляем последний найденный список
        if (currentList.length > 1) lists.push([...currentList]);

        if (lists.length === 0) return null;

        // Берем самый длинный список
        const bestList = lists.sort((a, b) => b.length - a.length)[0];
        
        return {
            type: 'column-list',
            elements: bestList,
            confidence: 0.95,
            metadata: { itemCount: bestList.length }
        };
    }

    normalize(pattern: DetectedPattern): void {
        const items = pattern.elements;
        const container = items[0]; // First element becomes the container

        // 1. Compute bounding box
        const top = container.position.y;
        const bottom = Math.max(...items.map(el => el.position.y + el.position.height));
        const width = Math.max(...items.map(el => el.position.width));
        
        container.position.height = bottom - top;
        container.position.width = width;

        // 2. ★ Stage 6: Format ListItemData with cleaned text
        const listItems: ListItemData[] = items.map(item => {
            // Remove bullet markers: "• Текст" -> "Текст"
            const rawText = item.text || "";
            const cleanText = rawText.replace(/^([•\-*]|(\d+\.))\s*/, '').trim();

            return {
                text: cleanText,
                fontSize: item.styles?.fontSize,
                color: item.styles?.color,
                bold: item.styles?.bold,
                italic: item.styles?.italic,
                fontFace: item.styles?.fontFace,
                bullet: true // ★ Enable native PowerPoint bullets
            };
        });

        // 3. Update container with list data
        container.isListContainer = true;
        container.listItems = listItems;
        
        // Clear old text, now it lives in listItems
        container.text = undefined;
        container.textRuns = undefined;

        // 4. Mark remaining elements as skip to prevent duplication
        for (let i = 1; i < items.length; i++) {
            items[i].type = 'skip';
        }

        console.log(`[ListStrategy] 📝 Merged ${items.length} items into one list container`);
    }
}
