import fs from 'fs';
import path from 'path';
import { logger } from './logger.js';

/**
 * Auto-generates Strapi population configuration by reading component
 * schema JSON files from the cms-enterprise source tree.
 *
 * Replaces the manually maintained component-populate-config.json.
 * For each component, it walks the schema tree and builds a populate
 * object that tells Strapi to return all nested media, relations,
 * and sub-components in a single API call.
 */
export class StrapiSchemaResolver {
  #schemasDir;
  #populateConfig = null;

  constructor(schemasDir) {
    this.#schemasDir = schemasDir;
  }

  /**
   * Reads all component schema.json files from disk and builds the populate tree.
   * Synchronous — runs once at startup, result is cached.
   */
  init() {
    if (this.#populateConfig) return this;

    const componentMap = new Map();
    this.#loadSchemas(this.#schemasDir, componentMap);

    const config = {};
    for (const [uid, schema] of componentMap) {
      const populate = this.#buildPopulate(schema, componentMap);
      config[uid] = Object.keys(populate).length > 0
        ? { populate }
        : true;
    }

    logger.info('[SchemaResolver] Auto-generated populate config from Strapi schemas', {
      componentCount: componentMap.size,
      schemasDir: this.#schemasDir,
    });

    this.#populateConfig = config;
    return this;
  }

  /**
   * Recursively walks a directory tree, loading every JSON file as a component schema.
   * Component UID is derived from the path: "blocks/hero-carousel.json" → "blocks.hero-carousel"
   */
  #loadSchemas(dir, componentMap) {
    if (!fs.existsSync(dir)) return;

    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        this.#loadSchemas(fullPath, componentMap);
      } else if (entry.name.endsWith('.json')) {
        try {
          const raw = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
          const relativePath = path.relative(this.#schemasDir, fullPath);
          const uid = relativePath
            .replace(/\.json$/, '')
            .split(path.sep)
            .join('.');
          componentMap.set(uid, raw);
        } catch (err) {
          logger.warn('[SchemaResolver] Failed to parse schema file', { file: fullPath, error: err.message });
        }
      }
    }
  }

  /**
   * Recursively builds a populate object for a single component.
   * Only includes fields that require population: media, component, relation.
   */
  #buildPopulate(schema, componentMap) {
    const populate = {};
    const attributes = schema.attributes || {};

    for (const [fieldName, attr] of Object.entries(attributes)) {
      switch (attr.type) {
        case 'media':
          populate[fieldName] = true;
          break;

        case 'component': {
          const nested = componentMap.get(attr.component);
          if (nested) {
            const nestedPopulate = this.#buildPopulate(nested, componentMap);
            populate[fieldName] = Object.keys(nestedPopulate).length > 0
              ? { populate: nestedPopulate }
              : true;
          } else {
            populate[fieldName] = true;
          }
          break;
        }

        case 'relation':
          populate[fieldName] = true;
          break;

        default:
          break;
      }
    }

    return populate;
  }

  /** Returns the full populate config object for use in Strapi `on` blocks. */
  getPopulateConfig() {
    return this.#populateConfig || {};
  }
}
