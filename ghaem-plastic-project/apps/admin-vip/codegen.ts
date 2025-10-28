import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  // Replace with your actual Saleor GraphQL endpoint
  // e.g., https://your-saleor-domain.com/graphql/
  overwrite: true,
  schema: "http://192.168.183.128:8000/graphql/",
  documents: "src/**/*.tsx",
  generates: {
    "src/gql/": {
      preset: "client",
      plugins: [
        "typescript-react-apollo"
      ],
      presetConfig: {
        gqlTagName: 'gql', // به ابزار میگیم که ما از تگ gql در کدمون استفاده می‌کنیم
      }
    },
    "./graphql.schema.json": {
      plugins: ["introspection"]
    }
  }
};

export default config;