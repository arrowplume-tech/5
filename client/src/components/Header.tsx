import { Settings, Download } from "lucide-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { translations } from "@/lib/translations";
import { useState, useEffect } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface HeaderProps {
  onSettingsClick?: () => void;
  onConvert?: () => void;
  onTemplateSelect?: (templateId: string) => void;
  selectedTemplate?: string;
  isConverting?: boolean;
  hasHtmlCode?: boolean;
}

export default function Header({
  onSettingsClick = () => {},
  onConvert = () => {},
  onTemplateSelect = () => {},
  selectedTemplate,
  isConverting = false,
  hasHtmlCode = false,
}: HeaderProps) {
  const [location] = useLocation();
  const { language } = useLanguage();
  const t = translations[language];
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  
  // Таймер для отсчета времени конвертации
  useEffect(() => {
    if (!isConverting) {
      setElapsedSeconds(0);
      return;
    }

    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [isConverting]);
  
  // Проверяем является ли это страницей редактора (/ или /ru, /ru/)
  const isEditorPage = location === '/' || location === '/ru' || location === '/ru/';

  const getPath = (path: string) => language === 'ru' ? `/ru${path}` : path;

  return (
    <header className="flex h-16 items-center justify-between gap-4 border-b px-6 bg-background">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
          <span className="text-lg font-bold text-primary-foreground">S</span>
        </div>
        <h1 className="text-xl font-bold tracking-tight">SlideShot 2.0</h1>
      </div>

      <div className="flex items-center gap-6">
        {!isEditorPage && (
          <nav className="flex gap-6">
            <a href={getPath('/')} className="text-sm font-medium hover:text-primary transition">{t.header.home}</a>
            <a href={getPath('/blog')} className="text-sm font-medium hover:text-primary transition">{t.header.blog}</a>
            <a href={getPath('/faq')} className="text-sm font-medium hover:text-primary transition">{t.header.faq}</a>
          </nav>
        )}
        
        <div className="flex items-center gap-3">
          {/* Language Switcher */}
          <div className="flex gap-1">
            <a
              href={`${import.meta.env.BASE_URL || '/'}`}
              className={`px-3 py-1 text-sm font-medium rounded transition ${
                language === 'en' 
                  ? 'bg-primary text-white' 
                  : 'text-foreground hover:bg-muted'
              }`}
            >
              EN
            </a>
            <a
              href={`${import.meta.env.BASE_URL || '/'}ru`}
              className={`px-3 py-1 text-sm font-medium rounded transition ${
                language === 'ru' 
                  ? 'bg-primary text-white' 
                  : 'text-foreground hover:bg-muted'
              }`}
            >
              РУ
            </a>
          </div>

          {isEditorPage && (
            <>
              <Select value={selectedTemplate} onValueChange={onTemplateSelect}>
                <SelectTrigger className="w-64" data-testid="select-template">
                  <SelectValue placeholder={t.header.selectTemplate} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="blank">{t.editor.blank}</SelectItem>
                  <SelectItem value="card">{t.editor.cardComponent}</SelectItem>
                  <SelectItem value="hero">{t.editor.heroSection}</SelectItem>
                  <SelectItem value="pricing">{t.editor.pricingTable}</SelectItem>
                  <SelectItem value="features">{t.editor.featuresGrid}</SelectItem>
                  <SelectItem value="textStyles">{t.editor.textStyles}</SelectItem>
                  <SelectItem value="buttons">{t.editor.callToAction}</SelectItem>
                  <SelectItem value="columns">{t.editor.threeColumns}</SelectItem>
                  <SelectItem value="list">{t.editor.featuresList}</SelectItem>
                  <SelectItem value="badge">{t.editor.badges}</SelectItem>
                  <SelectItem value="timeline">{t.editor.timeline}</SelectItem>
                  <SelectItem value="statistics">{t.editor.statistics}</SelectItem>
                  <SelectItem value="comparison">{t.editor.comparison}</SelectItem>
                  <SelectItem value="chartData">{t.editor.chartData}</SelectItem>
                  <SelectItem value="testimonial">{t.editor.testimonial}</SelectItem>
                  <SelectItem value="alert">{t.editor.alert}</SelectItem>
                  <SelectItem value="progressBars">{t.editor.progressBars}</SelectItem>
                  <SelectItem value="teamMembers">{t.editor.teamMembers}</SelectItem>
                  <SelectItem value="processFlow">{t.editor.processFlow}</SelectItem>
                  <SelectItem value="faq">{t.editor.faqSection}</SelectItem>
                  <SelectItem value="newsletter">{t.editor.newsletter}</SelectItem>
                  <SelectItem value="gradientShowcase">{t.editor.gradientShowcase}</SelectItem>
                  <SelectItem value="darkMode">{t.editor.darkMode}</SelectItem>
                  <SelectItem value="minimalist">{t.editor.minimalist}</SelectItem>
                </SelectContent>
              </Select>

              <Button
                variant="ghost"
                size="icon"
                onClick={onSettingsClick}
                data-testid="button-settings"
              >
                <Settings className="h-5 w-5" />
              </Button>

              <Button
                onClick={onConvert}
                disabled={isConverting || !hasHtmlCode}
                className="gap-2"
                data-testid="button-convert"
                title={!hasHtmlCode ? (language === 'ru' ? "Сначала введите или загрузите HTML код ниже" : "Please enter or upload HTML code below first") : ""}
              >
                <Download className="h-5 w-5" />
                {isConverting ? (
                  <span className="flex items-center gap-2">
                    <span className="inline-block w-4 h-4 border-2 border-transparent border-t-current border-r-current rounded-full animate-spin"></span>
                    {language === 'ru' ? `Конвертирование... (${elapsedSeconds}с)` : `Converting... (${elapsedSeconds}s)`}
                  </span>
                ) : t.header.convertToPptx}
              </Button>
            </>
          )}
          
          {!isEditorPage && (
            <a href={language === 'ru' ? `${import.meta.env.BASE_URL || '/'}ru` : `${import.meta.env.BASE_URL || '/'}`} className="text-primary font-bold hover:underline">
              {t.header.startConverting}
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
