# Use Node.js 18 as base image
FROM node:18-alpine

# Set working directory
WORKDIR /app

# Copy package files
COPY serverfrontend/package*.json ./

# Install dependencies
RUN npm install

# Copy source code (will be overridden by volume in development)
COPY serverfrontend/ .

# Expose port 5173 for development
EXPOSE 5173

# Start the application in development mode with file watching
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]
