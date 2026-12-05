// The width of a line in the map's face (Roboto Condensed Bold), from its glyphs' advances in
// ems, read from the font file and rounded up (Colorado Midland's mapMetrics). The map sets every
// city name, railroad tag and figure in this face, so a name is squeezed only when it truly runs
// past its room, and a pill is as wide as its tag.

export const MAP_ADVANCES: Readonly<Record<string, number>> = {
    ' ': 0.231,
    $: 0.506,
    '&': 0.579,
    '+': 0.476,
    '.': 0.291,
    '0': 0.506,
    '1': 0.506,
    '2': 0.506,
    '3': 0.506,
    '4': 0.506,
    '5': 0.506,
    '6': 0.506,
    '7': 0.506,
    '8': 0.506,
    '9': 0.506,
    A: 0.598,
    B: 0.562,
    C: 0.57,
    D: 0.565,
    E: 0.491,
    F: 0.477,
    G: 0.586,
    H: 0.614,
    I: 0.271,
    J: 0.491,
    K: 0.554,
    L: 0.479,
    M: 0.759,
    N: 0.613,
    O: 0.604,
    P: 0.569,
    Q: 0.604,
    R: 0.554,
    S: 0.54,
    T: 0.543,
    U: 0.571,
    V: 0.578,
    W: 0.75,
    X: 0.56,
    Y: 0.543,
    Z: 0.531,
    a: 0.472,
    b: 0.496,
    c: 0.46,
    d: 0.496,
    e: 0.479,
    f: 0.328,
    g: 0.504,
    h: 0.493,
    i: 0.252,
    j: 0.246,
    k: 0.479,
    l: 0.252,
    m: 0.742,
    n: 0.493,
    o: 0.498,
    p: 0.496,
    q: 0.498,
    r: 0.332,
    s: 0.455,
    t: 0.307,
    u: 0.492,
    v: 0.449,
    w: 0.634,
    x: 0.453,
    y: 0.446,
    z: 0.453,
    î: 0.262,
    ü: 0.493
}

// A glyph the face lacks comes from the next font in the stack: counted a full em.
const MISSING = 1

/** A line's width in map units, set at `size` in the map's face. */
export function mapTextWidth(text: string, size: number): number {
    return [...text].reduce((width, glyph) => width + (MAP_ADVANCES[glyph] ?? MISSING), 0) * size
}
