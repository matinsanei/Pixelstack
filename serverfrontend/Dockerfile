# Use Node.js 20 as base image (required by vite and @google/genai)
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Copy package files first for layer caching
COPY serverfrontend/package*.json ./

# Install ALL dependencies (including devDependencies for Vite)
RUN npm install --include=dev && npm cache clean --force

# Copy source code
COPY serverfrontend/ .

# Make entrypoint script executable
RUN chmod +x docker-entrypoint.sh

# Expose port 5173 for development
EXPOSE 5173

# Use entrypoint script to handle dependencies
ENTRYPOINT ["/app/docker-entrypoint.sh"]
