# SlideShot 3.0: Архитектура и Рефакторинг

## 📋 Обзор

**SlideShot 3.0** - это полностью переработанная архитектура HTML-to-PPTX конвертера, построенная на объектно-ориентированном подходе. Вместо работы с координатами и попыток угадать форматирование, система создает **семантические объекты**, которые полностью описывают содержимое и стили.

**Год выпуска:** 2025  
**Версия:** 3.0  
**Статус:** Production Ready ✅

---

## 🏗️ Архитектура (5 слоев)

### Слой 1: Collection (Physics)
**Файл:** `server/lib/playwright-layout-collector.ts`

Собирает геометрию и стили элементов из реального браузера используя Playwright.

**Что происходит:**
- Запускается Firefox headless
- Выполняется JavaScript для извлечения `getBoundingClientRect()` для каждого элемента
- Извлекаются CSS стили (`getComputedStyle()`)
- Для `<img>` элементов извлекается `src` атрибут
- Текстовые узлы разбиваются на per-line фрагменты с позициями

**Output:** `ParsedElement[]` - дерево HTML элементов с физическими координатами

---

### Слой 2: Classification (Semantics)
**Файл:** `server/lib/element-classifier.ts`

Преобразует DOM-дерево в PPTX объекты, определяя типы и объединяя содержимое.

**Ключевые функции:**
- **Composite Elements Detection** (Stage 1): Объединяет shape + text в один объект
  ```
  <button style="background: blue">Click me</button>
  →
  PPTXElement {
    type: 'rect',
    fill: 'blue',
    text: 'Click me',
    isComposite: true
  }
  ```

- **Type Detection:**
  - `table` → для `<table>` элементов
  - `image` → для `<img>` элементов
  - `ellipse` → для элементов с `border-radius: 50%`
  - `roundRect` → для элементов с фоном и скругленными углами
  - `triangle` → для треугольников (CSS хаки)
  - `line` → для `<hr>`
  - `text` → для текстовых элементов
  - `rect` → для остальных контейнеров с стилями
  - `skip` → для невизуальных элементов

- **Table Rendering:** Распознает таблицы и сохраняет их структуру
- **Rich Text Support:** Сохраняет per-character стили (bold, italic, underline)

**Output:** `PPTXElement[]` - структурированные объекты для генерации

---

### Слой 3: Pattern Detection (Intelligence)
**Файл:** `server/lib/layout-pattern-detector.ts`

Выявляет семантические паттерны (списки, сетки, таймлайны) и применяет специальную обработку.

**Поддерживаемые паттерны:**
- **Lists** (Маркированные списки)
- **Grids** (Сетки элементов)
- **Timelines** (Временные линии)
- **IconRow** (Строки с иконками)

**Output:** Аннотированные элементы с применёнными паттернами

---

### Слой 4: Style Translation (Art)
**Файл:** `server/lib/style-converter.ts`

Преобразует CSS стили в PPTX-совместимые свойства с интеллигентной обработкой.

**Ключевые возможности:**

1. **Color Handling** (`ColorUtils`):
   - RGB/RGBA → Hex
   - Named colors (red, blue, etc.)
   - Gradient parsing

2. **Gradient Support**:
   ```javascript
   CSS: "linear-gradient(90deg, #FF0000 0%, #00FF00 100%)"
   →
   PPTX: {
     type: "linear",
     angle: 90,
     stops: [
       { color: "FF0000", position: 0 },
       { color: "00FF00", position: 1 }
     ]
   }
   ```

3. **Alignment Detection** (Stage 7):
   - `detectHorizontalAlign()`: text-align + flexbox justify-content
   - `detectVerticalAlign()`: 4-уровневая эвристика
     - Explicit vertical-align CSS
     - Flexbox align-items
     - Button heuristic (small height + background)
     - Line-height ratio

4. **Smart Padding**:
   - Масштабирование 0.6x для web-паддинга
   - Умные значения по умолчанию для кнопок

5. **Border Processing**:
   - Per-side border styles
   - Dash detection (solid, dashed, dotted, etc.)

**Output:** `PPTXStyles` - стили готовые для PPTX

---

### Слой 5: Generation (Rendering)
**Файл:** `server/lib/pptx-generator.ts`

Рисует PPTX слайд из структурированных объектов.

**Методы рендеринга:**

1. **renderCompositeShape()** (Stage 4):
   - Рисует фигуру с заливкой и бордером
   - Добавляет текст внутрь фигуры
   - Применяет выравнивание и паддинг

2. **renderTable()** (Stage 5):
   - Создает нативную PPTX таблицу
   - Применяет стили к ячейкам
   - Поддерживает rich text в ячейках

3. **renderImage()** (Stage 9):
   - Вставляет изображения по URL или Base64
   - Fallback плейсхолдер при ошибке

4. **prepareTextContent()** (Stage 8):
   - Обрабатывает rich text (textRuns)
   - Поддержка breakLine для `<br>`
   - Underline для ссылок
   - Strike для зачеркивания

**Output:** PPTX binary buffer

---

## 🔄 Полный Pipeline

