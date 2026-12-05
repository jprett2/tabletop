<script lang="ts">
    import { BALKAN_MAP } from '@tabletop/balkan-railways'
    import { HEX_RADIUS, hexCenter, hexPoints } from '$lib/utils/boardGeometry.js'
    import { HILLS_MARK, LETTER_DISC, PEAK, nameLines } from '$lib/utils/hexLayout.js'
    import { KIND_FILL, KIND_LETTER } from '$lib/utils/hexStyle.js'

    // Each board drawn has its own clip id, so full screen's second board never clips by the
    // first's.
    const uid = $props.id()
    const HATCH_CLIP_ID = `br-istanbul-clip-${uid}`

    const HEXES = BALKAN_MAP.hexes.map((hex) => ({
        hexId: hex.id,
        kind: hex.kind,
        center: hexCenter(hex.id),
        points: hexPoints(hexCenter(hex.id)),
        fill: KIND_FILL[hex.kind],
        letter: KIND_LETTER[hex.kind]
    }))

    // Inner Istanbul, closed: a fine hatch under one clip of its hex, and its name.
    const ISTANBUL = HEXES.filter((hex) => hex.kind === 'istanbul')
    const HATCH_OFFSETS = [-40, -28, -16, -4, 8, 20, 32]
</script>

<g class="hexes" aria-hidden="true">
    {#each HEXES as hex (hex.hexId)}
        <polygon
            class="hex"
            points={hex.points}
            fill={hex.fill}
            stroke="var(--br-hex-edge)"
            stroke-width="1.6"
        ></polygon>
    {/each}
    {#each ISTANBUL as hex (hex.hexId)}
        <clipPath id={HATCH_CLIP_ID}>
            <polygon points={hex.points}></polygon>
        </clipPath>
        <g clip-path="url(#{HATCH_CLIP_ID})" stroke="var(--br-istanbul-hatch)" stroke-width="2">
            {#each HATCH_OFFSETS as offset (offset)}
                <line
                    x1={hex.center.x + offset - 20}
                    y1={hex.center.y + HEX_RADIUS + 2}
                    x2={hex.center.x + offset + 20}
                    y2={hex.center.y - HEX_RADIUS - 2}
                ></line>
            {/each}
        </g>
    {/each}
    {#each HEXES as hex (hex.hexId)}
        <g transform="translate({hex.center.x} {hex.center.y})">
            {#if hex.kind === 'hills'}
                <text
                    class="mark"
                    y={HILLS_MARK.baseline}
                    font-size={HILLS_MARK.size}
                    fill="var(--br-hills-mark)">H</text
                >
            {:else if hex.kind === 'mountain'}
                <path d={PEAK} fill="var(--br-peak)"></path>
            {:else if hex.letter}
                <circle
                    cy={LETTER_DISC.y}
                    r={LETTER_DISC.radius}
                    fill="var(--br-mark-disc)"
                    stroke={hex.letter.ink}
                    stroke-width="0.8"
                ></circle>
                <text
                    class="mark letter"
                    y={LETTER_DISC.y + 3.4}
                    font-size={hex.kind === 'major-capital' ? 10 : 9.5}
                    fill={hex.letter.ink}>{hex.letter.letter}</text
                >
            {:else if hex.kind === 'istanbul'}
                {#each nameLines('Istanbul') as line (line.text)}
                    <text
                        class="istanbul"
                        y={line.baseline}
                        font-size={line.size}
                        fill="var(--br-ink)"
                        stroke="var(--br-istanbul-halo)">{line.text}</text
                    >
                {/each}
            {/if}
        </g>
    {/each}
</g>

<style>
    .mark,
    .istanbul {
        font-family: var(--br-font-map);
        font-weight: 700;
        text-anchor: middle;
    }

    .letter {
        font-weight: 800;
    }

    .istanbul {
        paint-order: stroke;
        stroke-width: 2.5px;
        stroke-linejoin: round;
    }
</style>
