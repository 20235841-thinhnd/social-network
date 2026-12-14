import Link from 'next/link';

export default function HomePage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#0f172a', color: '#f8fafc', padding: '24px', textAlign: 'center' }}>
      <div style={{ maxWidth: '640px', background: '#1e293b', padding: '40px', borderRadius: '16px', border: '1px solid #334155', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)' }}>
        <h1 style={{ fontSize: '32px', fontWeight: '800', marginBottom: '12px', background: 'linear-gradient(to right, #818cf8, #c084fc)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          Circlo Social Network - Backend
        </h1>
        <p style={{ fontSize: '16px', color: '#94a3b8', lineHeight: '1.6', marginBottom: '28px' }}>
          Máy chủ API backend Module 1 xây dựng trên nền tảng <strong>Next.js (App Router)</strong> &amp; <strong>MongoDB Atlas</strong>, tích hợp đầy đủ xác thực bảo mật JWT, quản lý người dùng và cổng quản trị Admin Portal.
        </p>

        <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link
            href="/docs"
            style={{ padding: '12px 24px', background: '#6366f1', color: '#ffffff', borderRadius: '8px', textDecoration: 'none', fontWeight: '600', transition: 'background 0.2s' }}
          >
            📘 Xem Swagger API Docs
          </Link>
          <Link
            href="/api/doc"
            target="_blank"
            style={{ padding: '12px 24px', background: '#334155', color: '#f8fafc', borderRadius: '8px', textDecoration: 'none', fontWeight: '600' }}
          >
            📄 OpenAPI JSON
          </Link>
        </div>

        <div style={{ marginTop: '36px', paddingTop: '24px', borderTop: '1px solid #334155', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', textAlign: 'center' }}>
          <div>
            <div style={{ fontSize: '13px', color: '#94a3b8' }}>Phiên bản</div>
            <div style={{ fontSize: '15px', fontWeight: 'bold', color: '#38bdf8', marginTop: '4px' }}>Module 1 (v1.0)</div>
          </div>
          <div>
            <div style={{ fontSize: '13px', color: '#94a3b8' }}>Database</div>
            <div style={{ fontSize: '15px', fontWeight: 'bold', color: '#4ade80', marginTop: '4px' }}>MongoDB Atlas</div>
          </div>
          <div>
            <div style={{ fontSize: '13px', color: '#94a3b8' }}>Xác thực</div>
            <div style={{ fontSize: '15px', fontWeight: 'bold', color: '#f472b6', marginTop: '4px' }}>JWT &amp; RBAC</div>
          </div>
        </div>
      </div>
    </div>
  );
}
