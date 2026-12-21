import { GoogleGenAI } from "@google/genai";
import { Batch } from "../batch/batch.model.js";
import { User } from "../user/user.model.js";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";

export async function askHarvestAssistant(message) {
  const prompt = String(message || "").trim();
  if (!prompt) {
    throw new ApiError(400, "Please enter a message for the Harvest Assistant");
  }
  if (prompt.length > 600) {
    throw new ApiError(400, "Message must be 600 characters or fewer");
  }
  if (!env.geminiApiKey) {
    throw new ApiError(
      503,
      "AI assistant is currently unavailable because GEMINI_API_KEY is not configured.",
    );
  }

  const verifiedEmails = await User.find({
    role: "operator",
    isVerified: true,
  }).distinct("email");

  const openBatches = await Batch.find({
    status: "open",
    availableKg: { $gt: 0 },
    operatorEmail: { $in: verifiedEmails },
  })
    .select(
      "title cropName category district harvestDate pricePerKg availableKg minOrderKg deliveryCharge farmName",
    )
    .sort({ harvestDate: 1 })
    .limit(20)
    .lean();

  const inventorySummary =
    openBatches.length > 0
      ? openBatches
          .map(
            (b) =>
              `- ${b.title} | Crop: ${b.cropName} (${b.category}) | District: ${b.district} | Farm: ${b.farmName} | Price: BDT ${b.pricePerKg}/kg | Available: ${b.availableKg} kg | Min order: ${b.minOrderKg} kg | Delivery: BDT ${b.deliveryCharge} | Harvest: ${new Date(b.harvestDate).toISOString().slice(0, 10)} | ID: ${b._id}`,
          )
          .join("\n")
      : "No open harvest batches are currently available.";

  const systemInstruction = `You are KrishiHaat's friendly Harvest Assistant for Bangladesh's farm-to-home harvest pre-order platform.
Stay strictly on topic: help buyers choose fresh upcoming harvests, compare prices/districts/delivery charges, or share brief storage tips for Bangladeshi crops.
When recommending batches, ONLY cite batches from the live list below (do not invent batches, prices, or farms). Mention the crop, district, price per kg (BDT), available kg, and harvest date clearly.
If the user writes in Bangla, reply in Bangla; otherwise reply in clear, concise English.`;

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const modelName = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: `Live Open Harvest Batches:\n${inventorySummary}\n\nUser Question: ${prompt}`,
      config: {
        systemInstruction,
        temperature: 0.5,
      },
    });

    const reply = response?.text?.trim();
    if (!reply) {
      throw new ApiError(
        502,
        "The assistant returned an empty response. Please try again.",
      );
    }

    return {
      reply,
      matchedBatchesCount: openBatches.length,
    };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    console.error("[Gemini AI Error]", err?.message || err);
    const status = err?.status === 429 ? 429 : 502;
    const friendlyMessage =
      status === 429
        ? "The AI assistant has reached its free-tier rate limit. Please wait a minute and try again."
        : "Could not reach the AI assistant right now. Please try again shortly.";
    throw new ApiError(status, friendlyMessage);
  }
}
