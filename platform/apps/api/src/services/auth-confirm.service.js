import { executeGraphQL } from '../services/saleor.client.js';
import { logger } from '../utils/logger.js';

export const confirmAccount = async ({ token, email }) => {
  try {
    const response = await executeGraphQL(
      `
        mutation ConfirmAccount($token: String!, $email: String!) {
          confirmAccount(token: $token, email: $email) {
            user {
              id
              isActive
            }
            errors {
              field
              message
            }
          }
        }
      `,
      { token, email }
    );

    const { data, errors } = response;
    if (errors && errors.length > 0) {
      logger.error('GraphQL errors in confirmAccount:', errors);
      throw new Error(errors[0].message || 'Error confirming account');
    }

    const result = data?.confirmAccount;
    if (result.errors && result.errors.length > 0) {
      logger.error('Mutation errors in confirmAccount:', result.errors);
      throw new Error(result.errors[0].message || 'Invalid or expired confirmation link.');
    }

    if (!result.user) {
      throw new Error('User not found.');
    }

    logger.info(`Account confirmed for email: ${email}`);
    return {
      user: {
        id: result.user.id,
        isActive: result.user.isActive,
      },
      errors: [],
    };
  } catch (error) {
    logger.error(`Error confirming account: ${error.message}`);
    throw new Error(error.message || 'Error confirming account');
  }
};
