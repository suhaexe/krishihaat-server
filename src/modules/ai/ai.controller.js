import { askHarvestAssistant } from './ai.service.js';

export async function harvestAssistant(req, res, next) {
  try {
    const result = await askHarvestAssistant(req.body?.message);
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
}