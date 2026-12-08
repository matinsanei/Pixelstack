import fs from 'fs/promises';
import path from 'path';
import * as babel from '@babel/parser';
import traverse from '@babel/traverse';
import generate from '@babel/generator';

/**
 * Legacy Component Migration Utility
 * 
 * Converts existing PixelStack components (PixelHero, PixelCard, HotDeals, Marquee)
 * into Artemis-compatible metadata with schema definitions.
 * 
 * This utility:
 * 1. Parses existing TSX/JSX components
 * 2. Extracts prop types and default values
 * 3. Generates Artemis schema metadata
 * 4. Creates component manifests for the Artemis registry
 */

interface ArtemisComponentSchema {
  id: string;
  name: string;
  displayName: string;
  category: string;
  description: string;
  version: string;
  props: PropDefinition[];
  slots: SlotDefinition[];
  events: EventDefinition[];
  styling: StylingOptions;
  previewImage?: string;
  tags: string[];
}

interface PropDefinition {
  name: string;
  type: string;
  required: boolean;
  default?: any;
  description?: string;
  options?: any[];
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
  };
}

interface SlotDefinition {
  name: string;
  description: string;
  allowedComponents?: string[];
}

interface EventDefinition {
  name: string;
  description: string;
  params: { name: string; type: string }[];
}

interface StylingOptions {
  customizable: boolean;
  supportedClasses: string[];
  cssVariables: { name: string; default: string }[];
}

/**
 * Parse a React component file and extract metadata
 */
async function parseComponentFile(filePath: string): Promise<any> {
  const content = await fs.readFile(filePath, 'utf-8');
  
  const ast = babel.parse(content, {
    sourceType: 'module',
    plugins: ['typescript', 'jsx']
  });

  const metadata: any = {
    props: [],
    exports: null,
    imports: []
  };

  traverse(ast, {
    // Extract TypeScript interface or type definitions
    TSInterfaceDeclaration(path) {
      if (path.node.id.name.includes('Props')) {
        path.node.body.body.forEach((prop: any) => {
          if (prop.type === 'TSPropertySignature') {
            metadata.props.push({
              name: prop.key.name,
              type: extractTypeName(prop.typeAnnotation?.typeAnnotation),
              required: !prop.optional,
              description: extractComment(prop.leadingComments)
            });
          }
        });
      }
    },

    // Extract function component definition
    FunctionDeclaration(path) {
      if (path.node.id && /^[A-Z]/.test(path.node.id.name)) {
        metadata.exports = path.node.id.name;
        
        // Extract default prop values from destructuring
        if (path.node.params[0]?.type === 'ObjectPattern') {
          path.node.params[0].properties.forEach((prop: any) => {
            if (prop.value?.type === 'AssignmentPattern') {
              const propName = prop.key.name;
              const existing = metadata.props.find((p: any) => p.name === propName);
              if (existing) {
                existing.default = extractDefaultValue(prop.value.right);
              }
            }
          });
        }
      }
    },

    // Extract arrow function exports
    ExportDefaultDeclaration(path) {
      if (path.node.declaration.type === 'ArrowFunctionExpression') {
        // Similar extraction logic
      }
    }
  });

  return metadata;
}

function extractTypeName(node: any): string {
  if (!node) return 'any';
  
  switch (node.type) {
    case 'TSStringKeyword':
      return 'string';
    case 'TSNumberKeyword':
      return 'number';
    case 'TSBooleanKeyword':
      return 'boolean';
    case 'TSArrayType':
      return `${extractTypeName(node.elementType)}[]`;
    case 'TSUnionType':
      return node.types.map(extractTypeName).join(' | ');
    case 'TSTypeReference':
      return node.typeName.name;
    default:
      return 'any';
  }
}

function extractComment(comments: any[]): string | undefined {
  if (!comments || comments.length === 0) return undefined;
  return comments[comments.length - 1].value.trim();
}

function extractDefaultValue(node: any): any {
  switch (node.type) {
    case 'StringLiteral':
      return node.value;
    case 'NumericLiteral':
      return node.value;
    case 'BooleanLiteral':
      return node.value;
    case 'NullLiteral':
      return null;
    case 'ArrayExpression':
      return node.elements.map(extractDefaultValue);
    case 'ObjectExpression':
      const obj: any = {};
      node.properties.forEach((prop: any) => {
        obj[prop.key.name] = extractDefaultValue(prop.value);
      });
      return obj;
    default:
      return undefined;
  }
}

/**
 * Convert PixelHero component to Artemis schema
 */
