import { Router } from 'express';
import { registerPushToken } from '../services/notifications.js';

const router = Router();

router.post('/register', async (req, res, next) => {
  try {
    const { deviceId, expoPushToken } = req.body;
    if (!deviceId || !expoPushToken) {
      return res.status(400).json({ error: 'deviceId ve expoPushToken gerekli' });
    }
    const result = await registerPushToken(deviceId, expoPushToken);
    res.json(result);
  } catch (e) {
    next(e);
  }
});

export default router;
