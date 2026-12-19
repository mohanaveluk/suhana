export interface ContactRequest {
  firstName: string;
  lastName: string;
  email: string;
  mobile?: string;
  /** Optional subject line (the API accepts one). */
  subject?: string;
  message: string;
}

export interface ContactResponse {
  id?: string;
  message?: string;
  status?: string;
  createdAt?: string;
}