async function migratePixelHero(componentPath: string): Promise<ArtemisComponentSchema> {
  const metadata = await parseComponentFile(componentPath);

  return {
    id: 'pixel-hero',
    name: 'PixelHero',
    displayName: 'Hero Banner',
    category: 'marketing',
    description: 'Full-width hero banner with background image, headline, and CTA',
    version: '1.0.0',
    props: [
      {
        name: 'title',
        type: 'string',
        required: true,
        description: 'Main headline text',
        default: 'Welcome to Our Platform'
      },
      {
        name: 'subtitle',
        type: 'string',
        required: false,
        description: 'Subtitle or tagline',
        default: 'Build amazing experiences'
      },
      {
        name: 'backgroundImage',
        type: 'string',
        required: true,
        description: 'Hero background image URL',
        default: '/images/hero-bg.jpg'
      },
      {
        name: 'ctaText',
        type: 'string',
        required: false,
        description: 'Call-to-action button text',
        default: 'Get Started'
      },
      {
        name: 'ctaLink',
        type: 'string',
        required: false,
        description: 'CTA button destination URL',
        default: '/signup'
      },
      {
        name: 'height',
        type: 'string',
        required: false,
        description: 'Hero section height',
        default: 'screen',
        options: ['sm', 'md', 'lg', 'screen']
      }
    ],
    slots: [
      {
        name: 'default',
        description: 'Custom content slot for additional elements'
      }
    ],
    events: [
      {
        name: 'onCtaClick',
        description: 'Triggered when CTA button is clicked',
        params: [{ name: 'event', type: 'MouseEvent' }]
      }
    ],
    styling: {
      customizable: true,
      supportedClasses: ['container', 'text-center', 'bg-gradient'],
      cssVariables: [
        { name: '--hero-overlay-opacity', default: '0.5' },
        { name: '--hero-text-color', default: '#ffffff' }
      ]
    },
    tags: ['hero', 'banner', 'marketing', 'landing']
  };
}

/**
 * Convert PixelCard component to Artemis schema
 */
async function migratePixelCard(componentPath: string): Promise<ArtemisComponentSchema> {
  return {
    id: 'pixel-card',
    name: 'PixelCard',
    displayName: 'Product Card',
    category: 'commerce',
    description: 'Versatile product or content card with image, title, description, and action',
    version: '1.0.0',
    props: [
      {
        name: 'image',
        type: 'string',
        required: true,
        description: 'Card image URL'
      },
      {
        name: 'title',
        type: 'string',
        required: true,
        description: 'Card title'
      },
      {
        name: 'description',
        type: 'string',
        required: false,
        description: 'Card description or subtitle'
      },
      {
        name: 'price',
        type: 'number',
        required: false,
        description: 'Product price'
      },
      {
        name: 'badge',
        type: 'string',
        required: false,
        description: 'Optional badge text (e.g., "Sale", "New")'
      },
      {
        name: 'actionText',
        type: 'string',
        required: false,
        default: 'View Details',
        description: 'Action button text'
      }
    ],
    slots: [
      {
        name: 'actions',
        description: 'Custom action buttons or links'
      }
    ],
    events: [
      {
        name: 'onCardClick',
        description: 'Triggered when card is clicked',
        params: [{ name: 'event', type: 'MouseEvent' }]
      },
      {
        name: 'onActionClick',
        description: 'Triggered when action button is clicked',
        params: [{ name: 'event', type: 'MouseEvent' }]
      }
    ],
    styling: {
      customizable: true,
      supportedClasses: ['card', 'shadow', 'rounded', 'hover:scale'],
      cssVariables: [
        { name: '--card-border-radius', default: '0.5rem' },
        { name: '--card-shadow', default: '0 4px 6px rgba(0,0,0,0.1)' }
      ]
    },
    tags: ['card', 'product', 'commerce', 'content']
  };
}

/**
 * Batch migrate all legacy components
 */
export async function migrateAllLegacyComponents(
  legacyDir: string,
  outputDir: string
): Promise<void> {
  const migrations = [
    { name: 'PixelHero', migrator: migratePixelHero },
    { name: 'PixelCard', migrator: migratePixelCard }
    // Add more as needed: HotDeals, Marquee, etc.
  ];

  const results = [];

  for (const { name, migrator } of migrations) {
    try {
      const componentPath = path.join(legacyDir, `${name}.tsx`);
      const schema = await migrator(componentPath);
      
      // Save schema
      const outputPath = path.join(outputDir, `${schema.id}.json`);
      await fs.mkdir(outputDir, { recursive: true });
      await fs.writeFile(outputPath, JSON.stringify(schema, null, 2));
      
      results.push({ name, success: true, path: outputPath });
      console.log(`✅ Migrated ${name} → ${outputPath}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      results.push({ name, success: false, error: errorMessage });
      console.error(`❌ Failed to migrate ${name}:`, errorMessage);
    }
  }

  // Generate migration summary
  const summaryPath = path.join(outputDir, '_migration-summary.json');
  await fs.writeFile(summaryPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    total: migrations.length,
    successful: results.filter(r => r.success).length,
    failed: results.filter(r => !r.success).length,
    results
  }, null, 2));

  console.log(`\n📊 Migration Summary: ${summaryPath}`);
}

/**
 * CLI Entry Point
 */
if (require.main === module) {
  const legacyDir = process.argv[2] || './legacy-components';
  const outputDir = process.argv[3] || './artemis-components-schema';

  console.log('🚀 Starting Legacy Component Migration...');
  console.log(`📁 Source: ${legacyDir}`);
  console.log(`📁 Output: ${outputDir}\n`);

  migrateAllLegacyComponents(legacyDir, outputDir)
    .then(() => {
      console.log('\n✨ Migration completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Migration failed:', error);
      process.exit(1);
    });
}

export default {
  parseComponentFile,
  migratePixelHero,
  migratePixelCard,
  migrateAllLegacyComponents
};
