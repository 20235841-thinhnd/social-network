import mongoose from 'mongoose';
import { Follow } from '@/models/Follow';
import { FollowRequest } from '@/models/FollowRequest';
import { User, type IUser } from '@/models/User';
import { createNotification } from './notificationService';

export async function approveFollowRequestEdge(
  requesterId: mongoose.Types.ObjectId,
  recipientId: mongoose.Types.ObjectId
): Promise<{ followersCount: number; alreadyFollowing: boolean }> {
  await FollowRequest.deleteMany({ requesterId, recipientId });

  const existingFollow = await Follow.findOne({
    followerId: requesterId,
    followingId: recipientId,
  });

  if (existingFollow) {
    const target = await User.findById(recipientId).select('followersCount').lean();
    return {
      followersCount: target?.followersCount ?? 0,
      alreadyFollowing: true,
    };
  }

  await Follow.create({
    followerId: requesterId,
    followingId: recipientId,
  });

  await User.findByIdAndUpdate(requesterId, { $inc: { followingCount: 1 } });
  const updatedRecipient = await User.findByIdAndUpdate(
    recipientId,
    { $inc: { followersCount: 1 } },
    { new: true }
  );

  await createNotification({
    recipientId: requesterId,
    actorId: recipientId,
    type: 'FOLLOW_ACCEPTED',
    message: 'đã chấp nhận yêu cầu theo dõi của bạn',
    targetUrl: `/profile/${recipientId}`,
  });

  return {
    followersCount: updatedRecipient?.followersCount ?? 1,
    alreadyFollowing: false,
  };
}

export async function approveAllPendingRequestsForUser(recipientId: mongoose.Types.ObjectId): Promise<number> {
  const pending = await FollowRequest.find({ recipientId }).select('requesterId').lean();
  let approvedCount = 0;
  for (const item of pending) {
    const res = await approveFollowRequestEdge(item.requesterId, recipientId);
    if (!res.alreadyFollowing) approvedCount++;
  }
  return approvedCount;
}

export async function getViewerRelationSets(
  viewerId: mongoose.Types.ObjectId | null | undefined,
  targetIds: mongoose.Types.ObjectId[]
): Promise<{ followingIds: Set<string>; pendingRequestIds: Set<string> }> {
  if (!viewerId || !targetIds.length) {
    return { followingIds: new Set(), pendingRequestIds: new Set() };
  }

  const [follows, requests] = await Promise.all([
    Follow.find({
      followerId: viewerId,
      followingId: { $in: targetIds },
    })
      .select('followingId')
      .lean(),
    FollowRequest.find({
      requesterId: viewerId,
      recipientId: { $in: targetIds },
    })
      .select('recipientId')
      .lean(),
  ]);

  return {
    followingIds: new Set(follows.map(f => f.followingId.toString())),
    pendingRequestIds: new Set(requests.map(r => r.recipientId.toString())),
  };
}

export function serializeUserWithRelation(
  u: IUser,
  followingIds: Set<string>,
  pendingRequestIds: Set<string>
) {
  const uId = u._id ? u._id.toString() : u.id;
  return {
    id: uId,
    name: u.name,
    username: u.username,
    email: u.email,
    avatar: u.avatar || '',
    cover: u.cover || '',
    bio: u.bio || '',
    location: '',
    role: u.role || 'USER',
    isPrivate: Boolean(u.isPrivate),
    followersCount: u.followersCount || 0,
    followingCount: u.followingCount || 0,
    isFollowing: followingIds.has(uId),
    followRequestPending: pendingRequestIds.has(uId),
  };
}
