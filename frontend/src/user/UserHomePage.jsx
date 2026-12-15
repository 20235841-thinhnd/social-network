export default function UserHomePage({ session, onLogout }) {
  return (
    <main className="page">
      <div className="card" style={{ padding: 32, maxWidth: 680, margin: '60px auto' }}>
        <h1>Xin chào, {session.name}</h1>
        <p>
          Đăng nhập dùng chung đã nhận diện tài khoản User thành công. Phần giao diện người dùng sẽ
          được phát triển độc lập trong thư mục <b>src/user</b>.
        </p>
        <button className="primary" onClick={onLogout}>
          Đăng xuất
        </button>
      </div>
    </main>
  );
}
