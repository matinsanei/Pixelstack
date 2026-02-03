/**
 * @fileoverview PostgreSQL/Drizzle Mock Data
 * @module test/mocks/database
 * 
 * Deep mocks for PostgreSQL queries and Drizzle ORM models
 */

/**
 * Mock Component Vault Entry
 */
export const mockComponentVaultEntry = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  component_name: 'TestButton',
  raw_json: {
    type: 'button',
    props: {
      variant: 'primary',
      size: 'medium',
    },
  },
  tsx_code: `export default function TestButton() {\n  return <button className="btn-primary">Click Me</button>;\n}`,
  version_hash: 'abc123def456',
  metadata: {
    author: 'test-user',
    created_by: 'generator-test',
    framework: 'react',
  },
  created_at: new Date('2024-01-01T00:00:00.000Z'),
  updated_at: new Date('2024-01-01T00:00:00.000Z'),
};

/**
 * Mock User
 */
export const mockUser = {
  id: 'user-123',
  email: 'test@example.com',
  username: 'testuser',
  password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz',
  role: 'developer',
  permissions: ['codegen:generate', 'components:read', 'components:write'],
  api_key: 'test-api-key-123',
  api_key_hash: '$2b$10$api_key_hash',
  created_at: new Date('2024-01-01T00:00:00.000Z'),
  updated_at: new Date('2024-01-01T00:00:00.000Z'),
  last_login: new Date('2024-01-02T00:00:00.000Z'),
};

/**
 * Mock Canvas State
 */
export const mockCanvasState = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  project_id: 'project-456',
  name: 'LandingPage',
  elements: [
    {
      id: 'elem-1',
      type: 'container',
      props: {
        className: 'flex flex-col items-center',
      },
      children: ['elem-2', 'elem-3'],
    },
    {
      id: 'elem-2',
      type: 'text',
      props: {
        content: 'Welcome to Artemis',
        className: 'text-4xl font-bold',
      },
      children: [],
    },
    {
      id: 'elem-3',
      type: 'button',
      props: {
        onClick: 'handleClick',
        className: 'btn-primary mt-4',
      },
      children: [],
    },
  ],
  design_tokens: {
    colors: {
      primary: '#3B82F6',
      secondary: '#10B981',
    },
    spacing: {
      small: '8px',
      medium: '16px',
      large: '32px',
    },
  },
  user_id: 'user-123',
  version: 1,
  created_at: new Date('2024-01-01T00:00:00.000Z'),
  updated_at: new Date('2024-01-01T00:00:00.000Z'),
};

/**
 * Mock Generation History Entry
 */
export const mockGenerationHistory = {
  id: '550e8400-e29b-41d4-a716-446655440002',
  canvas_state_id: mockCanvasState.id,
  user_id: mockUser.id,
  request_payload: {
    framework: 'nextjs',
    typescript: true,
  },
  generated_code: 'export default function Component() { return <div>Hello</div>; }',
  success: true,
  duration_ms: 42,
  cache_hit: false,
  cache_key: 'gen:abc123',
  error_message: null,
  metadata: {
    code_size: 256,
    imports_count: 2,
  },
  created_at: new Date('2024-01-01T00:00:00.000Z'),
};

/**
 * Mock Drizzle Query Builder
 */
export class MockDrizzleQuery {
  private mockData: any[] = [];

  constructor(data: any[] = []) {
    this.mockData = data;
  }

  select() {
    return this;
  }

  from(_table: string) {
    return this;
  }

  where(_condition: any) {
    return this;
  }

  limit(n: number) {
    this.mockData = this.mockData.slice(0, n);
    return this;
  }

  offset(n: number) {
    this.mockData = this.mockData.slice(n);
    return this;
  }

  orderBy(_field: string) {
    return this;
  }

  async execute() {
    return this.mockData;
  }

  async one() {
    return this.mockData[0] || null;
  }

  async many() {
    return this.mockData;
  }
}

/**
 * Mock Database Connection
 */
export const mockDb = {
  select: () => new MockDrizzleQuery([mockComponentVaultEntry]),
  insert: (_table: string) => ({
    values: (data: any) => ({
      returning: () => ({
        execute: async () => [data],
      }),
      execute: async () => ({ rowCount: 1 }),
    }),
  }),
  update: (_table: string) => ({
    set: (data: any) => ({
      where: (_condition: any) => ({
        returning: () => ({
          execute: async () => [data],
        }),
        execute: async () => ({ rowCount: 1 }),
      }),
    }),
  }),
  delete: (_table: string) => ({
    where: (_condition: any) => ({
      execute: async () => ({ rowCount: 1 }),
    }),
  }),
  transaction: async (callback: any) => {
    return callback(mockDb);
  },
};

/**
 * Mock Database Error
 */
export class MockDatabaseError extends Error {
  code: string;
  detail?: string;

  constructor(message: string, code: string = 'DATABASE_ERROR') {
    super(message);
    this.name = 'MockDatabaseError';
    this.code = code;
  }
}

/**
 * Mock connection errors
 */
export const mockConnectionError = new MockDatabaseError(
  'Connection refused',
  'ECONNREFUSED'
);

export const mockUniqueViolationError = new MockDatabaseError(
  'Unique constraint violation',
  '23505'
);

export const mockForeignKeyError = new MockDatabaseError(
  'Foreign key constraint violation',
  '23503'
);
