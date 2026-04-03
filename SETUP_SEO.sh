#!/bin/bash

# Это скрипт для установки SEO элементов на production сервере

echo "🚀 SlideShot SEO Setup Script"
echo "=============================="

# 1. Создание файла og-image-ru.png
echo "📸 1. Создаем локализованные OG изображения..."
# Примечание: Используйте графический редактор для создания русских версий
# og-image-en.png (1200x630) для английской версии
# og-image-ru.png (1200x630) для русской версии
echo "✅ Поместите og-image-ru.png в папку /client/public/"

# 2. Генерирование sitemap.xml
echo ""
echo "🗺️  2. Генерируем sitemap.xml..."

cat > /client/public/sitemap.xml << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
  
  <!-- English Pages -->
  <url>
    <loc>https://slideshot.io/</loc>
    <lastmod>2026-02-10</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
    <xhtml:link rel="alternate" hreflang="ru" href="https://slideshot.io/ru/" />
  </url>

  <url>
    <loc>https://slideshot.io/faq</loc>
    <lastmod>2026-02-10</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
    <xhtml:link rel="alternate" hreflang="ru" href="https://slideshot.io/ru/faq" />
  </url>

  <url>
    <loc>https://slideshot.io/blog</loc>
    <lastmod>2026-02-10</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
    <xhtml:link rel="alternate" hreflang="ru" href="https://slideshot.io/ru/blog" />
  </url>

  <url>
    <loc>https://slideshot.io/blog/ultimate-html-guide</loc>
    <lastmod>2026-02-10</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
    <xhtml:link rel="alternate" hreflang="ru" href="https://slideshot.io/ru/blog/ultimate-html-guide" />
  </url>

  <url>
    <loc>https://slideshot.io/blog/design-best-practices</loc>
    <lastmod>2026-02-10</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
    <xhtml:link rel="alternate" hreflang="ru" href="https://slideshot.io/ru/blog/design-best-practices" />
  </url>

  <!-- Russian Pages -->
  <url>
    <loc>https://slideshot.io/ru/</loc>
    <lastmod>2026-02-10</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
    <xhtml:link rel="alternate" hreflang="en" href="https://slideshot.io/" />
  </url>

  <url>
    <loc>https://slideshot.io/ru/faq</loc>
    <lastmod>2026-02-10</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
    <xhtml:link rel="alternate" hreflang="en" href="https://slideshot.io/faq" />
  </url>

  <url>
    <loc>https://slideshot.io/ru/blog</loc>
    <lastmod>2026-02-10</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
    <xhtml:link rel="alternate" hreflang="en" href="https://slideshot.io/blog" />
  </url>

  <url>
    <loc>https://slideshot.io/ru/blog/ultimate-html-guide</loc>
    <lastmod>2026-02-10</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
    <xhtml:link rel="alternate" hreflang="en" href="https://slideshot.io/blog/ultimate-html-guide" />
  </url>

  <url>
    <loc>https://slideshot.io/ru/blog/design-best-practices</loc>
    <lastmod>2026-02-10</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
    <xhtml:link rel="alternate" hreflang="en" href="https://slideshot.io/blog/design-best-practices" />
  </url>

</urlset>
EOF

echo "✅ sitemap.xml создан: /client/public/sitemap.xml"

# 3. Создание robots.txt
echo ""
echo "🤖 3. Генерируем robots.txt..."

cat > /client/public/robots.txt << 'EOF'
User-agent: *
Allow: /
Allow: /ru/
Disallow: /api/
Disallow: /admin/
Disallow: /private/

Sitemap: https://slideshot.io/sitemap.xml

# Яндекс специфичные директивы
User-agent: Yandex
Allow: /
Allow: /ru/

# Google специфичные директивы
User-agent: Googlebot
Allow: /
Allow: /ru/
Crawl-delay: 1
EOF

echo "✅ robots.txt создан: /client/public/robots.txt"

# 4. Информация о meta refresh редиректе для автоматического определения языка
echo ""
echo "🌐 4. Информация об автоопределении языка..."
cat << 'EOF'

РЕКОМЕНДАЦИЯ: Добавить автоопределение языка на главной странице (/)

Пользователь посещает https://slideshot.io/
↓
Проверяется Accept-Language header браузера
↓
Если язык = Russian → редирект на /ru/
Если язык = English → остается на /

Это улучшит UX для международных пользователей.

Код для server/index.ts:
```typescript
// Middleware для автоопределения языка
app.get('/', (req, res, next) => {
  const acceptLanguage = req.headers['accept-language'] || '';
  const preferredLanguage = acceptLanguage.split(',')[0].split('-')[0];
  
  if (preferredLanguage === 'ru' && !req.cookies.language) {
    res.redirect('/ru/');
  } else {
    next();
  }
});
```

Пользователь может переопределить выбор в меню языка (EN | РУ)
EOF

# 5. Проверка Google Search Console
echo ""
echo "🔍 5. Инструкции для Google Search Console..."
cat << 'EOF'

ШАГИ:
1. Перейдите на https://search.google.com/search-console
2. Добавьте оба property:
   - https://slideshot.io/
   - https://slideshot.io/ru/
3. Загрузите sitemap.xml в каждом property
4. Проверьте, что hreflang теги определены правильно:
   Tools → Multilingual Coverage

ПРИЗНАКИ УСПЕХА:
✅ Обе версии в поиске
✅ Русская версия показывается в русском поиске
✅ Английская версия показывается в английском поиске
EOF

# 6. Проверка Яндекс.Вебмастер
echo ""
echo "🚀 6. Инструкции для Яндекс.Вебмастер..."
cat << 'EOF'

ШАГИ:
1. Перейдите на https://webmaster.yandex.ru
2. Добавьте оба сайта:
   - https://slideshot.io/
   - https://slideshot.io/ru/
3. Загрузите sitemap.xml
4. Установите geo-targeting:
   Основной домен: Мировой
   /ru/ версия: Россия (рекомендуется)

ДОПОЛНИТЕЛЬНО:
- Добавьте верификационный код в каждый property
- Следите за индексацией в Яндекс
- Используйте инструменты диагностики
EOF

echo ""
echo "✅ SEO Setup завершен!"
echo ""
echo "📋 Чек-лист:"
echo "  ☐ Поместить og-image-ru.png в /client/public/"
echo "  ☐ Загрузить sitemap.xml на сервер"
echo "  ☐ Загрузить robots.txt на сервер"
echo "  ☐ Добавить оба property в Google Search Console"
echo "  ☐ Загрузить sitemap в Google"
echo "  ☐ Добавить оба сайта в Яндекс.Вебмастер"
echo "  ☐ Загрузить sitemap в Яндекс"
echo "  ☐ Настроить geo-targeting для /ru/"
echo ""
