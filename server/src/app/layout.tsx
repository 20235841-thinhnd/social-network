import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Circlo Backend API',
  description: 'Circlo Social Media Backend Server - Module 1',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body style={{ margin: 0, fontFamily: 'system-ui, -apple-system, sans-serif' }}>
        {children}
      </body>
    </html>
  );
}
