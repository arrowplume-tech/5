/**
 * Content Section Component
 * SEO-optimized content with keywords for better search visibility
 */

import React from 'react';

export default function ContentSection() {
  return (
    <div className="w-full bg-gradient-to-b from-white via-blue-50 to-white">
      {/* Hero Section with Keywords */}
      <section className="px-6 py-16 md:py-24 max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
            Convert HTML to PowerPoint in Seconds
          </h1>
          <p className="text-xl text-gray-700 mb-8 max-w-3xl mx-auto leading-relaxed">
            SlideShot 2.0 is the fastest way to <strong>convert HTML to PPTX</strong> with native shapes and professional formatting. 
            Transform your <strong>HTML presentations</strong> into <strong>PowerPoint</strong> instantly without losing quality.
          </p>
        </div>
      </section>

      {/* Why SlideShot Section */}
      <section className="px-6 py-16 bg-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-12 text-center">
            Why Choose SlideShot 2.0 for HTML to PowerPoint Conversion?
          </h2>
          
          <div className="grid md:grid-cols-3 gap-8 mb-12">
            {/* Feature 1 */}
            <div className="p-8 border-2 border-blue-100 rounded-lg hover:border-blue-400 transition">
              <div className="text-4xl mb-4">⚡</div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Lightning Fast PPTX Generator</h3>
              <p className="text-gray-700">
                Convert your <strong>HTML to PowerPoint</strong> presentations in milliseconds. 
                Our <strong>PPTX converter</strong> uses advanced algorithms for instant results.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="p-8 border-2 border-green-100 rounded-lg hover:border-green-400 transition">
              <div className="text-4xl mb-4">🎨</div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Native PowerPoint Shapes</h3>
              <p className="text-gray-700">
                Every element <strong>converts to native PowerPoint</strong> shapes, not images. 
                Fully editable <strong>PPTX files</strong> that you can customize in PowerPoint or Google Slides.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="p-8 border-2 border-purple-100 rounded-lg hover:border-purple-400 transition">
              <div className="text-4xl mb-4">✨</div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Perfect Formatting Every Time</h3>
              <p className="text-gray-700">
                SlideShot preserves all CSS styles, gradients, and layouts when you 
                <strong> convert HTML to presentations</strong>. Professional quality guaranteed.
              </p>
            </div>
          </div>

          {/* Features Grid */}
          <div className="grid md:grid-cols-2 gap-6 mt-12">
            <div className="flex items-start gap-4">
              <span className="text-2xl">✓</span>
              <div>
                <h4 className="font-bold text-gray-900 mb-2">Web to PowerPoint Conversion</h4>
                <p className="text-gray-700">Convert any HTML website or custom markup to editable PPTX presentations</p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <span className="text-2xl">✓</span>
              <div>
                <h4 className="font-bold text-gray-900 mb-2">Presentation Automation</h4>
                <p className="text-gray-700">Automate your slide generation with API access for developers</p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <span className="text-2xl">✓</span>
              <div>
                <h4 className="font-bold text-gray-900 mb-2">Gradients & Modern CSS</h4>
                <p className="text-gray-700">Full support for CSS gradients, flexbox, and advanced styling</p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <span className="text-2xl">✓</span>
              <div>
                <h4 className="font-bold text-gray-900 mb-2">Responsive Slide Layout</h4>
                <p className="text-gray-700">Automatic positioning and sizing for consistent presentation quality</p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <span className="text-2xl">✓</span>
              <div>
                <h4 className="font-bold text-gray-900 mb-2">Text Formatting Preserved</h4>
                <p className="text-gray-700">Bold, italic, underline, colors, and font sizes stay exactly as designed</p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <span className="text-2xl">✓</span>
              <div>
                <h4 className="font-bold text-gray-900 mb-2">No Installation Required</h4>
                <p className="text-gray-700">100% online HTML to PowerPoint converter - works in any browser</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="px-6 py-16 bg-gradient-to-r from-blue-50 to-indigo-50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-12 text-center">
            How to Convert HTML to PowerPoint
          </h2>

          <div className="grid md:grid-cols-4 gap-6">
            {/* Step 1 */}
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center mx-auto mb-4 text-xl font-bold">
                1
              </div>
              <h3 className="font-bold text-gray-900 mb-2">Paste HTML</h3>
              <p className="text-sm text-gray-700">
                Paste your <strong>HTML code</strong> or upload a file into the editor
              </p>
            </div>

            {/* Step 2 */}
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center mx-auto mb-4 text-xl font-bold">
                2
              </div>
              <h3 className="font-bold text-gray-900 mb-2">Preview</h3>
              <p className="text-sm text-gray-700">
                See a live preview of how your presentation will look
              </p>
            </div>

            {/* Step 3 */}
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center mx-auto mb-4 text-xl font-bold">
                3
              </div>
              <h3 className="font-bold text-gray-900 mb-2">Convert</h3>
              <p className="text-sm text-gray-700">
                Click "Convert to PPTX" to generate your presentation
              </p>
            </div>

            {/* Step 4 */}
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center mx-auto mb-4 text-xl font-bold">
                4
              </div>
              <h3 className="font-bold text-gray-900 mb-2">Download</h3>
              <p className="text-sm text-gray-700">
                Download your <strong>PPTX file</strong> and edit in PowerPoint
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Use Cases Section */}
      <section className="px-6 py-16 bg-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-12 text-center">
            Perfect for These Use Cases
          </h2>

          <div className="grid md:grid-cols-3 gap-8">
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-3">📊 Business Reports</h3>
              <p className="text-gray-700">
                Convert HTML reports and dashboards to professional <strong>PowerPoint presentations</strong> 
                for meetings and stakeholder reviews
              </p>
            </div>

            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-3">🎓 Educational Content</h3>
              <p className="text-gray-700">
                Teachers and educators can <strong>convert web content to PPTX</strong> for classroom presentations
              </p>
            </div>

            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-3">📢 Marketing Materials</h3>
              <p className="text-gray-700">
                Marketing teams use our <strong>HTML to PowerPoint converter</strong> to create consistent branded presentations
              </p>
            </div>

            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-3">💻 Web Design Portfolios</h3>
              <p className="text-gray-700">
                Designers <strong>convert HTML portfolios to presentations</strong> for client pitches
              </p>
            </div>

            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-3">🤖 Automated Generation</h3>
              <p className="text-gray-700">
                Developers use our <strong>PPTX API</strong> to <strong>generate presentations programmatically</strong>
              </p>
            </div>

            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-3">📄 Document Conversion</h3>
              <p className="text-gray-700">
                Convert HTML documents and web pages to editable <strong>PowerPoint files</strong> instantly
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="px-6 py-16 bg-gradient-to-b from-indigo-50 to-white">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-12 text-center">
            Why Use SlideShot Over Other HTML to PowerPoint Tools?
          </h2>

          <div className="space-y-6">
            <div className="flex gap-6 items-start">
              <div className="text-3xl flex-shrink-0">🏆</div>
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">Best-in-Class Conversion Quality</h3>
                <p className="text-gray-700">
                  SlideShot's advanced rendering engine ensures pixel-perfect conversion from 
                  <strong> HTML to PPTX</strong>. No other <strong>PowerPoint converter</strong> matches our accuracy.
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="text-3xl flex-shrink-0">⚡</div>
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">Fastest HTML to PowerPoint Processing</h3>
                <p className="text-gray-700">
                  Our <strong>PPTX generator</strong> processes most documents in under 1 second. 
                  Convert hundreds of presentations per day without slowdowns.
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="text-3xl flex-shrink-0">🔧</div>
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">Fully Editable Native Shapes</h3>
                <p className="text-gray-700">
                  Unlike other tools that convert to images, SlideShot creates real PowerPoint shapes. 
                  Edit text, colors, and layouts in PowerPoint after conversion.
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="text-3xl flex-shrink-0">🚀</div>
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">Developer-Friendly API</h3>
                <p className="text-gray-700">
                  Integrate our <strong>presentation automation API</strong> into your application. 
                  Build tools that <strong>generate PowerPoint slides programmatically</strong>.
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="text-3xl flex-shrink-0">✅</div>
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">100% Reliable & Secure</h3>
                <p className="text-gray-700">
                  99.9% uptime. Your HTML files are processed securely with automatic cleanup. 
                  Enterprise-grade security for your data.
                </p>
              </div>
            </div>

            <div className="flex gap-6 items-start">
              <div className="text-3xl flex-shrink-0">💰</div>
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">Free HTML to PPTX Converter</h3>
                <p className="text-gray-700">
                  Start converting for free. No credit card required. Scale with affordable pricing 
                  when you're ready for enterprise features.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SEO Optimization Keywords - Invisible Section */}
      <div className="hidden text-sm text-gray-500">
        <p>
          HTML to PowerPoint converter - Convert HTML to PPTX - PPTX generator - 
          PowerPoint from HTML - HTML to presentation - Web to PowerPoint - 
          Presentation automation - Generate slides from HTML - Best HTML to PowerPoint tool - 
          Free PPTX converter - HTML to PowerPoint online - Convert websites to presentations
        </p>
      </div>
    </div>
  );
}
