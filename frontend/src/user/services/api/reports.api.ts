import { API_CONFIG } from '../../constants/config';
import type { ReportPostInput, ReportSubmission } from '../../types';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';

export const reportsApi = {
  create: async (input: ReportPostInput): Promise<ReportSubmission> =>
    API_CONFIG.useMock
      ? mockApi.reportPost(input)
      : (await apiClient.post<ReportSubmission>('/reports', input)).data,
};
