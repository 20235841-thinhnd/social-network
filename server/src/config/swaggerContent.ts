import { commentContentLimit, maxCommentDepth } from '@/models/Comment';
import { postContentLimit, postPrivacies } from '@/models/Post';

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({
  type: 'object', properties, ...(required.length ? { required } : {}),
});
const array = (items: object) => ({ type: 'array', items });
const string = { type: 'string' };
const id = { ...string, pattern: '^[a-fA-F0-9]{24}$', example: '6746eecbb4ef8caf037a4d35' };
const date = { ...string, format: 'date-time' };
const url = { ...string, format: 'uri', pattern: '^https?://' };
const count = { type: 'integer', minimum: 0 };
const positive = { type: 'integer', minimum: 1 };
const flag = { type: 'boolean' };
const success = { ...flag, example: true };
const postContent = { ...string, maxLength: postContentLimit, example: 'Xin chào Circlo!' };
const commentContent = { ...string, minLength: 1, maxLength: commentContentLimit, example: 'Cảm ơn bạn đã chia sẻ!' };

export const contentSchemas = {
  ContentPrivacy: { ...string, enum: [...postPrivacies], description: 'PUBLIC dành cho người dùng đã xác thực. FRIENDS dành cho tác giả và người theo dõi lẫn nhau. PRIVATE dành cho tác giả.' },
  ContentAuthor: object({ id, name: string, username: string, avatar: string }, ['id', 'name', 'username']),
  ContentComment: object({
    id, postId: id, author: ref('ContentAuthor'), content: commentContent, createdAt: date,
    likesCount: count, isLiked: flag, replies: array(ref('ContentComment')),
  }),
  ContentPost: object({
    id, author: ref('ContentAuthor'), content: postContent, privacy: ref('ContentPrivacy'), image: url, video: url,
    createdAt: date, likesCount: count, commentsCount: count, isLiked: flag, comments: array(ref('ContentComment')),
  }, ['id', 'author', 'content', 'privacy', 'createdAt', 'likesCount', 'commentsCount', 'isLiked', 'comments']),
  ContentFeed: object({
    data: array(ref('ContentPost')), meta: object({ page: positive, limit: positive, total: count, hasMore: flag }),
  }),
  ContentLike: object({ id, isLiked: flag, likesCount: count }),
  ContentMediaUpload: object({
    secure_url: url,
    resourceType: { ...string, enum: ['image', 'video'] },
    mediaId: { ...id, description: 'Với mục đích POST. Dùng ID này để đính kèm media khi tạo bài.' },
  }, ['secure_url', 'resourceType']),
};

const tags = { posts: ['Posts & Feed'], comments: ['Comments'], media: ['Media'] };
const pathId = (description: string, schema: object = id) => [{ name: 'id', in: 'path', required: true, schema, description }];
const postId = pathId('ID bài viết');
const commentId = pathId('ID bình luận');
const response = (schema: object, description = 'Thành công') => ({
  description, content: { 'application/json': { schema } },
});
const requestBody = (schema: object, required = true) => ({
  required, content: { 'application/json': { schema } },
});
const errors = {
  400: 'ID, tham số hoặc dữ liệu không hợp lệ',
  401: 'Thiếu hoặc hết hạn phiên đăng nhập, hoặc tài khoản đã khóa',
  403: 'Chỉ tác giả được thực hiện thao tác này',
  404: 'Tài nguyên không tồn tại hoặc người dùng không có quyền xem',
  413: 'Yêu cầu vượt giới hạn kích thước',
  415: 'Tệp không đúng định dạng được hỗ trợ',
  502: 'Cloudinary không thể xử lý media',
  503: 'Dịch vụ lưu trữ chưa được cấu hình',
};
const errorResponses = (...codes: (keyof typeof errors)[]) => Object.fromEntries(
  [401 as const, ...codes].map(code => [code, response(ref('ErrorResponse'), errors[code])])
);
const like = (resourceTags: string[], summary: string, parameters: typeof postId, operationId: string) => ({
  tags: resourceTags, summary, parameters, operationId,
  description: 'Gửi isLiked để đặt trạng thái. Gửi lại cùng giá trị không làm đổi trạng thái lần nữa. Body trống đảo trạng thái để tương thích FE.',
  requestBody: requestBody({ ...object({ isLiked: { ...flag, example: true } }), additionalProperties: false }, false),
  responses: { 200: response(ref('ContentLike')), ...errorResponses(400, 404, 413) },
});

