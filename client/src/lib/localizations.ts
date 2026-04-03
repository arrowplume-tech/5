/**
 * FAQ and Blog localizations for multi-language support
 */

interface FAQItem {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
}

interface BlogArticle {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  author: string;
  date: string;
  readTime: number;
  category: string;
  keywords: string[];
}

export const faqLocalizationData = {
  en: {
    pageTitle: 'Frequently Asked Questions',
    pageSubtitle: 'Everything you need to know about converting HTML to PowerPoint',
    searchPlaceholder: 'Search FAQ...',
    ctaTitle: 'Ready to Convert Your HTML to PowerPoint?',
    ctaSubtitle: 'Try SlideShot today - it\'s free and takes just seconds to convert HTML to PPTX!',
    ctaButton: 'Start Converting Now',
    showKeywords: 'Show related keywords',
  },
  ru: {
    pageTitle: 'Часто задаваемые вопросы',
    pageSubtitle: 'Все что вам нужно знать о конвертировании HTML в PowerPoint',
    searchPlaceholder: 'Поиск в FAQ...',
    ctaTitle: 'Готовы конвертировать ваш HTML в PowerPoint?',
    ctaSubtitle: 'Попробуйте SlideShot сегодня - это бесплатно и занимает всего несколько секунд!',
    ctaButton: 'Начать конвертировать',
    showKeywords: 'Показать связанные ключевые слова',
  },
};

export const blogLocalizationData = {
  en: {
    pageTitle: 'Blog & Guides',
    pageSubtitle: 'Learn how to master HTML to PowerPoint conversion',
    searchPlaceholder: 'Search articles...',
    allPosts: 'All Posts',
    readMore: 'Read More →',
    relatedPosts: 'Related Articles',
    backToBlog: 'Back to Blog',
    articleNotFound: 'Article Not Found',
    articleNotFoundText: 'Sorry, we couldn\'t find the article you\'re looking for.',
    suggestedArticles: 'Here are some articles you might like:',
  },
  ru: {
    pageTitle: 'Блог и Руководства',
    pageSubtitle: 'Научитесь мастерству конвертирования HTML в PowerPoint',
    searchPlaceholder: 'Поиск статей...',
    allPosts: 'Все статьи',
    readMore: 'Читать далее →',
    relatedPosts: 'Связанные статьи',
    backToBlog: 'Вернуться на Блог',
    articleNotFound: 'Статья не найдена',
    articleNotFoundText: 'К сожалению, мы не смогли найти статью, которую вы ищете.',
    suggestedArticles: 'Вот несколько статей, которые вам могут понравиться:',
  },
};

export function getFAQLocalization(language: 'en' | 'ru') {
  return faqLocalizationData[language];
}

export function getBlogLocalization(language: 'en' | 'ru') {
  return blogLocalizationData[language];
}
