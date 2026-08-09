export interface ProfileUser {
  id: string;
  phone: string;
  firstName: string;
  lastName: string;
  role: "teacher" | "admin";
  isActive: boolean;
  mustChangePin: boolean;
}

export interface ProfileResponse {
  user: ProfileUser;
}
