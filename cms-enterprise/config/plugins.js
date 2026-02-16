module.exports = ({ env }) => ({
  upload: {
    config: {
      provider: 'aws-s3',
      providerOptions: {
        baseUrl: env('MINIO_PUBLIC_URL'), // Public URL for browser access
        s3Options: {
          credentials: {
            accessKeyId: env('MINIO_ACCESS_KEY'),
            secretAccessKey: env('MINIO_SECRET_KEY'),
          },
          region: 'us-east-1',
          endpoint: env('MINIO_ENDPOINT'),
          forcePathStyle: true, // Required for MinIO
        },
        params: {
          Bucket: env('MINIO_BUCKET'),
        },
      },
      actionOptions: {
        upload: {
          ACL: 'public-read',
        },
        uploadStream: {
          ACL: 'public-read',
        },
      },
    },
  },
});
