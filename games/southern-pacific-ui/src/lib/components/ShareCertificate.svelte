<script lang="ts">
    import { railroadDefinition, type RailroadId } from '@tabletop/southern-pacific'
    import { CERTIFICATE_KEY } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'

    // `flying`: the copy the motion layer slides to a won share's buyer, at every width.
    let {
        railroadId,
        president,
        flying = false
    }: { railroadId: RailroadId; president: boolean; flying?: boolean } = $props()

    const gameSession = getGameSession()

    const fullName = $derived(railroadDefinition(railroadId).name)
    const name = $derived(fullName.toUpperCase())
    const colour = $derived(RAILROAD_STYLE[railroadId].fill)
    // The full name fits the arc: the longer the name, the smaller its letters.
    const nameSize = $derived(Math.min(8.4, 112 / name.length).toFixed(1))
    const arcId = $derived(`sp-certificate-arc-${railroadId}${flying ? '-flying' : ''}`)
</script>

<!-- The share on the block, drawn: a lathe border in the railroad's colour, its name on an arc, a
     4-4-0, the kind of share and a seal. Only the colour and the words change per railroad. -->
<svg
    class="certificate"
    class:flying
    viewBox="0 0 118 70"
    role="img"
    aria-label="{fullName} {president ? 'President’s share' : 'share'}"
    {@attach !flying && gameSession.motion.target(CERTIFICATE_KEY)}
>
    <rect
        x="1"
        y="1"
        width="116"
        height="68"
        rx="3"
        fill="var(--sp-paper)"
        stroke={colour}
        stroke-width="2"
    ></rect>
    <rect
        x="4.5"
        y="4.5"
        width="109"
        height="61"
        rx="2"
        fill="none"
        stroke={colour}
        stroke-width="2.4"
        stroke-dasharray="1 1.4"
    ></rect>
    <rect x="7.5" y="7.5" width="103" height="55" fill="none" stroke={colour} stroke-width="0.6"
    ></rect>
    <path id={arcId} d="M16 31 Q59 6 102 31" fill="none"></path>
    <text
        class="serif"
        font-size={nameSize}
        font-weight="700"
        fill="var(--sp-ink)"
        letter-spacing="0.3"
        ><textPath href="#{arcId}" startOffset="50%" text-anchor="middle">{name}</textPath></text
    >
    <g fill="var(--sp-ink)" transform="translate(40 30)">
        <rect x="6" y="6" width="20" height="7" rx="3"></rect>
        <rect x="24" y="2" width="9" height="11" rx="1"></rect>
        <rect x="22.5" y="1" width="12" height="2"></rect>
        <rect x="9" y="1.5" width="3" height="5"></rect>
        <rect x="8" y="0.6" width="5" height="1.6"></rect>
        <circle cx="17" cy="5.6" r="1.6"></circle>
        <path d="M6 13 L1 17 L6 17Z"></path>
        <rect x="4" y="13" width="31" height="1.8"></rect>
        <circle cx="9" cy="17.4" r="2.4"></circle>
        <circle cx="15" cy="17.4" r="2.4"></circle>
        <circle cx="23" cy="16.6" r="3.4"></circle>
        <circle cx="31" cy="16.6" r="3.4"></circle>
    </g>
    <text
        class="serif"
        x="59"
        y="59"
        text-anchor="middle"
        font-size="7.6"
        font-weight="700"
        fill="var(--sp-ink)"
        letter-spacing="1">{president ? 'PRESIDENT’S SHARE' : 'ONE SHARE'}</text
    >
    <circle cx="99" cy="48" r="7" fill={colour}></circle>
    <circle
        cx="99"
        cy="48"
        r="4.6"
        fill="none"
        stroke="var(--sp-paper)"
        stroke-width="0.9"
        stroke-dasharray="1 1"
    ></circle>
</svg>

<style>
    /* In the auction row's left slot, tilted a little; a desktop only. */
    .certificate {
        flex: none;
        width: 118px;
        height: 70px;
        margin-right: 4px;
        transform: rotate(-2deg);
    }

    .serif {
        font-family: Georgia, 'Times New Roman', serif;
    }

    @media (width < 40rem) {
        .certificate:not(.flying) {
            display: none;
        }
    }
</style>
