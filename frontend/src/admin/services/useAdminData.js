import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '../../user/services/api/apiClient';
import { adminApi, adminKeys } from './adminApi';
import { mapBroadcast, mapComment, mapLog, mapPost, mapReport, mapUser } from './mappers';

export const useAdminStats = (days = 7) =>
  useQuery({
    queryKey: adminKeys.stats(days),
    queryFn: () => adminApi.stats({ days }),
    placeholderData: keepPreviousData,
  });

export const useAdminPosts = params =>
  useQuery({
    queryKey: adminKeys.posts(params),
    queryFn: () => adminApi.posts(params),
    select: result => ({ ...result, items: result.items.map(mapPost) }),
    placeholderData: keepPreviousData,
  });

export const useAdminComments = params =>
  useQuery({
    queryKey: adminKeys.comments(params),
    queryFn: () => adminApi.comments(params),
    select: result => ({ ...result, items: result.items.map(mapComment) }),
    placeholderData: keepPreviousData,
  });

export const useAdminBroadcasts = () =>
  useQuery({
    queryKey: adminKeys.broadcasts,
    queryFn: adminApi.broadcasts,
    select: result => result.items.map(mapBroadcast),
  });

export const useAdminSettings = () =>
  useQuery({ queryKey: adminKeys.settings, queryFn: adminApi.settings });

export const useAdminUsers = params =>
  useQuery({
    queryKey: adminKeys.users(params),
    queryFn: () => adminApi.users(params),
    select: result => ({ ...result, users: result.users.map(mapUser) }),
    placeholderData: keepPreviousData,
  });

export const useAdminReports = () =>
  useQuery({
    queryKey: adminKeys.reports,
    queryFn: () => adminApi.reports(),
    select: reports => reports.map(mapReport),
  });

export const useAdminLogs = () =>
  useQuery({
    queryKey: adminKeys.logs,
    queryFn: () => adminApi.logs(),
    select: logs => logs.map(mapLog),
  });

/**
 * Mutation cho thao tác quản trị: sau khi thành công làm mới toàn bộ dữ liệu Admin
 * (backend tự ghi ActivityLog nên nhật ký và thống kê cũng cần tải lại) và hiện toast.
 */
export function useAdminAction(mutationFn, { success, onSuccess, notify } = {}) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (result, variables) => {
      await client.invalidateQueries({ queryKey: adminKeys.all });
      onSuccess?.(result, variables);
      const message = typeof success === 'function' ? success(result, variables) : success;
      if (message) notify?.(message);
    },
    onError: error =>
      notify?.(getErrorMessage(error, 'Thao tác thất bại, vui lòng thử lại.'), 'error'),
  });
}

export const errorText = error => getErrorMessage(error, 'Không tải được dữ liệu từ máy chủ.');
