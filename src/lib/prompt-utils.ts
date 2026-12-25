import type { ComfyNode, ComfyPrompt, FieldBinding } from '../types'

/**
 * Read the editable defaults from a ComfyUI API workflow without modifying it.
 *
 * @param template The API-format workflow graph.
 * @param bindings Form fields mapped to node titles and input keys.
 * @returns The value of each bound input, keyed by form field.
 * @throws {Error} A node title is missing or ambiguous, or an input is a graph link.
 */
export function extractDefaults<TBinding extends Record<string, FieldBinding>>(
  template: ComfyPrompt,
  bindings: TBinding,
): Record<keyof TBinding, unknown> {
  const defaults = {} as Record<keyof TBinding, unknown>
  for (const [field, { title, inputKey }] of Object.entries(bindings)) {
    const [, node] = findNodeByTitle(template, title)
    const val = node.inputs[inputKey]
    if (Array.isArray(val)) {
      throw new Error(
        `Binding "${field}" points to a wired link on "${title}.${inputKey}"`,
      )
    }
    defaults[field as keyof TBinding] = val
  }
  return defaults
}

/**
 * Resolve a node by an exact match on its ComfyUI metadata title.
 *
 * @param prompt The API-format workflow graph to search.
 * @param title The node title to match.
 * @returns The matching node ID and node, in that order.
 * @throws {Error} No node has that title, or more than one node does.
 */
function findNodeByTitle(
  prompt: ComfyPrompt,
  title: string,
): [string, ComfyNode] {
  const matches = Object.entries(prompt).filter(
    ([, node]) => node._meta?.title === title,
  )
  if (matches.length === 0)
    throw new Error(`Workflow node not found: "${title}"`)
  if (matches.length > 1)
    throw new Error(`Duplicate workflow node title: "${title}"`)
  return matches[0]
}

/**
 * Patch bound inputs on a copy of a ComfyUI workflow, preserving its wiring.
 *
 * @param template The original API-format workflow graph.
 * @param bindings Form fields mapped to node titles and input keys.
 * @param overrides Values to apply; omitted or undefined values are ignored.
 * @returns A cloned workflow with the overrides applied.
 * @throws {Error} An override has no binding, its node title is missing or
 * ambiguous, or its destination is linked to another node.
 */
export function applyOverrides<TBinding extends Record<string, FieldBinding>>(
  template: ComfyPrompt,
  bindings: TBinding,
  overrides: Partial<Record<keyof TBinding, unknown>>,
): ComfyPrompt {
  const next = structuredClone(template)
  for (const [field, value] of Object.entries(overrides)) {
    if (value === undefined) continue
    const binding = (bindings as Record<string, FieldBinding | undefined>)[
      field
    ]
    if (!binding) throw new Error(`Unknown override field: "${field}"`)
    const [, node] = findNodeByTitle(next, binding.title)
    if (Array.isArray(node.inputs[binding.inputKey])) {
      throw new Error(
        `Refusing to overwrite linked input "${binding.title}.${binding.inputKey}"`,
      )
    }
    node.inputs[binding.inputKey] = value
  }
  return next
}

/**
 * Expand a base configuration into one run per combination of supplied values.
 *
 * @param base The values to keep unless a batch axis overrides them.
 * @param vary The choices for each axis. Missing or empty lists leave the base
 * value unchanged. Earlier keys form the outer loops.
 * @returns Independent top-level run objects in axis order; when no axis varies,
 * returns a one-element array containing a shallow copy of the base.
 */
export function expandBatch<TRun extends Record<string, unknown>>(
  base: TRun,
  vary: { [Field in keyof TRun]?: readonly TRun[Field][] },
): TRun[] {
  let runs: TRun[] = [{ ...base }]
  for (const [key, values] of Object.entries(vary) as [
    keyof TRun,
    TRun[keyof TRun][] | undefined,
  ][]) {
    if (!values || values.length === 0) continue
    runs = runs.flatMap((run) => values.map((v) => ({ ...run, [key]: v })))
  }
  return runs
}
