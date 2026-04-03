import React, { createContext, useContext, useState, useEffect } from 'react';
import { useLocation } from 'wouter';

type Language = 'en' | 'ru';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  isRussian: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>('en');
  const [location] = useLocation();

  // Определяем язык по URL при загрузке и изменении маршрута
  useEffect(() => {
    // Удаляем базовый путь /pptx если он есть
    let normalizedPath = location;
    const BASE_PATH = import.meta.env.MODE === 'production' ? '/pptx' : '';
    if (BASE_PATH && normalizedPath.startsWith(BASE_PATH)) {
      normalizedPath = normalizedPath.slice(BASE_PATH.length);
    }
    
    const isRuPath = normalizedPath.includes('/ru/') || normalizedPath.startsWith('/ru');
    const newLanguage = isRuPath ? 'ru' : 'en';
    setLanguageState(newLanguage);
  }, [location]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, isRussian: language === 'ru' }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
}
