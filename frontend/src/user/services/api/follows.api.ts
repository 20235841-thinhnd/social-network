import { API_CONFIG } from '../../constants/config';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
export const followsApi = {
  toggle: async (userId: string, desiredFollow?: boolean) =>
    API_CONFIG.useMock
      ? mockApi.toggleFollow(userId)
      : (
          await apiClient.post(
            `/users/${encodeURIComponent(userId)}/follow`,
            desiredFollow === undefined ? undefined : { desiredFollow }
          )
        ).data,
};
