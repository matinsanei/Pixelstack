import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  overwrite: true,
  schema: "http://localhost:8000/graphql/",
  documents: "src/**/*.{js,jsx,ts,tsx}",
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