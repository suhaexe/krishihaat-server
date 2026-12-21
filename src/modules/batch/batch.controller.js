import * as batchService from './batch.service.js';

export async function getPublicBatches(req, res, next) {
  try {
    const result = await batchService.listPublicBatches(req.query);
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getSingleBatch(req, res, next) {
  try {
    const result = await batchService.getBatchById(req.params.id);
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

export async function createBatch(req, res, next) {
  try {
    const batch = await batchService.createBatch(req.dbUser, req.body);
    res.status(201).json({
      success: true,
      message: 'Harvest batch created successfully',
      batch,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateBatch(req, res, next) {
  try {
    const batch = await batchService.updateBatch(req.params.id, req.dbUser.email, req.body);
    res.status(200).json({
      success: true,
      message: 'Harvest batch updated successfully',
      batch,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteBatch(req, res, next) {
  try {
    await batchService.deleteBatch(req.params.id, req.dbUser.email);
    res.status(200).json({
      success: true,
      message: 'Harvest batch deleted successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function updateBatchStatus(req, res, next) {
  try {
    const batch = await batchService.updateBatchStatus(
      req.params.id,
      req.dbUser.email,
      req.body.status
    );
    res.status(200).json({
      success: true,
      message: `Batch marked as ${batch.status}`,
      batch,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyBatches(req, res, next) {
  try {
    const batches = await batchService.listOperatorBatches(req.dbUser.email);
    res.status(200).json({
      success: true,
      batches,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAdminBatches(req, res, next) {
  try {
    const batches = await batchService.listAdminBatches(req.query.status);
    res.status(200).json({
      success: true,
      batches,
    });
  } catch (err) {
    next(err);
  }
}