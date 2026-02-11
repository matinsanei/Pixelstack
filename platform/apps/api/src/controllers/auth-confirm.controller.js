import { confirmAccount } from '../services/auth-confirm.service.js';
import { logger } from '../utils/logger.js';

export const confirmAccountController = async (req, res, next) => {
  const { token, email } = req.body;

  if (!token || !email) {
    logger.warn('Missing token or email in confirmAccount request');
    return res.status(400).json({ message: 'اطلاعات تایید نامعتبر است.' });
  }

  try {
    const result = await confirmAccount({ token, email });
    return res.status(200).json(result);
  } catch (error) {
    logger.error(`confirmAccountController error: ${error.message}`);
    return res.status(400).json({ message: error.message });
  }
};
