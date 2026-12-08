// src/features/installation/manifest.types.ts

export interface DependencyManifest {
  pluginId: string;
  dependencies: Record<string, string>; // e.g., { "three": "0.160.0" }
  stylesheets: string[]; // e.g., ["swiper/css"]
}

export interface ExternalDependency {
  packageName: string;
  version: string;
}
