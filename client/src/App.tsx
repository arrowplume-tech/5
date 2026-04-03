import { Switch, Route, Router } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LanguageProvider } from "@/contexts/LanguageContext";
import SEOMeta from "@/components/SEOMeta";
import Home from "@/pages/Home";
import FAQ from "@/pages/FAQ";
import Blog from "@/pages/Blog";
import BlogPost from "@/pages/BlogPost";
import NotFound from "@/pages/not-found";

// Используем BASE_URL из Vite (подставляется автоматически: /pptx/ в продакшене, / в девелопменте)
const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, ''); // убираем trailing slash

function AppRouter() {
  return (
    <Switch>
      {/* English routes */}
      <Route path="/" component={Home} />
      <Route path="/faq" component={FAQ} />
      <Route path="/blog/:slug" component={BlogPost} />
      <Route path="/blog" component={Blog} />
      
      {/* Russian routes */}
      <Route path="/ru" component={Home} />
      <Route path="/ru/" component={Home} />
      <Route path="/ru/faq" component={FAQ} />
      <Route path="/ru/blog/:slug" component={BlogPost} />
      <Route path="/ru/blog" component={Blog} />
      
      {/* Fallback */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <Router base={BASE_PATH}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <LanguageProvider>
            <SEOMeta />
            <Toaster />
            <AppRouter />
          </LanguageProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </Router>
  );
}

export default App;
