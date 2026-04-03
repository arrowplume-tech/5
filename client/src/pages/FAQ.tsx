/**
 * FAQ Page Component
 * Optimized for long-tail keywords and user questions
 */

import React, { useState } from 'react';
import { Link } from 'wouter';
import { ChevronDown } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { getFAQLocalization } from '@/lib/localizations';

interface FAQItem {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
}

const englishFAQ: FAQItem[] = [
  {
    id: 'what-is-slideshot',
    question: 'What is SlideShot and how does it convert HTML to PowerPoint?',
    answer: `SlideShot 2.0 is a web-based HTML to PowerPoint converter that transforms your HTML code, 
    websites, or web designs into professional PPTX presentations instantly. Our advanced rendering engine 
    analyzes your HTML and CSS, then converts every element into native PowerPoint shapes (not images), 
    making your presentations fully editable in Microsoft PowerPoint or Google Slides. The conversion process 
    takes just seconds for most documents.`,
    keywords: ['HTML to PowerPoint', 'PPTX converter', 'convert HTML to PPTX']
  },

  {
    id: 'is-slideshot-free',
    question: 'Is SlideShot a free HTML to PPTX converter?',
    answer: `Yes! SlideShot offers a free plan that allows you to convert HTML to PowerPoint presentations 
    without any charge. Simply paste your HTML code or select a template, click "Convert to PPTX", and 
    download your presentation. No credit card or registration required. We also offer premium plans for 
    enterprise users who need higher conversion limits and API access for programmatic generation.`,
    keywords: ['free HTML to PowerPoint', 'free PPTX generator', 'no cost converter']
  },

  {
    id: 'native-shapes',
    question: 'Does SlideShot convert to native PowerPoint shapes or images?',
    answer: `SlideShot converts to 100% native PowerPoint shapes, not images! This is a key advantage over 
    other HTML to PowerPoint converters. When you download your PPTX file, you get fully editable elements:
    - Text boxes with editable text
    - Shapes with customizable colors and borders
    - Properly formatted text with font controls
    - Responsive layouts that adapt to slide dimensions
    This means your PPTX file remains fully professional and editable.`,
    keywords: ['native PowerPoint shapes', 'editable PPTX', 'not images']
  },

  {
    id: 'how-long',
    question: 'How long does it take to convert HTML to PPTX?',
    answer: `Most HTML documents convert in under 1 second! SlideShot's high-performance rendering engine 
    processes even complex layouts with multiple elements incredibly fast. The actual conversion time depends 
    on the complexity of your HTML:
    - Simple HTML layouts: < 500ms
    - Medium complexity layouts: 500ms - 2 seconds
    - Complex multi-slide presentations: 2-5 seconds
    This makes it perfect for batch processing and automated slide generation.`,
    keywords: ['fast HTML to PowerPoint', 'quick conversion', 'instant PPTX generator']
  },

  {
    id: 'edit-after',
    question: 'Can I edit the PowerPoint presentation after converting from HTML?',
    answer: `Absolutely! Since SlideShot converts to native PowerPoint shapes and text boxes (not images), 
    your PPTX file is 100% editable. After downloading, you can:
    - Edit all text content
    - Change colors and fonts
    - Resize and reposition elements
    - Add animations and transitions
    - Combine multiple presentations
    Your presentation remains fully professional and fully editable.`,
    keywords: ['edit PPTX', 'editable presentation', 'modify slides']
  },
];

