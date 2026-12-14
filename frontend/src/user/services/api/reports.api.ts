import { API_CONFIG } from '../../constants/config';
import type { ReportPostInput, ReportSubmission } from '../../types';
import { mockApi } from '../mock/mockApi';
import { apiClient } from './apiClient';
import { mapReportResponse } from './mappers';

export const reportsApi = {
  create: async (input: ReportPostInput): Promise<ReportSubmission> =>
    API_CONFIG.useMock
      ? mockApi.reportPost(input)
      : mapReportResponse((await apiClient.post('/reports', input)).data),
};