```
HTML Input
    ↓
[1] PlaywrightLayoutCollector → ParsedElement[]
    ↓
[2] ElementClassifier → PPTXElement[] (с типами и composite detection)
    ↓
[3] LayoutPatternDetector → Аннотация элементов паттернами
    ↓
[4] StyleConverter → Применение PPTX стилей
    ↓
[5] PPTXGenerator → Рендеринг слайда
    ↓
PPTX Output (buffer)
```

---

## 📦 Type System (Stage 2)

### Ключевые типы:

```typescript
// Исходный элемент от коллектора
ParsedElement {
  id: string
  tagName: string
  textContent: string
  styles: ComputedStyles      // ← Включает src для картинок
  position: ElementPosition
  children: ParsedElement[]
}

// Классифицированный элемент для PPTX
PPTXElement {
  id: string
  type: PPTXShapeType         // ← 'rect' | 'image' | 'table' | etc
  position: ElementPosition
  styles: PPTXStyles
  text?: string               // ← Simple text
  textRuns?: TextRun[]        // ← Rich text (Stage 8)
  isComposite?: boolean       // ← Shape + Text merged (Stage 1)
  src?: string                // ← Image URL (Stage 9)
  tableData?: TableData       // ← Table structure (Stage 5)
  listItems?: ListItemData[]  // ← List items (Stage 6)
  children?: PPTXElement[]
}

// Rich text run
TextRun {
  text: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strike?: boolean
  color?: string
  fontSize?: number
  breakLine?: boolean         // ← For <br> elements (Stage 8)
}

// Gradient fill
GradientFill {
  type: "linear" | "radial"
  angle?: number
  stops: GradientStop[]
}
```

---

## 🎯 10 Этапов Рефакторинга

| # | Название | Описание | Статус |
|---|----------|---------|--------|
| 1 | Composite Elements | Объединение shape + text | ✅ |
| 2 | Type System | Расширение типов | ✅ |
| 3 | Style Converter | CSS → PPTX с умной обработкой | ✅ |
| 4 | PPTX Generator | Единый рендеринг фигур | ✅ |
| 5 | Table Rendering | Нативные таблицы | ✅ |
| 6 | Lists | Native PowerPoint bullets | ✅ |
| 7 | Smart Alignment | Auto-detection выравнивания | ✅ |
| 8 | Rich Text | Bold/italic/<br>/links | ✅ |
| 9 | Images & SVG | Вставка картинок | ✅ |
| 10 | Cleanup | Удаление костылей | ✅ |

---

## 🗑️ Удалено в Stage 10

Следующие файлы больше не нужны:

- ❌ `gradient-text-handler.ts` - Текст теперь живет внутри градиента
- ❌ `contrast-fixer.ts` - Доверяем computed styles браузера
- ❌ `improved-conversion-pipeline.ts` - Заменен на чистую версию

Следующая логика удалена:

- ❌ `optimizeVerticalLayout()` - Доверяем Playwright координатам
- ❌ `applyFontScaling()` - PPTX сам умеет shrink text on overflow
- ❌ `handleOverflow()` - Агрессивная логика больше не нужна

---

## ⚡ Примеры Трансформаций

### Пример 1: Кнопка

**HTML:**
```html
<button style="background: blue; color: white; padding: 10px 20px; border-radius: 5px;">
  Click me
</button>
```

**Stage 1 (Composite):**
```javascript
{
  type: 'roundRect',
  isComposite: true,  // ← Shape + Text merged
  fill: 'blue',
  text: 'Click me'
}
```

**Stage 7 (Smart Alignment):**
- Детектировано `padding: 10px 20px` → применено внутри фигуры
- Текст автоматически центрирован (small height + background heuristic)

**Result in PowerPoint:**
- ✅ Единая фигура (не отдельные rect + textbox)
- ✅ Текст не съезжает с кнопки
- ✅ Белый текст остается белым (доверяем браузеру)

---

### Пример 2: Таблица

**HTML:**
```html
<table border="1">
  <tr>
    <td>Name</td>
    <td>Age</td>
  </tr>
  <tr>
    <td>Alice</td>
    <td>25</td>
  </tr>
</table>
```

**Stage 5 (Table Rendering):**
```javascript
{
  type: 'table',
  tableData: {
    rows: [
      { cells: [{ text: 'Name', ... }, { text: 'Age', ... }] },
      { cells: [{ text: 'Alice', ... }, { text: '25', ... }] }
    ],
    numCols: 2
  }
}
```

**Result in PowerPoint:**
- ✅ Нативная PPTX таблица (редактируется в PowerPoint)
- ✅ Стили применены к ячейкам
- ✅ Текст редактируем в ячейках

---

### Пример 3: Rich Text

**HTML:**
```html
<p>This is <b>bold <i>and italic</i></b> text with <u>underline</u>.</p>
```

**Stage 8 (Rich Text):**
```javascript
{
  type: 'text',
  textRuns: [
    { text: 'This is ', bold: false },
    { text: 'bold ', bold: true },
    { text: 'and italic', bold: true, italic: true },
    { text: ' text with ', bold: false },
    { text: 'underline', underline: true },
    { text: '.', bold: false }
  ]
}
```

