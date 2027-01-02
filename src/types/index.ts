export type ComfyNode = {
  class_type: string
  inputs: Record<string, unknown>
  _meta?: { title?: string }
}

export type ComfyPrompt = Record<string, ComfyNode>

export type ComfyImage = { filename: string; subfolder: string; type: string }

export type FieldBinding = {
  title: string // matches node._meta.title (e.g. "$model_name")
  inputKey: string // key inside node.inputs (e.g. "unet_name")
}

export const ANIMA_BASIC_BINDINGS = {
  model: { title: '$model_name', inputKey: 'unet_name' },
  sampler: { title: '$sampler', inputKey: 'sampler_name' },
  scheduler: { title: '$scheduler', inputKey: 'scheduler' },
  steps: { title: '$steps', inputKey: 'int' },
  cfg: { title: '$cfg', inputKey: 'cfg' },
  seed: { title: '$seed', inputKey: 'value' },
  batch: { title: '$batch', inputKey: 'value' },
  width: { title: '$width', inputKey: 'size' },
  height: { title: '$height', inputKey: 'size' },
  positive: { title: '$positive', inputKey: 'string_b' },
  negative: { title: '$negative', inputKey: 'string_b' },
  immichTags: { title: '$tags', inputKey: 'string' },
  outputDir: { title: '$destination_pattern', inputKey: 'string' },
  fileName: { title: '$filename_pattern', inputKey: 'string' },
} as const satisfies Record<string, FieldBinding>

export type AnimaFormValues = {
  model: string
  sampler: string
  scheduler: string
  steps: number
  cfg: number
  seed: number
  batch: number
  width: number
  height: number
  positive: string
  negative: string
  immichTags: string
  outputDir: string
  fileName: string
}

export type AnimaOverrides = Partial<AnimaFormValues>

export type BatchJob = {
  promptId: string
  overrides: AnimaOverrides
  state: 'pending' | 'done' | 'error'
  images: ComfyImage[]
}

export type GalleryAsset = {
  id: string
  filename: string
  subfolder: string
  relPath: string
  mtimeMs: number
  size: number
  width: number | null
  height: number | null
  model: string | null
  sampler: string | null
  scheduler: string | null
  steps: number | null
  cfg: number | null
  seed: number | null
  batch: number | null
  positive: string | null
  negative: string | null
  immichTags: string | null
  outputDir: string | null
  fileName: string | null
  isAnimaCompatible: boolean
  incompatibleReason: string | null
  hasPromptMetadata: boolean
}

export type GalleryFacets = {
  models: string[]
  samplers: string[]
  schedulers: string[]
}

export type GallerySort = 'newest' | 'oldest'

export type GalleryDatePreset = 'any' | 'today' | '7d' | '30d' | 'custom'

export type GalleryQuery = {
  search?: string
  models?: string[]
  samplers?: string[]
  schedulers?: string[]
  createdFromMs?: number
  createdToMs?: number
  sort?: GallerySort
  limit?: number
  offset?: number
}

export type GalleryListResult = {
  configured: boolean
  totalCount: number
  filteredCount: number
  items: GalleryAsset[]
  facets: GalleryFacets
  error?: string
}
