'use client';

import { useEffect } from 'react';

export default function SwaggerDocsPage() {
  useEffect(() => {
    // Dynamically load Swagger UI CSS and Bundle
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/swagger-ui-dist@5.19.0/swagger-ui.css';
    document.head.appendChild(link);

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/swagger-ui-dist@5.19.0/swagger-ui-bundle.js';
    script.async = true;
    script.onload = () => {
      // @ts-expect-error SwaggerUIBundle is global
      if (window.SwaggerUIBundle) {
        // @ts-expect-error SwaggerUIBundle is global
        window.SwaggerUIBundle({
          url: '/api/doc',
          dom_id: '#swagger-ui',
          deepLinking: true,
          presets: [
            // @ts-expect-error SwaggerUIBundle is global
            window.SwaggerUIBundle.presets.apis,
            // @ts-expect-error SwaggerUIStandalonePreset is global
            window.SwaggerUIStandalonePreset,
          ],
          layout: 'BaseLayout',
        });
      }
    };
    document.body.appendChild(script);

    return () => {
      document.head.removeChild(link);
      document.body.removeChild(script);
    };
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', padding: '20px' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', background: '#ffffff', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
        <div style={{ padding: '24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '24px', fontWeight: 'bold', color: '#1e293b', margin: 0 }}>Circlo Social Network - API Docs</h1>
            <p style={{ margin: '6px 0 0', color: '#64748b', fontSize: '14px' }}>Swagger/OpenAPI cho Module 1 (Auth, Users, Admin) và Module 2 (Posts, Feed, Comments, Media)</p>
          </div>
          <a
            href="/api/doc"
            target="_blank"
            rel="noreferrer"
            style={{ padding: '8px 16px', background: '#4f46e5', color: '#fff', borderRadius: '6px', textDecoration: 'none', fontSize: '13px', fontWeight: '500' }}
          >
            Raw OpenAPI JSON
          </a>
        </div>
        <div id="swagger-ui" />
      </div>
    </div>
  );
}
