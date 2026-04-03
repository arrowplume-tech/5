/**
 * Emoji Converter
 * 
 * Преобразует emoji в правильно масштабированные shape элементы вместо текста.
 * Решает проблему: "📄 слишком большой (18pt), не масштабируется правильно"
 */

import type { PPTXElement } from "@shared/conversion-types";

interface EmojiMapping {
  emoji: string;
  shapeType: 'ellipse' | 'rect' | 'star' | 'custom';
  icon?: string; // Путь к иконке или название
  colors: {
    fill: string;
    stroke?: string;
  };
  label: string; // Альтернативный текст
  preferredSize?: number; // Предпочтительный размер (дюймы)
}

export class EmojiConverter {
  // Маппинг популярных emoji на фигуры
  private static readonly EMOJI_MAP: Record<string, EmojiMapping> = {
    '📄': {
      emoji: '📄',
      shapeType: 'rect',
      colors: { fill: 'E8EEF4', stroke: '94A3B8' },
      label: 'Document',
      preferredSize: 0.3
    },
    '📈': {
      emoji: '📈',
      shapeType: 'custom',
      icon: 'chart-line-up',
      colors: { fill: '10B981' },
      label: 'Growth',
      preferredSize: 0.3
    },
    '⚙️': {
      emoji: '⚙️',
      shapeType: 'ellipse',
      colors: { fill: '6B7280', stroke: '4B5563' },
      label: 'Settings',
      preferredSize: 0.35
    },
    '📞': {
      emoji: '📞',
      shapeType: 'ellipse',
      colors: { fill: '3B82F6' },
      label: 'Phone',
      preferredSize: 0.3
    },
    '🚶': {
      emoji: '🚶',
      shapeType: 'ellipse',
      colors: { fill: '8B5CF6' },
      label: 'Person',
      preferredSize: 0.3
    },
    '🧠': {
      emoji: '🧠',
      shapeType: 'ellipse',
      colors: { fill: 'EC4899' },
      label: 'AI',
      preferredSize: 0.35
    },
    '🌐': {
      emoji: '🌐',
      shapeType: 'ellipse',
      colors: { fill: '06B6D4' },
      label: 'Network',
      preferredSize: 0.3
    },
    '📱': {
      emoji: '📱',
      shapeType: 'rect',
      colors: { fill: '1F2937', stroke: '374151' },
      label: 'Mobile',
      preferredSize: 0.3
    },
    '✓': {
      emoji: '✓',
      shapeType: 'ellipse',
      colors: { fill: '10B981' },
      label: 'Check',
      preferredSize: 0.25
    },
    '✗': {
      emoji: '✗',
      shapeType: 'ellipse',
      colors: { fill: 'EF4444' },
      label: 'Cross',
      preferredSize: 0.25
    }
  };
  
  /**
   * Конвертирует emoji в shape элементы
   */
  convert(elements: PPTXElement[]): PPTXElement[] {
    return this.processElements(elements);
  }
  
  private processElements(elements: PPTXElement[]): PPTXElement[] {
    const result: PPTXElement[] = [];
    
    for (const el of elements) {
      // Обрабатываем детей рекурсивно
      if (el.children && el.children.length > 0) {
        el.children = this.processElements(el.children);
      }
      
      // Проверяем является ли элемент emoji
      if (el.type === 'text' && el.text) {
        const emojiMatch = this.detectEmoji(el.text);
        
        if (emojiMatch) {
          // Создаём shape вместо текста
          const shapeEl = this.createShape(el, emojiMatch);
          
          // Если есть текст помимо emoji - добавляем его отдельно
          const remainingText = el.text.replace(emojiMatch.emoji, '').trim();
          if (remainingText) {
            const textEl: PPTXElement = {
              ...el,
              id: `${el.id}-text`,
              text: remainingText,
              position: {
                ...el.position,
                x: el.position.x + el.position.height + 0.1 // Сдвигаем вправо от shape
              }
            };
            result.push(shapeEl, textEl);
          } else {
            result.push(shapeEl);
          }
          
          continue;
        }
      }
      
      result.push(el);
    }
    
    return result;
  }
  
  /**
   * Определяет emoji в тексте
   */
  private detectEmoji(text: string): EmojiMapping | null {
    const trimmed = text.trim();
    
    // Проверяем точное совпадение
    if (EmojiConverter.EMOJI_MAP[trimmed]) {
      return EmojiConverter.EMOJI_MAP[trimmed];
    }
    
    // Проверяем начинается ли с emoji
    for (const [emoji, mapping] of Object.entries(EmojiConverter.EMOJI_MAP)) {
      if (trimmed.startsWith(emoji)) {
        return mapping;
      }
    }
    
    // Проверяем Unicode emoji паттерн
    const emojiRegex = /^[\p{Emoji}]/u;
    if (emojiRegex.test(trimmed)) {
      // Неизвестный emoji - используем generic shape
      return {
        emoji: trimmed.match(emojiRegex)?.[0] || '',
        shapeType: 'ellipse',
        colors: { fill: '6B7280' },
        label: 'Icon',
        preferredSize: 0.3
      };
    }
    
    return null;
  }
  
  /**
   * Создаёт shape элемент из emoji
   */
  private createShape(original: PPTXElement, mapping: EmojiMapping): PPTXElement {
    // Размер shape - квадратный, на основе высоты текста или предпочтительный размер
    const preferredSize = mapping.preferredSize || 0.3;
    const size = Math.min(original.position.height, original.position.width, preferredSize);
    
    // Центрируем shape в исходном box'е
    const offsetX = (original.position.width - size) / 2;
    const offsetY = (original.position.height - size) / 2;
    
    const shape: PPTXElement = {
      id: `${original.id}-shape`,
      type: mapping.shapeType === 'ellipse' ? 'ellipse' : 'rect',
      text: undefined, // Убираем текст
      position: {
        x: original.position.x + offsetX,
        y: original.position.y + offsetY,
        width: size,
        height: size
      },
      styles: {
        fill: mapping.colors.fill,
        line: mapping.colors.stroke ? {
          color: mapping.colors.stroke,
          width: 1
        } : undefined,
        borderRadius: mapping.shapeType === 'rect' ? size * 0.2 : undefined
      },
      children: []
    };
    
    console.log(`[EmojiConverter] ${mapping.emoji} → ${mapping.shapeType} (${mapping.label}), size: ${size.toFixed(3)}"`);
    
    return shape;
  }
  
  /**
   * Проверяет есть ли emoji в элементах
   */
  hasEmojis(elements: PPTXElement[]): boolean {
    let found = false;
    
    const check = (els: PPTXElement[]) => {
      for (const el of els) {
        if (el.type === 'text' && el.text && this.detectEmoji(el.text)) {
          found = true;
          return;
        }
        if (el.children) check(el.children);
      }
    };
    
    check(elements);
    return found;
  }
}
