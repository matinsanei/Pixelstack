export interface Document {
  id: string;
  title: string;
  content: string;
  version: number;
  collaborators: string[];
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
}

export interface DocumentVersion {
  id: string;
  documentId: string;
  version: number;
  content: string;
  createdAt: Date;
  createdBy: string;
}

export interface DocumentComment {
  id: string;
  documentId: string;
  userId: string;
  content: string;
  position?: number;
  createdAt: Date;
}
