export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  role: "user" | "admin";
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}
