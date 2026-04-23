export interface Board {
  id: string;
  name: string;
  description?: string;
  columns: BoardColumn[];
  members: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface BoardColumn {
  id: string;
  title: string;
  cards: BoardCard[];
  order: number;
}

export interface BoardCard {
  id: string;
  title: string;
  description?: string;
  assignees: string[];
  labels: string[];
  dueDate?: Date;
  order: number;
}
