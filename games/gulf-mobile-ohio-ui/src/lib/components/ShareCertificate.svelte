<script lang="ts">
    // A share drawn after the bank-note certificates of the railroad era (Wabash Cannonball's
    // ShareCertificate): a lathe-pattern border with four corner rosettes, the railroad's name in
    // shaded capitals on an arc, an oval vignette of a 4-4-0 locomotive over engraved hatching, the
    // share's kind and a red seal. A Charter's border is ink, since its railroad has no colour yet;
    // a Common share's is the railroad's colour. No year and no price. Decorative: the band names
    // the share. Faint strokes carry their alpha in stroke-opacity or fill-opacity, never a group's
    // opacity.
    let {
        name,
        kind,
        border,
        light
    }: {
        name: string
        kind: 'charter' | 'common'
        // The border's fill, and whether it is light, so the lace on it is drawn in ink.
        border: string
        light: boolean
    } = $props()

    const uid = $props.id()

    const ink = 'var(--gmo-ink)'
    const paper = 'var(--gmo-panel)'
    const lace = $derived(light ? ink : paper)
    const label = $derived(kind === 'charter' ? 'Charter' : 'One Share')
    const shown = $derived(name.toUpperCase())
    const nameSize = $derived(Math.min(22, 250 / Math.max(1, shown.length * 0.72)))

    const ROSETTES = [
        [26, 26],
        [274, 26],
        [26, 174],
        [274, 174]
    ]
    const ROSETTE_RADIUS = 20
    const PETALS = Array.from({ length: 18 }, (_, index) => index * 10)

    // Each driving wheel's spokes, through its centre at four angles.
    const SPOKES = [61, 79].flatMap((x) =>
        [0, 45, 90, 135].map((angle) => {
            const dx = 6 * Math.cos((angle * Math.PI) / 180)
            const dy = 6 * Math.sin((angle * Math.PI) / 180)
            return { x1: x - dx, y1: 45.5 - dy, x2: x + dx, y2: 45.5 + dy }
        })
    )
    const WHEELS = [
        { cx: 61, cy: 45.5, r: 6.4 },
        { cx: 79, cy: 45.5, r: 6.4 },
        { cx: 30, cy: 48.5, r: 3.4 },
        { cx: 40, cy: 48.5, r: 3.4 },
        { cx: 102, cy: 48.5, r: 3.4 },
        { cx: 117, cy: 48.5, r: 3.4 }
    ]
    const SMOKE = [
        { cx: 38, cy: 9, rx: 7, ry: 4 },
        { cx: 50, cy: 6, rx: 9, ry: 4.5 },
        { cx: 66, cy: 5, rx: 11, ry: 4 },
        { cx: 84, cy: 6, rx: 10, ry: 3.4 }
    ]
    // The engraved sky and ground inside the oval: fine lines, heavier towards the ground.
    const HATCH = Array.from({ length: 30 }, (_, index) => ({
        y: index * 2.2,
        width: index > 23 ? 0.7 : 0.35,
        alpha: index > 23 ? 0.55 : 0.12 + index * 0.008
    }))
    const SEAL_POINTS = Array.from({ length: 16 }, (_, index) => ({
        cx: 11 * Math.cos((index * Math.PI) / 8),
        cy: 11 * Math.sin((index * Math.PI) / 8)
    }))
</script>

