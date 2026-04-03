import React, { useState, useRef } from 'react';
import { Code2, Link2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLanguage } from '@/contexts/LanguageContext';
import { translations } from '@/lib/translations';

interface InputOptionsProps {
  onCodeSubmit: (code: string) => void;
  onUrlSubmit: (url: string) => void;
  onFileSubmit: (content: string) => void;
  isLoading?: boolean;
}

export default function InputOptions({ 
  onCodeSubmit, 
  onUrlSubmit, 
  onFileSubmit,
  isLoading = false 
}: InputOptionsProps) {
  const { language } = useLanguage();
  const t = translations[language as keyof typeof translations].inputOptions;
  
  const [activeTab, setActiveTab] = useState<'code' | 'url' | 'file'>('file');
  const [codeContent, setCodeContent] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCodeSubmit = () => {
    if (codeContent.trim()) {
      onCodeSubmit(codeContent);
    }
  };

  const handleUrlSubmit = async () => {
    let urlInput_normalized = urlInput.trim();
    
    if (!urlInput_normalized) return;
    
    // Add https:// if protocol is missing
    if (!urlInput_normalized.match(/^https?:\/\//i)) {
      urlInput_normalized = `https://${urlInput_normalized}`;
    }
    
    setUrlLoading(true);
    try {
      // Use our API proxy endpoint to fetch the URL
      // In development, BASE_URL defaults to '/', in production it's '/pptx/'
      const baseUrl = import.meta.env.BASE_URL || '/';
      const apiUrl = `${baseUrl}api/fetch-url`.replace(/\/+/g, '/'); // Remove double slashes
      
      console.log('[InputOptions] Fetching URL:', urlInput_normalized);
      console.log('[InputOptions] API URL:', apiUrl);
      
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: urlInput_normalized }),
      });

      console.log('[InputOptions] Response status:', response.status);

      if (!response.ok) {
        let errorDetails = `HTTP ${response.status}`;
        try {
          const errorData = await response.json();
          errorDetails = errorData.details || errorDetails;
        } catch {
          // If response is not JSON, use status text
          errorDetails = response.statusText || errorDetails;
        }
        throw new Error(errorDetails);
      }

      const data = await response.json();
      console.log('[InputOptions] HTML loaded successfully, length:', data.html?.length);
      onUrlSubmit(data.html);
    } catch (error) {
      console.error('[InputOptions] Error loading URL:', error);
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      alert(`Не удалось загрузить страницу.\n\nОшибка: ${errorMsg}`);
    } finally {
      setUrlLoading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      console.log('[InputOptions] File loaded, size:', content.length);
      onFileSubmit(content);
    };
    reader.onerror = () => {
      alert('Ошибка при чтении файла');
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    
    if (!file.name.match(/\.(html?|htm)$/i)) {
      alert('Пожалуйста, выберите HTML файл (.html или .htm)');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      console.log('[InputOptions] File dropped, size:', content.length);
      onFileSubmit(content);
    };
    reader.onerror = () => {
      alert('Ошибка при чтении файла');
    };
    reader.readAsText(file);
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setActiveTab('code')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
            activeTab === 'code'
              ? 'bg-primary text-white'
              : 'bg-muted text-foreground hover:bg-muted/80'
          }`}
        >
          <Code2 className="h-4 w-4" />
          {t.codeTab}
        </button>
        <button
          onClick={() => setActiveTab('url')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
            activeTab === 'url'
              ? 'bg-primary text-white'
              : 'bg-muted text-foreground hover:bg-muted/80'
          }`}
        >
          <Link2 className="h-4 w-4" />
          {t.urlTab}
        </button>
        <button
          onClick={() => setActiveTab('file')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
            activeTab === 'file'
              ? 'bg-primary text-white'
              : 'bg-muted text-foreground hover:bg-muted/80'
          }`}
        >
          <Upload className="h-4 w-4" />
          {t.fileTab}
        </button>
      </div>

      {/* Content */}
      <div className="bg-card border rounded-lg p-6 space-y-4">
        {/* Code Tab */}
        {activeTab === 'code' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">{t.pasteHTMLCode}</label>
              <textarea
                value={codeContent}
                onChange={(e) => setCodeContent(e.target.value)}
                placeholder={t.enterHTML}
                className="w-full h-64 p-4 border rounded-lg bg-background font-mono text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <Button
              onClick={handleCodeSubmit}
              disabled={!codeContent.trim() || isLoading}
              className="w-full"
              size="lg"
            >
              {isLoading ? t.processing : t.startConversion}
            </Button>
          </div>
        )}

        {/* URL Tab */}
        {activeTab === 'url' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">{t.enterURL}</label>
              <Input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder={t.urlPlaceholder}
                className="w-full"
              />
              <p className="text-xs text-muted-foreground mt-2">
                {t.urlHint}
              </p>
            </div>
            <Button
              onClick={handleUrlSubmit}
              disabled={!urlInput.trim() || urlLoading || isLoading}
              className="w-full"
              size="lg"
            >
              {urlLoading ? t.loadingURL : t.loadAndConvert}
            </Button>
          </div>
        )}

        {/* File Tab */}
        {activeTab === 'file' && (
          <div className="space-y-4">
            <div
              onClick={() => {
                console.log('[InputOptions] Click on drop zone');
                fileInputRef.current?.click();
              }}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 transition bg-muted/30"
            >
              <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              <p className="font-medium">{t.clickOrDrag}</p>
              <p className="text-sm text-muted-foreground">{t.selectHTMLFile}</p>
            </div>
            <div className="flex justify-center">
              <Button
                onClick={() => fileInputRef.current?.click()}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2"
              >
                {t.selectFileButton}
              </Button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".html,.htm"
              onChange={handleFileSelect}
              className="hidden"
              aria-label="Select HTML file"
            />
            <p className="text-xs text-muted-foreground text-center">
              {t.supportedFormats}
            </p>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="mt-6 p-4 bg-muted rounded-lg text-sm text-muted-foreground">
        <p>{t.tip}</p>
      </div>
    </div>
  );
}
