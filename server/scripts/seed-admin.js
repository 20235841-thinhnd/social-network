/**
 * Dữ liệu mẫu phục vụ Cổng quản trị (Admin): người dùng, bài viết, bình luận, lượt thích,
 * theo dõi, hội thoại, báo cáo vi phạm, nhật ký, thông báo hệ thống và thiết lập quản trị.
 *
 * Chạy sau scripts/seed.js (cần tài khoản admin@circlo.vn):
 *   node --env-file=.env.local scripts/seed-admin.js          # thêm dữ liệu (bỏ qua nếu đã có)
 *   node --env-file=.env.local scripts/seed-admin.js --reset  # xóa dữ liệu mẫu admin rồi tạo lại
 *
 * Mật khẩu của mọi tài khoản mẫu: user123
 */
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const { ObjectId } = mongoose.Types;
const MONGODB_URI = process.env.MONGODB_URI;
const RESET = process.argv.includes('--reset');
const DAY = 86_400_000;
const NOW = Date.now();

// PRNG cố định để mỗi lần seed cho cùng một bộ dữ liệu.
let seed = 20261201;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = list => list[Math.floor(rand() * list.length)];
const ago = (days, hours = 0) => new Date(NOW - days * DAY - hours * 3_600_000 - Math.floor(rand() * 3_600_000));

const DEMO_USERS = [
  ['linhtran', 'Trần Thùy Linh', 'ACTIVE', '', 6],
  ['ducminh', 'Nguyễn Đức Minh', 'ACTIVE', '', 6],
  ['baoan', 'Phạm Bảo An', 'ACTIVE', '', 5],
  ['thuhuong', 'Lê Thu Hương', 'ACTIVE', '', 5],
  ['minhkhoa', 'Đặng Minh Khoa', 'ACTIVE', '', 4],
  ['ngocmai', 'Vũ Ngọc Mai', 'ACTIVE', '', 3],
  ['anhtuan', 'Hoàng Anh Tuấn', 'WARNING', 'Đăng nội dung quảng cáo lặp lại nhiều lần', 3],
  ['vanquang', 'Bùi Văn Quang', 'ACTIVE', '', 2],
  ['phuongthao', 'Đỗ Phương Thảo', 'ACTIVE', '', 2],
  ['tríduc', 'Ngô Trí Đức', 'LOCKED', 'Phát tán liên kết lừa đảo trong bài viết và tin nhắn', 1],
  ['tuongvy', 'Phan Tường Vy', 'ACTIVE', '', 1],
  ['hailong', 'Trịnh Hải Long', 'WARNING', 'Bình luận xúc phạm thành viên khác', 0],
].map(([username, name, status, statusReason, days], index) => ({
  username: username.normalize('NFD').replace(/[̀-ͯ]/g, ''),
  name,
  status,
  statusReason,
  days,
  email: `${username.normalize('NFD').replace(/[̀-ͯ]/g, '')}@example.com`,
  avatar: `https://i.pravatar.cc/150?img=${index + 11}`,
}));
const DEMO_EMAILS = DEMO_USERS.map(u => u.email);
const SEED_BROADCAST_TITLES = ['Chào mừng đến với Circlo 🎉', 'Bảo trì hệ thống', 'Nhắc nhở tiêu chuẩn cộng đồng'];