**Result in PowerPoint:**
- ✅ Per-character форматирование
- ✅ Bold, italic, underline сохранены
- ✅ Не теряется при обновлении

---

### Пример 4: Изображение

**HTML:**
```html
<img src="https://example.com/logo.png" width="200" height="100">
```

**Stage 9 (Images):**
```javascript
{
  type: 'image',
  src: 'https://example.com/logo.png',
  position: { x: 1, y: 2, width: 2.08, height: 1.04 }
}
```

**Result in PowerPoint:**
- ✅ Картинка вставлена в слайд
- ✅ Если ошибка - серый плейсхолдер
- ✅ SVG через `<img src="icon.svg">` работает

---

## 🚀 Запуск

```bash
# Установка зависимостей
npm install

# Запуск в режиме разработки
npm run dev

# API endpoint
POST http://localhost:5000/convert
Content-Type: application/json

{
  "html": "<table>...</table>",
  "options": {
    "slideWidth": 13.333,
    "slideHeight": 7.5,
    "preserveImages": true,
    "useBrowserLayout": true
  }
}
```

---

## 📊 Структура Проекта

```
server/
├── lib/
│   ├── conversion-pipeline.ts          ← Главный pipeline (Stage 10)
│   ├── playwright-layout-collector.ts  ← Layer 1: Collection
│   ├── element-classifier.ts           ← Layer 2: Classification
│   ├── layout-pattern-detector.ts      ← Layer 3: Pattern Detection
│   ├── style-converter.ts              ← Layer 4: Style Translation
│   ├── pptx-generator.ts               ← Layer 5: Generation
│   ├── html-parser.ts                  ← Fallback parser (JSDOM)
│   └── patterns/
│       ├── list-strategy.ts            ← List detection (Stage 6)
│       ├── grid-strategy.ts
│       ├── timeline-strategy.ts
│       └── icon-row-strategy.ts
│
shared/
└── conversion-types.ts                 ← Type definitions (Stage 2)

client/
└── src/
    └── App.tsx                         ← Web UI
```

---

## 🔍 Ключевые Улучшения vs Old Architecture

| Аспект | Было | Стало |
|--------|------|-------|
| **Кнопки** | rect + textbox отдельно | Единый composite shape |
| **Таблицы** | Множество rectangles | Нативная PPTX таблица |
| **Форматирование** | Агрессивное изменение цветов | Доверяем браузеру |
| **Координаты** | Попытки оптимизации | Точные от Playwright |
| **Rich Text** | Не поддерживается | Full support (bold/italic/links) |
| **Картинки** | Игнорируются | Вставляются с fallback |
| **Производительность** | Много обходов дерева | Single pass классификация |

---

## 🎓 Архитектурные Принципы

1. **Single Responsibility**: Каждый класс отвечает за один уровень трансформации
2. **Semantic Objects**: Не работаем с координатами, создаем описание объектов
3. **Trust Browser**: Используем CSS из браузера как source of truth
4. **Explicit Types**: TypeScript для safety и документации
5. **Graceful Fallback**: JSDOM парсер если Playwright недоступен
6. **Composability**: Rich Text, Tables, Lists - специализированные типы

---

## 📝 Примеры Использования

### Простой текст
```typescript
{
  type: 'text',
  text: 'Hello World'
}
```

### Текст с стилем
```typescript
{
  type: 'rect',
  fill: '#3498db',
  text: 'Styled Button',
  styles: {
    color: 'FFFFFF',
    fontSize: 16,
    bold: true,
    align: 'center',
    valign: 'middle',
    padding: { top: 0.1, right: 0.2, bottom: 0.1, left: 0.2 }
  }
}
```

### Таблица
```typescript
{
  type: 'table',
  tableData: {
    rows: [...],
    numCols: 3,
    colWidths: [2, 2, 3]
  }
}
```

### Список
```typescript
{
  type: 'rect',
  listItems: [
    { text: 'Item 1', level: 0 },
    { text: 'Item 2', level: 1 },
    { text: 'Item 3', level: 0 }
  ]
}
```

---

## 🐛 Known Limitations & Future Work

### Known Limitations
- Inline SVG не поддерживается (только `<img src="icon.svg">`)
- Сложные CSS transforms не поддерживаются
- Rotating text требует дополнительной работы

### Future Enhancements
- [ ] Hyperlink support (href → PPTX hyperlink)
- [ ] Advanced SVG rasterization
- [ ] Custom fonts embedding
- [ ] Animation timeline conversion
- [ ] Master slide generation

---

## ✅ Чеклист Качества

- ✅ TypeScript strict mode
- ✅ All imports resolved
- ✅ No legacy code
- ✅ Clean pipeline architecture
- ✅ Rich type definitions
- ✅ Error handling with fallbacks
- ✅ Logging for debugging
- ✅ Documentation complete

---

## 📞 Контакты & Поддержка

**Repository:** https://github.com/arrowplume-tech/PastedSlideShot  
**Version:** 3.0  
**Last Updated:** December 3, 2025  
**Status:** Production Ready ✅

---

**Built with 💙 by SlideShot Team**
