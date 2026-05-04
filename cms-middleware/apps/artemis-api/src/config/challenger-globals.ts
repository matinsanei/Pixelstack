// src/config/challenger-globals.ts
export interface ExternalGlobal {
  varName: string;
  index: number;
}

export const externalGlobals: Record<string, ExternalGlobal> = {
  'react': { varName: 'React', index: 0 },
  'react-dom': { varName: 'ReactDOM', index: 1 },
  // کتابخونه‌های دیگه در آینده اینجا اضافه بشن
};