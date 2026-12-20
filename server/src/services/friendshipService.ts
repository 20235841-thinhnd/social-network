import mongoose, { ClientSession, Types } from 'mongoose';
import { FriendRequest } from '@/models/FriendRequest';

export type FriendshipStatus = 'NONE' | 'PENDING_SENT' | 'PENDING_RECEIVED' | 'FRIENDS';

export async function getFriendshipStatusMap(
  viewerId: Types.ObjectId,
  targetIds: Types.ObjectId[]
): Promise<Map<string, FriendshipStatus>> {
  const map = new Map<string, FriendshipStatus>();
  if (!targetIds.length) return map;

  const docs = await FriendRequest.find({
    $or: [
      { requesterId: viewerId, recipientId: { $in: targetIds } },
      { recipientId: viewerId, requesterId: { $in: targetIds } },
    ],
  }).lean();

  const viewerStr = viewerId.toString();
  for (const doc of docs) {
    const reqStr = doc.requesterId.toString();
    const recStr = doc.recipientId.toString();
    const otherId = reqStr === viewerStr ? recStr : reqStr;
    if (doc.status === 'ACCEPTED') {
      map.set(otherId, 'FRIENDS');
    } else if (reqStr === viewerStr) {
      map.set(otherId, 'PENDING_SENT');
    } else {
      map.set(otherId, 'PENDING_RECEIVED');
    }
  }
  return map;
}

export async function getFriendshipStatus(
  viewerId: Types.ObjectId,
  targetId: Types.ObjectId
): Promise<FriendshipStatus> {
  if (viewerId.equals(targetId)) return 'NONE';
  const map = await getFriendshipStatusMap(viewerId, [targetId]);
  return map.get(targetId.toString()) ?? 'NONE';
}

export async function getAcceptedFriendIds(
  viewerId: Types.ObjectId,
  session?: ClientSession
): Promise<Types.ObjectId[]> {
  const collection = mongoose.connection.db!.collection<{
    requesterId: Types.ObjectId;
    recipientId: Types.ObjectId;
    status: string;
  }>('friendrequests');

  const docs = await collection
    .find(
      {
        status: 'ACCEPTED',
        $or: [{ requesterId: viewerId }, { recipientId: viewerId }],
      },
      { session, projection: { requesterId: 1, recipientId: 1 } }
    )
    .toArray();

  return docs.map(doc =>
    doc.requesterId.equals(viewerId) ? doc.recipientId : doc.requesterId
  );
}
