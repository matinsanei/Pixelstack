# Use Node.js 20 as base image (required by vite and @google/genai)
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Copy package files first
COPY serverfrontend/package*.json ./

# Copy entrypoint script
COPY serverfrontend/docker-entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Copy source code
COPY serverfrontend/ .

# Expose port 5173 for development
EXPOSE 5173

# Use entrypoint to install deps on startup (handles volume mounts)
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