<svg class="certificate" viewBox="0 0 300 200" aria-hidden="true">
    <defs>
        <pattern id="{uid}-lathe" width="18" height="9" patternUnits="userSpaceOnUse">
            <rect width="18" height="9" fill={border}></rect>
            <path
                d="M0 4.5 Q4.5 0 9 4.5 T18 4.5 M0 4.5 Q4.5 9 9 4.5 T18 4.5"
                fill="none"
                stroke={lace}
                stroke-width="0.6"
                stroke-opacity="0.7"
            ></path>
            <path
                d="M0 2 Q9 7 18 2 M0 7 Q9 2 18 7"
                fill="none"
                stroke={lace}
                stroke-width="0.4"
                stroke-opacity="0.5"
            ></path>
        </pattern>
        <clipPath id="{uid}-oval"><ellipse cx="150" cy="110" rx="56" ry="31"></ellipse></clipPath>
        <path id="{uid}-arc" d="M 52 70 Q 150 22 248 70"></path>
    </defs>

    <rect width="300" height="200" rx="3" fill="url(#{uid}-lathe)"></rect>
    <rect x="11" y="11" width="278" height="178" fill={paper} stroke={ink} stroke-width="1"></rect>
    <rect x="15" y="15" width="270" height="170" fill="none" stroke={ink} stroke-width="0.5"></rect>

    {#each ROSETTES as [cx, cy] (`${cx} ${cy}`)}
        <g transform="translate({cx} {cy})">
            <circle r={ROSETTE_RADIUS} fill={border}></circle>
            {#each PETALS as angle (angle)}
                <ellipse
                    rx={ROSETTE_RADIUS * 0.92}
                    ry={ROSETTE_RADIUS * 0.34}
                    transform="rotate({angle})"
                    fill="none"
                    stroke={lace}
                    stroke-width="0.45"
                    stroke-opacity="0.75"
                ></ellipse>
            {/each}
            <circle r={ROSETTE_RADIUS * 0.42} fill={paper} stroke={ink} stroke-width="0.6"></circle>
        </g>
    {/each}

    <!-- The name in shaded capitals: a heavy ink copy under a paper one set up and to the left. -->
    <text
        class="figure"
        font-size={nameSize}
        letter-spacing="1"
        text-anchor="middle"
        transform="translate(0 1)"
    >
        <textPath
            href="#{uid}-arc"
            startOffset="50%"
            fill={ink}
            stroke={ink}
            stroke-width="1.8"
            paint-order="stroke">{shown}</textPath
        >
    </text>
    <text
        class="figure"
        font-size={nameSize}
        letter-spacing="1"
        text-anchor="middle"
        transform="translate(-0.8 -0.8)"
    >
        <textPath href="#{uid}-arc" startOffset="50%" fill={paper} stroke={ink} stroke-width="0.5"
            >{shown}</textPath
        >
    </text>

    <g clip-path="url(#{uid}-oval)">
        <rect x="94" y="79" width="112" height="62" fill={paper}></rect>
        <g transform="translate(94 79) scale(.8)">
            {#each HATCH as line (line.y)}
                <line
                    x1="0"
                    x2="140"
                    y1={line.y}
                    y2={line.y}
                    stroke={ink}
                    stroke-width={line.width}
                    stroke-opacity={line.alpha}
                ></line>
            {/each}
        </g>
        <!-- A 4-4-0 locomotive and its tender, side view. -->
        <g transform="translate(97 86) scale(.78)">
            <g fill={ink}>
                <rect x="4" y="51.4" width="128" height="1.2"></rect>
                <polygon points="9,52 23,41 23,52"></polygon>
                <rect x="22" y="29" width="47" height="13" rx="6.5"></rect>
                <polygon points="30,29 26,15 39,15 35,29"></polygon>
                <rect x="25" y="13" width="15" height="2.6" rx="1"></rect>
                <rect x="45" y="23" width="8" height="7" rx="3.5"></rect>
                <rect x="57" y="25" width="5" height="5" rx="2.5"></rect>
                <rect x="21" y="21" width="8" height="7" rx="1"></rect>
                <polygon points="21,22 17,20 17,29 21,27" fill-opacity="0.55"></polygon>
                <rect x="69" y="17" width="23" height="27"></rect>
                <rect x="66" y="14" width="29" height="3.4" rx="1"></rect>
                <rect x="74" y="21" width="10" height="9" fill={paper}></rect>
                <rect x="96" y="27" width="28" height="17" rx="1.5"></rect>
                <rect x="94" y="25" width="32" height="2.4"></rect>
                <rect x="22" y="42" width="102" height="2.2"></rect>
            </g>
            <g fill={paper} stroke={ink} stroke-width="1.6">
                {#each WHEELS as wheel (`${wheel.cx}`)}
                    <circle cx={wheel.cx} cy={wheel.cy} r={wheel.r}></circle>
                {/each}
            </g>
            <g stroke={ink} stroke-width="0.7">
                {#each SPOKES as spoke, index (index)}
                    <line x1={spoke.x1} y1={spoke.y1} x2={spoke.x2} y2={spoke.y2}></line>
                {/each}
                <line x1="61" y1="45.5" x2="79" y2="45.5" stroke-width="1.6"></line>
            </g>
            <g fill={ink} fill-opacity="0.28">
                {#each SMOKE as puff (puff.cx)}
                    <ellipse cx={puff.cx} cy={puff.cy} rx={puff.rx} ry={puff.ry}></ellipse>
                {/each}
            </g>
        </g>
    </g>
    <ellipse cx="150" cy="110" rx="56" ry="31" fill="none" stroke={ink} stroke-width="0.8"
    ></ellipse>

    <text class="figure" x="150" y="166" text-anchor="middle" font-size="15" fill={ink}
        >{label}</text
    >
    <line
        x1="80"
        y1="172"
        x2="220"
        y2="172"
        stroke={ink}
        stroke-width="0.4"
        stroke-dasharray="1 1.6"
    ></line>
    <g transform="translate(244 158)">
        <circle r="11" fill="var(--gmo-railroad-red)"></circle>
        {#each SEAL_POINTS as point, index (index)}
            <circle r="2.4" cx={point.cx} cy={point.cy} fill="var(--gmo-railroad-red)"></circle>
        {/each}
        <circle r="7.5" fill="none" stroke={paper} stroke-width="0.5"></circle>
    </g>
</svg>

<style>
    .certificate {
        display: block;
        width: 100%;
        height: 100%;
    }

    text {
        font-family: var(--gmo-font-ui);
    }

    .figure {
        font-weight: 700;
    }
</style>
