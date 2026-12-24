import Resource from "../models/Resource.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const listResources = asyncHandler(async (req, res) => {
  const filter = { userId: req.user.id };
  const { search, provider, status } = req.validatedQuery;
  if (search) {
    const safeSearch = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: safeSearch }, { region: safeSearch }, { instanceType: safeSearch }];
  }
  if (provider) filter.provider = provider;
  if (status) filter.status = status;

  const resources = await Resource.find(filter).sort({ createdAt: -1 });
  return res.json({ success: true, data: { resources } });
});

export const createResource = asyncHandler(async (req, res) => {
  const resource = await Resource.create({ ...req.body, userId: req.user.id });
  return res.status(201).json({ success: true, data: { resource } });
});

export const getResource = asyncHandler(async (req, res) => {
  const resource = await Resource.findOne({ _id: req.params.id, userId: req.user.id });
  if (!resource) throw new AppError("Resource not found", 404);
  return res.json({ success: true, data: { resource } });
});

const getEditableResource = async (id, userId) => {
  const resource = await Resource.findOne({ _id: id, userId });
  if (!resource) throw new AppError("Resource not found", 404);
  if (resource.instanceId) {
    throw new AppError("AWS-synced resources are read-only.", 403);
  }
  return resource;
};

const handleMissingEditableResource = async (id, userId) => {
  await getEditableResource(id, userId);
  throw new AppError("Resource could not be changed.", 409);
};

export const updateResource = asyncHandler(async (req, res) => {
  await getEditableResource(req.params.id, req.user.id);
  const resource = await Resource.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id, instanceId: { $exists: false } },
    req.body,
    { new: true, runValidators: true },
  );
  if (!resource) await handleMissingEditableResource(req.params.id, req.user.id);
  return res.json({ success: true, data: { resource } });
});

export const updateResourceStatus = asyncHandler(async (req, res) => {
  await getEditableResource(req.params.id, req.user.id);
  const resource = await Resource.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id, instanceId: { $exists: false } },
    { status: req.body.status },
    { new: true, runValidators: true },
  );
  if (!resource) await handleMissingEditableResource(req.params.id, req.user.id);
  return res.json({ success: true, data: { resource } });
});

export const deleteResource = asyncHandler(async (req, res) => {
  await getEditableResource(req.params.id, req.user.id);
  const resource = await Resource.findOneAndDelete({
    _id: req.params.id,
    userId: req.user.id,
    instanceId: { $exists: false },
  });
  if (!resource) await handleMissingEditableResource(req.params.id, req.user.id);
  return res.json({ success: true, message: "Resource deleted" });
});