const NORMAL_POSTS = [
  'Sáng nay chạy bộ quanh hồ Tây, không khí mát mẻ quá 🌿',
  'Vừa hoàn thành dự án React đầu tiên, cảm ơn mọi người đã góp ý!',
  'Ai có gợi ý quán cà phê yên tĩnh để làm việc ở quận 3 không?',
  'Chia sẻ bộ ảnh hoàng hôn ở Đà Lạt cuối tuần vừa rồi.',
  'Đọc xong cuốn "Atomic Habits", thay đổi nhỏ mỗi ngày thật sự hiệu quả.',
  'Hôm nay thử nấu phở bò theo công thức của bà, thành công ngoài mong đợi 🍜',
  'Lớp học Node.js tuần này về middleware và xác thực JWT, ai cần tài liệu không?',
  'Mùa thu Hà Nội đẹp nhất là những con phố đầy lá vàng.',
  'Team mình đang tuyển thực tập sinh frontend, inbox nhé!',
  'Cuối tuần đi leo Fansipan, mệt nhưng xứng đáng ⛰️',
  'Mẹo nhỏ: dùng React Query giúp quản lý cache API gọn hơn rất nhiều.',
  'Có ai đi workshop thiết kế UI/UX thứ 7 này không?',
  'Đã đăng ký giải chạy marathon tháng sau, cùng tập luyện nào!',
  'Hôm nay là ngày đầu tiên đi làm ở công ty mới, hồi hộp quá.',
  'Bộ sưu tập cây cảnh ban công nhà mình đã lên 20 chậu 🌱',
  'Review nhanh: tai nghe mới chống ồn tốt, pin dùng được 2 ngày.',
  'Học tiếng Nhật được 3 tháng, đã đọc được truyện tranh đơn giản.',
  'Chụp được khoảnh khắc mưa rào trên phố cổ, mọi người thấy sao?',
  'Cảm ơn cộng đồng Circlo đã giúp mình tìm lại chiếc ví bị rơi ❤️',
  'Ai biết khóa học MongoDB nâng cao nào hay không, giới thiệu mình với.',
];
const SPAM_POSTS = [
  'KIẾM 5 TRIỆU/NGÀY tại nhà, chỉ cần bấm vào link bit.ly/kiem-tien-nhanh !!!',
  'Bán tài khoản game giá rẻ, chuyển khoản trước nhận hàng sau, inbox ngay',
  'Nhận đầu tư tiền ảo lãi 30%/tháng, cam kết không rủi ro, liên hệ Zalo',
  'Thuốc giảm cân thần tốc 10kg/tuần, cam kết hiệu quả 100%',
  'Click vào đây để nhận iPhone miễn phí: free-iphone.click',
];
const NORMAL_COMMENTS = [
  'Tuyệt quá, chúc mừng bạn!',
  'Cảm ơn bạn đã chia sẻ 👍',
  'Mình cũng đang tìm hiểu cái này.',
  'Ảnh đẹp quá, chụp bằng máy gì vậy?',
  'Cho mình xin tài liệu với nhé.',
  'Hôm nào đi cùng nhau đi!',
  'Bài viết rất hữu ích.',
  'Đồng ý với bạn hoàn toàn.',
  'Hay quá, lưu lại để đọc sau.',
  'Bạn có thể giải thích thêm phần này không?',
];
const BAD_COMMENTS = [
  'Đăng bài nhảm nhí, đúng là ngu ngốc',
  'Vào link này nhận quà miễn phí nè: bit.ly/qua-tang',
  'Bạn không biết gì thì đừng có nói',
  'Ai cần vay tiền nhanh không thế chấp liên hệ mình',
];

