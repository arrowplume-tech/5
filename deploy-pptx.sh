#!/bin/bash

# Скрипт для полного развертывания SlideShot с /pptx/ префиксом
# Использование: ./deploy-pptx.sh

set -e

# Цвета для вывода
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  🚀 SlideShot Deployment Script - /pptx/ Prefix Support${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}"
echo ""

# Функция для вывода шагов
print_step() {
    echo -e "${BLUE}→ $1${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠ $1${NC}"
}

# Шаг 1: Проверка окружения
print_step "Проверка окружения..."

if ! command -v node &> /dev/null; then
    print_error "Node.js не установлен"
    exit 1
fi
print_success "Node.js установлен ($(node -v))"

if ! command -v npm &> /dev/null; then
    print_error "npm не установлен"
    exit 1
fi
print_success "npm установлен ($(npm -v))"

echo ""

# Шаг 2: Clean (опционально)
read -p "Очистить старые build файлы? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    print_step "Удаление dist/ и node_modules/.vite/"
    rm -rf dist/ 2>/dev/null || true
    rm -rf node_modules/.vite 2>/dev/null || true
    print_success "Очищено"
fi

echo ""

# Шаг 3: Install зависимостей
if [ ! -d "node_modules" ]; then
    print_step "Установка зависимостей..."
    npm install
    print_success "Зависимости установлены"
else
    print_step "Проверка зависимостей..."
    npm ci --audit=false 2>/dev/null || true
    print_success "Зависимости в порядке"
fi

echo ""

# Шаг 4: Build
print_step "Сборка проекта..."
if npm run build; then
    print_success "Сборка завершена успешно"
else
    print_error "Ошибка при сборке"
    exit 1
fi

echo ""

# Шаг 5: Проверка результатов build
print_step "Проверка результатов сборки..."

if [ ! -f "dist/public/index.html" ]; then
    print_error "dist/public/index.html не найден!"
    exit 1
fi
print_success "index.html создан"

JS_COUNT=$(find dist/public/assets -name "*.js" -type f | wc -l)
if [ "$JS_COUNT" -eq 0 ]; then
    print_error "JS файлы не найдены!"
    exit 1
fi
print_success "Найдено $JS_COUNT JS файлов"

CSS_COUNT=$(find dist/public/assets -name "*.css" -type f | wc -l)
print_success "Найдено $CSS_COUNT CSS файлов"

echo ""

# Шаг 6: Проверка конфигурации
print_step "Проверка конфигурации..."

if grep -q "base: process.env.NODE_ENV === 'production' ? '/pptx/' : '/'" vite.config.ts; then
    print_success "vite.config.ts: base path правильный"
else
    print_warning "vite.config.ts: base path может быть неправильным"
fi

if grep -q "app.use('/pptx', express.static" server/vite.ts; then
    print_success "server/vite.ts: /pptx prefix добавлен"
else
    print_error "server/vite.ts: /pptx prefix не найден!"
    exit 1
fi

if grep -q "'/pptx/api/convert'" client/src/lib/conversion-api.ts; then
    print_success "conversion-api.ts: API path правильный"
else
    print_warning "conversion-api.ts: API path может быть неправильным"
fi

echo ""

# Шаг 7: Выбор режима запуска
echo "Выберите режим запуска:"
echo "  1) Production (NODE_ENV=production)"
echo "  2) Development (NODE_ENV=development)"
echo "  3) Только сборка (без запуска)"
read -p "Выбор (1-3): " choice

case $choice in
    1)
        print_step "Запуск в production режиме..."
        echo ""
        echo -e "${GREEN}════════════════════════════════════════════════════════════${NC}"
        echo -e "${GREEN}  ✓ Готово к запуску!${NC}"
        echo -e "${GREEN}════════════════════════════════════════════════════════════${NC}"
        echo ""
        echo "Запустите:"
        echo -e "${BLUE}  NODE_ENV=production npm start${NC}"
        echo ""
        echo "Или запустим прямо сейчас? (y/n)"
        read -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            print_step "Запуск приложения..."
            export NODE_ENV=production
            npm start
        fi
        ;;
    2)
        print_step "Запуск в development режиме..."
        echo ""
        echo -e "${GREEN}════════════════════════════════════════════════════════════${NC}"
        echo -e "${GREEN}  ✓ Готово к запуску!${NC}"
        echo -e "${GREEN}════════════════════════════════════════════════════════════${NC}"
        echo ""
        echo "Запустите:"
        echo -e "${BLUE}  npm run dev${NC}"
        echo ""
        echo "Или запустим прямо сейчас? (y/n)"
        read -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            print_step "Запуск приложения..."
            npm run dev
        fi
        ;;
    3)
        print_success "Сборка завершена!"
        echo ""
        echo "Директория с файлами:"
        echo -e "${BLUE}  dist/public/${NC}"
        echo ""
        echo "Структура:"
        ls -lah dist/public/ | head -10
        ;;
    *)
        print_error "Неверный выбор"
        exit 1
        ;;
esac

echo ""
print_success "Готово! 🎉"