const russianFAQ: FAQItem[] = [
  {
    id: 'what-is-slideshot',
    question: 'Что такое SlideShot и как он конвертирует HTML в PowerPoint?',
    answer: `SlideShot 2.0 - это веб-приложение для конвертирования HTML в PowerPoint, которое преобразует 
    ваш HTML код, веб-сайты или веб-дизайн в профессиональные PPTX-презентации мгновенно. Наш продвинутый 
    механизм рендеринга анализирует ваш HTML и CSS, а затем преобразует каждый элемент в нативные фигуры PowerPoint 
    (не изображения), что делает ваши презентации полностью редактируемыми в Microsoft PowerPoint или Google Slides. 
    Процесс конвертирования занимает всего несколько секунд для большинства документов.`,
    keywords: ['HTML в PowerPoint', 'конвертер PPTX', 'конвертировать HTML в PPTX']
  },

  {
    id: 'is-slideshot-free',
    question: 'SlideShot это платный или бесплатный сервис?',
    answer: `Да! SlideShot предлагает бесплатный план, который позволяет вам конвертировать HTML в PowerPoint 
    без каких-либо затрат. Просто вставьте ваш HTML код или выберите шаблон, нажмите "Конвертировать в PPTX" и 
    загрузите вашу презентацию. Не требуется кредитная карта или регистрация. Мы также предлагаем премиум-планы 
    для корпоративных пользователей, которым нужны более высокие лимиты конвертирования и доступ к API.`,
    keywords: ['бесплатный HTML в PowerPoint', 'бесплатный генератор PPTX', 'бесплатный конвертер']
  },

  {
    id: 'native-shapes',
    question: 'SlideShot конвертирует в нативные фигуры PowerPoint или в изображения?',
    answer: `SlideShot конвертирует в 100% нативные фигуры PowerPoint, а не в изображения! Это ключевое преимущество 
    перед другими конвертерами HTML в PowerPoint. Когда вы загружаете файл PPTX, вы получаете полностью редактируемые элементы: 
    текстовые поля с редактируемым текстом, фигуры с настраиваемыми цветами и границами, правильно отформатированный текст 
    с управлением шрифтами, и адаптивные макеты. Это означает, что вы можете открыть презентацию в PowerPoint или Google Slides 
    и легко редактировать любой элемент.`,
    keywords: ['нативные фигуры PowerPoint', 'редактируемый PPTX', 'не изображения']
  },

  {
    id: 'how-long',
    question: 'Сколько времени занимает конвертирование HTML?',
    answer: `Большинство HTML документов конвертируются менее чем за 1 секунду! Наш высокопроизводительный механизм 
    рендеринга обрабатывает даже сложные макеты с несколькими элементами невероятно быстро. Время конвертирования зависит 
    от сложности вашего HTML: простые макеты конвертируются за 500 мс, средняя сложность за 500 мс - 2 секунды, 
    а сложные многостраничные презентации за 2-5 секунд. Это идеально подходит для пакетной обработки и автоматизированного создания слайдов.`,
    keywords: ['быстрое конвертирование', 'мгновенное PPTX', 'высокоскоростное преобразование']
  },

  {
    id: 'edit-after',
    question: 'Могу ли я редактировать презентацию после конвертирования?',
    answer: `Абсолютно! Поскольку SlideShot конвертирует в нативные фигуры PowerPoint и текстовые поля (не в изображения), 
    ваш файл PPTX полностью редактируем. После загрузки вы можете редактировать весь текстовый контент, изменять цвета и шрифты, 
    изменять размер и перемещать элементы, добавлять анимации и переходы, объединять несколько презентаций и многое другое.`,
    keywords: ['редактирование PPTX', 'изменение презентации', 'редактируемые слайды']
  },
];

interface FAQSectionProps {
  items?: FAQItem[];
}

export default function FAQ() {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { language } = useLanguage();
  const localization = getFAQLocalization(language as 'en' | 'ru');
  
  // Select FAQ items based on language
  const faqItems = language === 'ru' ? russianFAQ : englishFAQ;
  
  const BASE_PATH = import.meta.env.MODE === 'production' ? '/pptx' : '';
  const getPath = (path: string) => {
    const langPath = language === 'ru' ? `/ru${path}` : path;
    return BASE_PATH + langPath;
  };

  const toggleExpanded = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <div className="w-full bg-white">
      {/* Hero Section */}
      <div className="px-6 py-16 md:py-20 bg-gradient-to-b from-blue-50 to-white">
        <div className="max-w-4xl mx-auto text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
            {localization.pageTitle}
          </h1>
          <p className="text-lg text-gray-700">
            {localization.pageSubtitle}
          </p>
        </div>
      </div>

      {/* FAQ Items */}
      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="space-y-4">
          {faqItems.map((item: FAQItem) => (
            <div
              key={item.id}
              className="border-2 border-gray-200 rounded-lg hover:border-blue-400 transition"
            >
              <button
                onClick={() => toggleExpanded(item.id)}
                className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition"
              >
                <h3 className="text-lg font-bold text-gray-900 text-left">
                  {item.question}
                </h3>
                <ChevronDown
                  className={`w-6 h-6 text-gray-600 flex-shrink-0 ml-4 transition-transform ${
                    expandedId === item.id ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {expandedId === item.id && (
                <div className="px-6 py-4 bg-gray-50 border-t-2 border-gray-200">
                  <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">
                    {item.answer}
                  </p>
                  {item.keywords.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-gray-300">
                      <p className="text-sm text-gray-600 mb-2">
                        <strong>Related keywords:</strong>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {item.keywords.map((keyword: string, idx: number) => (
                          <span
                            key={idx}
                            className="px-3 py-1 bg-blue-100 text-blue-800 text-sm rounded-full"
                          >
                            {keyword}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* CTA Section */}
      <div className="px-6 py-16 bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-6">
            {localization.ctaTitle}
          </h2>
          <p className="text-lg mb-8 opacity-90">
            {localization.ctaSubtitle}
          </p>
          <Link href={getPath('/')}>
            <button className="px-8 py-3 bg-white text-blue-600 font-bold rounded-lg hover:bg-gray-100 transition">
              {localization.ctaButton}
            </button>
          </Link>
        </div>
      </div>

      {/* SEO Keywords - Hidden */}
      <div className="hidden text-xs text-gray-400">
        <p>
          FAQ HTML to PowerPoint - frequently asked questions PPTX - 
          how to convert HTML - PPTX converter features - 
          HTML to PowerPoint online free - supported HTML elements -
          PowerPoint presentation templates - API for developers -
          bulk conversion batch - custom branding presentations
        </p>
      </div>
    </div>
  );
}
