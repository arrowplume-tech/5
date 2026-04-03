/**
 * SEO Meta Tags and Schema Configuration
 * Optimized for search engine visibility and social sharing
 */

export interface SEOConfig {
  title: string;
  description: string;
  keywords?: string[];
  ogImage?: string;
  ogUrl?: string;
  canonicalUrl?: string;
  structuredData?: Record<string, any>;
}

/**
 * Update document meta tags for SEO
 */
export function updateSEOMeta(config: SEOConfig) {
  // Update title
  document.title = config.title;

  // Update or create meta description
  let metaDescription = document.querySelector('meta[name="description"]');
  if (!metaDescription) {
    metaDescription = document.createElement('meta');
    metaDescription.setAttribute('name', 'description');
    document.head.appendChild(metaDescription);
  }
  metaDescription.setAttribute('content', config.description);

  // Update keywords
  if (config.keywords && config.keywords.length > 0) {
    let metaKeywords = document.querySelector('meta[name="keywords"]');
    if (!metaKeywords) {
      metaKeywords = document.createElement('meta');
      metaKeywords.setAttribute('name', 'keywords');
      document.head.appendChild(metaKeywords);
    }
    metaKeywords.setAttribute('content', config.keywords.join(', '));
  }

  // Update OG tags
  if (config.ogImage) {
    updateOrCreateMeta('property', 'og:image', config.ogImage);
  }

  if (config.ogUrl) {
    updateOrCreateMeta('property', 'og:url', config.ogUrl);
    updateOrCreateMeta('property', 'og:title', config.title);
    updateOrCreateMeta('property', 'og:description', config.description);
  }

  // Update canonical URL
  if (config.canonicalUrl) {
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', config.canonicalUrl);
  }

  // Add structured data (JSON-LD)
  if (config.structuredData) {
    addStructuredData(config.structuredData);
  }
}

function updateOrCreateMeta(attr: string, value: string, content: string) {
  let meta = document.querySelector(`meta[${attr}="${value}"]`);
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(attr, value);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
}

function addStructuredData(data: Record<string, any>) {
  let script = document.querySelector('script[type="application/ld+json"]');
  if (script) {
    script.remove();
  }

  const newScript = document.createElement('script');
  newScript.type = 'application/ld+json';
  newScript.textContent = JSON.stringify(data);
  document.head.appendChild(newScript);
}

/**
 * Schema.org Organization structure
 */
export const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'SlideShot',
  description: 'HTML to PowerPoint converter with native shapes and professional formatting',
  url: 'https://slideshot.io',
  logo: 'https://slideshot.io/logo.png',
  sameAs: [
    'https://twitter.com/slideshot',
    'https://github.com/arrowplume-tech/PastedSlideShot'
  ],
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'Technical Support',
    url: 'https://slideshot.io'
  }
};

/**
 * Schema.org SoftwareApplication structure
 */
export const softwareApplicationSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'SlideShot 2.0',
  description: 'Convert HTML to PowerPoint presentations instantly with professional formatting',
  applicationCategory: 'Productivity',
  operatingSystem: ['Web'],
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD'
  },
  aggregateRating: {
    '@type': 'AggregateRating',
    ratingValue: '4.8',
    ratingCount: '150'
  }
};

/**
 * Home page SEO configuration
 */
export const homeSEOConfig: SEOConfig = {
  title: 'SlideShot 2.0 - Convert HTML to PowerPoint | PPTX Generator',
  description: 'SlideShot 2.0 - Transform your HTML designs into professional PowerPoint presentations instantly. Native shapes, perfect formatting, and enterprise-grade quality.',
  keywords: [
    'HTML to PowerPoint',
    'HTML to PPTX',
    'PPTX generator',
    'PowerPoint converter',
    'HTML to presentation',
    'convert HTML to slides',
    'presentation automation',
    'web to PowerPoint',
    'HTML converter',
    'PowerPoint API',
    'slide generator',
    'automated presentations'
  ],
  ogImage: 'https://slideshot.io/og-image.png',
  ogUrl: 'https://slideshot.io',
  canonicalUrl: 'https://slideshot.io',
  structuredData: {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'SlideShot 2.0',
    description: 'HTML to PowerPoint Converter',
    url: 'https://slideshot.io',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: 'https://slideshot.io?search={search_term_string}'
      }
    }
  }
};
