export type Role = 'ADMIN' | 'COORDINATOR' | 'INVIGILATOR' | 'VIEWER';

export type SeatStatus = 'AVAILABLE' | 'BLOCKED' | 'RESERVED' | 'ACCESSIBLE';

export type SessionStatus = 'DRAFT' | 'ALLOCATED' | 'PUBLISHED' | 'ARCHIVED';

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: Array<{ field?: string; issue: string }>;
    requestId: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
