import { Router } from 'express';

const router = Router();

/** Public client config (embed key is referrer-restricted in Google Cloud). */
router.get('/public', (_req, res) => {
  const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY || '';
  res.json({
    googleMapsApiKey,
    mapsConfigured: Boolean(googleMapsApiKey),
  });
});

export default router;
