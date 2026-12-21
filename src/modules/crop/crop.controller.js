import * as cropService from './crop.service.js';

export async function getCrops(req, res, next) {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const crops = await cropService.listCrops({ includeInactive });
    res.status(200).json({ success: true, crops });
  } catch (err) {
    next(err);
  }
}

export async function createCrop(req, res, next) {
  try {
    const crop = await cropService.createCrop(req.body);
    res.status(201).json({
      success: true,
      message: 'Crop created successfully',
      crop,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateCrop(req, res, next) {
  try {
    const crop = await cropService.updateCrop(req.params.id, req.body);
    res.status(200).json({
      success: true,
      message: 'Crop updated successfully',
      crop,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteCrop(req, res, next) {
  try {
    await cropService.deleteCrop(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Crop deleted successfully',
    });
  } catch (err) {
    next(err);
  }
}