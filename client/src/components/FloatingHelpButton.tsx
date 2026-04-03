import React, { useState } from 'react';
import { Link } from 'wouter';
import { HelpCircle, X, ExternalLink } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { translations } from '@/lib/translations';

export default function FloatingHelpButton() {
  const [isOpen, setIsOpen] = useState(false);
  const { language } = useLanguage();
  const t = translations[language];
  
  // Помощник для генерации правильного пути
  const getPath = (path: string) => {
    return language === 'ru' ? `/ru${path}` : path;
  };

  return (
    <div className="fixed bottom-6 right-6 z-40">
      {/* Help Menu - Opens Above Button */}
      {isOpen && (
        <div className="absolute bottom-20 right-0 bg-white border border-gray-300 rounded-lg shadow-2xl p-5 w-72 space-y-4 mb-2 animate-in fade-in slide-in-from-bottom-2">
          {/* Header */}
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-gray-900 flex items-center gap-2">
              <HelpCircle size={18} className="text-blue-600" />
              {t.floatingHelp.needHelp}
            </h3>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 hover:bg-gray-100 rounded transition"
            >
              <X size={16} className="text-gray-500" />
            </button>
          </div>

          {/* Divider */}
          <div className="h-px bg-gray-200"></div>

          {/* FAQ Link */}
          <Link href={getPath('/faq')}>
            <button
              onClick={() => setIsOpen(false)}
              className="w-full text-left block px-3 py-2 rounded hover:bg-blue-50 transition group"
            >
              <div className="flex items-start gap-3">
                <span className="text-blue-600 group-hover:text-blue-700 mt-1">❓</span>
                <div>
                  <div className="text-sm font-semibold text-gray-900 group-hover:text-blue-600">
                    {t.floatingHelp.faqTroubleshooting}
                  </div>
                  <div className="text-xs text-gray-500">
                    {t.floatingHelp.faqDescription}
                  </div>
                </div>
              </div>
            </button>
          </Link>

          {/* Blog Link */}
          <Link href={getPath('/blog')}>
            <button
              onClick={() => setIsOpen(false)}
              className="w-full text-left block px-3 py-2 rounded hover:bg-blue-50 transition group"
            >
              <div className="flex items-start gap-3">
                <span className="text-green-600 group-hover:text-green-700 mt-1">📚</span>
                <div>
                  <div className="text-sm font-semibold text-gray-900 group-hover:text-blue-600">
                    {t.floatingHelp.blogGuides}
                  </div>
                  <div className="text-xs text-gray-500">
                    {t.floatingHelp.blogDescription}
                  </div>
                </div>
              </div>
            </button>
          </Link>

          {/* Ultimate Guide Article */}
          <Link href={getPath('/blog/ultimate-guide-html-to-powerpoint')}>
            <button
              onClick={() => setIsOpen(false)}
              className="w-full text-left block px-3 py-2 rounded hover:bg-blue-50 transition group"
            >
              <div className="flex items-start gap-3">
                <span className="text-purple-600 group-hover:text-purple-700 mt-1">📖</span>
                <div>
                  <div className="text-sm font-semibold text-gray-900 group-hover:text-blue-600">
                    {t.floatingHelp.ultimateGuide}
                  </div>
                  <div className="text-xs text-gray-500">
                    {t.floatingHelp.ultimateGuideDescription}
                  </div>
                </div>
              </div>
            </button>
          </Link>

          {/* Design Best Practices */}
          <Link href={getPath('/blog/presentation-design-best-practices')}>
            <button
              onClick={() => setIsOpen(false)}
              className="w-full text-left block px-3 py-2 rounded hover:bg-blue-50 transition group"
            >
              <div className="flex items-start gap-3">
                <span className="text-indigo-600 group-hover:text-indigo-700 mt-1">🎨</span>
                <div>
                  <div className="text-sm font-semibold text-gray-900 group-hover:text-blue-600">
                    {t.floatingHelp.designBestPractices}
                  </div>
                  <div className="text-xs text-gray-500">
                    {t.floatingHelp.designDescription}
                  </div>
                </div>
              </div>
            </button>
          </Link>

          {/* Divider */}
          <div className="h-px bg-gray-200"></div>

          {/* Back to Home */}
          <Link href={getPath('/')}>
            <button
              onClick={() => setIsOpen(false)}
              className="w-full text-left block px-3 py-2 rounded hover:bg-gray-100 transition group"
            >
              <div className="flex items-center gap-2 text-sm text-gray-600 group-hover:text-gray-900">
                <span>🏠</span>
                {t.floatingHelp.backToHome}
              </div>
            </button>
          </Link>

          {/* Arrow pointer */}
          <div className="absolute -bottom-2 right-8 w-4 h-4 bg-white border-r border-b border-gray-300 transform rotate-45"></div>
        </div>
      )}

      {/* Floating Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-600 to-blue-700 text-white flex items-center justify-center hover:from-blue-700 hover:to-blue-800 transition shadow-lg hover:shadow-xl transform hover:scale-110 active:scale-95"
        title="Help & Resources"
      >
        {isOpen ? (
          <X size={24} />
        ) : (
          <HelpCircle size={24} />
        )}
      </button>

      {/* Tooltip for closed state */}
      {!isOpen && (
        <div className="absolute bottom-20 right-0 bg-gray-900 text-white text-xs px-3 py-2 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap pointer-events-none">
          Help & Resources
          <div className="absolute -bottom-1 right-8 w-2 h-2 bg-gray-900 transform rotate-45"></div>
        </div>
      )}

      {/* Badge - New Content Indicator */}
      <div className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
        5
      </div>
    </div>
  );
}