async function main() {
  if (!MONGODB_URI) throw new Error('MONGODB_URI chưa được cấu hình');
  await mongoose.connect(MONGODB_URI, { dbName: 'circlo_db' });
  const db = mongoose.connection.db;
  const col = name => db.collection(name);

  const admin = await col('users').findOne({ email: 'admin@circlo.vn' });
  if (!admin) throw new Error('Chưa có admin@circlo.vn — hãy chạy scripts/seed.js trước');

  const existing = await col('users').find({ email: { $in: DEMO_EMAILS } }).toArray();
  if (existing.length && !RESET) {
    console.log('ℹ️  Dữ liệu mẫu admin đã tồn tại. Dùng --reset để xóa và tạo lại.');
    return;
  }
  if (existing.length) await reset(col, existing.map(u => u._id));

  console.log('🔄 Tạo dữ liệu mẫu cho Admin...');
  const password = await bcrypt.hash('user123', 10);

  // 1. Người dùng
  const users = DEMO_USERS.map(u => {
    const createdAt = ago(u.days, 2);
    return {
      _id: new ObjectId(),
      name: u.name,
      username: u.username,
      email: u.email,
      password,
      role: 'USER',
      status: u.status,
      statusReason: u.statusReason,
      ...(u.status === 'ACTIVE' ? {} : { statusUpdatedAt: ago(0, 5) }),
      lastLoginAt: u.status === 'LOCKED' ? ago(1, 3) : ago(0, Math.floor(rand() * 20)),
      bio: `Thành viên Circlo từ ${createdAt.toLocaleDateString('vi-VN')}`,
      avatar: u.avatar,
      cover: '',
      followersCount: 0,
      followingCount: 0,
      postsCount: 0,
      createdAt,
      updatedAt: createdAt,
      __v: 0,
    };
  });
  await col('users').insertMany(users);
  const byName = Object.fromEntries(users.map(u => [u.username, u]));
  // Chỉ dùng tài khoản mẫu mới để --reset xóa sạch được (không đụng tài khoản của seed.js).
  const authors = users;
  const goodAuthors = authors.filter(u => u.status !== 'LOCKED' && !['anhtuan', 'hailong'].includes(u.username));

  // 2. Theo dõi
  const follows = [];
  const followKeys = new Set();
  for (const follower of authors) {
    for (let i = 0; i < 4; i++) {
      const following = pick(authors);
      const key = `${follower._id}:${following._id}`;
      if (following._id.equals(follower._id) || followKeys.has(key)) continue;
      followKeys.add(key);
      follows.push({ _id: new ObjectId(), followerId: follower._id, followingId: following._id, createdAt: ago(Math.floor(rand() * 6)), updatedAt: new Date() });
    }
  }
  await col('follows').insertMany(follows);

  // 3. Bài viết — trải đều 7 ngày gần nhất để biểu đồ tăng trưởng có dữ liệu
  const posts = NORMAL_POSTS.map((content, i) => ({
    _id: new ObjectId(),
    authorId: pick(goodAuthors)._id,
    content,
    image: i % 4 === 0 ? `https://picsum.photos/seed/circlo${i}/800/500` : undefined,
    privacy: i % 7 === 0 ? 'FRIENDS' : 'PUBLIC',
    status: 'PUBLISHED',
    daysAgo: i % 7,
  }));
  const spamAuthors = [byName.anhtuan, byName.triduc, byName.anhtuan, byName.triduc, byName.anhtuan];
  SPAM_POSTS.forEach((content, i) =>
    posts.push({
      _id: new ObjectId(),
      authorId: spamAuthors[i]._id,
      content,
      privacy: 'PUBLIC',
      status: i < 2 ? 'HIDDEN' : 'REPORTED',
      daysAgo: i % 4,
      moderated: i < 2,
    })
  );
  const postDocs = posts.map(p => {
    const createdAt = ago(p.daysAgo, Math.floor(rand() * 12));
    return {
      _id: p._id,
      authorId: p.authorId,
      content: p.content,
      ...(p.image ? { image: p.image } : {}),
      privacy: p.privacy,
      status: p.status,
      likesCount: 0,
      commentsCount: 0,
      reportsCount: 0,
      interactionVersion: 0,
      moderationReason: p.moderated ? 'Nội dung lừa đảo / spam quảng cáo' : '',
      ...(p.moderated ? { moderatedBy: admin._id, moderatedAt: ago(0, 6) } : {}),
      createdAt,
      updatedAt: createdAt,
      __v: 0,
    };
  });
  await col('posts').insertMany(postDocs);
  const visiblePosts = postDocs.filter(p => p.status !== 'HIDDEN');

  // 4. Lượt thích bài viết
  const likes = [];
  for (const post of visiblePosts) {
    const likers = new Set();
    const target = Math.floor(rand() * 7);
    while (likers.size < target) likers.add(String(pick(authors)._id));
    likers.forEach(userId =>
      likes.push({ _id: new ObjectId(), postId: post._id, userId: new ObjectId(userId), createdAt: post.createdAt, updatedAt: post.createdAt })
    );
  }
  if (likes.length) await col('post_likes').insertMany(likes);

  // 5. Bình luận (có trả lời lồng nhau, một số bị báo cáo / bị ẩn)
  const comments = [];
  for (const post of visiblePosts) {
    const count = 1 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      const createdAt = new Date(post.createdAt.getTime() + (i + 1) * 1_800_000);
      const parent = i > 0 && rand() < 0.4 ? comments[comments.length - 1] : null;
      comments.push({
        _id: new ObjectId(),
        postId: post._id,
        authorId: pick(goodAuthors)._id,
        parentId: parent && parent.postId.equals(post._id) ? parent._id : null,
        content: pick(NORMAL_COMMENTS),
        likesCount: 0,
        status: 'PUBLISHED',
        moderationReason: '',
        createdAt,
        updatedAt: createdAt,
        __v: 0,
      });
    }
  }
  const badComments = BAD_COMMENTS.map((content, i) => {
    const post = visiblePosts[i * 3];
    const createdAt = new Date(post.createdAt.getTime() + 5 * 3_600_000);
    return {
      _id: new ObjectId(),
      postId: post._id,
      authorId: (i % 2 ? byName.anhtuan : byName.hailong)._id,
      parentId: null,
      content,
      likesCount: 0,
      status: i === 0 ? 'HIDDEN' : 'REPORTED',
      moderationReason: i === 0 ? 'Ngôn từ xúc phạm' : '',
      ...(i === 0 ? { moderatedBy: admin._id, moderatedAt: ago(0, 4) } : {}),
      createdAt,
      updatedAt: createdAt,
      __v: 0,
    };
  });
  comments.push(...badComments);
  await col('comments').insertMany(comments);

  // 6. Hội thoại + tin nhắn (có tin nhắn spam bị báo cáo)
  const convo = async (a, b, lines) => {
    const conversationId = new ObjectId();
    const start = ago(2);
    const messages = lines.map(([fromA, content], i) => {
      const createdAt = new Date(start.getTime() + i * 600_000);
      return { _id: new ObjectId(), conversationId, senderId: (fromA ? a : b)._id, content, image: '', readBy: [a._id, b._id], createdAt, updatedAt: createdAt, __v: 0 };
    });
    const last = messages[messages.length - 1];
    await col('conversations').insertOne({
      _id: conversationId,
      participants: [a._id, b._id],
      lastMessage: last.content,
      lastMessageAt: last.createdAt,
      unreadCounts: {},
      createdAt: start,
      updatedAt: last.createdAt,
      __v: 0,
    });
    await col('messages').insertMany(messages);
    return messages;
  };
  await convo(byName.linhtran, byName.ducminh, [
    [true, 'Chào Minh, cuối tuần này đi cà phê không?'],
    [false, 'Ok Linh, chủ nhật nhé!'],
    [true, 'Hẹn 9h ở quán cũ nha 👍'],
  ]);
  const spamMessages = await convo(byName.triduc, byName.baoan, [
    [true, 'Chào bạn, bạn có muốn kiếm thêm thu nhập không?'],
    [true, 'Chuyển khoản 500k vào tài khoản mình để kích hoạt, nhận lại 5 triệu sau 1 ngày!'],
    [false, 'Không, cảm ơn.'],
  ]);
  const harassMessages = await convo(byName.hailong, byName.ngocmai, [
    [true, 'Sao bạn chặn bình luận của tôi?'],
    [true, 'Bạn mà còn xóa nữa thì đừng trách tôi'],
  ]);

  // 7. Báo cáo vi phạm — trỏ đến đối tượng có thật
  const reporters = goodAuthors;
  const report = (type, targetId, reason, status, extra = {}) => {
    const createdAt = ago(Math.floor(rand() * 5), Math.floor(rand() * 10));
    const closed = status === 'RESOLVED' || status === 'REJECTED';
    return {
      _id: new ObjectId(),
      reporterId: pick(reporters)._id,
      type,
      targetId: String(targetId),
      reason,
      status,
      actionTaken: 'NONE',
      resolutionNote: '',
      ...(closed ? { resolvedBy: admin._id, resolvedAt: new Date(createdAt.getTime() + 7_200_000) } : {}),
      ...extra,
      createdAt,
      updatedAt: createdAt,
      __v: 0,
    };
  };
  const spamPostDocs = postDocs.filter(p => p.status !== 'PUBLISHED');
  const reports = [
    report('POST', spamPostDocs[0]._id, 'Bài viết chứa liên kết lừa đảo', 'RESOLVED', { actionTaken: 'HIDE_CONTENT', resolutionNote: 'Đã ẩn bài viết lừa đảo' }),
    report('POST', spamPostDocs[1]._id, 'Lừa đảo mua bán tài khoản', 'RESOLVED', { actionTaken: 'HIDE_CONTENT', resolutionNote: 'Đã ẩn, tác giả đã bị khóa' }),
    report('POST', spamPostDocs[2]._id, 'Quảng cáo đầu tư đa cấp', 'PENDING'),
    report('POST', spamPostDocs[2]._id, 'Spam quảng cáo tiền ảo', 'PENDING'),
    report('POST', spamPostDocs[2]._id, 'Nội dung lừa đảo tài chính', 'IN_REVIEW'),
    report('POST', spamPostDocs[3]._id, 'Quảng cáo sản phẩm không rõ nguồn gốc', 'PENDING'),
    report('POST', spamPostDocs[4]._id, 'Link giả mạo nhận quà', 'IN_REVIEW'),
    report('POST', visiblePosts[5]._id, 'Mình không thích bài này', 'REJECTED', { resolutionNote: 'Nội dung không vi phạm tiêu chuẩn cộng đồng' }),
    report('COMMENT', badComments[0]._id, 'Bình luận xúc phạm người khác', 'RESOLVED', { actionTaken: 'HIDE_CONTENT', resolutionNote: 'Đã ẩn bình luận' }),
    report('COMMENT', badComments[1]._id, 'Spam link quà tặng', 'PENDING'),
    report('COMMENT', badComments[2]._id, 'Thái độ thiếu tôn trọng', 'PENDING'),
    report('COMMENT', badComments[3]._id, 'Quảng cáo cho vay', 'IN_REVIEW'),
    report('USER', 'anhtuan', 'Tài khoản liên tục đăng quảng cáo', 'RESOLVED', { actionTaken: 'WARN_USER', resolutionNote: 'Đã gửi cảnh báo lần 1' }),
    report('USER', 'triduc', 'Tài khoản lừa đảo chuyển khoản', 'RESOLVED', { actionTaken: 'LOCK_USER', resolutionNote: 'Khóa vĩnh viễn do lừa đảo' }),
    report('USER', 'hailong', 'Đe dọa người dùng khác', 'PENDING'),
    report('USER', 'tuongvy', 'Giả mạo người nổi tiếng', 'REJECTED', { resolutionNote: 'Đã xác minh là tài khoản thật' }),
    report('MESSAGE', spamMessages[1]._id, 'Tin nhắn lừa chuyển khoản', 'RESOLVED', { actionTaken: 'LOCK_USER', resolutionNote: 'Đã khóa người gửi' }),
    report('MESSAGE', harassMessages[1]._id, 'Tin nhắn đe dọa', 'PENDING'),
    report('MESSAGE', harassMessages[0]._id, 'Làm phiền liên tục', 'IN_REVIEW'),
  ];
  await col('reports').insertMany(reports);

  // 8. Thông báo hệ thống (broadcast) + thông báo cho từng người nhận
  const recipients = authors.filter(u => u.status !== 'LOCKED');
  const broadcasts = [
    ['Chào mừng đến với Circlo 🎉', 'Cảm ơn bạn đã tham gia cộng đồng. Hãy hoàn thiện hồ sơ để kết nối nhiều bạn bè hơn!', 'SYSTEM', 'ALL', 6],
    ['Bảo trì hệ thống', 'Circlo sẽ bảo trì từ 23:00 đến 23:30 thứ Bảy. Xin lỗi vì sự bất tiện.', 'SYSTEM', 'ALL', 3],
    ['Nhắc nhở tiêu chuẩn cộng đồng', 'Tài khoản của bạn đang trong diện cảnh báo. Vui lòng tuân thủ tiêu chuẩn cộng đồng để tránh bị khóa.', 'WARNING', 'WARNING', 1],
  ];
  const notifications = [];
  const broadcastDocs = broadcasts.map(([title, content, type, audience, days]) => {
    const createdAt = ago(days);
    const targets = audience === 'WARNING' ? recipients.filter(u => u.status === 'WARNING') : recipients;
    targets.forEach(u =>
      notifications.push({ _id: new ObjectId(), recipientId: u._id, actorId: admin._id, type, title, message: content, targetUrl: '/notifications', read: rand() < 0.5, createdAt, updatedAt: createdAt, __v: 0 })
    );
    return { _id: new ObjectId(), adminId: admin._id, adminName: admin.name, title, content, type, audience, targetUser: '', recipientsCount: targets.length, createdAt, __v: 0 };
  });
  await col('broadcasts').insertMany(broadcastDocs);
  await col('notifications').insertMany(notifications);

  // 9. Nhật ký hoạt động của Admin
  const log = (action, target, targetType, detail, days) => ({
    _id: new ObjectId(), adminId: admin._id, adminName: admin.name, action, target: String(target), targetType, detail, createdAt: ago(days, Math.floor(rand() * 8)), __v: 0,
  });
  await col('activitylogs').insertMany([
    log('Phát thông báo hệ thống', 'ALL_USERS', 'SYSTEM', `Tiêu đề: ${broadcasts[0][0]}`, 6),
    log('Ẩn bài viết', spamPostDocs[0]._id, 'POST', 'Ẩn bài viết từ Hiển thị sang Đã ẩn — Lý do: Nội dung lừa đảo / spam quảng cáo', 4),
    log('Ẩn bài viết', spamPostDocs[1]._id, 'POST', 'Ẩn bài viết từ Bị báo cáo sang Đã ẩn — Lý do: Lừa đảo mua bán tài khoản', 3),
    log('Cảnh báo tài khoản', byName.anhtuan._id, 'USER', 'Cảnh báo tài khoản [anhtuan] từ ACTIVE sang WARNING — Lý do: Đăng nội dung quảng cáo lặp lại nhiều lần', 3),
    log('Phát thông báo hệ thống', 'ALL_USERS', 'SYSTEM', `Tiêu đề: ${broadcasts[1][0]}`, 3),
    log('Khóa tài khoản', byName.triduc._id, 'USER', 'Khóa tài khoản [triduc] từ ACTIVE sang LOCKED — Lý do: Phát tán liên kết lừa đảo', 1),
    log('Xử lý báo cáo', 'triduc', 'REPORT', 'Báo cáo tài khoản lừa đảo → RESOLVED, khóa tài khoản người vi phạm', 1),
    log('Ẩn bình luận', badComments[0]._id, 'COMMENT', 'Ẩn bình luận từ Bị báo cáo sang Đã ẩn — Lý do: Ngôn từ xúc phạm', 1),
    log('Xử lý báo cáo', visiblePosts[5]._id, 'REPORT', 'Báo cáo bài viết → REJECTED — Nội dung không vi phạm', 1),
    log('Cảnh báo tài khoản', byName.hailong._id, 'USER', 'Cảnh báo tài khoản [hailong] từ ACTIVE sang WARNING — Lý do: Bình luận xúc phạm', 0),
    log('Phát thông báo hệ thống', 'WARNING_USERS', 'SYSTEM', `Tiêu đề: ${broadcasts[2][0]}`, 1),
    log('Cập nhật thiết lập', 'admin_settings', 'SYSTEM', 'Thay đổi: autoFlagReportThreshold', 0),
  ]);

  // 10. Thiết lập quản trị
  await col('admin_settings').updateOne(
    { key: 'global' },
    {
      $setOnInsert: {
        key: 'global', requireReportReview: true, suspiciousActivityAlert: true, browserNotifications: true,
        confirmSensitiveActions: true, maintenanceMode: false, autoFlagReportThreshold: 3, updatedBy: admin._id,
        createdAt: new Date(), updatedAt: new Date(), __v: 0,
      },
    },
    { upsert: true }
  );

  await recomputeCounters(col);
  console.log(`  + ${users.length} người dùng, ${follows.length} lượt theo dõi`);
  console.log(`  + ${postDocs.length} bài viết, ${comments.length} bình luận, ${likes.length} lượt thích`);
  console.log(`  + 3 hội thoại, ${reports.length} báo cáo, ${broadcastDocs.length} thông báo hệ thống (${notifications.length} người nhận)`);
  console.log('  + 12 nhật ký hoạt động, 1 bộ thiết lập quản trị');
  console.log('🎉 Hoàn tất! Mật khẩu các tài khoản mẫu: user123');
}

