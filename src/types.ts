import { z } from 'zod';

export enum GenerationStage {
  INTENT = 'intent',
  DESIGN = 'design',
  SCHEMA = 'schema',
  REFINE = 'refine',
}

export const EntityPropertySchema = z.object({
  name: z.string(),
  type: z.enum(['string', 'number', 'boolean', 'date', 'relation']),
  required: z.boolean(),
  description: z.string().optional(),
  relationTo: z.string().optional(), // For 'relation' type
});

export const EntitySchema = z.object({
  name: z.string(),
  description: z.string(),
  properties: z.array(EntityPropertySchema),
});

export const AppIntentSchema = z.object({
  summary: z.string(),
  coreFeatures: z.array(z.string()),
  targetAudience: z.string(),
  technicalConstraints: z.array(z.string()),
});

export const AppDesignSchema = z.object({
  entities: z.array(EntitySchema),
  userRoles: z.array(z.object({
    role: z.string(),
    permissions: z.array(z.string()),
  })),
  primaryFlows: z.array(z.object({
    name: z.string(),
    steps: z.array(z.string()),
  })),
});

export const UISchema = z.object({
  pages: z.array(z.object({
    name: z.string(),
    path: z.string(),
    components: z.array(z.object({
      type: z.string(),
      props: z.record(z.string(), z.any()),
      dataBinding: z.string().optional(),
    })),
  })),
  layout: z.object({
    navigationType: z.enum(['sidebar', 'navbar', 'none']),
    theme: z.record(z.string(), z.string()),
  }),
});

export const APISchema = z.object({
  endpoints: z.array(z.object({
    path: z.string(),
    method: z.enum(['GET', 'POST', 'PUT', 'DELETE']),
    description: z.string(),
    requestBody: z.record(z.string(), z.string()).optional(),
    responseBody: z.record(z.string(), z.string()).optional(),
    authRequired: z.boolean(),
  })),
});

export const AppSchemaValidator = z.object({
  ui: UISchema,
  api: APISchema,
  db: z.object({
    collections: z.array(z.string()),
    relationships: z.array(z.string()),
  }),
  auth: z.object({
    providers: z.array(z.string()),
    rules: z.array(z.string()),
  }),
});

export type AppIntent = z.infer<typeof AppIntentSchema>;
export type AppDesign = z.infer<typeof AppDesignSchema>;
export type AppSchema = z.infer<typeof AppSchemaValidator>;

export interface GenerationStepResult<T> {
  stage: GenerationStage;
  data: T;
  latency: number;
  success: boolean;
  errors?: string[];
  retryCount: number;
}

export interface CompilationResult {
  indent?: AppIntent;
  design?: AppDesign;
  schema?: AppSchema;
  metrics: {
    totalLatency: number;
    success: boolean;
    retries: number;
    failureType?: string;
  };
}
