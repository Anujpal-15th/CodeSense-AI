// Substitutes REAL, already-captured runtime values into a source line's
// text - e.g. "nums[i] > currentSum + nums[i]" becomes
// "nums[i] > currentSum + nums[i]" -> "2 > 3 + 2" - so a condition or
// arithmetic line reads as an actual calculation, not just symbols.
//
// Never fabricates: only substitutes a token when it can be resolved
// directly from the current frame's captured variables/array elements.
// Anything it can't resolve - a method call, a Map/Set lookup, a field on an
// object - is left as the original source text. The tracer never steps into
// java.*/stdlib calls (see JavaTracer's EXCLUDED_CLASS_PATTERNS / tracer.py's
// file-name check), so an intermediate value like what map.get(k) returned
// is genuinely not something we have - guessing at it would break this
// project's one rule: never show a value that isn't real captured data.

const IDENTIFIER = /\b[A-Za-z_$][\w$]*\b/g
const ARRAY_ACCESS = /\b([A-Za-z_$][\w$]*)\s*\[\s*([A-Za-z_$][\w$]*|\d+)\s*\]/g

// A bare identifier right after one of these + whitespace is being
// DECLARED, not read - e.g. the "i" in "int i = 1". Substituting it would
// produce nonsense ("int 5 = 1"). Only primitive types are covered: this is
// the common case for the arithmetic/condition lines this feature targets,
// not a full declaration parser.
const PRECEDED_BY_TYPE_KEYWORD = /\b(?:int|long|double|float|boolean|char|byte|short)\s+$/

// A bare identifier right before an assignment operator (=, +=, -=, ...) is
// the WRITE TARGET, not a read - e.g. the "currentSum" in "currentSum =
// nums[i]" still holds its stale pre-step value right now, so substituting
// it produces the same kind of nonsense as the declaration case ("3 = 2").
// The negative lookahead excludes "==" (a comparison, not an assignment);
// the optional leading operator covers compound assignment (+=, <<=, ...).
const FOLLOWED_BY_ASSIGNMENT = /^\s*(?:\+|-|\*|\/|%|&|\||\^|<<|>>)?=(?!=)/

function formatScalar(value) {
  if (!value) return null
  switch (value.valueKind) {
    case 'primitive':
      return value.literal
    case 'string':
      return `"${value.value}"`
    case 'null':
      return 'null'
    default:
      return null // object/array/map/set/list - no useful inline scalar form
  }
}

function buildResolverMap(frame) {
  const map = new Map()
  if (frame.thisObject) map.set(frame.thisObject.name, frame.thisObject.value)
  frame.localVariables.forEach((v) => map.set(v.name, v.value))
  return map
}

function resolveArrayElement(baseValue, indexToken, resolverMap) {
  if (!baseValue || (baseValue.valueKind !== 'array' && baseValue.valueKind !== 'list')) return null
  let index
  if (/^\d+$/.test(indexToken)) {
    index = Number(indexToken)
  } else {
    const idxValue = resolverMap.get(indexToken)
    if (!idxValue || idxValue.valueKind !== 'primitive') return null
    index = Number(idxValue.literal)
    if (!Number.isInteger(index)) return null
  }
  if (index < 0 || index >= baseValue.elements.length) return null
  return formatScalar(baseValue.elements[index])
}

/**
 * @returns the line with every resolvable identifier/array-access replaced
 * by its real current value, or null if nothing on the line could be
 * resolved (nothing worth showing).
 */
export function substituteKnownValues(sourceLine, frame) {
  if (!sourceLine || !frame) return null
  const resolverMap = buildResolverMap(frame)

  // Array/list element access first ("nums[i]" as one unit) - must run
  // before the bare-identifier pass below, or "nums" and "i" would get
  // replaced independently and destroy the [..] access this represents.
  // Same write-target guard as below: "nums[i] = 5" leaves "nums[i]" alone,
  // since its pre-step value is stale, not what's being computed here.
  let substituted = sourceLine.replace(ARRAY_ACCESS, (match, baseName, indexToken, offset, full) => {
    if (FOLLOWED_BY_ASSIGNMENT.test(full.slice(offset + match.length))) return match
    const baseValue = resolverMap.get(baseName)
    const resolved = baseValue ? resolveArrayElement(baseValue, indexToken, resolverMap) : null
    return resolved ?? match
  })

  // Bare identifiers (locals, params, `this`) with a plain scalar value.
  // Skips a method call (immediately followed by "("), a declaration site
  // (immediately preceded by a primitive type keyword), and an assignment
  // target (immediately followed by an assignment operator) even if the
  // name happens to match a known local.
  substituted = substituted.replace(IDENTIFIER, (match, offset, full) => {
    if (full[offset + match.length] === '(') return match
    if (PRECEDED_BY_TYPE_KEYWORD.test(full.slice(0, offset))) return match
    if (FOLLOWED_BY_ASSIGNMENT.test(full.slice(offset + match.length))) return match
    const value = resolverMap.get(match)
    const formatted = value ? formatScalar(value) : null
    return formatted ?? match
  })

  return substituted !== sourceLine ? substituted : null
}