/** Tính lại các trường đếm từ dữ liệu thật (giống logic BE 2/BE 3). */
async function recomputeCounters(col) {
  const counts = async (collection, field, match = {}) =>
    new Map(
      (await col(collection).aggregate([{ $match: match }, { $group: { _id: `$${field}`, n: { $sum: 1 } } }]).toArray())
        .map(r => [String(r._id), r.n])
    );
  const [likes, comments, postReports, posts, followers, following] = await Promise.all([
    counts('post_likes', 'postId'),
    counts('comments', 'postId'),
    counts('reports', 'targetId', { type: 'POST' }),
    counts('posts', 'authorId'),
    counts('follows', 'followingId'),
    counts('follows', 'followerId'),
  ]);
  const postIds = await col('posts').find({}, { projection: { _id: 1 } }).toArray();
  if (postIds.length)
    await col('posts').bulkWrite(postIds.map(({ _id }) => ({
      updateOne: { filter: { _id }, update: { $set: { likesCount: likes.get(String(_id)) || 0, commentsCount: comments.get(String(_id)) || 0, reportsCount: postReports.get(String(_id)) || 0 } } },
    })));
  const userIds = await col('users').find({}, { projection: { _id: 1 } }).toArray();
  await col('users').bulkWrite(userIds.map(({ _id }) => ({
    updateOne: { filter: { _id }, update: { $set: { postsCount: posts.get(String(_id)) || 0, followersCount: followers.get(String(_id)) || 0, followingCount: following.get(String(_id)) || 0 } } },
  })));
}