export const contentPaths = {
  '/api/posts/feed': {
    get: {
      tags: tags.posts, operationId: 'getNewsFeed', summary: 'Lấy bảng tin của người đang đăng nhập',
      description: 'Bài của chính mình và bài được phép xem của người đang theo dõi. Thứ tự mới nhất theo thời gian tạo và ID.',
      parameters: [
        { name: 'page', in: 'query', schema: { ...positive, maximum: 1000000, default: 1 } },
        { name: 'limit', in: 'query', schema: { ...positive, maximum: 50, default: 20 } },
      ],
      responses: { 200: response(ref('ContentFeed')), ...errorResponses(400, 503) },
    },
  },
  '/api/posts': {
    post: {
      tags: tags.posts, operationId: 'createPost', summary: 'Tạo bài viết',
      description: 'Cần nội dung hoặc một tệp đính kèm. Với media đã upload, gửi mediaId. URL image hoặc video bên ngoài chỉ dùng cho bài PUBLIC.',
      requestBody: {
        required: true,
        content: { 'application/json': {
          schema: {
            ...object({ content: postContent, privacy: ref('ContentPrivacy'), mediaId: id, image: url, video: url }, []),
            anyOf: [
              { required: ['content'], properties: { content: { ...postContent, pattern: '\\S' } } },
              { required: ['mediaId'] }, { required: ['image'] }, { required: ['video'] },
            ],
            not: { anyOf: [
              { required: ['mediaId', 'image'] }, { required: ['mediaId', 'video'] }, { required: ['image', 'video'] },
            ] },
          },
          example: { content: 'Xin chào Circlo!', privacy: 'PUBLIC' },
        } },
      },
      responses: { 201: response(ref('ContentPost'), 'Đã tạo bài viết'), ...errorResponses(400, 404, 413, 503) },
    },
  },
  '/api/posts/{id}': {
    parameters: postId,
    get: {
      tags: tags.posts, operationId: 'getPost', summary: 'Lấy chi tiết bài viết',
      responses: { 200: response(ref('ContentPost')), ...errorResponses(400, 404, 503) },
    },
    patch: {
      tags: tags.posts, operationId: 'updatePost', summary: 'Tác giả cập nhật nội dung hoặc quyền riêng tư',
      requestBody: requestBody({ ...object({ content: postContent, privacy: ref('ContentPrivacy') }, []), minProperties: 1, additionalProperties: false }),
      responses: { 200: response(ref('ContentPost')), ...errorResponses(400, 403, 404, 413, 503) },
    },
    delete: {
      tags: tags.posts, operationId: 'deletePost', summary: 'Tác giả xóa bài viết',
      description: 'Xóa cả bình luận, lượt thích bài viết và lượt thích bình luận.',
      responses: { 200: response(object({ success })), ...errorResponses(400, 403, 404) },
    },
  },
  '/api/users/{id}/posts': {
    get: {
      tags: tags.posts, operationId: 'getUserPosts', summary: 'Lấy bài viết trên hồ sơ người dùng',
      parameters: pathId('MongoDB ID hoặc username người dùng', { ...string, example: 'noah' }),
      responses: { 200: response(array(ref('ContentPost'))), ...errorResponses(404, 503) },
    },
  },
  '/api/posts/{id}/like': { post: like(tags.posts, 'Thích hoặc bỏ thích bài viết', postId, 'likePost') },
  '/api/posts/{id}/comments': {
    parameters: postId,
    get: {
      tags: tags.comments, operationId: 'getPostComments', summary: 'Lấy cây bình luận theo bài viết',
      responses: { 200: response(array(ref('ContentComment'))), ...errorResponses(400, 404) },
    },
    post: {
      tags: tags.comments, operationId: 'createComment', summary: 'Bình luận hoặc phản hồi',
      description: `Bỏ parentId để tạo bình luận gốc. Phản hồi phải thuộc cùng bài viết, tối đa ${maxCommentDepth} cấp dưới bình luận gốc.`,
      requestBody: requestBody(object({ content: commentContent, parentId: id }, ['content'])),
      responses: { 201: response(ref('ContentComment'), 'Đã tạo bình luận'), ...errorResponses(400, 404, 413) },
    },
  },
  '/api/comments/{id}': {
    parameters: commentId,
    patch: {
      tags: tags.comments, operationId: 'updateComment', summary: 'Tác giả sửa bình luận',
      requestBody: requestBody(object({ content: commentContent })),
      responses: { 200: response(ref('ContentComment')), ...errorResponses(400, 403, 404, 413) },
    },
    delete: {
      tags: tags.comments, operationId: 'deleteComment', summary: 'Tác giả xóa bình luận và các phản hồi con',
      responses: { 200: response(object({ success, removedCount: { ...positive, example: 2 } })), ...errorResponses(400, 403, 404) },
    },
  },
  '/api/comments/{id}/like': { post: like(tags.comments, 'Thích hoặc bỏ thích bình luận', commentId, 'likeComment') },
  '/api/media/upload': {
    post: {
      tags: tags.media, operationId: 'uploadContentMedia', summary: 'Tải tệp cho bài viết, avatar hoặc ảnh bìa',
      description: 'JPEG, PNG, WebP và GIF tối đa 5 MiB. Video MP4 hoặc WebM tối đa 25 MiB chỉ dùng cho bài viết. Với POST, secure_url là link xem tạm thời trong 5 phút và mediaId dùng để tạo bài.',
      requestBody: {
        required: true,
        content: { 'multipart/form-data': { schema: object({
          file: { ...string, format: 'binary' }, purpose: { ...string, enum: ['POST', 'AVATAR', 'COVER'] },
        }) } },
      },
      responses: { 201: response(ref('ContentMediaUpload'), 'Đã lưu tệp media'), ...errorResponses(400, 413, 415, 502, 503) },
    },
  },
};
