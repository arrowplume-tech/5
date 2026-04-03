#!/bin/bash

# Скрипт для проверки конфигурации /pptx/ префикса
# Использование: ./test-pptx-config.sh

set -e

echo "=== Проверка конфигурации /pptx/ префикса ==="
echo ""

# Цвета для вывода
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 1. Проверка, что build завершен
echo "📦 Проверка build..."
if [ ! -d "./dist/public" ]; then
    echo -e "${RED}❌ Ошибка: ./dist/public не найден${NC}"
    echo "   Запустите: npm run build"
    exit 1
fi
echo -e "${GREEN}✓ ./dist/public существует${NC}"

# 2. Проверка, что index.html существует
if [ ! -f "./dist/public/index.html" ]; then
    echo -e "${RED}❌ Ошибка: ./dist/public/index.html не найден${NC}"
    exit 1
fi
echo -e "${GREEN}✓ index.html существует${NC}"

# 3. Проверка, что assets существуют
if [ ! -d "./dist/public/assets" ]; then
    echo -e "${RED}❌ Ошибка: ./dist/public/assets не найдены${NC}"
    exit 1
fi
echo -e "${GREEN}✓ assets директория существует${NC}"

# 4. Проверка JavaScript файлов
JS_FILES=$(find ./dist/public/assets -name "*.js" -type f | wc -l)
if [ "$JS_FILES" -eq 0 ]; then
    echo -e "${RED}❌ Ошибка: JS файлы не найдены в assets${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Найдено $JS_FILES JS файлов${NC}"

# 5. Проверка CSS файлов
CSS_FILES=$(find ./dist/public/assets -name "*.css" -type f | wc -l)
if [ "$CSS_FILES" -eq 0 ]; then
    echo -e "${YELLOW}⚠ Внимание: CSS файлы не найдены${NC}"
else
    echo -e "${GREEN}✓ Найдено $CSS_FILES CSS файлов${NC}"
fi

echo ""
echo "=== Проверка vite.config.ts ==="

# 6. Проверка base path в vite.config.ts
if grep -q "base: process.env.NODE_ENV === 'production' ? '/pptx/' : '/'" vite.config.ts; then
    echo -e "${GREEN}✓ Правильный base path в vite.config.ts${NC}"
else
    echo -e "${YELLOW}⚠ Проверьте base path в vite.config.ts${NC}"
fi

echo ""
echo "=== Проверка server/vite.ts ==="

# 7. Проверка /pptx prefix в express.static
if grep -q "app.use('/pptx', express.static" server/vite.ts; then
    echo -e "${GREEN}✓ Правильный /pptx prefix в express.static${NC}"
else
    echo -e "${RED}❌ Ошибка: /pptx prefix не найден в express.static${NC}"
    exit 1
fi

# 8. Проверка setHeaders в express.static
if grep -q "setHeaders:" server/vite.ts; then
    echo -e "${GREEN}✓ setHeaders для MIME types настроены${NC}"
else
    echo -e "${YELLOW}⚠ setHeaders не найдены (MIME types могут быть неправильными)${NC}"
fi

# 9. Проверка SPA fallback для /pptx/*
if grep -q "app.use('/pptx/\*'," server/vite.ts; then
    echo -e "${GREEN}✓ SPA fallback для /pptx/* настроен${NC}"
else
    echo -e "${YELLOW}⚠ SPA fallback /pptx/* не найден${NC}"
fi

echo ""
echo "=== Проверка client/src/lib/conversion-api.ts ==="

# 10. Проверка API paths
if grep -q "'/pptx/api/convert'" client/src/lib/conversion-api.ts; then
    echo -e "${GREEN}✓ Правильный API path для production${NC}"
else
    echo -e "${YELLOW}⚠ API path может быть неправильным${NC}"
fi

echo ""
echo "=== Проверка на наличие hardcoded путей ==="

# 11. Поиск hardcoded путей (могут вызвать проблемы)
HARDCODED=$(grep -r "'/assets/" client/src --include="*.ts" --include="*.tsx" | wc -l)
if [ "$HARDCODED" -gt 0 ]; then
    echo -e "${YELLOW}⚠ Внимание: найдены hardcoded пути '/assets/'${NC}"
    echo "   Это может вызвать проблемы в production"
    grep -r "'/assets/" client/src --include="*.ts" --include="*.tsx" | head -3
else
    echo -e "${GREEN}✓ Нет hardcoded путей '/assets/'${NC}"
fi

echo ""
echo "=== Проверка структуры файлов ==="

# 12. Вывод структуры dist/public
echo "Структура dist/public/:"
ls -lah dist/public/ | head -10

echo ""
echo "Структура dist/public/assets/:"
ls -lah dist/public/assets/ | head -5

echo ""
echo "=== ✅ Проверка завершена ==="
echo ""
echo "Следующие шаги:"
echo "1. Запустите: NODE_ENV=production npm start"
echo "2. Откройте в браузере:"
echo "   - Development: http://localhost:5000/"
echo "   - Production: http://localhost:5000/pptx/"
echo ""
echo "3. Проверьте DevTools → Network:"
echo "   - index.html → Content-Type: text/html ✓"
echo "   - *.js → Content-Type: application/javascript ✓"
echo "   - *.css → Content-Type: text/css ✓"
echo ""