async function reset(col, userIds) {
  console.log('🧹 Xóa dữ liệu mẫu admin cũ...');
  const posts = (await col('posts').find({ authorId: { $in: userIds } }, { projection: { _id: 1 } }).toArray()).map(p => p._id);
  const comments = (await col('comments').find({ $or: [{ authorId: { $in: userIds } }, { postId: { $in: posts } }] }, { projection: { _id: 1 } }).toArray()).map(c => c._id);
  const conversations = (await col('conversations').find({ participants: { $in: userIds } }, { projection: { _id: 1 } }).toArray()).map(c => c._id);
  const usernames = (await col('users').find({ _id: { $in: userIds } }).toArray()).map(u => u.username);
  const messages = (await col('messages').find({ conversationId: { $in: conversations } }, { projection: { _id: 1 } }).toArray()).map(m => m._id);
  const targetIds = [...posts, ...comments, ...messages].map(String).concat(usernames);
  await Promise.all([
    col('post_likes').deleteMany({ $or: [{ userId: { $in: userIds } }, { postId: { $in: posts } }] }),
    col('comment_likes').deleteMany({ $or: [{ userId: { $in: userIds } }, { commentId: { $in: comments } }] }),
    col('comments').deleteMany({ _id: { $in: comments } }),
    col('posts').deleteMany({ _id: { $in: posts } }),
    col('follows').deleteMany({ $or: [{ followerId: { $in: userIds } }, { followingId: { $in: userIds } }] }),
    col('messages').deleteMany({ conversationId: { $in: conversations } }),
    col('conversations').deleteMany({ _id: { $in: conversations } }),
    col('reports').deleteMany({ $or: [{ reporterId: { $in: userIds } }, { targetId: { $in: targetIds } }] }),
    col('notifications').deleteMany({ $or: [{ recipientId: { $in: userIds } }, { actorId: { $in: userIds } }, { title: { $in: SEED_BROADCAST_TITLES } }] }),
    col('broadcasts').deleteMany({ title: { $in: SEED_BROADCAST_TITLES } }),
  ]);
  await col('activitylogs').deleteMany({
    $or: [
      { target: { $in: [...userIds.map(String), ...targetIds, 'WARNING_USERS'] } },
      { detail: { $in: [...SEED_BROADCAST_TITLES.map(t => `Tiêu đề: ${t}`), 'Thay đổi: autoFlagReportThreshold'] } },
    ],
  });
  await col('users').deleteMany({ _id: { $in: userIds } });
}

main()
  .catch(err => {
    console.error('❌ Lỗi seed-admin:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
