/**
 * Landing Page - Main public page with SEO content
 */

import React from 'react';
import { useLocation } from 'wouter';
import { useLanguage } from '@/contexts/LanguageContext';
import Header from "@/components/Header";
import ContentSection from "@/components/ContentSection";

export default function Landing() {
  const [, navigate] = useLocation();
  const { language } = useLanguage();
  
  const BASE_PATH = import.meta.env.MODE === 'production' ? '/pptx' : '';
  const getPath = (path: string) => {
    const langPath = language === 'ru' ? `/ru${path}` : path;
    return BASE_PATH + langPath;
  };

  const handleConvertClick = () => {
    navigate(getPath('/app'));
  };

  const handleTemplateSelect = () => {
    navigate(getPath('/app'));
  };

  return (
    <div className="flex flex-col min-h-screen">
      <Header
        onSettingsClick={() => {}}
        onConvert={handleConvertClick}
        onTemplateSelect={handleTemplateSelect}
        isConverting={false}
      />
      <div className="flex-1">
        <ContentSection />
      </div>
      <footer className="bg-gray-900 text-gray-400 py-12 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-3 gap-8 mb-8">
            <div>
              <h3 className="text-white font-bold mb-4">Product</h3>
              <ul className="space-y-2 text-sm">
                <li><a href={getPath('/faq')} className="hover:text-white transition">FAQ</a></li>
                <li><a href={getPath('/blog')} className="hover:text-white transition">Blog</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-white font-bold mb-4">Resources</h3>
              <ul className="space-y-2 text-sm">
                <li><a href={getPath('/blog')} className="hover:text-white transition">Tutorials</a></li>
                <li><a href={getPath('/blog')} className="hover:text-white transition">Guides</a></li>
              </ul>
            </div>
            <div>
              <h3 className="text-white font-bold mb-4">Legal</h3>
              <ul className="space-y-2 text-sm">
                <li><a href="#" className="hover:text-white transition">Privacy</a></li>
                <li><a href="#" className="hover:text-white transition">Terms</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 pt-8 text-sm text-center">
            <p>&copy; {new Date().getFullYear()} SlideShot 2.0. All rights reserved. | 
              <strong> Convert HTML to PowerPoint</strong> - 
              Professional PPTX Generator for Web Developers</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
