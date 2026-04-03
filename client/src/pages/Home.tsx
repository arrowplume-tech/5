import { useState, useEffect } from "react";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import InputOptions from "@/components/InputOptions";
import CodeEditor from "@/components/CodeEditor";
import LivePreview from "@/components/LivePreview";
import ConversionLog, { LogEntry } from "@/components/ConversionLog";
import SettingsPanel from "@/components/SettingsPanel";
import ContentSection from "@/components/ContentSection";
import FloatingHelpButton from "@/components/FloatingHelpButton";
import { convertHtmlToPptx, downloadBlob, base64ToBlob } from "@/lib/conversion-api";
import { useToast } from "@/hooks/use-toast";
import { updateSEOMeta, homeSEOConfig, organizationSchema, softwareApplicationSchema } from "@/lib/seo";

const TEMPLATES = {
  blank: "",
  card: `<div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px; border-radius: 12px; color: white; max-width: 400px;">
  <h1 style="margin: 0 0 16px 0; font-size: 32px;">Card Title</h1>
  <p style="margin: 0; opacity: 0.9;">This is a beautiful gradient card component that will be converted to native PowerPoint shapes.</p>
</div>`,
  hero: `<div style="background: #1a1a2e; padding: 80px 40px; text-align: center; color: white;">
  <h1 style="font-size: 48px; margin: 0 0 24px 0;">Welcome to SlideShot</h1>
  <p style="font-size: 20px; margin: 0 0 32px 0; opacity: 0.8;">Convert HTML to PowerPoint with native elements</p>
  <div style="display: inline-block; background: #667eea; padding: 16px 32px; border-radius: 8px; font-weight: bold;">Get Started</div>
</div>`,
  pricing: `<div style="padding: 40px; background: #f5f5f5;">
  <h2 style="text-align: center; margin: 0 0 32px 0;">Pricing Plans</h2>
  <div style="display: flex; gap: 24px; justify-content: center;">
    <div style="background: white; padding: 32px; border-radius: 12px; border: 2px solid #667eea; flex: 1; max-width: 300px;">
      <h3 style="margin: 0 0 16px 0;">Basic</h3>
      <p style="font-size: 32px; font-weight: bold; margin: 0 0 24px 0;">$9<span style="font-size: 16px; font-weight: normal;">/mo</span></p>
      <ul style="list-style: none; padding: 0; margin: 0;">
        <li style="margin-bottom: 12px;">✓ 100 conversions/month</li>
        <li style="margin-bottom: 12px;">✓ Basic shapes</li>
        <li>✓ Email support</li>
      </ul>
    </div>
  </div>
</div>`,
  features: `<div style="padding: 40px; background: white; max-width: 1000px;">
  <h1 style="font-size: 36px; margin: 0 0 30px 0; color: #333;">Key Features</h1>
  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 30px;">
    <div style="border: 2px solid #e0e0e0; padding: 20px; border-radius: 8px;">
      <h3 style="margin: 0 0 10px 0; color: #667eea; font-size: 20px;">🎨 Native Elements</h3>
      <p style="margin: 0; color: #666; line-height: 1.6;">PowerPoint-native shapes, text boxes, and styling for perfect rendering.</p>
    </div>
    <div style="border: 2px solid #e0e0e0; padding: 20px; border-radius: 8px;">
      <h3 style="margin: 0 0 10px 0; color: #667eea; font-size: 20px;">⚡ Fast Processing</h3>
      <p style="margin: 0; color: #666; line-height: 1.6;">Convert complex HTML layouts in seconds with optimized algorithms.</p>
    </div>
    <div style="border: 2px solid #e0e0e0; padding: 20px; border-radius: 8px;">
      <h3 style="margin: 0 0 10px 0; color: #667eea; font-size: 20px;">🎯 Responsive Layout</h3>
      <p style="margin: 0; color: #666; line-height: 1.6;">Automatic positioning and sizing for consistent presentation results.</p>
    </div>
    <div style="border: 2px solid #e0e0e0; padding: 20px; border-radius: 8px;">
      <h3 style="margin: 0 0 10px 0; color: #667eea; font-size: 20px;">🔄 Gradient Support</h3>
      <p style="margin: 0; color: #666; line-height: 1.6;">CSS gradients are preserved and converted to PowerPoint fills.</p>
    </div>
  </div>
</div>`,
  textStyles: `<div style="padding: 40px; background: white;">
  <h1 style="margin: 0 0 20px 0;">Text Styling Demo</h1>
  <p style="font-size: 16px; margin: 0 0 15px 0;"><strong>Bold text</strong> with normal text mixed together.</p>
  <p style="font-size: 16px; margin: 0 0 15px 0;"><em>Italic text</em> and <u>underlined text</u> in the same line.</p>
  <p style="font-size: 16px; margin: 0 0 15px 0; color: #d32f2f;">Red colored text</p>
  <p style="font-size: 14px; margin: 0 0 15px 0; color: #666;">Smaller gray text for details</p>
  <p style="font-size: 18px; font-weight: bold; margin: 0 0 15px 0;">Large bold heading</p>
  <p style="font-size: 12px; margin: 0; color: #999;">Tiny footnote text</p>
</div>`,
  buttons: `<div style="padding: 40px; background: #f9f9f9;">
  <h2 style="margin: 0 0 30px 0; text-align: center;">Call to Action Buttons</h2>
  <div style="display: flex; gap: 20px; justify-content: center; flex-wrap: wrap;">
    <div style="background: #667eea; color: white; padding: 16px 32px; border-radius: 8px; font-weight: bold; text-align: center;">Primary Button</div>
    <div style="background: white; color: #667eea; border: 2px solid #667eea; padding: 14px 32px; border-radius: 8px; font-weight: bold; text-align: center;">Secondary Button</div>
    <div style="background: #d32f2f; color: white; padding: 16px 32px; border-radius: 8px; font-weight: bold; text-align: center;">Danger Button</div>
    <div style="background: #388e3c; color: white; padding: 16px 32px; border-radius: 8px; font-weight: bold; text-align: center;">Success Button</div>
  </div>
</div>`,
  columns: `<div style="padding: 40px; background: white;">
  <h2 style="margin: 0 0 30px 0;">Three Column Layout</h2>
  <div style="display: flex; gap: 20px;">
    <div style="flex: 1; background: #e3f2fd; padding: 20px; border-radius: 8px;">
      <h3 style="margin: 0 0 10px 0; color: #1976d2;">Column 1</h3>
      <p style="margin: 0; color: #555; font-size: 14px;">First column content with detailed information about the topic.</p>
    </div>
    <div style="flex: 1; background: #f3e5f5; padding: 20px; border-radius: 8px;">
      <h3 style="margin: 0 0 10px 0; color: #7b1fa2;">Column 2</h3>
      <p style="margin: 0; color: #555; font-size: 14px;">Second column with additional details and key points.</p>
    </div>
    <div style="flex: 1; background: #e8f5e9; padding: 20px; border-radius: 8px;">
      <h3 style="margin: 0 0 10px 0; color: #388e3c;">Column 3</h3>
      <p style="margin: 0; color: #555; font-size: 14px;">Third column completing the layout with summary.</p>
    </div>
  </div>
</div>`,
  list: `<div style="padding: 40px; background: white;">
  <h2 style="margin: 0 0 20px 0;">Features List</h2>
  <ul style="list-style: none; padding: 0; margin: 0;">
    <li style="margin-bottom: 12px; padding-left: 30px; position: relative;">
      <span style="position: absolute; left: 0; color: #667eea; font-weight: bold;">✓</span>
      Fast HTML to PowerPoint conversion
    </li>
    <li style="margin-bottom: 12px; padding-left: 30px; position: relative;">
      <span style="position: absolute; left: 0; color: #667eea; font-weight: bold;">✓</span>
      Support for gradients and complex CSS
    </li>
    <li style="margin-bottom: 12px; padding-left: 30px; position: relative;">
      <span style="position: absolute; left: 0; color: #667eea; font-weight: bold;">✓</span>
      Native PowerPoint shapes preservation
    </li>
    <li style="margin-bottom: 12px; padding-left: 30px; position: relative;">
      <span style="position: absolute; left: 0; color: #667eea; font-weight: bold;">✓</span>
      Responsive layout adaptation
    </li>
    <li style="padding-left: 30px; position: relative;">
      <span style="position: absolute; left: 0; color: #667eea; font-weight: bold;">✓</span>
      Accurate color and text rendering
    </li>
  </ul>
</div>`,
  badge: `<div style="padding: 40px; background: #fafafa; text-align: center;">
  <h2 style="margin: 0 0 30px 0;">Badge and Tag Examples</h2>
  <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
    <span style="background: #667eea; color: white; padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: bold;">NEW</span>
    <span style="background: #d32f2f; color: white; padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: bold;">POPULAR</span>
    <span style="background: #388e3c; color: white; padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: bold;">FEATURED</span>
    <span style="background: #f57c00; color: white; padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: bold;">BETA</span>
    <span style="background: #e91e63; color: white; padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: bold;">LIMITED</span>
  </div>
</div>`,
  timeline: `<div style="padding: 40px; background: white;">
  <h2 style="margin: 0 0 30px 0; text-align: center;">Project Timeline</h2>
  <div style="position: relative;">
    <div style="margin-bottom: 30px; padding-left: 40px; position: relative;">
      <div style="position: absolute; left: 0; top: 5px; width: 20px; height: 20px; background: #667eea; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 0 2px #667eea;"></div>
      <h4 style="margin: 0 0 5px 0; color: #333;">Q1 2024 - Planning</h4>
      <p style="margin: 0; color: #666; font-size: 14px;">Initial requirements and design phase</p>
    </div>
    <div style="margin-bottom: 30px; padding-left: 40px; position: relative;">
      <div style="position: absolute; left: 0; top: 5px; width: 20px; height: 20px; background: #388e3c; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 0 2px #388e3c;"></div>
      <h4 style="margin: 0 0 5px 0; color: #333;">Q2 2024 - Development</h4>
      <p style="margin: 0; color: #666; font-size: 14px;">Core feature implementation and testing</p>
    </div>
    <div style="padding-left: 40px; position: relative;">
      <div style="position: absolute; left: 0; top: 5px; width: 20px; height: 20px; background: #f57c00; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 0 2px #f57c00;"></div>
      <h4 style="margin: 0 0 5px 0; color: #333;">Q3 2024 - Launch</h4>
      <p style="margin: 0; color: #666; font-size: 14px;">Release to production and monitoring</p>
    </div>
  </div>
</div>`,
  statistics: `<div style="padding: 40px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border-radius: 12px;">
  <h2 style="margin: 0 0 30px 0; text-align: center;">Performance Statistics</h2>
  <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; text-align: center;">
    <div>
      <div style="font-size: 42px; font-weight: bold; margin: 0 0 5px 0;">1M+</div>
      <div style="font-size: 14px; opacity: 0.9;">Documents Converted</div>
    </div>
    <div>
      <div style="font-size: 42px; font-weight: bold; margin: 0 0 5px 0;">99.9%</div>
      <div style="font-size: 14px; opacity: 0.9;">Uptime</div>
    </div>
    <div>
      <div style="font-size: 42px; font-weight: bold; margin: 0 0 5px 0;">500ms</div>
      <div style="font-size: 14px; opacity: 0.9;">Avg Processing</div>
    </div>
  </div>
</div>`,
  comparison: `<div style="padding: 40px; background: white;">
  <h2 style="margin: 0 0 30px 0; text-align: center;">Feature Comparison</h2>
  <table style="width: 100%; border-collapse: collapse;">
    <tr style="background: #f5f5f5; border: 1px solid #ddd;">
      <th style="padding: 12px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Feature</th>
      <th style="padding: 12px; text-align: center; border: 1px solid #ddd; font-weight: bold;">Basic</th>
      <th style="padding: 12px; text-align: center; border: 1px solid #ddd; font-weight: bold;">Pro</th>
      <th style="padding: 12px; text-align: center; border: 1px solid #ddd; font-weight: bold;">Enterprise</th>
    </tr>
    <tr style="border: 1px solid #ddd;">
      <td style="padding: 12px; border: 1px solid #ddd;">HTML Conversion</td>
      <td style="padding: 12px; text-align: center; border: 1px solid #ddd;">✓</td>
      <td style="padding: 12px; text-align: center; border: 1px solid #ddd;">✓</td>
      <td style="padding: 12px; text-align: center; border: 1px solid #ddd;">✓</td>
    </tr>
    <tr style="border: 1px solid #ddd; background: #fafafa;">
      <td style="padding: 12px; border: 1px solid #ddd;">API Access</td>
      <td style="padding: 12px; text-align: center; border: 1px solid #ddd;">-</td>
      <td style="padding: 12px; text-align: center; border: 1px solid #ddd;">✓</td>
      <td style="padding: 12px; text-align: center; border: 1px solid #ddd;">✓</td>
    </tr>
    <tr style="border: 1px solid #ddd;">
      <td style="padding: 12px; border: 1px solid #ddd;">Priority Support</td>
      <td style="padding: 12px; text-align: center; border: 1px solid #ddd;">-</td>
      <td style="padding: 12px; text-align: center; border: 1px solid #ddd;">-</td>
      <td style="padding: 12px; text-align: center; border: 1px solid #ddd;">✓</td>
    </tr>
  </table>
</div>`,
  chartData: `<div style="padding: 40px; background: white;">
  <h2 style="margin: 0 0 30px 0;">Sales Performance Chart</h2>
  <div style="display: flex; align-items: flex-end; gap: 15px; height: 200px; justify-content: space-around;">
    <div style="display: flex; flex-direction: column; align-items: center;">
      <div style="background: #667eea; width: 40px; height: 160px; border-radius: 4px; margin-bottom: 10px;"></div>
      <div style="font-size: 12px; font-weight: bold;">Q1</div>
    </div>
    <div style="display: flex; flex-direction: column; align-items: center;">
      <div style="background: #764ba2; width: 40px; height: 140px; border-radius: 4px; margin-bottom: 10px;"></div>
      <div style="font-size: 12px; font-weight: bold;">Q2</div>
    </div>
    <div style="display: flex; flex-direction: column; align-items: center;">
      <div style="background: #1abc9c; width: 40px; height: 180px; border-radius: 4px; margin-bottom: 10px;"></div>
      <div style="font-size: 12px; font-weight: bold;">Q3</div>
    </div>
    <div style="display: flex; flex-direction: column; align-items: center;">
      <div style="background: #e74c3c; width: 40px; height: 200px; border-radius: 4px; margin-bottom: 10px;"></div>
      <div style="font-size: 12px; font-weight: bold;">Q4</div>
    </div>
  </div>
</div>`,
  testimonial: `<div style="padding: 60px 40px; background: linear-gradient(to bottom, #f5f7fa 0%, #c3cfe2 100%); text-align: center; border-radius: 16px;">
  <div style="font-size: 36px; margin-bottom: 20px;">★★★★★</div>
  <p style="font-size: 18px; margin: 0 0 20px 0; max-width: 600px; margin-left: auto; margin-right: auto; line-height: 1.6;">"SlideShot completely transformed how we present data. Converting complex HTML layouts to PowerPoint in seconds has saved our team countless hours."</p>
  <div style="font-weight: bold; margin: 0 0 5px 0;">Sarah Johnson</div>
  <div style="color: #666; font-size: 14px;">Product Manager, TechCorp Inc.</div>
</div>`,
  alert: `<div style="padding: 40px; background: white;">
  <h2 style="margin: 0 0 20px 0;">Alert Messages</h2>
  <div style="margin-bottom: 15px; padding: 15px; background: #e3f2fd; border-left: 4px solid #2196f3; border-radius: 4px;">
    <strong style="color: #1976d2;">ℹ Info:</strong> This is informational content about the system.
  </div>
  <div style="margin-bottom: 15px; padding: 15px; background: #e8f5e9; border-left: 4px solid #4caf50; border-radius: 4px;">
    <strong style="color: #388e3c;">✓ Success:</strong> Operation completed successfully without errors.
  </div>
  <div style="margin-bottom: 15px; padding: 15px; background: #fff3e0; border-left: 4px solid #ff9800; border-radius: 4px;">
    <strong style="color: #f57c00;">⚠ Warning:</strong> Please review this before proceeding further.
  </div>
  <div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; border-radius: 4px;">
    <strong style="color: #d32f2f;">✕ Error:</strong> An error occurred during processing.
  </div>
</div>`,
  progressBars: `<div style="padding: 40px; background: #fafafa;">
  <h2 style="margin: 0 0 30px 0;">Project Progress</h2>
  <div style="margin-bottom: 25px;">
    <div style="margin-bottom: 8px; font-weight: bold; color: #333;">Design: 85%</div>
    <div style="background: #e0e0e0; height: 10px; border-radius: 5px; overflow: hidden;">
      <div style="background: linear-gradient(90deg, #667eea 0%, #764ba2 100%); height: 100%; width: 85%;"></div>
    </div>
  </div>
  <div style="margin-bottom: 25px;">
    <div style="margin-bottom: 8px; font-weight: bold; color: #333;">Development: 60%</div>
    <div style="background: #e0e0e0; height: 10px; border-radius: 5px; overflow: hidden;">
      <div style="background: linear-gradient(90deg, #f093fb 0%, #f5576c 100%); height: 100%; width: 60%;"></div>
    </div>
  </div>
  <div style="margin-bottom: 25px;">
    <div style="margin-bottom: 8px; font-weight: bold; color: #333;">Testing: 40%</div>
    <div style="background: #e0e0e0; height: 10px; border-radius: 5px; overflow: hidden;">
      <div style="background: linear-gradient(90deg, #4facfe 0%, #00f2fe 100%); height: 100%; width: 40%;"></div>
    </div>
  </div>
  <div>
    <div style="margin-bottom: 8px; font-weight: bold; color: #333;">Deployment: 20%</div>
    <div style="background: #e0e0e0; height: 10px; border-radius: 5px; overflow: hidden;">
      <div style="background: linear-gradient(90deg, #fa709a 0%, #fee140 100%); height: 100%; width: 20%;"></div>
    </div>
  </div>
</div>`,
  teamMembers: `<div style="padding: 40px; background: white;">
  <h2 style="margin: 0 0 30px 0; text-align: center;">Meet Our Team</h2>
  <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px;">
    <div style="text-align: center; background: #f9f9f9; padding: 20px; border-radius: 12px;">
      <div style="width: 80px; height: 80px; background: #667eea; border-radius: 50%; margin: 0 auto 15px auto;"></div>
      <div style="font-weight: bold; margin: 0 0 5px 0;">Alice Chen</div>
      <div style="font-size: 12px; color: #666;">CEO & Founder</div>
    </div>
    <div style="text-align: center; background: #f9f9f9; padding: 20px; border-radius: 12px;">
      <div style="width: 80px; height: 80px; background: #764ba2; border-radius: 50%; margin: 0 auto 15px auto;"></div>
      <div style="font-weight: bold; margin: 0 0 5px 0;">Bob Smith</div>
      <div style="font-size: 12px; color: #666;">CTO</div>
    </div>
    <div style="text-align: center; background: #f9f9f9; padding: 20px; border-radius: 12px;">
      <div style="width: 80px; height: 80px; background: #1abc9c; border-radius: 50%; margin: 0 auto 15px auto;"></div>
      <div style="font-weight: bold; margin: 0 0 5px 0;">Carol White</div>
      <div style="font-size: 12px; color: #666;">Head of Design</div>
    </div>
  </div>
</div>`,
  processFlow: `<div style="padding: 40px; background: white;">
  <h2 style="margin: 0 0 30px 0; text-align: center;">Conversion Process</h2>
  <div style="display: flex; align-items: center; justify-content: space-between;">
    <div style="text-align: center; flex: 1;">
      <div style="width: 60px; height: 60px; background: #667eea; color: white; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 10px; font-weight: bold; font-size: 18px;">1</div>
      <div style="font-weight: bold;">Upload HTML</div>
    </div>
    <div style="font-size: 24px; color: #ccc;">→</div>
    <div style="text-align: center; flex: 1;">
      <div style="width: 60px; height: 60px; background: #764ba2; color: white; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 10px; font-weight: bold; font-size: 18px;">2</div>
      <div style="font-weight: bold;">Parse & Analyze</div>
    </div>
    <div style="font-size: 24px; color: #ccc;">→</div>
    <div style="text-align: center; flex: 1;">
      <div style="width: 60px; height: 60px; background: #1abc9c; color: white; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 10px; font-weight: bold; font-size: 18px;">3</div>
      <div style="font-weight: bold;">Convert</div>
    </div>
    <div style="font-size: 24px; color: #ccc;">→</div>
    <div style="text-align: center; flex: 1;">
      <div style="width: 60px; height: 60px; background: #e74c3c; color: white; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 10px; font-weight: bold; font-size: 18px;">4</div>
      <div style="font-weight: bold;">Download</div>
    </div>
  </div>
</div>`,
  faq: `<div style="padding: 40px; background: #f9f9f9;">
  <h2 style="margin: 0 0 30px 0; text-align: center;">Frequently Asked Questions</h2>
  <div style="max-width: 800px; margin: 0 auto;">
    <div style="margin-bottom: 20px; background: white; padding: 20px; border-radius: 8px; border-left: 4px solid #667eea;">
      <div style="font-weight: bold; margin-bottom: 8px;">What HTML features are supported?</div>
      <div style="font-size: 14px; color: #666;">We support tables, lists, gradients, flexbox layouts, borders, shadows, and most CSS styling properties.</div>
    </div>
    <div style="margin-bottom: 20px; background: white; padding: 20px; border-radius: 8px; border-left: 4px solid #667eea;">
      <div style="font-weight: bold; margin-bottom: 8px;">How long does conversion take?</div>
      <div style="font-size: 14px; color: #666;">Most conversions complete in less than 1 second. Complex layouts may take up to 5 seconds.</div>
    </div>
    <div style="background: white; padding: 20px; border-radius: 8px; border-left: 4px solid #667eea;">
      <div style="font-weight: bold; margin-bottom: 8px;">Can I edit the PPTX after download?</div>
      <div style="font-size: 14px; color: #666;">Yes! The generated files use native PowerPoint elements, so you can fully edit them in PowerPoint or Google Slides.</div>
    </div>
  </div>
</div>`,
  newsletter: `<div style="padding: 60px 40px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border-radius: 12px; text-align: center;">
  <h2 style="margin: 0 0 15px 0; font-size: 28px;">Subscribe to Updates</h2>
  <p style="margin: 0 0 25px 0; font-size: 16px; opacity: 0.9;">Get notified about new features and improvements</p>
  <div style="background: white; padding: 3px; border-radius: 8px; display: inline-block; max-width: 400px;">
    <input type="email" placeholder="Enter your email" style="border: none; padding: 12px 16px; width: 70%; background: white; border-radius: 0; font-size: 14px;" />
    <button style="border: none; background: #667eea; color: white; padding: 12px 24px; border-radius: 0 8px 8px 0; font-weight: bold; cursor: pointer;">Subscribe</button>
  </div>
</div>`,
  gradientShowcase: `<div style="padding: 40px; background: #f0f0f0;">
  <h2 style="margin: 0 0 30px 0; text-align: center;">CSS Gradient Showcase</h2>
  <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px;">
    <div style="height: 150px; border-radius: 12px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);"></div>
    <div style="height: 150px; border-radius: 12px; background: linear-gradient(45deg, #f093fb 0%, #f5576c 100%);"></div>
    <div style="height: 150px; border-radius: 12px; background: linear-gradient(90deg, #4facfe 0%, #00f2fe 100%);"></div>
    <div style="height: 150px; border-radius: 12px; background: linear-gradient(to bottom, #fa709a 0%, #fee140 100%);"></div>
    <div style="height: 150px; border-radius: 12px; background: linear-gradient(135deg, #1abc9c 0%, #0f9b85 100%);"></div>
    <div style="height: 150px; border-radius: 12px; background: linear-gradient(to right, #a8edea 0%, #fed6e3 100%);"></div>
  </div>
</div>`,
  darkMode: `<div style="padding: 40px; background: #1e1e1e; color: white; border-radius: 12px;">
  <h2 style="margin: 0 0 20px 0;">Dark Mode Theme</h2>
  <p style="margin: 0 0 20px 0; opacity: 0.8;">Modern dark interface for professional presentations</p>
  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
    <div style="background: #2d2d2d; padding: 20px; border-radius: 8px; border: 1px solid #444;">
      <div style="color: #667eea; font-weight: bold; margin-bottom: 8px;">Feature One</div>
      <div style="font-size: 14px; opacity: 0.8;">Description of the first feature goes here</div>
    </div>
    <div style="background: #2d2d2d; padding: 20px; border-radius: 8px; border: 1px solid #444;">
      <div style="color: #764ba2; font-weight: bold; margin-bottom: 8px;">Feature Two</div>
      <div style="font-size: 14px; opacity: 0.8;">Description of the second feature goes here</div>
    </div>
  </div>
</div>`,
  minimalist: `<div style="padding: 60px 40px; background: white; text-align: center; max-width: 600px; margin: 0 auto;">
  <h1 style="font-size: 44px; margin: 0 0 20px 0; font-weight: 300; letter-spacing: 2px;">Simple</h1>
  <p style="font-size: 18px; margin: 0 0 40px 0; color: #666; line-height: 1.8;">A minimalist design approach that focuses on clarity and simplicity. Less is more when it comes to professional presentations.</p>
  <div style="height: 2px; width: 40px; background: #667eea; margin: 0 auto 30px auto;"></div>
  <div style="font-size: 12px; color: #999; letter-spacing: 1px;">ELEGANT DESIGN</div>
</div>`,
};


