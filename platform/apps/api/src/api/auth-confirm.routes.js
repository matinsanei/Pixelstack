
import express from 'express';
import { confirmAccountController } from './auth-confirm.controller.js';

const router = express.Router();

router.post('/confirm-account', confirmAccountController);

export default router;
