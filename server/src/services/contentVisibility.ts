import mongoose, { ClientSession, FilterQuery, Types } from 'mongoose';
import { Comment } from '@/models/Comment';
import { CommentLike, PostLike } from '@/models/ContentLike';
import { MediaAsset } from '@/models/MediaAsset';
import { IPost, Post, visibleStatuses } from '@/models/Post';
import { User } from '@/models/User';
import { ContentError } from './contentHttp';

type Follow = { followerId: Types.ObjectId; followingId: Types.ObjectId };
export const newestFirst = { createdAt: -1, _id: -1 } as const;

/** ID các tài khoản đang bị Admin khóa: bài viết và bình luận của họ bị ẩn với mọi người dùng. */
export async function lockedAuthorIds(session?: ClientSession) {
  const locked = await User.find({ status: 'LOCKED' }).select('_id').session(session ?? null).lean();
  return locked.map(user => user._id);
}

export async function postVisibility(viewer: Types.ObjectId, audience: 'feed' | Types.ObjectId, session?: ClientSession): Promise<FilterQuery<IPost>> {
  const status = { $in: visibleStatuses };
  if (audience !== 'feed' && audience.equals(viewer)) return { status, authorId: viewer };
  const notLocked = { authorId: { $nin: await lockedAuthorIds(session) } };

  const follows = mongoose.connection.db!.collection<Follow>('follows');
  const viewerFollows = { followerId: viewer, ...(audience === 'feed' ? {} : { followingId: audience }) };
  const following = (await follows.find(viewerFollows, { session, projection: { followingId: 1 } }).toArray())
    .map(edge => edge.followingId);
  const mutual = following.length
    ? (await follows.find({ followerId: { $in: following }, followingId: viewer }, { session, projection: { followerId: 1 } }).toArray())
        .map(edge => edge.followerId)
    : [];

  if (audience !== 'feed') {
    const targetUser = await User.findById(audience).select('isPrivate').session(session ?? null).lean();
    const isFollower = following.some(id => id.equals(audience));
    if (targetUser?.isPrivate && !isFollower) {
      return { status, authorId: audience, _id: { $in: [] } };
    }
  }

  return {
    status,
    $and: [notLocked],
    $or: [
      ...(audience === 'feed' ? [{ authorId: viewer }] : []),
      { authorId: audience === 'feed' ? { $in: following } : audience, privacy: 'PUBLIC' },
      { authorId: { $in: mutual }, privacy: 'FRIENDS' },
    ],
  };
}

export async function requirePost(id: Types.ObjectId, viewer: Types.ObjectId, session?: ClientSession) {
  const post = await Post.findOne({
    _id: id,
    status: { $in: visibleStatuses },
    authorId: { $nin: await lockedAuthorIds(session) },
  }).session(session ?? null);
  if (!post) throw new ContentError(404, 'Không tìm thấy bài viết');
  if (post.authorId.equals(viewer)) return post;

  const author = await User.findById(post.authorId).select('isPrivate').session(session ?? null).lean();
  if (author?.isPrivate) {
    const isFollower = Boolean(
      await mongoose.connection.db!.collection<Follow>('follows').findOne(
        { followerId: viewer, followingId: post.authorId },
        { session, projection: { _id: 1 } }
      )
    );
    if (!isFollower) throw new ContentError(404, 'Không tìm thấy bài viết');
  }

  if (post.privacy === 'PUBLIC') return post;
  if (post.privacy === 'FRIENDS') {
    const filter = await postVisibility(viewer, post.authorId, session);
    if (await Post.exists({ ...filter, _id: id }).session(session ?? null)) return post;
  }
  throw new ContentError(404, 'Không tìm thấy bài viết');
}

export function requireOwner(owner: Types.ObjectId, viewer: Types.ObjectId) {
  if (!owner.equals(viewer)) throw new ContentError(403, 'Bạn chỉ có thể sửa hoặc xóa nội dung của mình');
}

export async function contentTransaction<T>(run: (session: ClientSession) => Promise<T>) {
  await Promise.all([Post.init(), Comment.init(), PostLike.init(), CommentLike.init(), MediaAsset.init()]);
  return mongoose.connection.transaction(run);
}
