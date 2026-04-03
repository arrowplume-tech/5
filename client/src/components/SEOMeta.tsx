import { useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';

export default function SEOMeta() {
  const { language } = useLanguage();

  const seoData = {
    en: {
      title: 'SlideShot 2.0 - Convert HTML to PowerPoint | PPTX Generator',
      description: 'SlideShot 2.0 - Convert HTML to PowerPoint (PPTX) instantly. Transform your HTML designs into professional presentations with native shapes and perfect formatting.',
      keywords: 'HTML to PowerPoint, HTML to PPTX, convert HTML to presentation, PowerPoint generator, PPTX converter, presentation automation, web to PowerPoint',
      ogTitle: 'SlideShot 2.0 - HTML to PowerPoint Converter',
      ogDescription: 'Convert HTML to PowerPoint presentations instantly. Professional quality, native shapes, perfect formatting.',
      ogImage: '/og-image-en.png',
      twitterTitle: 'SlideShot 2.0 - HTML to PowerPoint Converter',
      twitterDescription: 'Convert HTML to PowerPoint presentations instantly with SlideShot 2.0',
      canonicalUrl: 'https://slideshot.io',
    },
    ru: {
      title: 'SlideShot 2.0 - Конвертер HTML в PowerPoint | Генератор PPTX',
      description: 'SlideShot 2.0 - Конвертируйте HTML в PowerPoint (PPTX) мгновенно. Преобразуйте ваши HTML-дизайны в профессиональные презентации с родными фигурами и идеальным форматированием.',
      keywords: 'HTML в PowerPoint, HTML в PPTX, конвертирование HTML в презентацию, генератор PowerPoint, конвертер PPTX, автоматизация презентаций, веб в PowerPoint',
      ogTitle: 'SlideShot 2.0 - Конвертер HTML в PowerPoint',
      ogDescription: 'Конвертируйте HTML в презентации PowerPoint мгновенно. Профессиональное качество, родные фигуры, идеальное форматирование.',
      ogImage: '/og-image-ru.png',
      twitterTitle: 'SlideShot 2.0 - Конвертер HTML в PowerPoint',
      twitterDescription: 'Конвертируйте HTML в презентации PowerPoint мгновенно с SlideShot 2.0',
      canonicalUrl: 'https://slideshot.io/ru',
    },
  };

  const currentSeo = seoData[language as keyof typeof seoData];

  useEffect(() => {
    // Update title
    document.title = currentSeo.title;

    // Update meta tags
    const updateMetaTag = (name: string, content: string, property?: boolean) => {
      let element = document.querySelector(`meta[${property ? 'property' : 'name'}="${name}"]`) as HTMLMetaElement;
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(property ? 'property' : 'name', name);
        document.head.appendChild(element);
      }
      element.content = content;
    };

    updateMetaTag('description', currentSeo.description);
    updateMetaTag('keywords', currentSeo.keywords);
    updateMetaTag('og:title', currentSeo.ogTitle, true);
    updateMetaTag('og:description', currentSeo.ogDescription, true);
    updateMetaTag('og:image', currentSeo.ogImage, true);
    updateMetaTag('twitter:title', currentSeo.twitterTitle);
    updateMetaTag('twitter:description', currentSeo.twitterDescription);

    // Update canonical URL
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = currentSeo.canonicalUrl;

    // Update og:url
    updateMetaTag('og:url', currentSeo.canonicalUrl, true);

    // Update lang attribute
    document.documentElement.lang = language;

  }, [language, currentSeo]);

  return null;
}
