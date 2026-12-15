const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const MONGODB_URI = process.env.MONGODB_URI;

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    username: { type: String, required: true, unique: true, lowercase: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['USER', 'ADMIN'], default: 'USER' },
    status: { type: String, enum: ['ACTIVE', 'WARNING', 'LOCKED'], default: 'ACTIVE' },
    bio: { type: String, default: '' },
    avatar: { type: String, default: '' },
    cover: { type: String, default: '' },
    followersCount: { type: Number, default: 0 },
    followingCount: { type: Number, default: 0 },
    postsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const ReportSchema = new mongoose.Schema(
  {
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    type: { type: String, enum: ['POST', 'COMMENT', 'USER', 'MESSAGE'], default: 'POST' },
    targetId: { type: String, required: true },
    reason: { type: String, required: true },
    status: { type: String, enum: ['PENDING', 'IN_REVIEW', 'RESOLVED', 'REJECTED'], default: 'PENDING' },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const ActivityLogSchema = new mongoose.Schema(
  {
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    adminName: { type: String, required: true },
    action: { type: String, required: true },
    target: { type: String, required: true },
    detail: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

async function seed() {
  if (!MONGODB_URI) throw new Error('MONGODB_URI chưa được cấu hình');
  console.log('🔄 Connecting to MongoDB');
  await mongoose.connect(MONGODB_URI, { dbName: 'circlo_db' });
  console.log('✅ Connected to MongoDB Atlas');

  const User = mongoose.models.User || mongoose.model('User', UserSchema);
  const Report = mongoose.models.Report || mongoose.model('Report', ReportSchema);
  const ActivityLog = mongoose.models.ActivityLog || mongoose.model('ActivityLog', ActivityLogSchema);

  const salt = await bcrypt.genSalt(10);
  const adminPasswordHash = await bcrypt.hash('admin123', salt);
  const userPasswordHash = await bcrypt.hash('user123', salt);

  const demoUsers = [
    {
      name: 'Maya Chen (Admin)',
      username: 'admin',
      email: 'admin@circlo.vn',
      password: adminPasswordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
      bio: 'Quản trị viên hệ thống mạng xã hội Circlo',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
      cover: 'https://images.unsplash.com/photo-1707343843437-caacff5cfa74?w=1200',
      followersCount: 1250,
      followingCount: 42,
      postsCount: 15,
    },
    {
      name: 'Người dùng Circlo',
      username: 'user',
      email: 'user@circlo.vn',
      password: userPasswordHash,
      role: 'USER',
      status: 'ACTIVE',
      bio: 'Người dùng thử nghiệm trải nghiệm tính năng Circlo',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      cover: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200',
      followersCount: 48,
      followingCount: 65,
      postsCount: 8,
    },
    {
      name: 'Noah Walker',
      username: 'noah',
      email: 'noah@example.com',
      password: userPasswordHash,
      role: 'USER',
      status: 'ACTIVE',
      bio: 'Lập trình viên & Đam mê nhiếp ảnh đường phố',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
      cover: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1200',
      followersCount: 184,
      followingCount: 120,
      postsCount: 24,
    },
    {
      name: 'Elena Rostova',
      username: 'elena',
      email: 'elena@example.com',
      password: userPasswordHash,
      role: 'USER',
      status: 'WARNING',
      bio: 'Digital nomad & UI/UX Designer',
      avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150',
      followersCount: 92,
      followingCount: 84,
      postsCount: 12,
    },
    {
      name: 'Spam Bot Account',
      username: 'spambot',
      email: 'bot@example.com',
      password: userPasswordHash,
      role: 'USER',
      status: 'LOCKED',
      bio: 'Tài khoản đã bị tạm khóa do vi phạm',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
      followersCount: 0,
      followingCount: 300,
      postsCount: 0,
    },
  ];

  console.log('🔄 Seeding demo users...');
  for (const u of demoUsers) {
    const existing = await User.findOne({ email: u.email });
    if (!existing) {
      await User.create(u);
      console.log(`  + Đã tạo tài khoản: ${u.email} (${u.role})`);
    } else {
      console.log(`  = Đã tồn tại: ${u.email}`);
    }
  }

  const admin = await User.findOne({ email: 'admin@circlo.vn' });
  const noah = await User.findOne({ email: 'noah@example.com' });

  // Seed sample reports if none exist
  const reportCount = await Report.countDocuments();
  if (reportCount === 0 && noah) {
    console.log('🔄 Seeding sample reports...');
    await Report.create([
      {
        reporterId: noah._id,
        type: 'POST',
        targetId: 'POST-DEMO-101',
        reason: 'Nội dung chứa liên kết lừa đảo / spam',
        status: 'PENDING',
      },
      {
        reporterId: noah._id,
        type: 'USER',
        targetId: 'spambot',
        reason: 'Tài khoản tự động gửi tin nhắn rác hàng loạt',
        status: 'RESOLVED',
        resolvedBy: admin._id,
      },
    ]);
    console.log('  + Đã tạo 2 báo cáo mẫu');
  }

  // Seed sample activity logs
  const logCount = await ActivityLog.countDocuments();
  if (logCount === 0 && admin) {
    console.log('🔄 Seeding sample activity logs...');
    await ActivityLog.create([
      {
        adminId: admin._id,
        adminName: admin.name,
        action: 'Khởi tạo hệ thống',
        target: 'SYSTEM',
        detail: 'Khởi tạo cơ sở dữ liệu MongoDB Atlas cho Module 1 Circlo',
      },
      {
        adminId: admin._id,
        adminName: admin.name,
        action: 'Khóa tài khoản',
        target: 'spambot',
        detail: 'Khóa tài khoản spambot do vi phạm quy tắc cộng đồng',
      },
    ]);
    console.log('  + Đã tạo 2 nhật ký mẫu');
  }

  console.log('🎉 Seed dữ liệu mẫu hoàn tất!');
  await mongoose.disconnect();
}

seed().catch(err => {
  console.error('❌ Lỗi seed:', err);
  process.exit(1);
});