export default function Home() {
  const { toast } = useToast();
  const [htmlCode, setHtmlCode] = useState("");
  const [showInputOptions, setShowInputOptions] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState("card");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [isLoadingInput, setIsLoadingInput] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  // Initialize SEO on component mount
  useEffect(() => {
    updateSEOMeta(homeSEOConfig);
    
    // Add structured data for organization
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [organizationSchema, softwareApplicationSchema]
    });
    document.head.appendChild(script);
    
    return () => {
      script.remove();
    };
  }, []);

  const [elements, setElements] = useState([
    {
      id: "1",
      type: "div",
      pptxType: "roundRect",
      properties: {
        x: "0",
        y: "0",
        w: "400px",
        h: "auto",
        fill: "linear-gradient",
        borderRadius: "12px",
      },
      children: [
        {
          id: "2",
          type: "h1",
          pptxType: "text",
          properties: {
            text: "Card Title",
            fontSize: "32pt",
            color: "#ffffff",
          },
        },
        {
          id: "3",
          type: "p",
          pptxType: "text",
          properties: {
            text: "Description...",
            fontSize: "14pt",
            color: "#ffffff",
          },
        },
      ],
    },
  ]);

  const [settings, setSettings] = useState({
    slideWidth: 13.333,
    slideHeight: 7.5,
    preserveImages: true,
    optimizeShapes: true,
    mergeTextBoxes: false,
    useBrowserLayout: true,
  });

  const handleCodeSubmit = (code: string) => {
    setHtmlCode(code);
    setShowInputOptions(false);
    addLog("info", "HTML code loaded from editor");
  };

  const handleUrlSubmit = (html: string) => {
    setHtmlCode(html);
    setShowInputOptions(false);
    addLog("info", "HTML loaded from URL successfully");
  };

  const handleFileSubmit = (content: string) => {
    setHtmlCode(content);
    setShowInputOptions(false);
    addLog("info", "HTML file loaded successfully");
  };

  const handleTemplateSelect = (templateId: string) => {
    setSelectedTemplate(templateId);
    setHtmlCode(TEMPLATES[templateId as keyof typeof TEMPLATES] || "");
    setShowInputOptions(false);
    addLog("info", `Template "${templateId}" loaded`);
  };

  const handleConvert = async () => {
    if (!htmlCode.trim()) {
      toast({
        title: "Error",
        description: "Please enter some HTML code to convert",
        variant: "destructive",
      });
      return;
    }

    setIsConverting(true);
    addLog("info", "Starting HTML to PowerPoint conversion...");

    try {
      const result = await convertHtmlToPptx(htmlCode, settings);
      
      result.logs.forEach(log => {
        addLog(log.level, log.message);
      });
      
      const blob = base64ToBlob(result.file);
      downloadBlob(blob, result.filename);
      addLog("info", `Downloaded: ${result.filename}`);
      
      toast({
        title: "Success!",
        description: "Your PowerPoint file has been downloaded",
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Conversion failed";
      const errorDetails = error instanceof Error && (error as any).stack 
        ? (error as any).stack 
        : "";
      
      addLog("error", `Conversion failed: ${errorMessage}`);
      
      if (errorDetails) {
        console.error("Conversion error details:", errorDetails);
        addLog("error", `Details: ${errorDetails.split('\n')[0]}`);
      }
      
      toast({
        title: "Conversion Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsConverting(false);
    }
  };

  const addLog = (level: LogEntry["level"], message: string) => {
    const newLog: LogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date(),
      level,
      message,
    };
    setLogs((prev) => [...prev, newLog]);
  };

  // Input phase: show InputOptions
  if (showInputOptions && !htmlCode) {
    return (
      <div className="flex h-screen flex-col">
        <Header
          onSettingsClick={() => setIsSettingsOpen(true)}
          onConvert={handleConvert}
          onTemplateSelect={handleTemplateSelect}
          selectedTemplate={selectedTemplate}
          isConverting={isConverting}
          hasHtmlCode={false}
        />

        <div className="flex-1 overflow-auto flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
          <InputOptions
            onCodeSubmit={handleCodeSubmit}
            onUrlSubmit={handleUrlSubmit}
            onFileSubmit={handleFileSubmit}
            isLoading={isLoadingInput}
          />
        </div>

        <FloatingHelpButton />
      </div>
    );
  }

  // Editor phase: show 3-column layout
  return (
    <div className="flex h-screen flex-col">
      <Header
        onSettingsClick={() => setIsSettingsOpen(true)}
        onConvert={handleConvert}
        onTemplateSelect={handleTemplateSelect}
        selectedTemplate={selectedTemplate}
        isConverting={isConverting}
        hasHtmlCode={htmlCode.trim().length > 0}
      />

      <div className="flex items-center gap-2 px-4 py-2 bg-slate-100 border-b">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setShowInputOptions(true);
            setHtmlCode("");
            addLog("info", "Returned to input options");
          }}
          className="flex items-center gap-2"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Input
        </Button>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 border-r">
          <CodeEditor
            value={htmlCode}
            onChange={setHtmlCode}
            onClear={() => {
              setHtmlCode("");
              addLog("info", "Editor cleared");
            }}
          />
        </div>

        <div className="flex-1">
          <LivePreview
            html={htmlCode}
            onRefresh={() => addLog("info", "Preview refreshed")}
          />
        </div>
      </div>

      <ConversionLog logs={logs} onClear={() => setLogs([])} />

      <SettingsPanel
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSettingsChange={setSettings}
      />

      <FloatingHelpButton />
    </div>
  );
}
