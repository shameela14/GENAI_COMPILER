import { GoogleGenAI, Type } from "@google/genai";
import { 
  AppIntent, AppIntentSchema, 
  AppDesign, AppDesignSchema, 
  AppSchema, AppSchemaValidator,
  GenerationStage, GenerationStepResult 
} from "../types";
import { z } from 'zod';

const ai = new GoogleGenAI({ apiKey: (process.env as any).GEMINI_API_KEY });

export class GenerationEngine {
  private async generateWithRepair<T>(
    stage: GenerationStage,
    prompt: string,
    schemaProvider: z.ZodSchema<T>,
    previousContext: string = ""
  ): Promise<GenerationStepResult<T>> {
    const start = Date.now();
    let retryCount = 0;
    const maxRetries = 3;
    let currentPrompt = prompt;
    let errors: string[] = [];

    while (retryCount < maxRetries) {
      try {
        const response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: previousContext ? `${previousContext}\n\nTask: ${currentPrompt}` : currentPrompt,
          config: {
            responseMimeType: "application/json",
            systemInstruction: `You are a core architecture compiler. You MUST output strict valid JSON matching the requested schema for the ${stage} stage. No preamble, no explanation.`,
          },
        });

        const text = response.text || "{}";
        const rawData = JSON.parse(text);
        
        // Zod Validation
        const validation = schemaProvider.safeParse(rawData);
        
        if (validation.success) {
          return {
            stage,
            data: validation.data,
            latency: Date.now() - start,
            success: true,
            retryCount,
          };
        } else {
          errors = validation.error.issues.map(e => `${e.path.join('.')}: ${e.message}`);
          console.warn(`Validation failed for stage ${stage}, retry ${retryCount + 1}:`, errors);
          
          // Repair Prompt: Tell the model exactly what was wrong
          currentPrompt = `The previous JSON response for ${stage} was invalid. 
          Errors: ${errors.join(', ')}. 
          Please fix the JSON and ensure it strictly follows the schema.
          Original requirement: ${prompt}`;
          
          retryCount++;
        }
      } catch (err) {
        console.error(`Error in stage ${stage}:`, err);
        retryCount++;
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }

    return {
      stage,
      data: {} as T,
      latency: Date.now() - start,
      success: false,
      errors,
      retryCount,
    };
  }

  async compile(userPrompt: string, onUpdate: (stage: GenerationStage, result: GenerationStepResult<any>) => void) {
    // Stage 1: Intent Extraction
    const intentResult = await this.generateWithRepair<AppIntent>(
      GenerationStage.INTENT,
      `Examine this user request and extract the core intent, features, target audience, and constraints: "${userPrompt}"`,
      AppIntentSchema
    );
    onUpdate(GenerationStage.INTENT, intentResult);
    if (!intentResult.success) return;

    // Stage 2: System Design
    const designResult = await this.generateWithRepair<AppDesign>(
      GenerationStage.DESIGN,
      `Based on the following intent, design the system architecture including entities (database models), user roles, and primary user flows. 
      Intent: ${JSON.stringify(intentResult.data)}`,
      AppDesignSchema
    );
    onUpdate(GenerationStage.DESIGN, designResult);
    if (!designResult.success) return;

    // Stage 3: Schema Generation
    const schemaResult = await this.generateWithRepair<AppSchema>(
      GenerationStage.SCHEMA,
      `Based on the following system design, generate a complete executable schema including UI configuration (pages/components), API endpoints, Database collections, and Auth rules.
      Design: ${JSON.stringify(designResult.data)}`,
      AppSchemaValidator
    );
    onUpdate(GenerationStage.SCHEMA, schemaResult);
    if (!schemaResult.success) return;

    // Stage 4: Refinement
    const refinementResult = await this.generateWithRepair<AppSchema>(
      GenerationStage.REFINE,
      `Review the generated schema for cross-layer consistency. Ensure API endpoints match the DB entities, and UI components map to existing API endpoints. Resolve any discrepancies.
      Current Schema: ${JSON.stringify(schemaResult.data)}
      Design Context: ${JSON.stringify(designResult.data)}`,
      AppSchemaValidator
    );
    onUpdate(GenerationStage.REFINE, refinementResult);
  }
}
