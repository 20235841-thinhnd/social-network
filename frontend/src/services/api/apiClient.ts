import axios, { AxiosError } from "axios";
import { API_CONFIG, TOKEN_KEY } from "../../constants/config";
import type { ApiErrorShape } from "../../types";

export const apiClient = axios.create({
  baseURL: API_CONFIG.baseUrl,
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string }>) => {
    const normalized: ApiErrorShape = {
      message: error.response?.data?.message ?? error.message ?? "Something went wrong",
      status: error.response?.status ?? 500,
    };
    return Promise.reject(normalized);
  },
);

export function asApiError(error: unknown): ApiErrorShape {
  if (typeof error === "object" && error && "message" in error) {
    return {
      message: String(error.message),
      status: "status" in error ? Number(error.status) : 500,
    };
  }
  return { message: "Something went wrong", status: 500 };
}
