export interface TeacherDto { id: string; phone: string; firstName: string; lastName: string; isActive: boolean; mustChangePin: boolean; createdAt: string }
export interface TeacherListResponse { items: TeacherDto[]; nextCursor: string | null }
export interface TeacherMutationResponse { teacher: TeacherDto; temporaryPin?: string }
