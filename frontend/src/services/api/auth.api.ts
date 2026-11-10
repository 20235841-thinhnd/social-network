import { API_CONFIG, TOKEN_KEY } from "../../constants/config";
import type { AuthResponse, LoginInput, RegisterInput } from "../../types";
import { mockApi } from "../mock/mockApi";
import { apiClient } from "./apiClient";

export const authApi = {
  async login(input: LoginInput): Promise<AuthResponse> {
    const result = API_CONFIG.useMock
      ? await mockApi.login(input)
      : (await apiClient.post<AuthResponse>("/auth/login", input)).data;
    localStorage.setItem(TOKEN_KEY, result.token);
    return result;
  },
  async register(input: RegisterInput): Promise<AuthResponse> {
    const result = API_CONFIG.useMock
      ? await mockApi.register(input)
      : (await apiClient.post<AuthResponse>("/auth/register", input)).data;
    localStorage.setItem(TOKEN_KEY, result.token);
    return result;
  },
  me: async () => (API_CONFIG.useMock ? mockApi.me() : (await apiClient.get("/auth/me")).data),
  forgotPassword: async (email: string) =>
    API_CONFIG.useMock
      ? mockApi.forgotPassword(email)
      : (await apiClient.post("/auth/forgot-password", { email })).data,
  logout: () => localStorage.removeItem(TOKEN_KEY),
};
